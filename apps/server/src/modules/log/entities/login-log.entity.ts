/** 实体：登录日志表 sys_login_log，username 建索引便于按账号筛选。 */
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity, Index } from 'typeorm';

/** 登录日志：登录成功/失败都记录，用于安全审计 */
@Index('idx_login_log_created_at', ['createdAt'])
@Entity('sys_login_log')
export class SysLoginLog extends BaseEntity {
  @Index()
  @Column({ length: 32, default: '', comment: '登录账号' })
  username: string;

  @Column({ length: 64, default: '', comment: '客户端 IP' })
  ip: string;

  @Column({ name: 'user_agent', length: 500, default: '', comment: 'User-Agent' })
  userAgent: string;

  @Column({ type: 'tinyint', default: 1, comment: '状态：1 成功 0 失败' })
  status: number;

  @Column({ length: 255, default: '', comment: '提示信息' })
  message: string;
}
