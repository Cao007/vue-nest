/** Excel 通用能力层的类型与控制常量：导出列、导入列与导入解析结果。 */
import { type ExcelImportError, MAX_EXCEL_EXPORT_ROWS, MAX_EXCEL_IMPORT_ROWS } from '@admin/shared';

/** 单元格可写入的值类型（日期请在 formatter 中自行格式化） */
export type ExcelCellValue = string | number | boolean | null | undefined;

/** 导出列定义：表头 + 取值字段，必要时用 formatter 做展示转换 */
export interface ExcelExportColumn<T> {
  /** 行对象上的字段名 */
  key: string;
  /** Excel 表头文本 */
  header: string;
  /** 列宽（字符数），不传按表头长度估算 */
  width?: number;
  /** 自定义取值，返回 null/undefined 时写为空单元格 */
  formatter?: (row: T) => ExcelCellValue;
}

/** 导入列定义：表头匹配、必填校验与自定义校验 */
export interface ExcelImportColumn {
  /** 解析后的字段名 */
  key: string;
  /** Excel 表头文本，必须与模板表头完全一致 */
  header: string;
  /** 列宽（字符数），不传按表头长度估算 */
  width?: number;
  /** 是否必填，空值会上报「xx不能为空」 */
  required?: boolean;
  /** 写入模板表头批注的填写说明（如示例、可选值） */
  note?: string;
  /** 自定义校验：返回错误文案视为校验失败；空值（非必填）不会触发 */
  validate?: (value: string, row: Record<string, string>, rowNumber: number) => string | undefined;
}

/** 导入解析结果：errors 非空的行不会出现在 rows 中 */
export interface ExcelImportParseResult {
  /** 有效数据总行数（不含表头与空行） */
  total: number;
  /** 校验通过的行数据（key 为导入列 key） */
  rows: Record<string, string>[];
  /** 校验失败明细，row 为 Excel 行号（含表头，从 1 开始） */
  errors: ExcelImportError[];
}

/** 单次导入文件大小上限：5MB */
export const EXCEL_MAX_IMPORT_FILE_SIZE = 5 * 1024 * 1024;

export { MAX_EXCEL_EXPORT_ROWS, MAX_EXCEL_IMPORT_ROWS };
