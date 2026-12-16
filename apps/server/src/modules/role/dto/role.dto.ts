import { PageQueryDto } from '@/common/dto/page.dto';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength
} from 'class-validator';

/** 角色管理入参 DTO：列表查询、新增/编辑、菜单授权 */
export class QueryRoleDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '角色名称/编码模糊搜索' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: '状态：1 启用 0 禁用' })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  status?: number;
}

export class CreateRoleDto {
  @ApiProperty({ description: '角色名称' })
  @IsString()
  @IsNotEmpty({ message: '请输入角色名称' })
  @MaxLength(32)
  name: string;

  @ApiProperty({ description: '角色编码，仅支持小写字母、数字、下划线', example: 'system_admin' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,63}$/, { message: '角色编码需以小写字母开头，仅包含小写字母、数字、下划线' })
  code: string;

  @ApiPropertyOptional({ description: '排序，越小越靠前', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sort?: number;

  @ApiPropertyOptional({ description: '状态：1 启用 0 禁用', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  status?: number;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  remark?: string;
}

export class UpdateRoleDto extends PartialType(CreateRoleDto) {}

export class AssignMenusDto {
  @ApiProperty({ description: '菜单 ID 列表', type: [Number] })
  @IsArray()
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  menuIds: number[];
}
