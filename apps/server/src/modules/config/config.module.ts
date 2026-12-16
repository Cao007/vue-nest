/** 系统参数模块：注册 SysConfig 仓储并导出 ConfigService，供其他模块读取运行时配置。 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigController } from './config.controller';
import { ConfigService } from './config.service';
import { SysConfig } from './entities/config.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SysConfig])],
  controllers: [ConfigController],
  providers: [ConfigService],
  exports: [ConfigService]
})
export class SystemConfigModule {}
