import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, PageResult } from '@admin/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * 分页查询参数基类与分页返回体构造工具。
 * 查询参数带字符串转换与上限校验，列表接口统一继承 PageQueryDto 并用 toPageResult 组装结果。
 */

/** 页码上限：配合 MAX_PAGE_SIZE 把最大偏移量控制在 20 万行以内 */
const MAX_PAGE = 1000;

/** 分页查询基类，所有列表接口继承使用 */
export class PageQueryDto {
  @ApiPropertyOptional({ description: '页码，从 1 开始', default: 1 })
  @Type(() => Number)
  @IsInt({ message: 'page 必须为整数' })
  @Min(1, { message: 'page 最小为 1' })
  // 限制最大页码，避免超大 OFFSET 引发慢查询
  @Max(MAX_PAGE, { message: `page 最大为 ${MAX_PAGE}` })
  @IsOptional()
  page: number = 1;

  @ApiPropertyOptional({ description: '每页条数', default: DEFAULT_PAGE_SIZE })
  @Type(() => Number)
  @IsInt({ message: 'pageSize 必须为整数' })
  @Min(1)
  @Max(MAX_PAGE_SIZE, { message: `pageSize 最大为 ${MAX_PAGE_SIZE}` })
  @IsOptional()
  pageSize: number = DEFAULT_PAGE_SIZE;

  get skip(): number {
    return (this.page - 1) * this.pageSize;
  }

  get take(): number {
    return this.pageSize;
  }
}

/** 统一构造分页返回体 */
export function toPageResult<T>(list: T[], total: number, query: PageQueryDto): PageResult<T> {
  return { list, total, page: query.page, pageSize: query.pageSize };
}
