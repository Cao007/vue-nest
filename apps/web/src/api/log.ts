/** 操作日志与登录日志接口（查询、清空） */
import type { LoginLogItem, OperationLogItem, PageParams, PageResult } from './types';
import { request } from './request';

export interface OperationLogQuery extends PageParams {
  username?: string;
  path?: string;
  status?: number;
  startTime?: string;
  endTime?: string;
}

export interface LoginLogQuery extends PageParams {
  username?: string;
  status?: number;
  startTime?: string;
  endTime?: string;
}

export const listOperationLogs = (params: OperationLogQuery) =>
  request<PageResult<OperationLogItem>>({ url: '/system/logs/operations', method: 'get', params });

export const clearOperationLogs = () =>
  request<{ deleted: number }>({ url: '/system/logs/operations', method: 'delete' });

export const listLoginLogs = (params: LoginLogQuery) =>
  request<PageResult<LoginLogItem>>({ url: '/system/logs/logins', method: 'get', params });

export const clearLoginLogs = () =>
  request<{ deleted: number }>({ url: '/system/logs/logins', method: 'delete' });
