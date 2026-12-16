/** 字典类型与字典项接口；getDictData 按字典编码返回已启用的字典项，供 DictTag 等组件消费 */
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
