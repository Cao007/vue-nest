import { createRouter, createWebHistory } from 'vue-router';
import { constantRoutes } from './routes';

/**
 * 动态路由由后端菜单驱动，在 permission.ts 的守卫中挂载到 Layout 下。
 * 使用 history 模式，部署时需把未匹配的路径回退到 index.html。
 */
const router = createRouter({
  history: createWebHistory(),
  routes: constantRoutes,
  // 切换路由始终回到页面顶部（实际滚动容器由主内容区样式控制）
  scrollBehavior: () => ({ top: 0 })
});

export default router;
