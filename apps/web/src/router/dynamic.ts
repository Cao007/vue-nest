import type { MenuItem } from '@/api/types';
import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';

/** 所有页面组件，后端只需返回相对路径（如 system/user/index） */
const viewModules = import.meta.glob<{ default: Component }>('../views/**/*.vue');

/**
 * 把后端菜单拍平成 Layout 的子路由：
 * - 路径直接使用后端配置的绝对路径，避免多级菜单嵌套带来的相对路径换算问题；
 * - path 必须是以 / 开头的静态路径，含 : 或 * 时会被 vue-router 当作参数/通配段，可能与静态路由冲突，因此跳过并告警；
 * - component 字段按 `views/<component>.vue` 或 `views/<component>/index.vue` 两种约定查找，找不到时仅告警并跳过，不阻断其余路由；
 * - button 类型只代表权限点，不生成路由；路由 name 统一为 Menu{id} 以避免与菜单同名冲突。
 */
export function buildDynamicRoutes(menus: MenuItem[]): RouteRecordRaw[] {
  const routes: RouteRecordRaw[] = [];

  const walk = (items: MenuItem[]): void => {
    items.forEach((item) => {
      if (item.type === 'button') return;

      if (item.type === 'menu' && item.component) {
        const loader =
          viewModules[`../views/${item.component}.vue`] ??
          viewModules[`../views/${item.component}/index.vue`];

        if (!loader) {
          console.warn(`[router] 未找到菜单 ${item.name} 对应的组件：${item.component}`);
        } else if (!item.path.startsWith('/') || item.path.includes(':') || item.path.includes('*')) {
          console.warn(
            `[router] 菜单 ${item.name} 的路由地址不合法（需以 / 开头且不含 : 与 *），已跳过：${item.path}`
          );
        } else {
          routes.push({
            path: item.path,
            name: `Menu${item.id}`,
            component: loader,
            meta: {
              title: item.name,
              icon: item.icon,
              keepAlive: item.keepAlive === 1,
              hidden: item.visible === 0,
              menuId: item.id
            }
          });
        }
      }

      if (item.children?.length) walk(item.children);
    });
  };

  walk(menus);
  return routes;
}
