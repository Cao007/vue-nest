import { SUPER_ADMIN_ROLE } from '@admin/shared';
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { SysMenu } from '@/modules/menu/entities/menu.entity';
import { PermissionService } from '@/modules/permission/permission.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { AssignMenusDto, CreateRoleDto, QueryRoleDto, UpdateRoleDto } from './dto/role.dto';
import { SysRole } from './entities/role.entity';

/** 角色管理：角色 CRUD + 菜单授权 */
@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(SysRole) private readonly roleRepository: Repository<SysRole>,
    @InjectRepository(SysMenu) private readonly menuRepository: Repository<SysMenu>,
    private readonly dataSource: DataSource,
    private readonly permissionService: PermissionService
  ) {}

  async list(query: QueryRoleDto) {
    const builder = this.roleRepository
      .createQueryBuilder('role')
      .orderBy('role.sort', 'ASC')
      .addOrderBy('role.id', 'ASC')
      .skip(query.skip)
      .take(query.take);

    if (query.keyword) {
      builder.andWhere('(role.name LIKE :keyword OR role.code LIKE :keyword)', {
        keyword: `%${query.keyword}%`
      });
    }
    if (query.status !== undefined) {
      builder.andWhere('role.status = :status', { status: query.status });
    }

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }

  /** 下拉选项：仅启用角色 */
  async all() {
    return this.roleRepository.find({
      where: { status: 1 },
      order: { sort: 'ASC', id: 'ASC' }
    });
  }

  async create(dto: CreateRoleDto) {
    const exists = await this.roleRepository.exists({ where: { code: dto.code } });
    if (exists) throw BusinessException.conflict(`角色编码 ${dto.code} 已存在`);

    const role = this.roleRepository.create(dto);
    return this.roleRepository.save(role);
  }

  async update(id: number, dto: UpdateRoleDto) {
    const role = await this.roleRepository.findOne({ where: { id } });
    if (!role) throw BusinessException.notFound('角色不存在');

    // super_admin 编码是超管判定依据（PermissionService 按 code 识别），禁止改名
    if (role.code === SUPER_ADMIN_ROLE && dto.code && dto.code !== role.code) {
      throw BusinessException.business('内置超级管理员角色编码不可修改');
    }
    if (role.code === SUPER_ADMIN_ROLE && dto.status === 0) {
      throw BusinessException.business('内置超级管理员角色不可禁用');
    }
    if (dto.code && dto.code !== role.code) {
      const exists = await this.roleRepository.exists({ where: { code: dto.code } });
      if (exists) throw BusinessException.conflict(`角色编码 ${dto.code} 已存在`);
    }

    Object.assign(role, dto);
    await this.roleRepository.save(role);
    await this.permissionService.bumpVersion();
    return role;
  }

  async remove(id: number) {
    const role = await this.roleRepository.findOne({ where: { id } });
    if (!role) throw BusinessException.notFound('角色不存在');
    if (role.code === SUPER_ADMIN_ROLE) {
      throw BusinessException.business('内置超级管理员角色不可删除');
    }

    // 删除前校验是否仍有关联用户（sys_user_role.role_id 外键为 NO ACTION，直接删会报数据库错误）
    const userCount = await this.countUsers(id);
    if (userCount > 0) {
      throw BusinessException.business(`该角色下还有 ${userCount} 个用户，请先解除关联`);
    }

    await this.roleRepository.remove(role);
    await this.permissionService.bumpVersion();
    return { success: true };
  }

  async getMenuIds(id: number): Promise<number[]> {
    const role = await this.roleRepository.findOne({ where: { id }, relations: { menus: true } });
    if (!role) throw BusinessException.notFound('角色不存在');
    return (role.menus ?? []).map((menu) => menu.id);
  }

  /** 覆盖式保存角色的菜单/按钮授权（全量替换关联表），完成后刷新权限缓存版本。 */
  async assignMenus(id: number, dto: AssignMenusDto) {
    const role = await this.roleRepository.findOne({ where: { id }, relations: { menus: true } });
    if (!role) throw BusinessException.notFound('角色不存在');
    if (new Set(dto.menuIds).size !== dto.menuIds.length) {
      throw BusinessException.badRequest('菜单 ID 不可重复');
    }

    const menus = dto.menuIds.length > 0 ? await this.menuRepository.findBy({ id: In(dto.menuIds) }) : [];
    if (menus.length !== dto.menuIds.length) {
      throw BusinessException.badRequest('存在无效的菜单 ID');
    }
    role.menus = menus;
    await this.roleRepository.save(role);
    await this.permissionService.bumpVersion();
    return { success: true };
  }

  /** 直接查关联表统计用户数，避免加载用户实体 */
  private async countUsers(roleId: number): Promise<number> {
    const rows = await this.dataSource.query<Array<{ count: string }>>(
      'SELECT COUNT(*) AS count FROM sys_user_role WHERE role_id = ?',
      [roleId]
    );
    return Number(rows[0]?.count ?? 0);
  }
}
