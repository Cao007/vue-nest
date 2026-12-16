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
import { ChangePasswordDto, LoginDto, RefreshTokenDto, UpdateProfileDto } from './dto/auth.dto';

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
    private readonly logService: LogService
  ) {}

  /** 登录：验证码 -> 账号密码 -> 状态校验，成功后写入会话并记录登录日志（失败同样记录） */
  async login(dto: LoginDto, request: Request) {
    await this.captchaService.verify(dto.captchaId, dto.captchaCode);

    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);
    const user = await this.userRepository.findOne({ where: { username: dto.username } });

    // 账号不存在与密码错误返回同一提示，避免账号枚举
    if (!user || !(await verifyPassword(dto.password, user.password))) {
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

  async refresh(dto: RefreshTokenDto): Promise<TokenPair> {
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
    await this.redisService.del(CacheKey.session(userId));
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
    await this.redisService.del(CacheKey.session(user.id));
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
}
