import service from '@/api/request';
import { parseDownloadFilename, triggerBlobDownload } from '@/utils/download';
import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import { ref } from 'vue';

/**
 * 列表导出组合式函数：统一处理 loading 状态、鉴权请求与文件名解析。
 * 请求失败由全局拦截器弹出错误提示，这里继续向上抛出，便于调用方选择是否吞掉异常。
 */
export function useExport() {
  const exporting = ref(false);

  /**
   * 发送导出请求并触发浏览器下载。
   * @param config 请求配置（url / method / data / params），responseType 由本方法统一设为 blob
   * @param fallbackFilename 响应头缺少文件名时使用的兜底文件名
   * @returns 实际下载的文件名
   */
  async function exportFile(config: AxiosRequestConfig, fallbackFilename: string): Promise<string> {
    exporting.value = true;
    try {
      // 响应拦截器对 blob 请求返回原始 AxiosResponse，这里还原类型以读取响应头与响应体
      const response = (await service.request({
        ...config,
        responseType: 'blob'
      })) as unknown as AxiosResponse<Blob>;
      const disposition = response.headers['content-disposition'];
      const filename =
        parseDownloadFilename(typeof disposition === 'string' ? disposition : undefined) ?? fallbackFilename;
      triggerBlobDownload(response.data, filename);
      return filename;
    } finally {
      exporting.value = false;
    }
  }

  return { exporting, exportFile };
}
