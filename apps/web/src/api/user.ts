/** 用户管理接口，含重置密码与角色分配 */
import type { PageParams, PageResult, UserItem } from './types';
import { request } from './request';

export interface UserQuery extends PageParams {
  keyword?: string;
  status?: number;
}

export interface UserPayload {
  username: string;
  password?: string;
  nickname?: string;
  email?: string;
  phone?: string;
  status?: number;
  remark?: string;
  roleIds?: number[];
}

export const listUsers = (params: UserQuery) =>
  request<PageResult<UserItem>>({ url: '/system/users', method: 'get', params });

export const getUser = (id: number) => request<UserItem>({ url: `/system/users/${id}`, method: 'get' });

export const createUser = (data: UserPayload) =>
  request<UserItem>({ url: '/system/users', method: 'post', data });

export const updateUser = (id: number, data: Partial<UserPayload>) =>
  request<UserItem>({ url: `/system/users/${id}`, method: 'put', data });

export const deleteUser = (id: number) =>
  request<{ success: boolean }>({ url: `/system/users/${id}`, method: 'delete' });

export const resetUserPassword = (id: number, password: string) =>
  request<{ success: boolean }>({ url: `/system/users/${id}/password`, method: 'put', data: { password } });

export const assignUserRoles = (id: number, roleIds: number[]) =>
  request<{ success: boolean }>({ url: `/system/users/${id}/roles`, method: 'put', data: { roleIds } });
