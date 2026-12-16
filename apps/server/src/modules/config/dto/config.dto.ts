/** 系统参数 DTO：分页查询条件与参数增改校验（参数键格式由正则约束，与实体列唯一约束配合）。 */
import { PageQueryDto } from '@/common/dto/page.dto';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class QueryConfigDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '名称/键模糊搜索' })
  @IsOptional()
  @IsString()
  keyword?: string;
}

export class CreateConfigDto {
  @ApiProperty({ description: '参数名称', example: '站点名称' })
  @IsString()
  @IsNotEmpty({ message: '请输入参数名称' })
  @MaxLength(64)
  name: string;

  @ApiProperty({ description: '参数键', example: 'site.name' })
  @IsString()
  @Matches(/^[a-zA-Z][a-zA-Z0-9._-]{1,63}$/, {
    message: '参数键需以字母开头，仅包含字母、数字、点、下划线、中划线'
  })
  configKey: string;

  @ApiProperty({ description: '参数值' })
  @IsString()
  configValue: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  remark?: string;
}

export class UpdateConfigDto extends PartialType(CreateConfigDto) {}
