/** 定时任务 DTO：Cron 为 6 段表达式（秒 分 时 日 月 周），params 以 JSON 字符串存储，status 为 1 启用 / 0 停用。 */
import { PageQueryDto } from '@/common/dto/page.dto';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Validate,
  ValidateIf,
  ValidatorConstraint,
  ValidatorConstraintInterface
} from 'class-validator';

@ValidatorConstraint({ name: 'jobParams', async: false })
class JobParamsConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    if (value.trim() === '') return true;

    try {
      const parsed: unknown = JSON.parse(value);
      return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
    } catch {
      return false;
    }
  }

  defaultMessage(): string {
    return '任务参数必须是空白或非数组的 JSON 对象';
  }
}

export class QueryJobDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '任务名称/处理器模糊搜索' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: '状态：1 启用 0 停用' })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1])
  status?: number;
}

export class CreateJobDto {
  @ApiProperty({ description: '任务名称', example: '清理操作日志' })
  @IsString()
  @IsNotEmpty({ message: '请输入任务名称' })
  @MaxLength(64)
  name: string;

  @ApiProperty({ description: '处理器标识', example: 'clean-operation-log' })
  @IsString()
  @IsNotEmpty({ message: '请选择任务处理器' })
  @MaxLength(64)
  handler: string;

  @ApiProperty({ description: 'Cron 表达式（秒 分 时 日 月 周）', example: '0 0 2 * * *' })
  @IsString()
  @IsNotEmpty({ message: '请输入 Cron 表达式' })
  @MaxLength(64)
  cron: string;

  @ApiPropertyOptional({ description: '任务参数（空白或非数组的 JSON 对象字符串）', example: '{"days": 90}' })
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? '' : value))
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(500)
  @Validate(JobParamsConstraint)
  params?: string;

  @ApiPropertyOptional({ description: '状态：1 启用 0 停用', default: 1 })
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

export class UpdateJobDto extends PartialType(CreateJobDto) {}

export class UpdateJobStatusDto {
  @ApiProperty({ description: '状态：1 启用 0 停用' })
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1])
  status: number;
}
