/**
 * 前端使用的接口实体类型，字段与 apps/server 各模块的响应结构保持一致。
 * 分页查询/结果等跨端通用类型直接复用 @admin/shared，避免两端定义漂移。
 */
import type { PageQuery, PageResult } from '@admin/shared';

export type { PageQuery, PageResult };

export interface RoleBrief {
  id: number;
  name: string;
  code: string;
}

export interface UserItem {
  id: number;
  username: string;
  nickname: string;
  email: string;
  phone: string;
  avatar: string;
  status: number;
  lastLoginAt: string | null;
  lastLoginIp: string;
  remark: string;
  createdAt: string;
  updatedAt: string;
  roles: RoleBrief[];
}

export interface RoleItem {
  id: number;
  name: string;
  code: string;
  sort: number;
  status: number;
  remark: string;
  createdAt: string;
  updatedAt: string;
}

export type MenuType = 'dir' | 'menu' | 'button';

export interface MenuItem {
  id: number;
  parentId: number;
  name: string;
  type: MenuType;
  path: string;
  component: string;
  icon: string;
  permission: string;
  sort: number;
  visible: number;
  keepAlive: number;
  status: number;
  redirect: string;
  remark: string;
  children?: MenuItem[];
}

export interface DictTypeItem {
  id: number;
  name: string;
  code: string;
  status: number;
  remark: string;
  createdAt: string;
}

export interface DictItemEntry {
  id: number;
  typeId: number;
  label: string;
  value: string;
  sort: number;
  status: number;
  tagType: string;
  remark: string;
}

export interface DictDataEntry {
  label: string;
  value: string;
  tagType: string;
  sort: number;
}

export interface SystemConfigItem {
  id: number;
  name: string;
  configKey: string;
  configValue: string;
  builtin: number;
  remark: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperationLogItem {
  id: number;
  userId: number;
  username: string;
  module: string;
  action: string;
  method: string;
  path: string;
  ip: string;
  userAgent: string;
  params: string;
  status: number;
  errorMsg: string;
  duration: number;
  createdAt: string;
}

export interface LoginLogItem {
  id: number;
  username: string;
  ip: string;
  userAgent: string;
  status: number;
  message: string;
  createdAt: string;
}

export interface JobItem {
  id: number;
  name: string;
  handler: string;
  cron: string;
  params: string;
  status: number;
  remark: string;
  lastRunAt: string | null;
  runCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CaptchaResult {
  enabled: boolean;
  captchaId: string;
  img: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginResult extends TokenPair {
  user: {
    id: number;
    username: string;
    nickname: string;
    avatar: string;
  };
}

export interface ProfileResult {
  user: {
    id: number;
    username: string;
    nickname: string;
    avatar: string;
    email: string;
    phone: string;
    lastLoginAt: string | null;
    createdAt: string;
  };
  roles: string[];
  isSuperAdmin: boolean;
  permissions: string[];
  menus: MenuItem[];
}

export interface OverviewStats {
  userCount: number;
  roleCount: number;
  menuCount: number;
  jobCount: number;
  todayLoginCount: number;
  operationCount: number;
  onlineCount: number;
}

export interface TrendPoint {
  date: string;
  fullDate: string;
  count: number;
}

export interface UploadResult {
  url: string;
  path: string;
  name: string;
  size: number;
  mimeType: string;
}

export interface PageParams extends PageQuery {
  [key: string]: unknown;
}
