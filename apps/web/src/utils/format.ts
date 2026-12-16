/** 时间与文件大小格式化工具，空值统一显示为 '-' */
import dayjs from 'dayjs';

/** 格式化日期时间：空值/null 返回 '-'，按本地时区与指定模板输出（默认 YYYY-MM-DD HH:mm:ss） */
export function formatDateTime(value?: string | Date | null, template = 'YYYY-MM-DD HH:mm:ss'): string {
  if (!value) return '-';
  return dayjs(value).format(template);
}

/** 文件大小格式化：B / KB / MB 三档，保留一位小数；超过 1GB 仍按 MB 展示 */
export function formatFileSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}
