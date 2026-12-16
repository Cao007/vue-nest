import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '../types/auth-user.type';

/**
 * 从请求上下文取出当前登录用户（由 JwtAuthGuard 注入）。
 * 不传 field 返回完整 AuthUser，传 field 可直接取 userId / username 等字段。
 */
export const CurrentUser = createParamDecorator(
  (field: keyof AuthUser | undefined, context: ExecutionContext): AuthUser | number | string => {
    const request = context.switchToHttp().getRequest<{ user: AuthUser }>();
    if (!field) return request.user;
    return request.user[field];
  }
);
