import { BaseEntity } from '@/common/entities/base.entity';
import { SysRole } from '@/modules/role/entities/role.entity';
import { Column, Entity, JoinTable, ManyToMany } from 'typeorm';

/**
 * 系统用户。
 * 约定：status=1 启用、0 禁用（禁用用户无法登录，refresh 也会被拒绝）；密码只存 scrypt 散列。
 */
@Entity('sys_user')
export class SysUser extends BaseEntity {
  @Column({ length: 32, unique: true, comment: '登录账号' })
  username: string;

  @Column({ length: 200, comment: '密码散列（scrypt）' })
  password: string;

  @Column({ length: 32, default: '', comment: '昵称' })
  nickname: string;

  @Column({ length: 64, default: '', comment: '邮箱' })
  email: string;

  @Column({ length: 20, default: '', comment: '手机号' })
  phone: string;

  @Column({ length: 255, default: '', comment: '头像地址' })
  avatar: string;

  @Column({ type: 'tinyint', default: 1, comment: '状态：1 启用 0 禁用' })
  status: number;

  @Column({ name: 'last_login_at', type: 'datetime', nullable: true, comment: '最后登录时间' })
  lastLoginAt: Date | null;

  @Column({ name: 'last_login_ip', length: 64, default: '', comment: '最后登录 IP' })
  lastLoginIp: string;

  @Column({ length: 255, default: '', comment: '备注' })
  remark: string;

  /** 用户拥有的角色；不级联保存，角色变更需显式赋值并 save 用户 */
  @ManyToMany(() => SysRole, (role) => role.users, { cascade: false })
  @JoinTable({
    name: 'sys_user_role',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'role_id', referencedColumnName: 'id' }
  })
  roles: SysRole[];
}
