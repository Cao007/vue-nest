import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AssignRolesDto, CreateUserDto, QueryUserDto, ResetPasswordDto, UpdateUserDto } from './dto/user.dto';
import { UserService } from './user.service';

/** 用户管理接口：分页/详情/增删改、重置密码、分配角色，均通过 @Perms 声明权限码 */
@ApiTags('系统-用户管理')
@ApiBearerAuth()
@Controller('system/users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @Perms('system:user:list')
  @ApiOperation({ summary: '分页查询用户列表' })
  list(@Query() query: QueryUserDto) {
    return this.userService.list(query);
  }

  @Get(':id')
  @Perms('system:user:list')
  @ApiOperation({ summary: '查询用户详情' })
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.userService.detail(id);
  }

  @Post()
  @Perms('system:user:create')
  @Log('用户管理', '新增用户')
  @ApiOperation({ summary: '新增用户' })
  create(@Body() dto: CreateUserDto, @CurrentUser('userId') userId: number) {
    return this.userService.create(dto, userId);
  }

  @Put(':id')
  @Perms('system:user:update')
  @Log('用户管理', '修改用户')
  @ApiOperation({ summary: '修改用户' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUser('userId') userId: number
  ) {
    return this.userService.update(id, dto, userId);
  }

  @Delete(':id')
  @Perms('system:user:delete')
  @Log('用户管理', '删除用户')
  @ApiOperation({ summary: '删除用户' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser('userId') userId: number) {
    return this.userService.remove(id, userId);
  }

  @Put(':id/password')
  @Perms('system:user:reset-password')
  @Log('用户管理', '重置密码')
  @ApiOperation({ summary: '重置用户密码' })
  resetPassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResetPasswordDto,
    @CurrentUser('userId') userId: number
  ) {
    return this.userService.resetPassword(id, dto.password, userId);
  }

  @Put(':id/roles')
  @Perms('system:user:assign-role')
  @Log('用户管理', '分配角色')
  @ApiOperation({ summary: '分配用户角色' })
  assignRoles(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignRolesDto,
    @CurrentUser('userId') userId: number
  ) {
    return this.userService.assignRoles(id, dto, userId);
  }
}
