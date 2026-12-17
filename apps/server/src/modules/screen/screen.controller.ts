/** 数据大屏管理端接口：分页查询、详情、增删改与分享设置；仅登录且具备对应权限码可访问。 */
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateScreenDto, QueryScreenDto, UpdateScreenDto, UpdateScreenShareDto } from './dto/screen.dto';
import { ScreenService } from './screen.service';

@ApiTags('系统-数据大屏')
@ApiBearerAuth()
@Controller('system/screens')
export class ScreenController {
  constructor(private readonly screenService: ScreenService) {}

  @Get()
  @Perms('system:screen:list')
  @ApiOperation({ summary: '分页查询数据大屏' })
  list(@Query() query: QueryScreenDto) {
    return this.screenService.list(query);
  }

  @Get(':id')
  @Perms('system:screen:list', 'system:screen:update')
  @ApiOperation({ summary: '获取数据大屏详情（含画布配置）' })
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.screenService.detail(id);
  }

  @Post()
  @Perms('system:screen:create')
  @Log('数据大屏', '新增大屏')
  @ApiOperation({ summary: '新增数据大屏' })
  create(@Body() dto: CreateScreenDto) {
    return this.screenService.create(dto);
  }

  @Put(':id')
  @Perms('system:screen:update')
  @Log('数据大屏', '修改大屏')
  @ApiOperation({ summary: '修改数据大屏（名称/备注/画布配置）' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateScreenDto) {
    return this.screenService.update(id, dto);
  }

  @Put(':id/share')
  @Perms('system:screen:share')
  @Log('数据大屏', '设置分享')
  @ApiOperation({ summary: '开启/关闭/重置公开分享链接' })
  updateShare(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateScreenShareDto) {
    return this.screenService.updateShare(id, dto);
  }

  @Delete(':id')
  @Perms('system:screen:delete')
  @Log('数据大屏', '删除大屏')
  @ApiOperation({ summary: '删除数据大屏' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.screenService.remove(id);
  }
}
