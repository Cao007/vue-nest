/** 数据大屏接口：管理端 CRUD / 分享设置，以及免登录的公开分享配置读取。 */
import {
  BusinessCode,
  type ApiResponse,
  type PageQuery,
  type PageResult,
  type ScreenConfig
} from '@admin/shared';
import axios from 'axios';
import { request } from './request';

export interface ScreenListItem {
  id: number;
  name: string;
  remark: string;
  shareEnabled: number;
  shareToken: string | null;
  shareExpireAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScreenDetail extends ScreenListItem {
  config: ScreenConfig;
}

export interface ScreenQuery extends PageQuery {
  keyword?: string;
}

export interface ScreenCreatePayload {
  name: string;
  remark?: string;
  config?: ScreenConfig;
}

export interface ScreenUpdatePayload {
  name?: string;
  remark?: string;
  config?: ScreenConfig;
}

export interface ScreenSharePayload {
  enabled: boolean;
  expireAt?: string | null;
  regenerate?: boolean;
}

export interface ScreenShareInfo {
  id: number;
  shareEnabled: number;
  shareToken: string | null;
  shareExpireAt: string | null;
}

export interface PublicScreen {
  name: string;
  config: ScreenConfig;
  updatedAt: string;
}

export const listScreens = (params: ScreenQuery) =>
  request<PageResult<ScreenListItem>>({ url: '/system/screens', method: 'get', params });

export const getScreen = (id: number) =>
  request<ScreenDetail>({ url: `/system/screens/${id}`, method: 'get' });

export const createScreen = (data: ScreenCreatePayload) =>
  request<ScreenDetail>({ url: '/system/screens', method: 'post', data });

export const updateScreen = (id: number, data: ScreenUpdatePayload) =>
  request<ScreenDetail>({ url: `/system/screens/${id}`, method: 'put', data });

export const deleteScreen = (id: number) =>
  request<{ success: boolean }>({ url: `/system/screens/${id}`, method: 'delete' });

export const updateScreenShare = (id: number, data: ScreenSharePayload) =>
  request<ScreenShareInfo>({ url: `/system/screens/${id}/share`, method: 'put', data });

/** 公开访问不走带鉴权/登录跳转的 request 实例，避免外部访客被错误跳转到登录页 */
const publicBaseURL = import.meta.env.VITE_API_BASE_URL || '/api';

/** 免登录读取分享大屏：只处理统一响应解包与错误消息提取 */
async function publicRequest<T>(url: string): Promise<T> {
  try {
    const { data } = await axios.get<ApiResponse<T>>(`${publicBaseURL}${url}`);
    if (data.code !== BusinessCode.SUCCESS) {
      throw new Error(data.message || '请求失败');
    }
    return data.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const payload = error.response?.data as Partial<ApiResponse<unknown>> | undefined;
      throw new Error(payload?.message || '分享链接不存在或已失效');
    }
    throw error;
  }
}

export const getPublicScreen = (token: string) => publicRequest<PublicScreen>(`/public/screens/${token}`);
