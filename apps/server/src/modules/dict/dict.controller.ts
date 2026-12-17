/** 数据字典接口层：字典类型与字典项 CRUD、字典项导入导出，以及按编码获取启用项（前端缓存用）。 */
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { RawResponse } from '@/common/decorators/raw-response.decorator';
import { sendExcel, XLSX_CONTENT_TYPE } from '@/common/excel/excel.response';
import { EXCEL_MAX_IMPORT_FILE_SIZE } from '@/common/excel/excel.types';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { DictService } from './dict.service';
import {
  CreateDictItemDto,
  CreateDictTypeDto,
  DictItemTypeDto,
  QueryDictTypeDto,
  UpdateDictItemDto,
  UpdateDictTypeDto
} from './dto/dict.dto';

@ApiTags('系统-数据字典')
@ApiBearerAuth()
@Controller('system/dict')
export class DictController {
  constructor(private readonly dictService: DictService) {}

  @Get('types')
  @Perms('system:dict:list')
  @ApiOperation({ summary: '分页查询字典类型' })
  listTypes(@Query() query: QueryDictTypeDto) {
    return this.dictService.listTypes(query);
  }

  @Get('types/all')
  @Perms('system:dict:list')
  @ApiOperation({ summary: '全部启用字典类型' })
  allTypes() {
    return this.dictService.allTypes();
  }

  @Post('types')
  @Perms('system:dict:create')
  @Log('字典管理', '新增字典类型')
  @ApiOperation({ summary: '新增字典类型' })
  createType(@Body() dto: CreateDictTypeDto) {
    return this.dictService.createType(dto);
  }

  @Put('types/:id')
  @Perms('system:dict:update')
  @Log('字典管理', '修改字典类型')
  @ApiOperation({ summary: '修改字典类型' })
  updateType(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDictTypeDto) {
    return this.dictService.updateType(id, dto);
  }

  @Delete('types/:id')
  @Perms('system:dict:delete')
  @Log('字典管理', '删除字典类型')
  @ApiOperation({ summary: '删除字典类型（同时删除其字典项）' })
  removeType(@Param('id', ParseIntPipe) id: number) {
    return this.dictService.removeType(id);
  }

  @Get('items')
  @Perms('system:dict:list')
  @ApiOperation({ summary: '查询某字典类型下的字典项' })
  listItems(@Query('typeId', ParseIntPipe) typeId: number) {
    return this.dictService.listItems(typeId);
  }

  @Post('items')
  @Perms('system:dict:create')
  @Log('字典管理', '新增字典项')
  @ApiOperation({ summary: '新增字典项' })
  createItem(@Body() dto: CreateDictItemDto) {
    return this.dictService.createItem(dto);
  }

  @Put('items/:id')
  @Perms('system:dict:update')
  @Log('字典管理', '修改字典项')
  @ApiOperation({ summary: '修改字典项' })
  updateItem(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDictItemDto) {
    return this.dictService.updateItem(id, dto);
  }

  @Delete('items/:id')
  @Perms('system:dict:delete')
  @Log('字典管理', '删除字典项')
  @ApiOperation({ summary: '删除字典项' })
  removeItem(@Param('id', ParseIntPipe) id: number) {
    return this.dictService.removeItem(id);
  }

  /** 导出当前字典类型下全部字典项；@RawResponse 让统一响应拦截器跳过 JSON 包装 */
  @Post('items/export')
  @Perms('system:dict:export')
  @Log('字典管理', '导出字典项')
  @RawResponse()
  @ApiOperation({ summary: '导出字典项 Excel' })
  @ApiProduces(XLSX_CONTENT_TYPE)
  async exportItems(@Body() dto: DictItemTypeDto, @Res() res: Response): Promise<void> {
    const { filename, buffer } = await this.dictService.exportItems(dto.typeId);
    sendExcel(res, filename, buffer);
  }

  /** 下载字典项导入模板（表头 + 填写说明批注） */
  @Get('items/import/template')
  @Perms('system:dict:import')
  @RawResponse()
  @ApiOperation({ summary: '下载字典项导入模板' })
  @ApiProduces(XLSX_CONTENT_TYPE)
  async downloadItemTemplate(@Res() res: Response): Promise<void> {
    const buffer = await this.dictService.buildItemImportTemplate();
    sendExcel(res, '字典项导入模板.xlsx', buffer);
  }

  /** 导入字典项：全部校验通过才写入，存在错误时返回失败行明细且不落库 */
  @Post('items/import')
  @Perms('system:dict:import')
  @Log('字典管理', '导入字典项')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: EXCEL_MAX_IMPORT_FILE_SIZE, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        typeId: { type: 'number', description: '目标字典类型 ID' }
      },
      required: ['file', 'typeId']
    }
  })
  @ApiOperation({ summary: '导入字典项（校验通过后写入，存在错误时不落库）' })
  importItems(@UploadedFile() file: Express.Multer.File, @Body() dto: DictItemTypeDto) {
    return this.dictService.importItems(dto.typeId, file);
  }

  /** 不挂 @Perms：登录用户即可访问，供前端下拉选项等场景拉取字典数据 */
  @Get('data/:code')
  @ApiOperation({ summary: '按字典编码获取启用项（前端缓存使用）' })
  dataByCode(@Param('code') code: string) {
    return this.dictService.dataByCode(code);
  }
}
