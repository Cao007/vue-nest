import { Log, Perms } from '@/common/decorators/auth.decorators';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AssignMenusDto, CreateRoleDto, QueryRoleDto, UpdateRoleDto } from './dto/role.dto';
import { RoleService } from './role.service';

/**
 * 角色管理接口：角色 CRUD 与菜单授权。
 * /all 供用户管理分配角色下拉使用，因此同时接受角色列表或用户列表任一权限。
 */
@ApiTags('系统-角色管理')
@ApiBearerAuth()
@Controller('system/roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Get()
  @Perms('system:role:list')
  @ApiOperation({ summary: '分页查询角色' })
  list(@Query() query: QueryRoleDto) {
    return this.roleService.list(query);
  }

  @Get('all')
  @Perms('system:role:list', 'system:user:list')
  @ApiOperation({ summary: '获取启用角色下拉列表' })
  all() {
    return this.roleService.all();
  }

  @Post()
  @Perms('system:role:create')
  @Log('角色管理', '新增角色')
  @ApiOperation({ summary: '新增角色' })
  create(@Body() dto: CreateRoleDto) {
    return this.roleService.create(dto);
  }

  @Put(':id')
  @Perms('system:role:update')
  @Log('角色管理', '修改角色')
  @ApiOperation({ summary: '修改角色' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateRoleDto) {
    return this.roleService.update(id, dto);
  }

  @Delete(':id')
  @Perms('system:role:delete')
  @Log('角色管理', '删除角色')
  @ApiOperation({ summary: '删除角色' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.roleService.remove(id);
  }

  @Get(':id/menus')
  @Perms('system:role:assign-menu')
  @ApiOperation({ summary: '获取角色已授权的菜单 ID' })
  getMenuIds(@Param('id', ParseIntPipe) id: number) {
    return this.roleService.getMenuIds(id);
  }

  @Put(':id/menus')
  @Perms('system:role:assign-menu')
  @Log('角色管理', '分配菜单权限')
  @ApiOperation({ summary: '给角色分配菜单权限' })
  assignMenus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignMenusDto,
    @CurrentUser('userId') operatorId: number
  ) {
    return this.roleService.assignMenus(id, dto, operatorId);
  }
}
