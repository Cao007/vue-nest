/** 日志查询 DTO：操作日志/登录日志的分页与筛选条件，时间字符串按 'YYYY-MM-DD HH:mm:ss' 直接参与 SQL 比较。 */
import { PageQueryDto } from '@/common/dto/page.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches } from 'class-validator';

export class OperationLogQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '操作人账号，模糊匹配' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ description: '请求路径，模糊匹配' })
  @IsOptional()
  @IsString()
  path?: string;

  @ApiPropertyOptional({ description: '状态：1 成功 0 失败' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1], { message: 'status 只能为 0 或 1' })
  status?: number;

  @ApiPropertyOptional({ description: '开始时间，格式 YYYY-MM-DD HH:mm:ss' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, {
    message: 'startTime 格式必须为 YYYY-MM-DD HH:mm:ss'
  })
  startTime?: string;

  @ApiPropertyOptional({ description: '结束时间，格式 YYYY-MM-DD HH:mm:ss' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, {
    message: 'endTime 格式必须为 YYYY-MM-DD HH:mm:ss'
  })
  endTime?: string;
}

export class LoginLogQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '登录账号，模糊匹配' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ description: '状态：1 成功 0 失败' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1], { message: 'status 只能为 0 或 1' })
  status?: number;

  @ApiPropertyOptional({ description: '开始时间，格式 YYYY-MM-DD HH:mm:ss' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, {
    message: 'startTime 格式必须为 YYYY-MM-DD HH:mm:ss'
  })
  startTime?: string;

  @ApiPropertyOptional({ description: '结束时间，格式 YYYY-MM-DD HH:mm:ss' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, {
    message: 'endTime 格式必须为 YYYY-MM-DD HH:mm:ss'
  })
  endTime?: string;
}
