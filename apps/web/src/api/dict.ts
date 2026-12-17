/** 字典类型与字典项接口；getDictData 按字典编码返回已启用的字典项，供 DictTag 等组件消费 */
import type { ExcelImportResult } from '@admin/shared';
import type { AxiosRequestConfig } from 'axios';
import type { DictDataEntry, DictItemEntry, DictTypeItem, PageParams, PageResult } from './types';
import { request } from './request';

export interface DictTypeQuery extends PageParams {
  keyword?: string;
  status?: number;
}

export interface DictTypePayload {
  name: string;
  code: string;
  status?: number;
  remark?: string;
}

export interface DictItemPayload {
  typeId: number;
  label: string;
  value: string;
  sort?: number;
  status?: number;
  tagType?: string;
  remark?: string;
}

export const listDictTypes = (params: DictTypeQuery) =>
  request<PageResult<DictTypeItem>>({ url: '/system/dict/types', method: 'get', params });

export const listAllDictTypes = () =>
  request<DictTypeItem[]>({ url: '/system/dict/types/all', method: 'get' });

export const createDictType = (data: DictTypePayload) =>
  request<DictTypeItem>({ url: '/system/dict/types', method: 'post', data });

export const updateDictType = (id: number, data: DictTypePayload) =>
  request<DictTypeItem>({ url: `/system/dict/types/${id}`, method: 'put', data });

export const deleteDictType = (id: number) =>
  request<{ success: boolean }>({ url: `/system/dict/types/${id}`, method: 'delete' });

export const listDictItems = (typeId: number) =>
  request<{ type: DictTypeItem; items: DictItemEntry[] }>({
    url: '/system/dict/items',
    method: 'get',
    params: { typeId }
  });

export const createDictItem = (data: DictItemPayload) =>
  request<DictItemEntry>({ url: '/system/dict/items', method: 'post', data });

export const updateDictItem = (id: number, data: DictItemPayload) =>
  request<DictItemEntry>({ url: `/system/dict/items/${id}`, method: 'put', data });

export const deleteDictItem = (id: number) =>
  request<{ success: boolean }>({ url: `/system/dict/items/${id}`, method: 'delete' });

export const getDictData = (code: string) =>
  request<DictDataEntry[]>({ url: `/system/dict/data/${code}`, method: 'get' });

/** 字典项导出请求配置：配合 useExport 使用，responseType 由 composable 统一设置 */
export const buildDictItemExportRequest = (typeId: number): AxiosRequestConfig => ({
  url: '/system/dict/items/export',
  method: 'post',
  data: { typeId }
});

/** 字典项导入模板下载请求配置：同样通过 useExport 走鉴权 blob 下载 */
export const buildDictItemTemplateRequest = (): AxiosRequestConfig => ({
  url: '/system/dict/items/import/template',
  method: 'get'
});

/** 上传 Excel 导入字典项：全部校验通过才写入，存在错误时 success 为 0 并返回失败行明细 */
export const importDictItems = (typeId: number, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('typeId', String(typeId));
  return request<ExcelImportResult>({ url: '/system/dict/items/import', method: 'post', data: formData });
};
