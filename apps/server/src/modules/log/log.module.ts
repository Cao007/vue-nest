/** 日志模块：注册日志实体仓储并导出 LogService，供认证流程与操作日志拦截器复用。 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysLoginLog } from './entities/login-log.entity';
import { SysOperationLog } from './entities/operation-log.entity';
import { LogController } from './log.controller';
import { LogService } from './log.service';

/** 日志模块：服务被认证（写登录日志）与全局拦截器复用 */
@Module({
  imports: [TypeOrmModule.forFeature([SysOperationLog, SysLoginLog])],
  controllers: [LogController],
  providers: [LogService],
  exports: [LogService]
})
export class LogModule {}
