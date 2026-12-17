/** Excel 下载响应工具：统一设置 xlsx 响应头并写出附件。 */
import type { Response } from 'express';

/** xlsx 的 MIME 类型 */
export const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** 将 xlsx 缓冲区以附件形式写出；文件名按 RFC 5987 编码以兼容中文 */
export function sendExcel(res: Response, filename: string, buffer: Buffer): void {
  res.setHeader('Content-Type', XLSX_CONTENT_TYPE);
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
  res.setHeader('Content-Length', String(buffer.length));
  res.send(buffer);
}
