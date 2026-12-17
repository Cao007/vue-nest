/** 数据大屏 DTO：分页查询、大屏增改校验与分享设置校验。 */
import { PageQueryDto } from '@/common/dto/page.dto';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength
} from 'class-validator';

export class QueryScreenDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '大屏名称/备注模糊搜索' })
  @IsOptional()
  @IsString()
  keyword?: string;
}

export class CreateScreenDto {
  @ApiProperty({ description: '大屏名称', example: '运营监控大屏' })
  @IsString()
  @IsNotEmpty({ message: '请输入大屏名称' })
  @MaxLength(64, { message: '大屏名称最长 64 个字符' })
  name: string;

  @ApiPropertyOptional({ description: '大屏画布配置（JSON 对象，不传则使用默认 1920x1080 画布）' })
  @IsOptional()
  @IsObject({ message: '大屏配置必须是 JSON 对象' })
  config?: Record<string, unknown>;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  remark?: string;
}

export class UpdateScreenDto extends PartialType(CreateScreenDto) {}

export class UpdateScreenShareDto {
  @ApiProperty({ description: '是否开启公开分享' })
  @IsBoolean({ message: 'enabled 必须为布尔值' })
  enabled: boolean;

  @ApiPropertyOptional({ description: '分享过期时间（ISO 字符串），为空表示永久有效', nullable: true })
  @IsOptional()
  @IsDateString({}, { message: '过期时间格式不正确' })
  expireAt?: string | null;

  @ApiPropertyOptional({ description: '是否重新生成分享令牌，使旧链接立即失效' })
  @IsOptional()
  @IsBoolean()
  regenerate?: boolean;
}
