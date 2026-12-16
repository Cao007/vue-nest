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

  async process(job: Job<JobRunPayload>): Promise<void> {
    const record = await this.jobRepository.findOne({ where: { id: job.data.jobId } });
    if (!record) {
      this.logger.warn(`任务 ${job.data.jobId} 不存在，跳过执行`);
      return;
    }

    let params: Record<string, unknown> = {};
    if (record.params) {
      try {
        params = JSON.parse(record.params) as Record<string, unknown>;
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
