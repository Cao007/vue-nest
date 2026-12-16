/** 首页仪表盘统计接口 */
import type { LoginLogItem, OperationLogItem, OverviewStats, TrendPoint } from './types';
import { request } from './request';

export const getOverview = () => request<OverviewStats>({ url: '/dashboard/overview', method: 'get' });

export const getLoginTrend = (days = 7) =>
  request<TrendPoint[]>({ url: '/dashboard/login-trend', method: 'get', params: { days } });

export const getRecentLogins = () =>
  request<LoginLogItem[]>({ url: '/dashboard/recent-logins', method: 'get' });

export const getRecentOperations = () =>
  request<OperationLogItem[]>({ url: '/dashboard/recent-operations', method: 'get' });
