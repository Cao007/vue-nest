import { Log, Perms } from '@/common/decorators/auth.decorators';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateMenuDto, UpdateMenuDto } from './dto/menu.dto';
import { MenuService } from './menu.service';

/** 菜单管理接口：维护目录/页面/按钮资源；/tree 同时供角色授权页使用 */
@ApiTags('系统-菜单管理')
@ApiBearerAuth()
@Controller('system/menus')
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Get()
  @Perms('system:menu:list')
  @ApiOperation({ summary: '获取全部菜单（扁平列表）' })
  list() {
    return this.menuService.list();
  }

  @Get('tree')
  @Perms('system:menu:list', 'system:role:list')
  @ApiOperation({ summary: '获取菜单树（菜单管理、角色授权共用）' })
  tree() {
    return this.menuService.tree();
  }

  @Post()
  @Perms('system:menu:create')
  @Log('菜单管理', '新增菜单')
  @ApiOperation({ summary: '新增菜单' })
  create(@Body() dto: CreateMenuDto) {
    return this.menuService.create(dto);
  }

  @Put(':id')
  @Perms('system:menu:update')
  @Log('菜单管理', '修改菜单')
  @ApiOperation({ summary: '修改菜单' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMenuDto) {
    return this.menuService.update(id, dto);
  }

  @Delete(':id')
  @Perms('system:menu:delete')
  @Log('菜单管理', '删除菜单')
  @ApiOperation({ summary: '删除菜单' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.menuService.remove(id);
  }
}
