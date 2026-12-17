import { BusinessException } from '@/common/exceptions/business.exception';
import { buildTree } from '@/common/utils/tree.util';
import { PermissionService } from '@/modules/permission/permission.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CreateMenuDto, UpdateMenuDto } from './dto/menu.dto';
import { SysMenu } from './entities/menu.entity';

/** 菜单管理：目录 / 页面 / 按钮三级资源，变更后自动失效权限缓存 */
@Injectable()
export class MenuService {
  constructor(
    @InjectRepository(SysMenu) private readonly menuRepository: Repository<SysMenu>,
    private readonly dataSource: DataSource,
    private readonly permissionService: PermissionService
  ) {}

  async list(): Promise<SysMenu[]> {
    return this.menuRepository.find({ order: { sort: 'ASC', id: 'ASC' } });
  }

  /** 构建菜单树（按 sort 升序，0 为根节点），供菜单管理与角色授权共用 */
  async tree(): Promise<SysMenu[]> {
    return buildTree(await this.list());
  }

  async create(dto: CreateMenuDto) {
    this.validateFields(dto.type, dto);
    if (dto.parentId) await this.assertParentExists(dto.parentId);

    const menu = this.menuRepository.create({ ...dto, parentId: dto.parentId ?? 0 });
    const saved = await this.menuRepository.save(menu);
    await this.permissionService.bumpVersion();
    return saved;
  }

  async update(id: number, dto: UpdateMenuDto) {
    const menu = await this.menuRepository.findOne({ where: { id } });
    if (!menu) throw BusinessException.notFound('菜单不存在');

    // 用合并后的完整数据校验必填项，避免修改类型后遗漏 path/component/permission
    const nextType = dto.type ?? menu.type;
    const merged = { ...menu, ...dto };
    this.validateFields(nextType, merged);

    // 调整父级时需校验父节点存在且不会形成环；parentId 为 0 表示顶级节点，跳过父节点校验
    if (dto.parentId !== undefined) {
      if (dto.parentId === id) throw BusinessException.business('父级菜单不能是自己');
      if (dto.parentId !== 0) {
        await this.assertParentExists(dto.parentId);
        await this.assertNoCycle(id, dto.parentId);
      }
    }

    // 改为按钮前必须保证没有子节点，否则子树会悬挂在按钮下
    if (nextType === 'button') {
      const childCount = await this.menuRepository.count({ where: { parentId: id } });
      if (childCount > 0) throw BusinessException.business('存在子级菜单，不能修改为按钮类型');
    }

    Object.assign(menu, dto);
    const saved = await this.menuRepository.save(menu);
    await this.permissionService.bumpVersion();
    return saved;
  }

  async remove(id: number) {
    const menu = await this.menuRepository.findOne({ where: { id } });
    if (!menu) throw BusinessException.notFound('菜单不存在');

    // 删除前置校验：存在子菜单会导致子节点悬挂；存在角色授权会误删权限关联
    const childCount = await this.menuRepository.count({ where: { parentId: id } });
    if (childCount > 0) throw BusinessException.business('请先删除子级菜单');

    const roleCount = await this.countRoleBindings(id);
    if (roleCount > 0) throw BusinessException.business(`该菜单已分配给 ${roleCount} 个角色，请先解除授权`);

    await this.menuRepository.remove(menu);
    await this.permissionService.bumpVersion();
    return { success: true };
  }

  /** 按菜单类型校验必填字段：dir/menu 需 path、menu 需 component、button 需 permission */
  private validateFields(type: string, dto: Partial<SysMenu>): void {
    if (type === 'menu') {
      if (!dto.path) throw BusinessException.badRequest('页面类型菜单必须填写路由路径');
      if (!dto.component) throw BusinessException.badRequest('页面类型菜单必须填写组件路径');
    }
    if (type === 'dir' && !dto.path) {
      throw BusinessException.badRequest('目录类型菜单必须填写路由路径');
    }
    if (type === 'button' && !dto.permission) {
      throw BusinessException.badRequest('按钮类型必须填写权限标识');
    }
  }

  private async assertParentExists(parentId: number): Promise<void> {
    const parent = await this.menuRepository.findOne({ where: { id: parentId } });
    if (!parent) throw BusinessException.badRequest('父级菜单不存在');
    if (parent.type === 'button') throw BusinessException.badRequest('按钮不能作为父级菜单');
  }

  /** 从新父节点向上回溯祖先链，防止把父级改成自己的子孙节点形成环 */
  private async assertNoCycle(id: number, parentId: number): Promise<void> {
    const all = await this.menuRepository.find();
    let cursor = all.find((item) => item.id === parentId);
    const visited = new Set<number>();
    while (cursor) {
      if (cursor.id === id) throw BusinessException.business('父级菜单不能是当前菜单的子级');
      if (visited.has(cursor.id)) break;
      visited.add(cursor.id);
      cursor = all.find((item) => item.id === cursor?.parentId);
    }
  }

  private async countRoleBindings(menuId: number): Promise<number> {
    const rows = await this.dataSource.query<Array<{ count: string }>>(
      'SELECT COUNT(*) AS count FROM sys_role_menu WHERE menu_id = ?',
      [menuId]
    );
    return Number(rows[0]?.count ?? 0);
  }
}
