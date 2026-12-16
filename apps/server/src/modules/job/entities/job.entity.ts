/** 实体：定时任务定义表 sys_job，cron 为 6 段表达式，执行由 BullMQ 队列驱动。 */
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity } from 'typeorm';

/**
 * 定时任务定义：
 * handler 对应 JobHandlerRegistry 中注册的任务实现，cron 为标准 6 段表达式。
 * 任务实际执行走 BullMQ 队列，避免多实例重复执行。
 */
@Entity('sys_job')
export class SysJob extends BaseEntity {
  @Column({ length: 64, comment: '任务名称' })
  name: string;

  @Column({ length: 64, comment: '任务处理器标识' })
  handler: string;

  @Column({ length: 64, default: '0 0 2 * * *', comment: 'Cron 表达式（秒 分 时 日 月 周）' })
  cron: string;

  @Column({ length: 500, default: '', comment: '任务参数（JSON 字符串）' })
  params: string;

  @Column({ type: 'tinyint', default: 1, comment: '状态：1 启用 0 停用' })
  status: number;

  @Column({ length: 255, default: '', comment: '备注' })
  remark: string;

  @Column({ name: 'last_run_at', type: 'datetime', nullable: true, comment: '最近执行时间' })
  lastRunAt: Date | null;

  @Column({ name: 'run_count', type: 'int', default: 0, comment: '累计执行次数' })
  runCount: number;
}
