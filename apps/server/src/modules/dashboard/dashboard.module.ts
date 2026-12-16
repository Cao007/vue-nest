import { SysJob } from '@/modules/job/entities/job.entity';
import { SysLoginLog } from '@/modules/log/entities/login-log.entity';
import { SysOperationLog } from '@/modules/log/entities/operation-log.entity';
import { SysMenu } from '@/modules/menu/entities/menu.entity';
import { SysRole } from '@/modules/role/entities/role.entity';
import { SysUser } from '@/modules/user/entities/user.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([SysUser, SysRole, SysMenu, SysJob, SysLoginLog, SysOperationLog])],
  controllers: [DashboardController],
  providers: [DashboardService]
})
export class DashboardModule {}
