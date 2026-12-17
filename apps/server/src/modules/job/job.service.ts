/** 定时任务服务：负责调度器注册/注销、启停与入队触发。 */
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { escapeLikeKeyword } from '@/common/utils/like.util';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { CronJob } from 'cron';
import { Repository } from 'typeorm';
import { CreateJobDto, QueryJobDto, UpdateJobDto } from './dto/job.dto';
import { SysJob } from './entities/job.entity';
import { JOB_QUEUE, JobRunPayload } from './job.constants';
import { JobHandlerRegistry } from './job-handler.registry';

const JOB_SCHEDULER_PREFIX = 'sys-job-';

/**
 * 定时任务服务：
 * - 使用 BullMQ Job Scheduler 保存 Cron 调度（调度器存 Redis，多实例共享，同一时刻不会重复入队）；
 * - 启动时按数据库启用任务幂等同步调度器；
 * - 触发后只负责入队，由 JobProcessor 统一执行。
 */
@Injectable()
export class JobService implements OnApplicationBootstrap {
  private readonly logger = new Logger(JobService.name);

  constructor(
    @InjectRepository(SysJob) private readonly jobRepository: Repository<SysJob>,
    @InjectQueue(JOB_QUEUE) private readonly queue: Queue<JobRunPayload>,
    private readonly handlerRegistry: JobHandlerRegistry
  ) {}

  /** 应用启动完成后加载数据库中启用状态的任务并注册 */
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
        keyword: `%${escapeLikeKeyword(query.keyword)}%`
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

    // 未显式传状态时与实体默认值保持一致，确保新建后能立即注册调度器
    const job = await this.jobRepository.save(this.jobRepository.create({ ...dto, status: dto.status ?? 1 }));
    if (job.status === 1) await this.schedule(job);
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

    if (saved.status === 1) await this.schedule(saved);
    else await this.unschedule(saved.id);
    return saved;
  }

  async remove(id: number) {
    const job = await this.jobRepository.findOne({ where: { id } });
    if (!job) throw BusinessException.notFound('任务不存在');

    await this.unschedule(id);
    await this.jobRepository.remove(job);
    return { success: true };
  }

  async changeStatus(id: number, status: number) {
    const job = await this.jobRepository.findOne({ where: { id } });
    if (!job) throw BusinessException.notFound('任务不存在');

    job.status = status;
    await this.jobRepository.save(job);

    if (status === 1) await this.schedule(job);
    else await this.unschedule(id);
    return { success: true };
  }

  /** 手动触发：入队后立即由 worker 消费 */
  async run(id: number) {
    const job = await this.jobRepository.findOne({ where: { id } });
    if (!job) throw BusinessException.notFound('任务不存在');

    await this.enqueue(id);
    return { queued: true };
  }

  /** 按数据库启用任务幂等同步调度器，并清理已停用或已删除任务的残留调度器 */
  private async syncSchedules(): Promise<void> {
    const jobs = await this.jobRepository.find({ where: { status: 1 } });
    const enabledIds = new Set(jobs.map((job) => job.id));

    const schedulers = await this.queue.getJobSchedulers();
    for (const scheduler of schedulers) {
      if (!scheduler.key.startsWith(JOB_SCHEDULER_PREFIX)) continue;
      const jobId = Number(scheduler.key.slice(JOB_SCHEDULER_PREFIX.length));
      if (enabledIds.has(jobId)) continue;

      // 多实例滚动重启时，快照里可能还没有其他实例刚创建的任务；
      // 因此移除前再查一次数据库，只清理确实已停用或已删除的调度器，避免误删他人刚注册的调度
      const current = await this.jobRepository.findOne({ where: { id: jobId } });
      if (!current || current.status !== 1) {
        await this.queue.removeJobScheduler(scheduler.key);
      }
    }

    await Promise.all(jobs.map((job) => this.schedule(job)));
    this.logger.log(`已同步 ${jobs.length} 个定时任务调度器`);
  }

  /** 注册或更新任务调度器：同一 id 重复 upsert 是幂等的，多实例启动不会产生重复调度 */
  private async schedule(job: SysJob): Promise<void> {
    try {
      await this.queue.upsertJobScheduler(
        `${JOB_SCHEDULER_PREFIX}${job.id}`,
        { pattern: job.cron },
        {
          name: 'run',
          data: { jobId: job.id },
          opts: { removeOnComplete: true, removeOnFail: 100 }
        }
      );
    } catch (error) {
      this.logger.warn(`任务 ${job.name} 调度注册失败：${(error as Error).message}`);
    }
  }

  private async unschedule(id: number): Promise<void> {
    await this.queue.removeJobScheduler(`${JOB_SCHEDULER_PREFIX}${id}`);
  }

  /** 入队：执行成功后立即移除记录，失败记录保留最近 100 条便于排查 */
  private async enqueue(id: number): Promise<void> {
    await this.queue.add('run', { jobId: id }, { removeOnComplete: true, removeOnFail: 100 });
  }

  /** 通过构造 CronJob 校验 6 段表达式语法（秒 分 时 日 月 周），非法统一转 400 */
  private assertCron(expression: string): void {
    try {
      // 仅做语法校验，不启动
      new CronJob(expression, () => undefined);
    } catch {
      throw BusinessException.badRequest('Cron 表达式不合法，示例：0 0 2 * * *');
    }
  }
}
