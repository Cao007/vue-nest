import { SUPER_ADMIN_ROLE } from '@admin/shared';
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { escapeLikeKeyword } from '@/common/utils/like.util';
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
        keyword: `%${escapeLikeKeyword(query.keyword)}%`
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

    // super_admin 编码是超管判定依据（PermissionService 按 code 识别），禁止改名或禁用
    if (role.code === SUPER_ADMIN_ROLE) {
      if (dto.code && dto.code !== role.code) {
        throw BusinessException.business('内置超级管理员角色编码不可修改');
      }
      if (dto.status !== undefined && dto.status !== 1) {
        throw BusinessException.business('内置超级管理员角色不可禁用');
      }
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

  /**
   * 覆盖式保存角色的菜单/按钮授权（全量替换关联表），完成后刷新权限缓存版本。
   * 注意：不存在的 menuId 会被静默忽略。
   */
  async assignMenus(id: number, dto: AssignMenusDto, operatorId: number) {
    const role = await this.roleRepository.findOne({ where: { id }, relations: { menus: true } });
    if (!role) throw BusinessException.notFound('角色不存在');

    const menus = dto.menuIds.length > 0 ? await this.menuRepository.findBy({ id: In(dto.menuIds) }) : [];
    await this.assertAssignableMenus(operatorId, menus);

    role.menus = menus;
    await this.roleRepository.save(role);
    await this.permissionService.bumpVersion();
    return { success: true };
  }

  /**
   * 授权范围校验：非超管只能授予自己已拥有的菜单与按钮权限，
   * 防止持有 system:role:assign-menu 的账号给自己所在角色勾选全部菜单实现提权（垂直越权）。
   */
  private async assertAssignableMenus(operatorId: number, menus: SysMenu[]): Promise<void> {
    if (menus.length === 0) return;
    const access = await this.permissionService.getUserAccess(operatorId);
    if (access.isSuperAdmin) return;

    const owned = await this.dataSource.query<Array<{ menu_id: number }>>(
      `SELECT DISTINCT rm.menu_id AS menu_id
         FROM sys_role_menu rm
         INNER JOIN sys_user_role ur ON ur.role_id = rm.role_id
         INNER JOIN sys_role r ON r.id = rm.role_id
        WHERE ur.user_id = ? AND r.status = 1`,
      [operatorId]
    );
    const ownedIds = new Set(owned.map((row) => Number(row.menu_id)));
    const exceeded = menus.filter((menu) => !ownedIds.has(menu.id));
    if (exceeded.length > 0) {
      throw BusinessException.forbidden(
        `不能授予自己不具备的菜单权限：${exceeded.map((menu) => menu.name).join('、')}`
      );
    }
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
