/** 仪表盘统计服务：概览计数、登录趋势与最近动态查询，具体统计口径见各方法。 */
import { SysJob } from '@/modules/job/entities/job.entity';
import { SysLoginLog } from '@/modules/log/entities/login-log.entity';
import { SysOperationLog } from '@/modules/log/entities/operation-log.entity';
import { SysMenu } from '@/modules/menu/entities/menu.entity';
import { SysRole } from '@/modules/role/entities/role.entity';
import { SysUser } from '@/modules/user/entities/user.entity';
import { RedisService } from '@/redis/redis.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import dayjs from 'dayjs';
import { MoreThanOrEqual, Repository } from 'typeorm';

/** 仪表盘统计：概览卡片、登录趋势、最近动态 */
@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(SysUser) private readonly userRepository: Repository<SysUser>,
    @InjectRepository(SysRole) private readonly roleRepository: Repository<SysRole>,
    @InjectRepository(SysMenu) private readonly menuRepository: Repository<SysMenu>,
    @InjectRepository(SysJob) private readonly jobRepository: Repository<SysJob>,
    @InjectRepository(SysLoginLog) private readonly loginLogRepository: Repository<SysLoginLog>,
    @InjectRepository(SysOperationLog) private readonly operationLogRepository: Repository<SysOperationLog>,
    private readonly redisService: RedisService
  ) {}

  /** 概览统计：各表总数 + 今日成功登录数 + Redis 在线会话数（扫描 auth:session:*） */
  async overview() {
    const todayStart = dayjs().startOf('day').toDate();
    const [userCount, roleCount, menuCount, jobCount, todayLoginCount, operationCount] = await Promise.all([
      this.userRepository.count(),
      this.roleRepository.count(),
      this.menuRepository.count(),
      this.jobRepository.count(),
      this.loginLogRepository.count({ where: { status: 1, createdAt: MoreThanOrEqual(todayStart) } }),
      this.operationLogRepository.count()
    ]);

    // 在线人数：以 Redis 中存活的登录会话为准
    const sessions = await this.redisService.scanKeys('auth:session:*');

    return {
      userCount,
      roleCount,
      menuCount,
      jobCount,
      todayLoginCount,
      operationCount,
      onlineCount: sessions.length
    };
  }

  /** 最近 N 天登录趋势（按成功登录统计，缺失日期补 0） */
  async loginTrend(days = 7) {
    // 限制统计窗口为 1~30 天，避免异常入参导致查询范围过大
    const safeDays = Math.min(Math.max(days, 1), 30);
    const start = dayjs()
      .subtract(safeDays - 1, 'day')
      .startOf('day');

    const rows = await this.loginLogRepository
      .createQueryBuilder('log')
      // 按 created_at 的日期分组，依赖 MySQL DATE_FORMAT 语法
      .select("DATE_FORMAT(log.created_at, '%Y-%m-%d')", 'date')
      .addSelect('COUNT(*)', 'count')
      .where('log.created_at >= :start', { start: start.toDate() })
      .andWhere('log.status = 1')
      .groupBy('date')
      .orderBy('date', 'ASC')
      .getRawMany<{ date: string; count: string }>();

    const countMap = new Map(rows.map((row) => [row.date, Number(row.count)]));

    return Array.from({ length: safeDays }).map((_, index) => {
      const day = start.add(index, 'day');
      return {
        date: day.format('MM-DD'),
        fullDate: day.format('YYYY-MM-DD'),
        count: countMap.get(day.format('YYYY-MM-DD')) ?? 0
      };
    });
  }

  async recentLogins(limit = 6) {
    return this.loginLogRepository.find({ order: { id: 'DESC' }, take: limit });
  }

  async recentOperations(limit = 6) {
    return this.operationLogRepository.find({ order: { id: 'DESC' }, take: limit });
  }
}
