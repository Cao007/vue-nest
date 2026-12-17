/** 实体：操作日志表 sys_operation_log，记录脱敏后的请求参数、执行结果与耗时。 */
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity, Index } from 'typeorm';

/** 操作日志：由 OperationLogInterceptor 异步写入，不阻塞业务请求 */
@Index('idx_operation_log_created_at', ['createdAt'])
@Entity('sys_operation_log')
export class SysOperationLog extends BaseEntity {
  @Index()
  @Column({ name: 'user_id', type: 'int', unsigned: true, default: 0, comment: '操作人 ID' })
  userId: number;

  @Column({ length: 32, default: '', comment: '操作人账号' })
  username: string;

  @Column({ length: 64, default: '', comment: '业务模块' })
  module: string;

  @Column({ length: 64, default: '', comment: '操作动作' })
  action: string;

  @Column({ length: 8, default: '', comment: 'HTTP 方法' })
  method: string;

  @Column({ length: 255, default: '', comment: '请求路径' })
  path: string;

  @Column({ length: 64, default: '', comment: '客户端 IP' })
  ip: string;

  @Column({ name: 'user_agent', length: 500, default: '', comment: 'User-Agent' })
  userAgent: string;

  @Column({ type: 'text', nullable: true, comment: '请求参数（已脱敏）' })
  params: string;

  @Column({ type: 'tinyint', default: 1, comment: '状态：1 成功 0 失败' })
  status: number;

  @Column({ name: 'error_msg', length: 1000, default: '', comment: '错误信息' })
  errorMsg: string;

  @Column({ type: 'int', default: 0, comment: '耗时（毫秒）' })
  duration: number;
}
