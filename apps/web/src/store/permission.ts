import type { MenuItem, ProfileResult } from '@/api/types';
import { buildDynamicRoutes, findFirstPagePath } from '@/router/dynamic';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { RouteRecordRaw } from 'vue-router';

/**
 * 权限与菜单：由后端 profile 接口驱动。
 * setProfile 会把菜单树转换成 Layout 子路由存入 routes，实际 addRoute 由 permission.ts 的守卫完成；
 * loaded 标记用于守卫判断是否已初始化，reset 用于退出登录/失效时清理。
 */
export const usePermissionStore = defineStore('permission', () => {
  const menus = ref<MenuItem[]>([]);
  const routes = ref<RouteRecordRaw[]>([]);
  const permissions = ref<string[]>([]);
  const isSuperAdmin = ref(false);
  const loaded = ref(false);
  const homePath = ref('');

  const permissionSet = computed(() => new Set(permissions.value));

  /** 权限判断：超管直接放行；数组按“任一命中”语义（与 v-perms 指令一致） */
  function hasPermission(permission: string | string[]): boolean {
    if (isSuperAdmin.value) return true;
    const required = Array.isArray(permission) ? permission : [permission];
    return required.some((item) => permissionSet.value.has(item));
  }

  function setProfile(profile: ProfileResult): void {
    menus.value = profile.menus ?? [];
    permissions.value = profile.permissions ?? [];
    isSuperAdmin.value = profile.isSuperAdmin;
    homePath.value = findFirstPagePath(menus.value, true) || findFirstPagePath(menus.value);
    routes.value = buildDynamicRoutes(menus.value);
    loaded.value = true;
  }

  function reset(): void {
    menus.value = [];
    routes.value = [];
    permissions.value = [];
    isSuperAdmin.value = false;
    loaded.value = false;
    homePath.value = '';
  }

  return { menus, routes, permissions, isSuperAdmin, loaded, homePath, hasPermission, setProfile, reset };
});
