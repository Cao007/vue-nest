/** 日志服务：日志异步写入（失败仅告警）、分页查询、清空与按时间清理。 */
import { toPageResult } from '@/common/dto/page.dto';
import { escapeLikeKeyword } from '@/common/utils/like.util';
import { LoginLogQueryDto, OperationLogQueryDto } from './dto/log-query.dto';
import { SysLoginLog } from './entities/login-log.entity';
import { SysOperationLog } from './entities/operation-log.entity';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';

export interface LoginLogPayload {
  username: string;
  ip: string;
  userAgent: string;
  status: number;
  message: string;
}

export interface OperationLogPayload {
  userId: number;
  username: string;
  module: string;
  action: string;
  method: string;
  path: string;
  ip: string;
  userAgent: string;
  params: string;
  status: number;
  errorMsg: string;
  duration: number;
}

/**
 * 日志服务：
 * 写入路径全部为「fire and forget」，日志失败不能影响主流程。
 */
@Injectable()
export class LogService {
  private readonly logger = new Logger(LogService.name);

  constructor(
    @InjectRepository(SysOperationLog) private readonly operationRepository: Repository<SysOperationLog>,
    @InjectRepository(SysLoginLog) private readonly loginRepository: Repository<SysLoginLog>
  ) {}

  /** 写入登录日志：捕获异常仅告警，避免日志失败影响登录主流程 */
  async recordLogin(payload: LoginLogPayload): Promise<void> {
    try {
      await this.loginRepository.insert(payload);
    } catch (error) {
      this.logger.warn(`登录日志写入失败：${(error as Error).message}`);
    }
  }

  /** 异步写入操作日志：不等待落库结果，异常仅告警 */
  recordOperation(payload: OperationLogPayload): void {
    this.operationRepository.insert(payload).catch((error: Error) => {
      this.logger.warn(`操作日志写入失败：${error.message}`);
    });
  }

  async listOperations(query: OperationLogQueryDto) {
    const builder = this.operationRepository
      .createQueryBuilder('log')
      .orderBy('log.id', 'DESC')
      .skip(query.skip)
      .take(query.take);

    if (query.username) {
      builder.andWhere('log.username LIKE :username', { username: `%${escapeLikeKeyword(query.username)}%` });
    }
    if (query.path) {
      builder.andWhere('log.path LIKE :path', { path: `%${escapeLikeKeyword(query.path)}%` });
    }
    if (query.status !== undefined && query.status !== null && `${query.status}` !== '') {
      builder.andWhere('log.status = :status', { status: Number(query.status) });
    }
    // 时间范围直接按 created_at 闭区间比较，调用方需传 'YYYY-MM-DD HH:mm:ss' 格式字符串
    if (query.startTime) builder.andWhere('log.created_at >= :startTime', { startTime: query.startTime });
    if (query.endTime) builder.andWhere('log.created_at <= :endTime', { endTime: query.endTime });

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }

  async listLogins(query: LoginLogQueryDto) {
    const builder = this.loginRepository
      .createQueryBuilder('log')
      .orderBy('log.id', 'DESC')
      .skip(query.skip)
      .take(query.take);

    if (query.username) {
      builder.andWhere('log.username LIKE :username', { username: `%${escapeLikeKeyword(query.username)}%` });
    }
    if (query.status !== undefined && query.status !== null && `${query.status}` !== '') {
      builder.andWhere('log.status = :status', { status: Number(query.status) });
    }
    // 时间范围直接按 created_at 闭区间比较，调用方需传 'YYYY-MM-DD HH:mm:ss' 格式字符串
    if (query.startTime) builder.andWhere('log.created_at >= :startTime', { startTime: query.startTime });
    if (query.endTime) builder.andWhere('log.created_at <= :endTime', { endTime: query.endTime });

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }

  async clearOperations(): Promise<{ deleted: number }> {
    const result = await this.operationRepository.createQueryBuilder().delete().execute();
    return { deleted: result.affected ?? 0 };
  }

  async clearLogins(): Promise<{ deleted: number }> {
    const result = await this.loginRepository.createQueryBuilder().delete().execute();
    return { deleted: result.affected ?? 0 };
  }

  /** 供定时任务清理历史日志 */
  async deleteOperationsBefore(date: Date): Promise<number> {
    const result = await this.operationRepository
      .createQueryBuilder()
      .delete()
      .where('created_at < :date', { date })
      .execute();
    return result.affected ?? 0;
  }

  /** 供定时任务清理历史登录日志 */
  async deleteLoginsBefore(date: Date): Promise<number> {
    const result = await this.loginRepository
      .createQueryBuilder()
      .delete()
      .where('created_at < :date', { date })
      .execute();
    return result.affected ?? 0;
  }

  /** 统计今日成功登录次数（按服务器本地时区 0 点起算） */
  async countTodayLogins(): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.loginRepository.count({ where: { status: 1, createdAt: MoreThanOrEqual(today) } });
  }
}
