import type { UploadResult } from './types';
import { request } from './request';

/** 文件上传接口：上传文件并返回可直接访问的 URL */
export function uploadFile(file: File): Promise<UploadResult> {
  const formData = new FormData();
  formData.append('file', file);
  return request<UploadResult>({
    url: '/system/files/upload',
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}
