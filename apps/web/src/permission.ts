import { usePermissionStore } from '@/store/permission';
import { useTagsViewStore } from '@/store/tags-view';
import { useUserStore } from '@/store/user';
import type { ProfileResult } from '@/api/types';
import { getAccessToken } from '@/utils/auth';
import { updateDocumentTitle } from '@/utils/i18n';
import { isAxiosError } from 'axios';
import NProgress from 'nprogress';
import type { Router } from 'vue-router';

NProgress.configure({ showSpinner: false });

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const BACKEND_WAIT_INTERVAL = 500;
const BACKEND_WAIT_ATTEMPTS = 20;

/** 后端重启、代理不可达等瞬时故障：请求没有响应或返回 5xx */
function isTransientError(error: unknown): boolean {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  return !error.response || (status !== undefined && status >= 500);
}

/** 等待后端恢复健康：调用公开健康检查接口，不触发登录态逻辑与错误提示 */
async function waitForBackend(): Promise<boolean> {
  for (let attempt = 0; attempt < BACKEND_WAIT_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      if (response.ok) return true;
    } catch {
      // 后端尚未恢复，继续等待
    }
    await new Promise((resolve) => window.setTimeout(resolve, BACKEND_WAIT_INTERVAL));
  }
  return false;
}

/** 拉取 profile：开发态刚写入生成代码触发后端重启时，自动等待健康检查恢复后重试一次 */
async function loadProfile(userStore: ReturnType<typeof useUserStore>): Promise<ProfileResult> {
  try {
    return await userStore.fetchProfile();
  } catch (error) {
    if (!isTransientError(error)) throw error;
    const recovered = await waitForBackend();
    if (!recovered) throw error;
    return userStore.fetchProfile();
  }
}

/**
 * 路由守卫：
 * 1. 未登录 -> 登录页（带 redirect）；
 * 2. 已登录但未加载权限 -> 拉取 profile，动态挂载路由后重新导航；
 * 3. 已加载 -> 校验 meta.perms（超管直通）后放行，无权限跳 /403。
 * 约定：动态路由统一挂在名为 Layout 的静态路由下，最后追加 CatchAll 兜底 404；
 * afterEach 负责结束进度条并把当前页加入多页签，onError 兜底关闭进度条。
 */
export function setupRouterGuard(router: Router): void {
  router.beforeEach(async (to) => {
    NProgress.start();

    updateDocumentTitle(to);

    // 公开页面（如大屏分享页）无需登录，也不加载权限与动态路由
    if (to.meta.public) return true;

    const permissionStore = usePermissionStore();
    const userStore = useUserStore();

    if (!getAccessToken()) {
      if (to.path === '/login') return true;
      return { path: '/login', query: { redirect: to.fullPath } };
    }

    if (to.path === '/login') return { path: '/' };

    if (!permissionStore.loaded) {
      try {
        const profile = await loadProfile(userStore);
        permissionStore.setProfile(profile);
        permissionStore.routes.forEach((route) => router.addRoute('Layout', route));
        router.addRoute({ path: '/:pathMatch(.*)*', name: 'CatchAll', redirect: '/404' });
        // 重新进入目标路由，让新挂载的路由生效
        return { ...to, replace: true };
      } catch (error) {
        // beforeEach 返回 false 不会触发 afterEach，这里手动结束进度条，避免进度条一直挂着
        NProgress.done();
        // 瞬时网络故障（如后端重启未完成）不清空登录态，仅中止本次导航，待后端恢复后刷新即可
        if (isTransientError(error)) return false;
        // 登录态失效（401 等）：动态路由只有 addRoute 没有 removeRoute，客户端跳转无法清掉旧账号的路由，
        // 因此整页跳转登录页，让路由表随页面重载彻底重建；BASE_URL 兼容子路径部署
        userStore.resetLocal();
        permissionStore.reset();
        const loginUrl = `${import.meta.env.BASE_URL}login?redirect=${encodeURIComponent(to.fullPath)}`;
        window.location.replace(loginUrl);
        return false;
      }
    }

    // 路由级权限：meta.perms 声明所需权限码（超管直通），无权限时跳 403
    const requiredPerms = to.meta.perms as string | string[] | undefined;
    if (requiredPerms && !permissionStore.hasPermission(requiredPerms)) return { path: '/403' };

    return true;
  });

  router.afterEach((to) => {
    NProgress.done();
    useTagsViewStore().addView(to);
  });

  router.onError(() => {
    NProgress.done();
  });
}
