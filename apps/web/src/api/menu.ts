/** 菜单管理接口；菜单类型分 dir/menu/button，button 仅承载权限标识 */
import type { MenuItem, MenuType } from './types';
import { request } from './request';

export interface MenuPayload {
  parentId?: number;
  name: string;
  type: MenuType;
  path?: string;
  component?: string;
  icon?: string;
  permission?: string;
  sort?: number;
  visible?: number;
  keepAlive?: number;
  status?: number;
  redirect?: string;
  remark?: string;
}

export const listMenus = () => request<MenuItem[]>({ url: '/system/menus', method: 'get' });

export const getMenuTree = () => request<MenuItem[]>({ url: '/system/menus/tree', method: 'get' });

export const createMenu = (data: MenuPayload) =>
  request<MenuItem>({ url: '/system/menus', method: 'post', data });

export const updateMenu = (id: number, data: MenuPayload) =>
  request<MenuItem>({ url: `/system/menus/${id}`, method: 'put', data });

export const deleteMenu = (id: number) =>
  request<{ success: boolean }>({ url: `/system/menus/${id}`, method: 'delete' });
