import { usePermissionStore } from '@/store/permission';
import { useTagsViewStore } from '@/store/tags-view';
import { useUserStore } from '@/store/user';
import { getAccessToken } from '@/utils/auth';
import { updateDocumentTitle } from '@/utils/i18n';
import NProgress from 'nprogress';
import type { Router } from 'vue-router';

NProgress.configure({ showSpinner: false });

/**
 * 路由守卫：
 * 1. 未登录 -> 登录页（带 redirect）；
 * 2. 已登录但未加载权限 -> 拉取 profile，动态挂载路由后重新导航；
 * 3. 已加载 -> 直接放行。
 * 约定：动态路由统一挂在名为 Layout 的静态路由下，最后追加 CatchAll 兜底 404；
 * afterEach 负责结束进度条并把当前页加入多页签，onError 兜底关闭进度条。
 */
export function setupRouterGuard(router: Router): void {
  router.beforeEach(async (to) => {
    NProgress.start();

    updateDocumentTitle(to);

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
        useTagsViewStore().filterViews(permissionStore.routes, permissionStore.homePath);
        permissionStore.routes.forEach((route) => router.addRoute('Layout', route));
        router.addRoute({ path: '/:pathMatch(.*)*', name: 'CatchAll', redirect: '/404' });
        // 仅按路径重新匹配，不能携带旧的父路由 name，否则根路径会停留在 Layout 而不进入首页子路由
        return { path: to.path, query: to.query, hash: to.hash, replace: true };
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
    useTagsViewStore().addView(to, usePermissionStore().homePath);
  });

  router.onError(() => {
    NProgress.done();
  });
}
