/** 定时任务队列消费者：按 jobId 回查任务定义并执行处理器，回写执行统计。 */
import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Job } from 'bullmq';
import { Repository } from 'typeorm';
import { SysJob } from './entities/job.entity';
import { JOB_QUEUE, JobRunPayload } from './job.constants';
import { JobHandlerRegistry } from './job-handler.registry';

/** 队列消费者：真正执行任务并回写执行统计 */
@Processor(JOB_QUEUE)
export class JobProcessor extends WorkerHost {
  private readonly logger = new Logger(JobProcessor.name);

  constructor(
    @InjectRepository(SysJob) private readonly jobRepository: Repository<SysJob>,
    private readonly handlerRegistry: JobHandlerRegistry
  ) {
    super();
  }

  /**
   * 消费一条队列消息：参数 JSON 解析失败按空参数执行；
   * 仅成功时更新 lastRunAt 与 runCount，失败时抛出异常让 BullMQ 标记任务失败。
   * 未显式配置并发，BullMQ 默认单并发消费同一队列。
   */
  async process(job: Job<JobRunPayload>): Promise<void> {
    const record = await this.jobRepository.findOne({ where: { id: job.data.jobId } });
    if (!record) {
      this.logger.warn(`任务 ${job.data.jobId} 不存在，跳过执行`);
      return;
    }

    let params: Record<string, unknown> = {};
    if (typeof record.params !== 'string') {
      this.logger.warn(`任务 ${record.name} 的参数为空或类型非法，将按空参数执行`);
    } else if (record.params.trim()) {
      try {
        const parsed: unknown = JSON.parse(record.params);
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
          params = parsed as Record<string, unknown>;
        } else {
          this.logger.warn(`任务 ${record.name} 的参数不是非数组的 JSON 对象，将按空参数执行`);
        }
      } catch {
        this.logger.warn(`任务 ${record.name} 的参数不是合法 JSON，将按空参数执行`);
      }
    }

    try {
      const handler = this.handlerRegistry.get(record.handler);
      const result = await handler({ job: record, params });
      this.logger.log(`任务 ${record.name} 执行成功：${result}`);
      await this.jobRepository.update(record.id, { lastRunAt: new Date() });
      await this.jobRepository.increment({ id: record.id }, 'runCount', 1);
    } catch (error) {
      this.logger.error(`任务 ${record.name} 执行失败：${(error as Error).message}`);
      throw error;
    }
  }
}
