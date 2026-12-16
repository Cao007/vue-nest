/** 定时任务接口：CRUD、启停与手动触发 */
import type { JobItem, PageParams, PageResult } from './types';
import { request } from './request';

export interface JobQuery extends PageParams {
  keyword?: string;
  status?: number;
}

export interface JobPayload {
  name: string;
  handler: string;
  cron: string;
  params?: string;
  status?: number;
  remark?: string;
}

export const listJobs = (params: JobQuery) =>
  request<PageResult<JobItem>>({ url: '/system/jobs', method: 'get', params });

export const listJobHandlers = () => request<string[]>({ url: '/system/jobs/handlers', method: 'get' });

export const createJob = (data: JobPayload) =>
  request<JobItem>({ url: '/system/jobs', method: 'post', data });

export const updateJob = (id: number, data: JobPayload) =>
  request<JobItem>({ url: `/system/jobs/${id}`, method: 'put', data });

export const deleteJob = (id: number) =>
  request<{ success: boolean }>({ url: `/system/jobs/${id}`, method: 'delete' });

export const changeJobStatus = (id: number, status: number) =>
  request<{ success: boolean }>({ url: `/system/jobs/${id}/status`, method: 'put', data: { status } });

export const runJob = (id: number) =>
  request<{ queued: boolean }>({ url: `/system/jobs/${id}/run`, method: 'post' });
