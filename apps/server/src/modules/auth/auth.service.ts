import { BusinessCode } from '@admin/shared';
import { BusinessException } from '@/common/exceptions/business.exception';
import { CacheKey } from '@/common/utils/cache-key';
import { parseDurationToSeconds } from '@/common/utils/duration.util';
import { getClientIp, getUserAgent } from '@/common/utils/request.util';
import { hashPassword, verifyPassword } from '@/common/utils/password.util';
import { LogService } from '@/modules/log/log.service';
import { PermissionService } from '@/modules/permission/permission.service';
import { SysUser } from '@/modules/user/entities/user.entity';
import { RedisService } from '@/redis/redis.service';
import { HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { CaptchaService } from './captcha.service';
import { RateLimitService } from './rate-limit.service';
import { ChangePasswordDto, LoginDto, RefreshTokenDto, UpdateProfileDto } from './dto/auth.dto';

/** 登录接口按 IP 的限流：每分钟最多 20 次 */
const LOGIN_RATE_WINDOW_SECONDS = 60;
const LOGIN_RATE_LIMIT = 20;
/** 同一 IP + 账号连续失败上限与锁定窗口（15 分钟），抵御密码爆破 */
const LOGIN_FAIL_LIMIT = 5;
const LOGIN_FAIL_WINDOW_SECONDS = 15 * 60;
/** 刷新接口按 IP 的限流：每分钟最多 60 次 */
const REFRESH_RATE_WINDOW_SECONDS = 60;
const REFRESH_RATE_LIMIT = 60;
/** 账号不存在时用于拉平耗时的占位散列（格式合法，校验必然失败） */
const DUMMY_PASSWORD_HASH = `scrypt$${'0'.repeat(32)}${'0'.repeat(128)}`;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** accessToken 有效期（秒），前端可据此做无感刷新 */
  expiresIn: number;
}

