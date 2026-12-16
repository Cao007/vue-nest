/** 定时任务模块：注册 BullMQ 队列、任务服务、处理器注册表与队列消费者。 */
import { LogModule } from '@/modules/log/log.module';
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysJob } from './entities/job.entity';
import { JobController } from './job.controller';
import { JobHandlerRegistry } from './job-handler.registry';
import { JobProcessor } from './job.processor';
import { JobService } from './job.service';
import { JOB_QUEUE } from './job.constants';

@Module({
  imports: [TypeOrmModule.forFeature([SysJob]), BullModule.registerQueue({ name: JOB_QUEUE }), LogModule],
  controllers: [JobController],
  providers: [JobService, JobHandlerRegistry, JobProcessor],
  exports: [JobService]
})
export class JobModule {}
