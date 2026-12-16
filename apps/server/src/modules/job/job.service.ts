import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Queue } from 'bullmq';
import { CronJob } from 'cron';
import { Repository } from 'typeorm';
import { CreateJobDto, QueryJobDto, UpdateJobDto } from './dto/job.dto';
import { SysJob } from './entities/job.entity';
import { JOB_QUEUE, JobRunPayload } from './job.constants';
import { JobHandlerRegistry } from './job-handler.registry';

const CRON_JOB_PREFIX = 'sys-job:';

/**
 * 定时任务服务：
 * - 启动时把启用任务注册为 CronJob；
 * - 触发时只负责入队，由 JobProcessor 统一执行，天然支持多实例。
 */
@Injectable()
export class JobService implements OnApplicationBootstrap {
  private readonly logger = new Logger(JobService.name);

  constructor(
    @InjectRepository(SysJob) private readonly jobRepository: Repository<SysJob>,
    @InjectQueue(JOB_QUEUE) private readonly queue: Queue<JobRunPayload>,
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly handlerRegistry: JobHandlerRegistry
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.syncSchedules();
  }

  async list(query: QueryJobDto) {
    const builder = this.jobRepository
      .createQueryBuilder('job')
      .orderBy('job.id', 'DESC')
      .skip(query.skip)
      .take(query.take);

    if (query.keyword) {
      builder.andWhere('(job.name LIKE :keyword OR job.handler LIKE :keyword)', {
        keyword: `%${query.keyword}%`
      });
    }
    if (query.status !== undefined) {
      builder.andWhere('job.status = :status', { status: query.status });
    }

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }

  handlers(): string[] {
    return this.handlerRegistry.list();
  }

  async create(dto: CreateJobDto) {
    this.assertCron(dto.cron);
    if (!this.handlerRegistry.list().includes(dto.handler)) {
      throw BusinessException.badRequest(`未注册的任务处理器：${dto.handler}`);
    }

    const job = await this.jobRepository.save(this.jobRepository.create(dto));
    if (job.status === 1) this.register(job);
    return job;
  }

  async update(id: number, dto: UpdateJobDto) {
    const job = await this.jobRepository.findOne({ where: { id } });
    if (!job) throw BusinessException.notFound('任务不存在');

    if (dto.cron) this.assertCron(dto.cron);
    if (dto.handler && !this.handlerRegistry.list().includes(dto.handler)) {
      throw BusinessException.badRequest(`未注册的任务处理器：${dto.handler}`);
    }

    Object.assign(job, dto);
    const saved = await this.jobRepository.save(job);

    this.unregister(saved.id);
    if (saved.status === 1) this.register(saved);
    return saved;
  }

  async remove(id: number) {
    const job = await this.jobRepository.findOne({ where: { id } });
    if (!job) throw BusinessException.notFound('任务不存在');

    this.unregister(id);
    await this.jobRepository.remove(job);
    return { success: true };
  }

  async changeStatus(id: number, status: number) {
    const job = await this.jobRepository.findOne({ where: { id } });
    if (!job) throw BusinessException.notFound('任务不存在');

    job.status = status;
    await this.jobRepository.save(job);

    this.unregister(id);
    if (status === 1) this.register(job);
    return { success: true };
  }

  /** 手动触发：入队后立即由 worker 消费 */
  async run(id: number) {
    const job = await this.jobRepository.findOne({ where: { id } });
    if (!job) throw BusinessException.notFound('任务不存在');

    await this.enqueue(id);
    return { queued: true };
  }

  private async syncSchedules(): Promise<void> {
    for (const name of this.schedulerRegistry.getCronJobs().keys()) {
      if (!name.startsWith(CRON_JOB_PREFIX)) continue;
      this.schedulerRegistry.getCronJob(name).stop();
      this.schedulerRegistry.deleteCronJob(name);
    }

    const jobs = await this.jobRepository.find({ where: { status: 1 } });
    jobs.forEach((job) => this.register(job));
    this.logger.log(`已注册 ${jobs.length} 个定时任务`);
  }

  private register(job: SysJob): void {
    this.unregister(job.id);
    try {
      const cronJob = new CronJob(job.cron, () => {
        this.enqueue(job.id).catch((error: Error) => {
          this.logger.error(`任务 ${job.name} 入队失败：${error.message}`);
        });
      });
      this.schedulerRegistry.addCronJob(`${CRON_JOB_PREFIX}${job.id}`, cronJob);
      cronJob.start();
    } catch (error) {
      this.logger.warn(`任务 ${job.name} 注册失败：${(error as Error).message}`);
    }
  }

  private unregister(id: number): void {
    const name = `${CRON_JOB_PREFIX}${id}`;
    if (!this.schedulerRegistry.getCronJobs().has(name)) return;
    this.schedulerRegistry.getCronJob(name).stop();
    this.schedulerRegistry.deleteCronJob(name);
  }

  private async enqueue(id: number): Promise<void> {
    await this.queue.add('run', { jobId: id }, { removeOnComplete: true, removeOnFail: 100 });
  }

  private assertCron(expression: string): void {
    try {
      // 仅做语法校验，不启动
      new CronJob(expression, () => undefined);
    } catch {
      throw BusinessException.badRequest('Cron 表达式不合法，示例：0 0 2 * * *');
    }
  }
}
