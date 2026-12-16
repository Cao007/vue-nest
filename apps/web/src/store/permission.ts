import type { MenuItem, ProfileResult } from '@/api/types';
import { buildDynamicRoutes } from '@/router/dynamic';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { RouteRecordRaw } from 'vue-router';

/** 权限与菜单：由后端 profile 接口驱动 */
export const usePermissionStore = defineStore('permission', () => {
  const menus = ref<MenuItem[]>([]);
  const routes = ref<RouteRecordRaw[]>([]);
  const permissions = ref<string[]>([]);
  const isSuperAdmin = ref(false);
  const loaded = ref(false);

  const permissionSet = computed(() => new Set(permissions.value));

  function hasPermission(permission: string | string[]): boolean {
    if (isSuperAdmin.value) return true;
    const required = Array.isArray(permission) ? permission : [permission];
    return required.some((item) => permissionSet.value.has(item));
  }

  function setProfile(profile: ProfileResult): void {
    menus.value = profile.menus ?? [];
    permissions.value = profile.permissions ?? [];
    isSuperAdmin.value = profile.isSuperAdmin;
    routes.value = buildDynamicRoutes(menus.value);
    loaded.value = true;
  }

  function reset(): void {
    menus.value = [];
    routes.value = [];
    permissions.value = [];
    isSuperAdmin.value = false;
    loaded.value = false;
  }

  return { menus, routes, permissions, isSuperAdmin, loaded, hasPermission, setProfile, reset };
});
