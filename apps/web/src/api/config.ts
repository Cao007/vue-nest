/** 系统参数配置接口 */
import type { PageParams, PageResult, SystemConfigItem } from './types';
import { request } from './request';

export interface ConfigQuery extends PageParams {
  keyword?: string;
}

export interface ConfigPayload {
  name: string;
  configKey: string;
  configValue: string;
  remark?: string;
}

export const listConfigs = (params: ConfigQuery) =>
  request<PageResult<SystemConfigItem>>({ url: '/system/configs', method: 'get', params });

export const getConfigValue = (key: string) =>
  request<string>({ url: `/system/configs/value/${key}`, method: 'get' });

export const createConfig = (data: ConfigPayload) =>
  request<SystemConfigItem>({ url: '/system/configs', method: 'post', data });

export const updateConfig = (id: number, data: ConfigPayload) =>
  request<SystemConfigItem>({ url: `/system/configs/${id}`, method: 'put', data });

export const deleteConfig = (id: number) =>
  request<{ success: boolean }>({ url: `/system/configs/${id}`, method: 'delete' });
