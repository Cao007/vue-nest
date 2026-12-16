import { usePermissionStore } from '@/store/permission';
import { useTagsViewStore } from '@/store/tags-view';
import { useUserStore } from '@/store/user';
import { getAccessToken } from '@/utils/auth';
import NProgress from 'nprogress';
import type { Router } from 'vue-router';

NProgress.configure({ showSpinner: false });

const APP_TITLE = import.meta.env.VITE_APP_TITLE || '中后台管理系统';

/**
 * 路由守卫：
 * 1. 未登录 -> 登录页（带 redirect）；
 * 2. 已登录但未加载权限 -> 拉取 profile，动态挂载路由后重新导航；
 * 3. 已加载 -> 直接放行。
 */
export function setupRouterGuard(router: Router): void {
  router.beforeEach(async (to) => {
    NProgress.start();

    document.title = to.meta?.title ? `${to.meta.title as string} - ${APP_TITLE}` : APP_TITLE;

    const permissionStore = usePermissionStore();
    const userStore = useUserStore();

    if (!getAccessToken()) {
      if (to.path === '/login') return true;
      return { path: '/login', query: { redirect: to.fullPath } };
    }

    if (to.path === '/login') return { path: '/' };

    if (!permissionStore.loaded) {
      try {
        const profile = await userStore.fetchProfile();
        permissionStore.setProfile(profile);
        permissionStore.routes.forEach((route) => router.addRoute('Layout', route));
        router.addRoute({ path: '/:pathMatch(.*)*', name: 'CatchAll', redirect: '/404' });
        // 重新进入目标路由，让新挂载的路由生效
        return { ...to, replace: true };
      } catch {
        userStore.resetLocal();
        permissionStore.reset();
        return { path: '/login', query: { redirect: to.fullPath } };
      }
    }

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
