/** 数据字典 DTO：字典类型/字典项的校验规则，status 统一为 1 启用 / 0 禁用。 */
import { PageQueryDto } from '@/common/dto/page.dto';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class QueryDictTypeDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '名称/编码模糊搜索' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: '状态：1 启用 0 禁用' })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  status?: number;
}

export class CreateDictTypeDto {
  @ApiProperty({ description: '字典名称', example: '用户状态' })
  @IsString()
  @IsNotEmpty({ message: '请输入字典名称' })
  @MaxLength(64)
  name: string;

  @ApiProperty({ description: '字典编码，仅支持小写下划线', example: 'user_status' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,63}$/, { message: '字典编码需以小写字母开头，仅包含小写字母、数字、下划线' })
  code: string;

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

export class UpdateDictTypeDto extends PartialType(CreateDictTypeDto) {}

/** 字典项导出 / 导入共用的目标字典类型参数 */
export class DictItemTypeDto {
  @ApiProperty({ description: '所属字典类型 ID' })
  @Type(() => Number)
  @IsInt({ message: '字典类型 ID 必须为整数' })
  typeId: number;
}

export class CreateDictItemDto {
  @ApiProperty({ description: '所属字典类型 ID' })
  @Type(() => Number)
  @IsInt()
  typeId: number;

  @ApiProperty({ description: '展示文本' })
  @IsString()
  @IsNotEmpty({ message: '请输入展示文本' })
  @MaxLength(64)
  label: string;

  @ApiProperty({ description: '存储值' })
  @IsString()
  @IsNotEmpty({ message: '请输入存储值' })
  @MaxLength(64)
  value: string;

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

  @ApiPropertyOptional({ description: '标签颜色：success/warning/danger/info/primary' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  tagType?: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  remark?: string;
}

export class UpdateDictItemDto extends PartialType(CreateDictItemDto) {}
