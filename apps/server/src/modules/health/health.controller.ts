/** 健康检查接口层：无鉴权探针，检查 MySQL 与 Redis 连通性并返回服务状态。 */
import { Public } from '@/common/decorators/auth.decorators';
import { RedisService } from '@/redis/redis.service';
import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';

/** 健康检查：供容器探针 / 网关负载均衡使用，无需登录 */
@ApiTags('健康检查')
@Controller('health')
export class HealthController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService
  ) {}

  /** 探针：MySQL/Redis 分别探测，任一不可用返回 degraded（HTTP 状态仍为 200） */
  @Public()
  @Get()
  @ApiOperation({ summary: '服务健康状态' })
  async check() {
    let database = 'down';
    let redis = 'down';

    try {
      await this.dataSource.query('SELECT 1');
      database = 'up';
    } catch {
      database = 'down';
    }

    try {
      redis = (await this.redisService.ping()) ? 'up' : 'down';
    } catch {
      redis = 'down';
    }

    return {
      status: database === 'up' && redis === 'up' ? 'ok' : 'degraded',
      database,
      redis,
      env: this.configService.get<string>('app.env'),
      uptime: Math.round(process.uptime()),
      time: new Date().toISOString()
    };
  }
}
