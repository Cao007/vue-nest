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
    const saved = await this.dataSource.transaction(async (manager) => {
      const menuRepository = manager.getRepository(SysMenu);
      // 锁定全部菜单行，串行化更新，避免并发调整父级时分别通过环检测后形成环
      const all = await menuRepository
        .createQueryBuilder('menu')
        .setLock('pessimistic_write')
        .orderBy('menu.id', 'ASC')
        .getMany();
      const menu = all.find((item) => item.id === id);
      if (!menu) throw BusinessException.notFound('菜单不存在');

      const nextType = dto.type ?? menu.type;
      const typeChanged = nextType !== menu.type;
      const merged = { ...menu, ...dto };
      if (typeChanged) {
        if (nextType === 'button') {
          if (all.some((item) => item.parentId === id)) {
            throw BusinessException.business('带有子级的目录或页面不能改为按钮');
          }
          merged.path = '';
          merged.component = '';
          merged.redirect = '';
        } else {
          // 非按钮不保留按钮权限码；显式提交的权限码仍按入参保存
          merged.permission = dto.permission ?? '';
          if (nextType === 'dir') merged.component = '';
          if (nextType === 'menu') merged.redirect = '';
        }
      }

      // 用清理后的合并数据校验必填项，避免沿用新类型不再可见的旧字段
      this.validateFields(nextType, merged);

      // 0 是虚拟根；仅非 0 父级需要检查存在性、类型与祖先链
      if (dto.parentId) {
        if (dto.parentId === id) throw BusinessException.business('父级菜单不能是自己');
        await this.assertParentExists(dto.parentId, all);
        this.assertNoCycle(id, dto.parentId, all);
      }

      Object.assign(menu, merged);
      return menuRepository.save(menu);
    });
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

  private async assertParentExists(parentId: number, all?: SysMenu[]): Promise<void> {
    const parent = all
      ? all.find((item) => item.id === parentId)
      : await this.menuRepository.findOne({ where: { id: parentId } });
    if (!parent) throw BusinessException.badRequest('父级菜单不存在');
    if (parent.type === 'button') throw BusinessException.badRequest('按钮不能作为父级菜单');
  }

  /** 从新父节点向上回溯祖先链，防止把父级改成自己的子孙节点形成环 */
  private assertNoCycle(id: number, parentId: number, all: SysMenu[]): void {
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
