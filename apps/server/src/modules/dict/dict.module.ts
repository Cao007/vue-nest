/** 数据字典模块：注册字典类型/字典项仓储并导出 DictService。 */
import { ExcelModule } from '@/common/excel/excel.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DictController } from './dict.controller';
import { DictService } from './dict.service';
import { SysDictItem } from './entities/dict-item.entity';
import { SysDictType } from './entities/dict-type.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SysDictType, SysDictItem]), ExcelModule],
  controllers: [DictController],
  providers: [DictService],
  exports: [DictService]
})
export class DictModule {}
