/** Excel 通用能力模块：按需导入到业务模块即可注入 ExcelService。 */
import { Module } from '@nestjs/common';
import { ExcelService } from './excel.service';

@Module({
  providers: [ExcelService],
  exports: [ExcelService]
})
export class ExcelModule {}
