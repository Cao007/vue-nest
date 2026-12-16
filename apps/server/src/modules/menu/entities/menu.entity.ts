import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity, Index } from 'typeorm';

export type MenuType = 'dir' | 'menu' | 'button';

/**
 * 菜单/权限资源：
 * - dir：目录，仅用于分组，对应前端一级菜单
 * - menu：页面，必须有 path + component
 * - button：按钮级权限点，只提供 permission 编码
 * 约定：status=1 启用（禁用后不参与权限与菜单计算），visible=1 显示在侧边栏。
 */
@Entity('sys_menu')
export class SysMenu extends BaseEntity {
  @Index()
  @Column({ name: 'parent_id', type: 'int', unsigned: true, default: 0, comment: '父级 ID，0 表示根' })
  parentId: number;

  @Column({ length: 32, comment: '菜单名称' })
  name: string;

  @Column({ length: 16, default: 'menu', comment: '类型：dir/menu/button' })
  type: MenuType;

  @Column({ length: 128, default: '', comment: '路由路径' })
  path: string;

  @Column({ length: 128, default: '', comment: '前端组件路径，如 system/user/index' })
  component: string;

  @Column({ length: 64, default: '', comment: '图标名（Element Plus 图标）' })
  icon: string;

  @Column({ length: 64, default: '', comment: '权限标识，如 system:user:create' })
  permission: string;

  @Column({ type: 'int', default: 0, comment: '排序，越小越靠前' })
  sort: number;

  @Column({ type: 'tinyint', default: 1, comment: '是否在侧边栏显示：1 显示 0 隐藏' })
  visible: number;

  @Column({ name: 'keep_alive', type: 'tinyint', default: 1, comment: '是否缓存页面：1 是 0 否' })
  keepAlive: number;

  @Column({ type: 'tinyint', default: 1, comment: '状态：1 启用 0 禁用' })
  status: number;

  @Column({ length: 128, default: '', comment: '重定向地址' })
  redirect: string;

  @Column({ length: 255, default: '', comment: '备注' })
  remark: string;

  children?: SysMenu[];
}
