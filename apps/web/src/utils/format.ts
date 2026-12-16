import dayjs from 'dayjs';

export function formatDateTime(value?: string | Date | null, template = 'YYYY-MM-DD HH:mm:ss'): string {
  if (!value) return '-';
  return dayjs(value).format(template);
}

export function formatFileSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}
