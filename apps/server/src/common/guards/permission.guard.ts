import { BusinessCode } from '@admin/shared';
import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMS_KEY } from '../constants/metadata';
import { BusinessException } from '../exceptions/business.exception';
import type { AuthUser } from '../types/auth-user.type';
import { PermissionService } from '@/modules/permission/permission.service';

/**
 * 全局权限守卫：检查 @Perms() 声明的权限码。
 * 权限集合来自 PermissionService（DB + Redis 缓存），超管直接放行。
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionService: PermissionService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(PERMS_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    // 未标注 @Perms() 的接口只要求登录，不校验具体权限点
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    const user = request.user;
    // JwtAuthGuard 必须先于本守卫执行，正常情况下 user 已存在
    if (!user) throw BusinessException.unauthorized();

    const access = await this.permissionService.getUserAccess(user.userId);
    if (access.isSuperAdmin) return true;

    const owned = new Set(access.permissions);
    // 声明多个权限码时，拥有任意一个即可访问
    const granted = required.some((permission) => owned.has(permission));
    if (!granted) {
      throw new BusinessException(
        BusinessCode.FORBIDDEN,
        `缺少权限：${required.join(' 或 ')}`,
        HttpStatus.FORBIDDEN
      );
    }
    return true;
  }
}
