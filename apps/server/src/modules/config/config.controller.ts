/** 系统参数配置接口：管理端分页查询与增删改，另提供登录用户即可调用的按键读取接口。 */
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConfigService } from './config.service';
import { CreateConfigDto, QueryConfigDto, UpdateConfigDto } from './dto/config.dto';

@ApiTags('系统-参数配置')
@ApiBearerAuth()
@Controller('system/configs')
export class ConfigController {
  constructor(private readonly configService: ConfigService) {}

  @Get()
  @Perms('system:config:list')
  @ApiOperation({ summary: '分页查询系统参数' })
  list(@Query() query: QueryConfigDto) {
    return this.configService.list(query);
  }

  /** 不挂 @Perms：登录用户即可读取，但仅限站点信息等公开参数键，其余参数需走带权限的分页接口 */
  @Get('value/:key')
  @ApiOperation({ summary: '按 key 获取公开参数值（仅站点信息等公开键）' })
  getValue(@Param('key') key: string) {
    return this.configService.getValue(key);
  }

  @Post()
  @Perms('system:config:create')
  @Log('参数配置', '新增参数')
  @ApiOperation({ summary: '新增参数' })
  create(@Body() dto: CreateConfigDto) {
    return this.configService.create(dto);
  }

  @Put(':id')
  @Perms('system:config:update')
  @Log('参数配置', '修改参数')
  @ApiOperation({ summary: '修改参数' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateConfigDto) {
    return this.configService.update(id, dto);
  }

  @Delete(':id')
  @Perms('system:config:delete')
  @Log('参数配置', '删除参数')
  @ApiOperation({ summary: '删除参数' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.configService.remove(id);
  }
}
