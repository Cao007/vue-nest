import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DictController } from './dict.controller';
import { DictService } from './dict.service';
import { SysDictItem } from './entities/dict-item.entity';
import { SysDictType } from './entities/dict-type.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SysDictType, SysDictItem])],
  controllers: [DictController],
  providers: [DictService],
  exports: [DictService]
})
export class DictModule {}
