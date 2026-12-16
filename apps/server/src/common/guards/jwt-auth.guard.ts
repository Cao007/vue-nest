import { BusinessCode } from '@admin/shared';
import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../constants/metadata';
import { BusinessException } from '../exceptions/business.exception';
import type { AuthUser, JwtPayload } from '../types/auth-user.type';
import { CacheKey } from '../utils/cache-key';
import { RedisService } from '@/redis/redis.service';
import { HttpStatus } from '@nestjs/common';

/**
 * 全局登录守卫：
 * 1. 校验 accessToken 签名与类型；
 * 2. 与 Redis 中的会话比对，支持「单点登录 / 踢人下线 / 退出即失效」；
 * 3. 通过 @Public() 放行的接口直接跳过。
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = this.extractToken(request);
    if (!token) throw BusinessException.unauthorized();

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.configService.getOrThrow<string>('jwt.accessSecret')
      });
    } catch {
      // 过期或伪造统一按“需要重新登录”处理，前端会根据 401 尝试刷新 token
      throw new BusinessException(
        BusinessCode.TOKEN_EXPIRED,
        '登录状态已失效，请重新登录',
        HttpStatus.UNAUTHORIZED
      );
    }

    if (payload.type !== 'access' || !payload.sub || !payload.sid) {
      throw BusinessException.unauthorized('无效的访问令牌');
    }

    // 会话值为 sid:currentRefreshJti；access 只比对 sid，刷新轮换不会使同会话 access 提前失效
    const sessionValue = await this.redisService.get(CacheKey.session(payload.sub));
    const sessionId = sessionValue?.split(':', 1)[0];
    if (!sessionId || sessionId !== payload.sid) {
      throw BusinessException.unauthorized('登录状态已失效，请重新登录');
    }

    // 供 PermissionGuard 与 @CurrentUser() 使用
    request.user = {
      userId: payload.sub,
      username: payload.username,
      sessionId: payload.sid
    };
    return true;
  }

  private extractToken(request: Request): string | undefined {
    const authorization = request.headers.authorization;
    if (!authorization) return undefined;
    const [type, token] = authorization.split(' ');
    return type?.toLowerCase() === 'bearer' ? token : undefined;
  }
}
