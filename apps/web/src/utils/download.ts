/** 浏览器下载工具：解析 Content-Disposition 文件名并通过临时 a 标签触发保存。 */

/**
 * 从 Content-Disposition 响应头解析文件名。
 * 优先识别 RFC 5987 的 filename*=UTF-8''... 形式（后端中文文件名使用该形式），
 * 解析失败时回退到普通 filename="..." 字段。
 */
export function parseDownloadFilename(disposition?: string): string | undefined {
  if (!disposition) return undefined;

  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposition);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1].trim());
    } catch {
      // URL 编码损坏时继续尝试普通 filename 字段
    }
  }

  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(disposition);
  return plain?.[1]?.trim();
}

/** 通过临时 a 标签触发浏览器下载，点击后立即释放 Blob URL 避免内存泄漏 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
