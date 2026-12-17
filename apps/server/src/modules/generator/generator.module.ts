/** 代码生成模块：提供代码生成引擎的 HTTP 接口，不持久化数据库实体（记录与备份存本地 .codegen 目录）。 */
import { Module } from '@nestjs/common';
import { GeneratorController } from './generator.controller';
import { GeneratorService } from './generator.service';

@Module({
  controllers: [GeneratorController],
  providers: [GeneratorService]
})
export class GeneratorModule {}
