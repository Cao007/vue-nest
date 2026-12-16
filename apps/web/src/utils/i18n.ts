import i18n from '@/locales';
import { getMenuTitleKey } from '@/locales/menu';
import type { RouteLocationNormalized } from 'vue-router';

type TranslateFn = (key: string, named?: Record<string, unknown>) => string;

/** 供组件外（请求拦截器、store、校验函数）使用的全局翻译函数 */
export const translate: TranslateFn = (key, named) =>
  (i18n.global.t as unknown as TranslateFn)(key, named ?? {});

/** 菜单/路由标题翻译：优先按 path 查内置菜单 key，其次尝试把标题当作 i18n key，最后回退原文 */
export function translateMenuTitle(path: string | undefined, fallback: string): string {
  const menuKey = getMenuTitleKey(path);
  return menuKey ? translate(menuKey) : fallback;
}

export function resolveRouteTitle(path: string, rawTitle?: string): string {
  const menuKey = getMenuTitleKey(path);
  if (menuKey) return translate(menuKey);
  if (rawTitle && i18n.global.te(rawTitle)) return translate(rawTitle);
  return rawTitle ?? '';
}

/** 更新浏览器标签页标题，语言切换与路由跳转共用 */
export function updateDocumentTitle(route: Pick<RouteLocationNormalized, 'path' | 'meta'>): void {
  const appTitle = import.meta.env.VITE_APP_TITLE || translate('app.title');
  const rawTitle = route.meta?.title as string | undefined;
  const pageTitle = rawTitle ? resolveRouteTitle(route.path, rawTitle) : '';
  document.title = pageTitle ? `${pageTitle} - ${appTitle}` : appTitle;
}
