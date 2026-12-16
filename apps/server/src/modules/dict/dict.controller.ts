/** 数据字典接口层：字典类型与字典项 CRUD，以及按编码获取启用项（前端缓存用）。 */
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DictService } from './dict.service';
import {
  CreateDictItemDto,
  CreateDictTypeDto,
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

  /** 不挂 @Perms：登录用户即可访问，供前端下拉选项等场景拉取字典数据 */
  @Get('data/:code')
  @ApiOperation({ summary: '按字典编码获取启用项（前端缓存使用）' })
  dataByCode(@Param('code') code: string) {
    return this.dictService.dataByCode(code);
  }
}
