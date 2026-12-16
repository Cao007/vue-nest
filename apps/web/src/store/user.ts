import { getProfile, login as loginApi, logout as logoutApi } from '@/api/auth';
import type { LoginParams } from '@/api/auth';
import type { ProfileResult } from '@/api/types';
import { useTagsViewStore } from '@/store/tags-view';
import { clearTokens, setTokens } from '@/utils/auth';
import { defineStore } from 'pinia';
import { ref } from 'vue';

/** 当前登录用户：token 持久化 + 用户信息/权限一次性拉取 */
export const useUserStore = defineStore('user', () => {
  const profile = ref<ProfileResult | null>(null);

  async function login(params: LoginParams): Promise<void> {
    const data = await loginApi(params);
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

  function resetLocal(): void {
    clearTokens();
    profile.value = null;
    // 退出或登录态失效时清空持久化页签，避免切换账号后残留
    useTagsViewStore().reset();
  }

  return { profile, login, fetchProfile, logout, resetLocal };
});
