/**
 * 通用 Excel 服务：封装导出、模板生成与导入解析校验。
 * 业务模块只负责声明列定义与落库规则，不直接接触 exceljs。
 */
import { BusinessException } from '@/common/exceptions/business.exception';
import { Injectable } from '@nestjs/common';
import { type CellValue, type Row, Workbook } from 'exceljs';
import {
  type ExcelCellValue,
  type ExcelExportColumn,
  type ExcelImportColumn,
  type ExcelImportParseResult,
  MAX_EXCEL_EXPORT_ROWS,
  MAX_EXCEL_IMPORT_ROWS
} from './excel.types';

/** 表头样式：浅灰底色、加粗居中、行高 22 */
function styleHeaderRow(row: Row): void {
  row.font = { bold: true };
  row.alignment = { vertical: 'middle', horizontal: 'center' };
  row.height = 22;
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F3F5' } };
  });
}

@Injectable()
export class ExcelService {
  /**
   * 生成导出文件。
   * 超过行数上限时抛出业务异常提示缩小范围，避免一次性生成超大工作簿。
   */
  async buildExportBuffer<T>(
    sheetName: string,
    columns: ExcelExportColumn<T>[],
    rows: T[],
    options: { maxRows?: number } = {}
  ): Promise<Buffer> {
    const maxRows = options.maxRows ?? MAX_EXCEL_EXPORT_ROWS;
    if (rows.length > maxRows) {
      throw BusinessException.badRequest(`导出数据超过 ${maxRows} 行，请缩小筛选范围后重试`);
    }

    const workbook = new Workbook();
    const sheet = workbook.addWorksheet(this.sanitizeSheetName(sheetName), {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    sheet.columns = columns.map((col) => ({
      header: col.header,
      key: col.key,
      width: col.width ?? this.defaultColumnWidth(col.header)
    }));
    styleHeaderRow(sheet.getRow(1));

    for (const item of rows) {
      const record: Record<string, ExcelCellValue> = {};
      for (const col of columns) {
        const raw = col.formatter ? col.formatter(item) : (item as Record<string, unknown>)[col.key];
        record[col.key] = this.sanitizeCellValue(raw);
      }
      sheet.addRow(record);
    }

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  /**
   * 生成导入模板：首行表头 + 冻结首行 + 表头批注填写说明。
   * 不写示例数据行，避免用户未删除示例时被当作真实数据导入。
   */
  async buildTemplateBuffer(sheetName: string, columns: ExcelImportColumn[]): Promise<Buffer> {
    const workbook = new Workbook();
    const sheet = workbook.addWorksheet(this.sanitizeSheetName(sheetName), {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    sheet.columns = columns.map((col) => ({
      header: col.header,
      key: col.key,
      width: col.width ?? this.defaultColumnWidth(col.header)
    }));

    const headerRow = sheet.getRow(1);
    styleHeaderRow(headerRow);
    // 必填/选填与示例说明写入表头批注，悬停即可查看
    headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const col = columns[colNumber - 1];
      if (!col) return;
      const notes = [col.required ? '必填' : '选填'];
      if (col.note) notes.push(col.note);
      cell.note = notes.join('；');
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  /**
   * 解析并校验导入文件（仅读取第一个工作表）：
   * - 缺少必要表头或文件无法解析时直接抛出业务异常；
   * - 跳过空行；超过行数上限时抛出业务异常；
   * - 必填为空或 validate 返回错误文案时记入 errors，存在错误的行不进入 rows。
   */
  async parseImportBuffer(
    buffer: Buffer,
    columns: ExcelImportColumn[],
    options: { maxRows?: number } = {}
  ): Promise<ExcelImportParseResult> {
    const maxRows = options.maxRows ?? MAX_EXCEL_IMPORT_ROWS;
    const workbook = new Workbook();
    try {
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    } catch {
      throw BusinessException.badRequest('无法解析 Excel 文件，请确认文件为有效的 .xlsx 格式');
    }

    const sheet = workbook.worksheets[0];
    if (!sheet) throw BusinessException.badRequest('Excel 文件中没有工作表');

    // 表头 -> 列号映射：允许用户调整列顺序，但不允许缺列
    const headerIndex = new Map<string, number>();
    sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const header = this.cellToText(cell.value).trim();
      if (header && !headerIndex.has(header)) headerIndex.set(header, colNumber);
    });
    const missingHeaders = columns.filter((col) => !headerIndex.has(col.header)).map((col) => col.header);
    if (missingHeaders.length > 0) {
      throw BusinessException.badRequest(`导入模板不正确，缺少列：${missingHeaders.join('、')}`);
    }

    const rows: Record<string, string>[] = [];
    const errors: ExcelImportParseResult['errors'] = [];
    let total = 0;

    // 仅遍历工作表中已存在的行：eachRow 不会为空白行创建 Row 对象，
    // 避免构造「行号极大但几乎为空」的稀疏表时按 rowCount 逐行物化导致内存放大
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      // 表头行跳过
      if (rowNumber === 1) return;

      const record: Record<string, string> = {};
      let hasValue = false;
      for (const col of columns) {
        const colNumber = headerIndex.get(col.header)!;
        const text = this.cellToText(row.getCell(colNumber).value).trim();
        record[col.key] = text;
        if (text !== '') hasValue = true;
      }
      // 整行为空直接跳过，不占用行数名额
      if (!hasValue) return;

      total += 1;
      if (total > maxRows) {
        throw BusinessException.badRequest(`单次导入不能超过 ${maxRows} 行`);
      }

      let rowValid = true;
      for (const col of columns) {
        const value = record[col.key];
        if (value === '') {
          if (col.required) {
            errors.push({
              row: rowNumber,
              field: col.key,
              column: col.header,
              message: `${col.header}不能为空`
            });
            rowValid = false;
          }
          continue;
        }
        const message = col.validate?.(value, record, rowNumber);
        if (message) {
          errors.push({ row: rowNumber, field: col.key, column: col.header, message });
          rowValid = false;
        }
      }
      if (rowValid) rows.push(record);
    });

    return { total, rows, errors };
  }

  /** 统一把 exceljs 单元格值转成文本：兼容数字、布尔、日期、富文本、公式结果与超链接 */
  private cellToText(value: CellValue): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'object') {
      if ('richText' in value && Array.isArray(value.richText)) {
        return value.richText.map((part) => part.text).join('');
      }
      if ('formula' in value || 'sharedFormula' in value) {
        const result = value.result;
        return result === undefined ? '' : this.cellToText(result);
      }
      if ('text' in value) return value.text;
      if ('error' in value) return '';
    }
    return '';
  }

  /** 写入前清洗单元格：以公式触发字符开头的文本加单引号，避免导出文件被用于公式注入 */
  private sanitizeCellValue(value: unknown): ExcelCellValue {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number' || typeof value === 'boolean') return value;
    if (value instanceof Date) return value.toISOString();
    const text = String(value);
    return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  }

  /** 按表头显示宽度估算列宽（中文等宽字符按 2 计），调用方可通过 width 覆盖 */
  private defaultColumnWidth(header: string): number {
    const visualLength = [...header].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 2 : 1), 0);
    return Math.max(12, visualLength + 4);
  }

  /** 清理工作表名：Excel 限制最长 31 字符且不允许 \ / ? * [ ] : 等字符 */
  private sanitizeSheetName(name: string): string {
    const cleaned = name.replace(/[\\/?*[\]:]/g, '_').slice(0, 31);
    return cleaned || 'Sheet1';
  }
}
