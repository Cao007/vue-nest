import { PageQueryDto } from '@/common/dto/page.dto';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** 菜单管理入参 DTO：新增/编辑菜单资源，字段必填规则由 MenuService.validateFields 按类型校验 */
export type MenuTypeValue = 'dir' | 'menu' | 'button';

export class CreateMenuDto {
  @ApiPropertyOptional({ description: '父级菜单 ID，0 表示根节点', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  parentId?: number;

  @ApiProperty({ description: '菜单名称' })
  @IsString()
  @IsNotEmpty({ message: '请输入菜单名称' })
  @MaxLength(32)
  name: string;

  @ApiProperty({ description: '类型：dir 目录 / menu 页面 / button 按钮', enum: ['dir', 'menu', 'button'] })
  @IsIn(['dir', 'menu', 'button'], { message: 'type 只能为 dir、menu、button' })
  type: MenuTypeValue;

  @ApiPropertyOptional({ description: '路由路径，目录与页面必填', example: '/system/user' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  path?: string;

  @ApiPropertyOptional({ description: '前端组件路径，页面必填', example: 'system/user/index' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  component?: string;

  @ApiPropertyOptional({ description: 'Element Plus 图标名', example: 'User' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  icon?: string;

  @ApiPropertyOptional({ description: '权限标识，按钮必填', example: 'system:user:create' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  permission?: string;

  @ApiPropertyOptional({ description: '排序，越小越靠前', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sort?: number;

  @ApiPropertyOptional({ description: '是否显示在侧边栏：1 显示 0 隐藏', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  visible?: number;

  @ApiPropertyOptional({ description: '是否缓存页面：1 是 0 否', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  keepAlive?: number;

  @ApiPropertyOptional({ description: '状态：1 启用 0 禁用', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  status?: number;

  @ApiPropertyOptional({ description: '重定向地址' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  redirect?: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  remark?: string;
}

export class UpdateMenuDto extends PartialType(CreateMenuDto) {}

export class QueryMenuDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '菜单名称模糊搜索' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: '类型过滤' })
  @IsOptional()
  @IsIn(['dir', 'menu', 'button'])
  type?: MenuTypeValue;

  @ApiPropertyOptional({ description: '状态过滤' })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  status?: number;
}
