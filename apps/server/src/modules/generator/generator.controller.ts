/** 代码生成接口：表反查、预览、写入、撤销、记录与 ZIP 下载。 */
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { RawResponse } from '@/common/decorators/raw-response.decorator';
import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApplyCodegenDto, PreviewCodegenDto, QueryCodegenTablesDto } from './dto/generator.dto';
import { GeneratorService } from './generator.service';

@ApiTags('系统-代码生成')
@ApiBearerAuth()
@Controller('system/generator')
export class GeneratorController {
  constructor(private readonly generatorService: GeneratorService) {}

  @Get('meta')
  @Perms('system:generator:list')
  @ApiOperation({ summary: '获取生成器运行环境信息' })
  meta() {
    return this.generatorService.getMeta();
  }

  @Get('tables')
  @Perms('system:generator:list')
  @ApiOperation({ summary: '查询数据库表清单' })
  listTables(@Query() query: QueryCodegenTablesDto) {
    return this.generatorService.listTables(query);
  }

  @Get('menus')
  @Perms('system:generator:preview')
  @ApiOperation({ summary: '查询可作为上级挂载的菜单树' })
  listMenus() {
    return this.generatorService.listMenus();
  }

  @Get('tables/:table/schema')
  @Perms('system:generator:preview')
  @ApiOperation({ summary: '按表结构推断生成 Schema' })
  getTableSchema(@Param('table') table: string) {
    return this.generatorService.getTableSchema(table);
  }

  @Post('preview')
  @Perms('system:generator:preview')
  @ApiOperation({ summary: '预览生成文件与差异（不写入）' })
  preview(@Body() dto: PreviewCodegenDto) {
    return this.generatorService.preview(dto.schema);
  }

  @Post('apply')
  @Perms('system:generator:apply')
  @Log('代码生成', '写入项目')
  @ApiOperation({ summary: '将生成结果写入项目源码（仅开发环境）' })
  apply(@Body() dto: ApplyCodegenDto) {
    return this.generatorService.apply(dto);
  }

  @Post('rollback/:id')
  @Perms('system:generator:rollback')
  @Log('代码生成', '撤销生成')
  @ApiOperation({ summary: '撤销某次生成写入' })
  rollback(@Param('id') id: string) {
    return this.generatorService.rollback(id);
  }

  @Get('records')
  @Perms('system:generator:list')
  @ApiOperation({ summary: '查询生成记录' })
  records() {
    return this.generatorService.records();
  }

  /** 下载生成结果 ZIP；@RawResponse 跳过统一响应包装，直接写出文件流 */
  @Post('download')
  @Perms('system:generator:download')
  @RawResponse()
  @ApiOperation({ summary: '下载生成代码压缩包' })
  @ApiProduces('application/zip')
  async download(@Body() dto: PreviewCodegenDto, @Res() res: Response): Promise<void> {
    const buffer = await this.generatorService.download(dto.schema);
    const filename = `${dto.schema.resourceName}-codegen.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.setHeader('Content-Length', String(buffer.length));
    res.end(buffer);
  }
}
