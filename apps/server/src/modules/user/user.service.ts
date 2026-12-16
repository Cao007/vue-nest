import { SUPER_ADMIN_ROLE } from '@admin/shared';
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { CacheKey } from '@/common/utils/cache-key';
import { hashPassword } from '@/common/utils/password.util';
import { PermissionService } from '@/modules/permission/permission.service';
import { SysRole } from '@/modules/role/entities/role.entity';
import { RedisService } from '@/redis/redis.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AssignRolesDto, CreateUserDto, QueryUserDto, UpdateUserDto } from './dto/user.dto';
import { SysUser } from './entities/user.entity';

/** 用户管理：账号 CRUD、重置密码、分配角色 */
@Injectable()
export class UserService {
  constructor(
    @InjectRepository(SysUser) private readonly userRepository: Repository<SysUser>,
    @InjectRepository(SysRole) private readonly roleRepository: Repository<SysRole>,
    private readonly permissionService: PermissionService,
    private readonly redisService: RedisService
  ) {}

  async list(query: QueryUserDto) {
    const builder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'role')
      .orderBy('user.id', 'DESC')
      .skip(query.skip)
      .take(query.take);

    if (query.keyword) {
      builder.andWhere(
        '(user.username LIKE :keyword OR user.nickname LIKE :keyword OR user.phone LIKE :keyword)',
        {
          keyword: `%${query.keyword}%`
        }
      );
    }
    if (query.status !== undefined) {
      builder.andWhere('user.status = :status', { status: query.status });
    }

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(
      list.map((user) => this.toVO(user)),
      total,
      query
    );
  }

  async detail(id: number) {
    const user = await this.userRepository.findOne({ where: { id }, relations: { roles: true } });
    if (!user) throw BusinessException.notFound('用户不存在');
    return this.toVO(user);
  }

  async create(dto: CreateUserDto) {
    const exists = await this.userRepository.exists({ where: { username: dto.username } });
    if (exists) throw BusinessException.conflict(`账号 ${dto.username} 已存在`);

    const { password, ...rest } = dto;
    const user = this.userRepository.create({
      ...rest,
      password: await hashPassword(password),
      roles: []
    });
    await this.userRepository.save(user);
    await this.permissionService.bumpVersion();

    const created = await this.userRepository.findOne({ where: { id: user.id }, relations: { roles: true } });
    return this.toVO(created as SysUser);
  }

  async update(id: number, dto: UpdateUserDto, currentUserId: number) {
    const user = await this.userRepository.findOne({ where: { id }, relations: { roles: true } });
    if (!user) throw BusinessException.notFound('用户不存在');

    if (user.username === 'admin') {
      if (dto.username && dto.username !== user.username) {
        throw BusinessException.business('内置管理员账号不可改名');
      }
      if (dto.status === 0) {
        throw BusinessException.business('内置管理员账号不可禁用');
      }
    }
    if (id === currentUserId && dto.status === 0) {
      throw BusinessException.business('不能禁用当前登录账号');
    }

    if (dto.username && dto.username !== user.username) {
      const exists = await this.userRepository.exists({ where: { username: dto.username } });
      if (exists) throw BusinessException.conflict(`账号 ${dto.username} 已存在`);
    }
    if (dto.status === 0 && this.isActiveSuperAdmin(user)) {
      await this.ensureOtherActiveSuperAdmin(id);
    }

    Object.assign(user, dto);
    await this.userRepository.save(user);
    // 禁用账号后立即清除会话，避免已签发的 accessToken 在有效期内继续访问
    if (dto.status === 0) {
      await this.redisService.del(CacheKey.session(id));
    }
    await this.permissionService.bumpVersion();

    const updated = await this.userRepository.findOne({ where: { id }, relations: { roles: true } });
    return this.toVO(updated as SysUser);
  }

  /**
   * 删除用户：禁止删除自己、内置 admin 与超管账号；
   * 成功后清理其 Redis 会话并刷新权限缓存版本。
   */
  async remove(id: number, currentUserId: number) {
    if (id === currentUserId) throw BusinessException.business('不能删除当前登录账号');

    const user = await this.userRepository.findOne({ where: { id }, relations: { roles: true } });
    if (!user) throw BusinessException.notFound('用户不存在');
    if (user.username === 'admin') throw BusinessException.business('内置管理员账号不可删除');
    if ((user.roles ?? []).some((role) => role.code === SUPER_ADMIN_ROLE)) {
      throw BusinessException.business('超级管理员账号不可删除');
    }

    await this.userRepository.remove(user);
    // 用户角色关联随删除 CASCADE 清理；主动清会话避免已签发 token 继续访问
    await this.redisService.del(CacheKey.session(id));
    await this.permissionService.bumpVersion();
    return { success: true };
  }

  async resetPassword(id: number, password: string, currentUserId: number) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw BusinessException.notFound('用户不存在');
    if (user.username === 'admin' && id !== currentUserId) {
      throw BusinessException.business('其他账号不可重置内置管理员密码');
    }

    await this.userRepository.update(id, { password: await hashPassword(password) });
    // 重置密码后让该用户已登录的会话立即失效
    await this.redisService.del(CacheKey.session(id));
    return { success: true };
  }

  async assignRoles(id: number, dto: AssignRolesDto, _currentUserId: number) {
    const user = await this.userRepository.findOne({ where: { id }, relations: { roles: true } });
    if (!user) throw BusinessException.notFound('用户不存在');

    const roles = await this.resolveRoles(dto.roleIds);
    const retainsActiveSuperAdmin = roles.some((role) => role.code === SUPER_ADMIN_ROLE && role.status === 1);
    if (this.isActiveSuperAdmin(user) && !retainsActiveSuperAdmin) {
      await this.ensureOtherActiveSuperAdmin(id);
    }

    user.roles = roles;
    await this.userRepository.save(user);
    await this.permissionService.bumpVersion();
    return { success: true };
  }

  private isActiveSuperAdmin(user: SysUser): boolean {
    return (
      user.status === 1 &&
      (user.roles ?? []).some((role) => role.code === SUPER_ADMIN_ROLE && role.status === 1)
    );
  }

  private async ensureOtherActiveSuperAdmin(excludedUserId: number): Promise<void> {
    const count = await this.userRepository
      .createQueryBuilder('user')
      .innerJoin('user.roles', 'role', 'role.code = :roleCode AND role.status = 1', {
        roleCode: SUPER_ADMIN_ROLE
      })
      .where('user.status = 1')
      .andWhere('user.id != :excludedUserId', { excludedUserId })
      .getCount();
    if (count === 0) {
      throw BusinessException.business('系统必须保留至少一个启用状态的超级管理员账号');
    }
  }

  /** 按 ID 解析角色实体；数量不一致说明有不存在或重复的 ID，直接拒绝 */
  private async resolveRoles(roleIds?: number[]): Promise<SysRole[]> {
    if (!roleIds || roleIds.length === 0) return [];
    const roles = await this.roleRepository.findBy({ id: In(roleIds) });
    if (roles.length !== roleIds.length) {
      throw BusinessException.badRequest('存在无效的角色 ID');
    }
    return roles;
  }

  /** 输出前剔除密码等敏感字段 */
  private toVO(user: SysUser) {
    const { password: _password, roles, ...rest } = user;
    return {
      ...rest,
      roles: (roles ?? []).map((role) => ({ id: role.id, name: role.name, code: role.code }))
    };
  }
}