/**
 * 认证服务：
 * - 登录：验证码校验 -> 密码校验 -> 生成会话（Redis）-> 签发双 token；
 * - 刷新：校验 refreshToken + 会话，滑动续期；
 * - 退出：删除会话，accessToken 立即失效（守卫每次都会比对会话）。
 */
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(SysUser) private readonly userRepository: Repository<SysUser>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly permissionService: PermissionService,
    private readonly captchaService: CaptchaService,
    private readonly logService: LogService,
    private readonly rateLimitService: RateLimitService
  ) {}

  /** 登录：限流 -> 验证码 -> 账号密码 -> 状态校验，成功后写入会话并记录登录日志（失败同样记录） */
  async login(dto: LoginDto, request: Request) {
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);

    // 按 IP 限流，避免高频撞库
    await this.rateLimitService.assertWithin(
      CacheKey.loginRate(ip),
      LOGIN_RATE_WINDOW_SECONDS,
      LOGIN_RATE_LIMIT,
      '登录过于频繁，请稍后再试'
    );
    // 同一 IP + 账号连续失败达到上限即临时锁定；未知账号同样计数，避免借此区分账号是否存在
    const failKey = CacheKey.loginFail(ip, dto.username);
    if ((await this.redisService.getNumber(failKey)) >= LOGIN_FAIL_LIMIT) {
      throw new BusinessException(
        BusinessCode.LOGIN_FAILED,
        `账号或密码错误次数过多，请 ${LOGIN_FAIL_WINDOW_SECONDS / 60} 分钟后再试`,
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    await this.captchaService.verify(dto.captchaId, dto.captchaCode);

    const user = await this.userRepository.findOne({ where: { username: dto.username } });
    // 账号不存在时也跑一次散列校验拉平耗时，避免通过响应时间枚举账号
    const matched = await verifyPassword(dto.password, user?.password ?? DUMMY_PASSWORD_HASH);

    // 账号不存在与密码错误返回同一提示，避免账号枚举
    if (!user || !matched) {
      await this.rateLimitService.hit(failKey, LOGIN_FAIL_WINDOW_SECONDS);
      await this.logService.recordLogin({
        username: dto.username,
        ip,
        userAgent,
        status: 0,
        message: '账号或密码错误'
      });
      throw new BusinessException(BusinessCode.LOGIN_FAILED, '账号或密码错误', HttpStatus.BAD_REQUEST);
    }

    if (user.status !== 1) {
      await this.logService.recordLogin({
        username: user.username,
        ip,
        userAgent,
        status: 0,
        message: '账号已被禁用'
      });
      throw new BusinessException(
        BusinessCode.ACCOUNT_DISABLED,
        '账号已被禁用，请联系管理员',
        HttpStatus.FORBIDDEN
      );
    }

    // 每次登录生成新 sessionId 覆盖 Redis 中的旧会话，实现同账号单点登录（后登录踢掉先登录）
    const sessionId = randomUUID();
    const tokens = await this.issueTokens(user, sessionId);
    // 会话 TTL 与 refreshToken 一致，refreshToken 失效则整体登录态失效
    await this.redisService.set(CacheKey.session(user.id), sessionId, this.refreshTtlSeconds());
    // 会话起点标记：只在登录时写入、刷新时不续期，用于限制会话的绝对存活时间
    await this.redisService.set(
      CacheKey.sessionStart(user.id),
      String(Date.now()),
      this.sessionMaxAgeSeconds()
    );
    await this.rateLimitService.reset(failKey);

    await this.userRepository.update(user.id, { lastLoginAt: new Date(), lastLoginIp: ip });
    await this.logService.recordLogin({
      username: user.username,
      ip,
      userAgent,
      status: 1,
      message: '登录成功'
    });

    return {
      ...tokens,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        avatar: user.avatar
      }
    };
  }

  async refresh(dto: RefreshTokenDto, request: Request): Promise<TokenPair> {
    await this.rateLimitService.assertWithin(
      CacheKey.refreshRate(getClientIp(request)),
      REFRESH_RATE_WINDOW_SECONDS,
      REFRESH_RATE_LIMIT,
      '刷新过于频繁，请稍后再试'
    );

    let payload: { sub: number; sid: string; type: string };
    try {
      payload = await this.jwtService.verifyAsync(dto.refreshToken, {
        secret: this.configService.getOrThrow<string>('jwt.refreshSecret')
      });
    } catch {
      throw new UnauthorizedException('刷新令牌已失效，请重新登录');
    }

    if (payload.type !== 'refresh' || !payload.sub) {
      throw new UnauthorizedException('无效的刷新令牌');
    }

    const sessionId = await this.redisService.get(CacheKey.session(payload.sub));
    if (!sessionId || sessionId !== payload.sid) {
      throw new UnauthorizedException('登录状态已失效，请重新登录');
    }
    // 会话绝对有效期不随刷新续期：超过最长存活时间后必须重新登录，缩小 refreshToken 泄露后的可用窗口
    if (!(await this.redisService.exists(CacheKey.sessionStart(payload.sub)))) {
      throw new UnauthorizedException('登录已超过最长有效期，请重新登录');
    }

    const user = await this.userRepository.findOne({ where: { id: payload.sub } });
    if (!user || user.status !== 1) {
      throw new UnauthorizedException('账号不存在或已被禁用');
    }

    const tokens = await this.issueTokens(user, payload.sid);
    // 滑动续期：只要仍在活跃使用，会话与 refreshToken 同步延长
    await this.redisService.set(CacheKey.session(user.id), payload.sid, this.refreshTtlSeconds());
    return tokens;
  }

  async logout(userId: number): Promise<{ success: boolean }> {
    await this.redisService.del(CacheKey.session(userId), CacheKey.sessionStart(userId));
    return { success: true };
  }

  /** 当前用户信息 + 角色编码 + 权限码 + 可见菜单树（前端动态路由依据 menus） */
  async getProfile(userId: number) {
    const access = await this.permissionService.getUserAccess(userId);
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw BusinessException.notFound('用户不存在');

    return {
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        avatar: user.avatar,
        email: user.email,
        phone: user.phone,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt
      },
      roles: access.roleCodes,
      isSuperAdmin: access.isSuperAdmin,
      permissions: access.permissions,
      menus: access.menus
    };
  }

  /** 更新当前登录用户的头像，返回最新地址供前端直接回显 */
  async updateProfile(userId: number, dto: UpdateProfileDto): Promise<{ avatar: string }> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw BusinessException.notFound('用户不存在');

    await this.userRepository.update(user.id, { avatar: dto.avatar });
    return { avatar: dto.avatar };
  }

  async changePassword(userId: number, dto: ChangePasswordDto): Promise<{ success: boolean }> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw BusinessException.notFound('用户不存在');

    const matched = await verifyPassword(dto.oldPassword, user.password);
    if (!matched) throw BusinessException.business('原密码不正确');
    if (dto.oldPassword === dto.newPassword) {
      throw BusinessException.business('新密码不能与原密码相同');
    }

    await this.userRepository.update(user.id, { password: await hashPassword(dto.newPassword) });
    // 修改密码后强制重新登录
    await this.redisService.del(CacheKey.session(user.id), CacheKey.sessionStart(user.id));
    return { success: true };
  }

  /**
   * 签发 access + refresh 双 token：使用不同密钥并带 type 字段区分，
   * 守卫只认 access、刷新接口只认 refresh，防止两种 token 互相冒用。
   */
  private async issueTokens(user: SysUser, sessionId: string): Promise<TokenPair> {
    const accessSecret = this.configService.getOrThrow<string>('jwt.accessSecret');
    const refreshSecret = this.configService.getOrThrow<string>('jwt.refreshSecret');
    const accessExpiresIn = this.configService.get<string>('jwt.accessExpiresIn') ?? '2h';
    const refreshExpiresIn = this.configService.get<string>('jwt.refreshExpiresIn') ?? '7d';
    // 统一转成秒，避免 jsonwebtoken 对字符串类型（ms StringValue）的强类型约束
    const accessExpiresInSeconds = parseDurationToSeconds(accessExpiresIn);
    const refreshExpiresInSeconds = parseDurationToSeconds(refreshExpiresIn);

    const basePayload = { sub: user.id, username: user.username, sid: sessionId };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { ...basePayload, type: 'access' },
        { secret: accessSecret, expiresIn: accessExpiresInSeconds }
      ),
      this.jwtService.signAsync(
        { ...basePayload, type: 'refresh' },
        { secret: refreshSecret, expiresIn: refreshExpiresInSeconds }
      )
    ]);

    return {
      accessToken,
      refreshToken,
      expiresIn: accessExpiresInSeconds
    };
  }

  private refreshTtlSeconds(): number {
    const refreshExpiresIn = this.configService.get<string>('jwt.refreshExpiresIn') ?? '7d';
    return parseDurationToSeconds(refreshExpiresIn);
  }

  private sessionMaxAgeSeconds(): number {
    return parseDurationToSeconds(this.configService.get<string>('auth.sessionMaxAge') ?? '30d');
  }
}
