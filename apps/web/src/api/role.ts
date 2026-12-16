/** 角色管理接口，含角色-菜单权限分配 */
import type { PageParams, PageResult, RoleItem } from './types';
import { request } from './request';

export interface RoleQuery extends PageParams {
  keyword?: string;
  status?: number;
}

export interface RolePayload {
  name: string;
  code: string;
  sort?: number;
  status?: number;
  remark?: string;
}

export const listRoles = (params: RoleQuery) =>
  request<PageResult<RoleItem>>({ url: '/system/roles', method: 'get', params });

export const listAllRoles = () => request<RoleItem[]>({ url: '/system/roles/all', method: 'get' });

export const createRole = (data: RolePayload) =>
  request<RoleItem>({ url: '/system/roles', method: 'post', data });

export const updateRole = (id: number, data: RolePayload) =>
  request<RoleItem>({ url: `/system/roles/${id}`, method: 'put', data });

export const deleteRole = (id: number) =>
  request<{ success: boolean }>({ url: `/system/roles/${id}`, method: 'delete' });

export const getRoleMenuIds = (id: number) =>
  request<number[]>({ url: `/system/roles/${id}/menus`, method: 'get' });

export const assignRoleMenus = (id: number, menuIds: number[]) =>
  request<{ success: boolean }>({ url: `/system/roles/${id}/menus`, method: 'put', data: { menuIds } });
