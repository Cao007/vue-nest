/** 任务处理器注册表：维护 handler 标识到实现函数的映射，内置处理器在 onModuleInit 中集中注册。 */
import { LogService } from '@/modules/log/log.service';
import { PermissionService } from '@/modules/permission/permission.service';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import dayjs from 'dayjs';
import type { SysJob } from './entities/job.entity';

/** 处理器上下文：job 为数据库中的任务定义，params 为任务 params 字段解析后的 JSON 对象 */
export interface JobHandlerContext {
  job: SysJob;
  params: Record<string, unknown>;
}

/** 处理器实现：返回可写入日志的结果文本，抛错视为本次任务执行失败 */
export type JobHandlerFn = (context: JobHandlerContext) => Promise<string>;

/**
 * 任务处理器注册表：
 * 新增定时任务只需在 onModuleInit 中注册一个 handler，
 * 然后在管理端创建任务时选择相同的 handler 标识即可。
 */
@Injectable()
export class JobHandlerRegistry implements OnModuleInit {
  private readonly logger = new Logger(JobHandlerRegistry.name);
  private readonly handlers = new Map<string, JobHandlerFn>();

  constructor(
    private readonly logService: LogService,
    private readonly permissionService: PermissionService
  ) {}

  /** 注册内置处理器；名称需与任务记录的 handler 字段一致 */
  onModuleInit(): void {
    this.register('heartbeat', async () => {
      this.logger.log('心跳任务执行中…');
      return '心跳任务执行完成';
    });

    this.register('clean-operation-log', async ({ params }) => {
      const days = Number(params.days ?? 90);
      const before = dayjs().subtract(days, 'day').toDate();
      const deleted = await this.logService.deleteOperationsBefore(before);
      return `已清理 ${deleted} 条 ${days} 天前的操作日志`;
    });

    this.register('clean-login-log', async ({ params }) => {
      const days = Number(params.days ?? 180);
      const before = dayjs().subtract(days, 'day').toDate();
      const deleted = await this.logService.deleteLoginsBefore(before);
      return `已清理 ${deleted} 条 ${days} 天前的登录日志`;
    });

    this.register('refresh-permission-cache', async () => {
      await this.permissionService.bumpVersion();
      return '权限缓存已刷新';
    });
  }

  register(name: string, handler: JobHandlerFn): void {
    this.handlers.set(name, handler);
  }

  get(name: string): JobHandlerFn {
    const handler = this.handlers.get(name);
    if (!handler) throw new Error(`未注册的任务处理器：${name}`);
    return handler;
  }

  list(): string[] {
    return [...this.handlers.keys()];
  }
}
