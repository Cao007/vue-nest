import type { RouteRecordRaw } from 'vue-router';
import Layout from '@/layout/index.vue';

/**
 * 静态路由：无需权限即可访问；meta.title 为 i18n key。
 * 名为 Layout 的根路由是动态路由的挂载点（permission.ts 中 addRoute('Layout', route)），因此 name 不可随意改。
 */
export const constantRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: 'route.login', hidden: true }
  },
  {
    path: '/',
    name: 'Layout',
    component: Layout,
    redirect: '/dashboard',
    children: []
  },
  {
    // 大屏编辑器独立全屏布局，不挂在 Layout 下；仍需登录，且需要与列表页「编辑」按钮一致的权限（守卫校验 meta.perms）
    path: '/screen/editor/:id',
    name: 'ScreenEditor',
    component: () => import('@/views/screen/editor.vue'),
    meta: { title: 'route.screenEditor', hidden: true, perms: 'system:screen:update' }
  },
  {
    // 大屏公开分享页：meta.public 让路由守卫免登录放行
    path: '/screen/view/:token',
    name: 'ScreenView',
    component: () => import('@/views/screen/view.vue'),
    meta: { title: 'route.screenView', hidden: true, public: true }
  },
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/views/error/403.vue'),
    meta: { title: 'route.forbidden', hidden: true }
  },
  {
    path: '/404',
    name: 'NotFound',
    component: () => import('@/views/error/404.vue'),
    meta: { title: 'route.notFound', hidden: true }
  }
];
