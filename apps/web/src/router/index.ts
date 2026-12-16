import { createRouter, createWebHistory } from 'vue-router';
import { constantRoutes } from './routes';

/**
 * 动态路由由后端菜单驱动，在 permission.ts 的守卫中挂载到 Layout 下。
 * 使用 history 模式，部署时需把未匹配的路径回退到 index.html。
 */
const router = createRouter({
  history: createWebHistory(),
  routes: constantRoutes,
  scrollBehavior: () => ({ top: 0 })
});

export default router;
