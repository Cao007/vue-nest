import { SUPER_ADMIN_ROLE } from '@admin/shared';
import { BusinessException } from '@/common/exceptions/business.exception';
import { buildTree } from '@/common/utils/tree.util';
import { CacheKey } from '@/common/utils/cache-key';
import { SysMenu } from '@/modules/menu/entities/menu.entity';
import { SysUser } from '@/modules/user/entities/user.entity';
import { RedisService } from '@/redis/redis.service';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

/** 用户访问快照：登录态、权限码、可见菜单一次算出并缓存 */
export interface UserAccess {
  userId: number;
  username: string;
  nickname: string;
  avatar: string;
  roleCodes: string[];
  isSuperAdmin: boolean;
  permissions: string[];
  menus: SysMenu[];
}

export interface AccessSummary {
  roleCodes: string[];
  isSuperAdmin: boolean;
  permissions: string[];
  menus: SysMenu[];
}

/**
 * 权限聚合服务：
 * - 由「用户-角色-菜单」推导权限码与菜单树；
 * - 结果缓存 5 分钟，任何角色/菜单/用户变更都会 bump 版本号使旧缓存失效。
 */
@Injectable()
export class PermissionService {
  private readonly logger = new Logger(PermissionService.name);

  constructor(
    @InjectRepository(SysUser) private readonly userRepository: Repository<SysUser>,
    private readonly redisService: RedisService
  ) {}

  async getUserAccess(userId: number): Promise<UserAccess> {
    const version = await this.redisService.getNumber(CacheKey.permVersion);
    const cacheKey = CacheKey.userAccess(userId, version);
    const cached = await this.redisService.getJson<UserAccess>(cacheKey);
    if (cached) return cached;

    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: { roles: { menus: true } }
    });
    if (!user) throw BusinessException.notFound('用户不存在');

    const roles = (user.roles ?? []).filter((role) => role.status === 1);
    const isSuperAdmin = roles.some((role) => role.code === SUPER_ADMIN_ROLE);
    const permissionSet = new Set<string>();
    const menuMap = new Map<number, SysMenu>();

    const collect = (menus: SysMenu[]): void => {
      menus.forEach((menu) => {
        if (menu.status !== 1) return;
        if (menu.permission) permissionSet.add(menu.permission);
        if (menu.type !== 'button') menuMap.set(menu.id, menu);
      });
    };

    roles.forEach((role) => collect(role.menus ?? []));

    if (isSuperAdmin) {
      const allMenus = await this.userRepository.manager.find(SysMenu, { where: { status: 1 } });
      collect(allMenus);
    }

    const access: UserAccess = {
      userId: user.id,
      username: user.username,
      nickname: user.nickname,
      avatar: user.avatar,
      roleCodes: roles.map((role) => role.code),
      isSuperAdmin,
      permissions: [...permissionSet].sort(),
      menus: buildTree([...menuMap.values()])
    };

    await this.redisService.setJson(cacheKey, access, 300);
    return access;
  }

  /** 角色/菜单/授权关系变化后调用，令所有权限缓存失效 */
  async bumpVersion(): Promise<void> {
    const version = await this.redisService.incr(CacheKey.permVersion);
    this.logger.debug(`权限缓存版本更新为 v${version}`);
  }
}
