import { BaseEntity } from '@/common/entities/base.entity';
import { SysMenu } from '@/modules/menu/entities/menu.entity';
import { SysUser } from '@/modules/user/entities/user.entity';
import { Column, Entity, JoinTable, ManyToMany } from 'typeorm';

/**
 * 系统角色，角色编码用于程序判断（如 super_admin 判定超管），名称用于展示。
 * 菜单授权保存在多对多关联表 sys_role_menu。
 */
@Entity('sys_role')
export class SysRole extends BaseEntity {
  @Column({ length: 32, comment: '角色名称' })
  name: string;

  @Column({ length: 64, unique: true, comment: '角色编码' })
  code: string;

  @Column({ type: 'int', default: 0, comment: '排序，越小越靠前' })
  sort: number;

  @Column({ type: 'tinyint', default: 1, comment: '状态：1 启用 0 禁用' })
  status: number;

  @Column({ length: 255, default: '', comment: '备注' })
  remark: string;

  /** 角色可访问的菜单与按钮权限点 */
  @ManyToMany(() => SysMenu)
  @JoinTable({
    name: 'sys_role_menu',
    joinColumn: { name: 'role_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'menu_id', referencedColumnName: 'id' }
  })
  menus: SysMenu[];

  @ManyToMany(() => SysUser, (user) => user.roles)
  users: SysUser[];
}
