/** 代码生成接口：表清单、Schema 推断、预览、写入、撤销、记录与 ZIP 下载 */
import type {
  CodegenApplyRecord,
  CodegenApplyResult,
  CodegenMenuNode,
  CodegenMeta,
  CodegenPreviewResult,
  CodegenSchema,
  CodegenTableItem
} from '@admin/shared';
import type { AxiosRequestConfig } from 'axios';
import { request } from './request';

export const getGeneratorMeta = () => request<CodegenMeta>({ url: '/system/generator/meta', method: 'get' });

export const listGeneratorTables = (keyword?: string) =>
  request<CodegenTableItem[]>({
    url: '/system/generator/tables',
    method: 'get',
    params: { keyword: keyword || undefined }
  });

export const getTableSchema = (table: string) =>
  request<CodegenSchema>({ url: `/system/generator/tables/${table}/schema`, method: 'get' });

export const listGeneratorMenus = () =>
  request<CodegenMenuNode[]>({ url: '/system/generator/menus', method: 'get' });

export const previewGenerator = (schema: CodegenSchema) =>
  request<CodegenPreviewResult>({
    url: '/system/generator/preview',
    method: 'post',
    data: { schema }
  });

export const applyGenerator = (schema: CodegenSchema, overwrite = false) =>
  request<CodegenApplyResult>({
    url: '/system/generator/apply',
    method: 'post',
    data: { schema, overwrite }
  });

export const rollbackGenerator = (id: string) =>
  request<CodegenApplyRecord>({ url: `/system/generator/rollback/${id}`, method: 'post' });

export const listGeneratorRecords = () =>
  request<CodegenApplyRecord[]>({ url: '/system/generator/records', method: 'get' });

/** ZIP 下载请求配置：配合 useExport 走鉴权 blob 下载 */
export const buildGeneratorDownloadRequest = (schema: CodegenSchema): AxiosRequestConfig => ({
  url: '/system/generator/download',
  method: 'post',
  data: { schema }
});
