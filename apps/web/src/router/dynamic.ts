import type { MenuItem } from '@/api/types';
import { defineAsyncComponent, defineComponent, h, markRaw, type Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';

interface ViewModule {
  default: Component;
}

type ViewLoader = () => Promise<ViewModule>;

/** 所有页面组件，后端只需返回相对路径（如 system/user/index） */
const viewModules = import.meta.glob<ViewModule>('../views/**/*.vue');

function getViewLoader(item: MenuItem): ViewLoader | undefined {
  return viewModules[`../views/${item.component}.vue`] ?? viewModules[`../views/${item.component}/index.vue`];
}

function collectPagePaths(items: MenuItem[], paths = new Set<string>()): Set<string> {
  items.forEach((item) => {
    if (item.type === 'button') return;
    if (item.type === 'menu' && item.path && item.component && getViewLoader(item)) {
      paths.add(item.path);
    }
    if (item.children?.length) collectPagePaths(item.children, paths);
  });
  return paths;
}

/** 查找菜单树中首个能实际加载的页面；首页计算时优先排除隐藏菜单 */
export function findFirstPagePath(items: MenuItem[], visibleOnly = false): string {
  for (const item of items) {
    if (item.type === 'button' || (visibleOnly && item.visible === 0)) continue;
    if (item.type === 'menu' && item.path && item.component && getViewLoader(item)) {
      return item.path;
    }
    const childPath = item.children?.length ? findFirstPagePath(item.children, visibleOnly) : '';
    if (childPath) return childPath;
  }
  return '';
}

/** KeepAlive 按组件 name 匹配，使用与路由相同的唯一名称包装每个异步页面 */
function wrapPageComponent(name: string, loader: ViewLoader): Component {
  const AsyncPage = defineAsyncComponent(loader);
  // 路由记录会放入 Pinia 响应式状态，组件本身必须保持原始对象，避免 Vue 的 reactive component 警告
  return markRaw(
    defineComponent({
      name,
      setup: () => () => h(AsyncPage)
    })
  );
}

/**
 * 把后端菜单拍平成 Layout 的子路由：目录生成 redirect，页面生成具名缓存组件，
 * 并追加 Layout 的空路径子路由，让根路径进入当前账号的首个实际页面。
 */
export function buildDynamicRoutes(menus: MenuItem[]): RouteRecordRaw[] {
  const pagePaths = collectPagePaths(menus);
  const homePath = findFirstPagePath(menus, true) || findFirstPagePath(menus);
  const routes: RouteRecordRaw[] = [
    { path: '', name: 'RootRedirect', redirect: homePath || '/404', meta: { hidden: true } }
  ];

  const walk = (items: MenuItem[]): void => {
    items.forEach((item) => {
      if (item.type === 'button') return;

      if (item.type === 'dir' && item.path) {
        const redirect = pagePaths.has(item.redirect)
          ? item.redirect
          : findFirstPagePath(item.children ?? [], true) || findFirstPagePath(item.children ?? []);
        if (redirect) {
          routes.push({
            path: item.path,
            name: `Dir${item.id}`,
            redirect,
            meta: { title: item.name, hidden: true }
          });
        }
      }

      if (item.type === 'menu' && item.path && item.component) {
        const loader = getViewLoader(item);
        if (!loader) {
          console.warn(`[router] 未找到菜单 ${item.name} 对应的组件：${item.component}`);
        } else {
          const name = `Menu${item.id}`;
          routes.push({
            path: item.path,
            name,
            component: wrapPageComponent(name, loader),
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
