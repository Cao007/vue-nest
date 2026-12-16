/** 健康检查模块：暴露无需登录的 GET /health 探针。 */
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

@Module({
  controllers: [HealthController]
})
export class HealthModule {}
