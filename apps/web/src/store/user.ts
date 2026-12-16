import { getProfile, login as loginApi, logout as logoutApi } from '@/api/auth';
import type { LoginParams } from '@/api/auth';
import type { ProfileResult } from '@/api/types';
import { useTagsViewStore } from '@/store/tags-view';
import { clearTokens, setTokens } from '@/utils/auth';
import { defineStore } from 'pinia';
import { ref } from 'vue';

/**
 * 当前登录用户状态：token 存 localStorage，profile 仅存内存。
 * login 只负责换取并保存 token；profile 由路由守卫在首次进入时调用 fetchProfile 拉取。
 * 这里不持有 permissionStore，避免循环依赖（守卫负责联动两者）。
 */
export const useUserStore = defineStore('user', () => {
  const profile = ref<ProfileResult | null>(null);

  async function login(params: LoginParams): Promise<void> {
    const data = await loginApi(params);
    // 先移除旧凭证以通知其他标签页切换账号，再清理本会话页签及 KeepAlive 缓存
    clearTokens();
    useTagsViewStore().reset();
    setTokens(data.accessToken, data.refreshToken);
  }

  async function fetchProfile(): Promise<ProfileResult> {
    const data = await getProfile();
    profile.value = data;
    return data;
  }

  async function logout(): Promise<void> {
    try {
      await logoutApi();
    } catch {
      // 退出接口失败也要清理本地状态
    }
    resetLocal();
    // 整页跳转，确保已注册的动态路由被彻底清理
    window.location.href = '/login';
  }

  /** 仅清理本地登录态（token、profile、会话页签），不请求后端；登录失效时由守卫调用 */
  function resetLocal(): void {
    clearTokens();
    profile.value = null;
    // 退出或登录态失效时清空持久化页签，避免切换账号后残留
    useTagsViewStore().reset();
  }

  return { profile, login, fetchProfile, logout, resetLocal };
});
