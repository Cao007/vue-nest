import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { RouteLocationNormalizedLoaded, RouteRecordRaw } from 'vue-router';

export interface TagView {
  path: string;
  title: string;
  name?: string;
  keepAlive?: boolean;
  affix?: boolean;
}

const STORAGE_KEY = 'admin:visited-views';

// 读取时校验结构，存储内容被手动修改或版本变化时丢弃非法项
function readStoredViews(): TagView[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TagView =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as TagView).path === 'string' &&
        typeof (item as TagView).title === 'string'
    );
  } catch {
    // 存储内容损坏时退回空列表，不影响页面渲染
    return [];
  }
}

/** 多页签导航：已访问页签随当前浏览器会话持久化，刷新页面不丢失 */
export const useTagsViewStore = defineStore('tagsView', () => {
  const visitedViews = ref<TagView[]>(readStoredViews());
  // include 只接收已打开且允许缓存的组件名，删除页签时会同步移除对应缓存
  const cachedViews = computed(() =>
    visitedViews.value.flatMap((view) => (view.keepAlive && view.name ? [view.name] : []))
  );

  function persist(): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(visitedViews.value));
  }

  function toTagView(route: RouteRecordRaw, homePath: string, fallbackTitle?: string): TagView {
    return {
      path: route.path,
      title: (route.meta?.title as string | undefined) ?? fallbackTitle ?? route.path,
      name: typeof route.name === 'string' ? route.name : '',
      keepAlive: route.meta?.keepAlive === true,
      affix: route.path === homePath
    };
  }

  // 仅记录有 title 且未标记 hidden 的路由（404/403 等错误页不生成页签）；按 path 去重
  function addView(route: RouteLocationNormalizedLoaded, homePath = ''): void {
    const title = route.meta?.title as string | undefined;
    if (!title || route.meta?.hidden) return;
    if (visitedViews.value.some((view) => view.path === route.path)) return;
    visitedViews.value.push({
      path: route.path,
      title,
      name: typeof route.name === 'string' ? route.name : '',
      keepAlive: route.meta?.keepAlive === true,
      affix: route.path === homePath
    });
    persist();
  }

  /** profile 加载后剔除无权限页签，并补齐缓存元数据；固定首页也必须存在于当前动态路由中 */
  function filterViews(routes: RouteRecordRaw[], homePath: string): void {
    const pages = new Map<string, RouteRecordRaw>();
    routes.forEach((route) => {
      if (route.path && 'component' in route && route.component && typeof route.name === 'string') {
        pages.set(route.path, route);
      }
    });

    visitedViews.value = visitedViews.value.flatMap((view) => {
      const route = pages.get(view.path);
      return route ? [toTagView(route, homePath, view.title)] : [];
    });

    const homeRoute = pages.get(homePath);
    if (homeRoute && !visitedViews.value.some((view) => view.path === homePath)) {
      visitedViews.value.unshift(toTagView(homeRoute, homePath));
    }
    persist();
  }

  function delView(path: string): void {
    visitedViews.value = visitedViews.value.filter((view) => view.path !== path);
    persist();
  }

  /** 拖拽排序：把 path 标签移动到移除后的第 index 个位置（index 越界会被钳制到合法范围） */
  function moveViewTo(path: string, index: number): void {
    const from = visitedViews.value.findIndex((view) => view.path === path);
    if (from < 0) return;
    const target = Math.max(0, Math.min(index, visitedViews.value.length - 1));
    if (from === target) return;
    const [moved] = visitedViews.value.splice(from, 1);
    visitedViews.value.splice(target, 0, moved);
    persist();
  }

  function delOthers(path: string): void {
    visitedViews.value = visitedViews.value.filter((view) => view.path === path);
    persist();
  }

  function delAll(): void {
    visitedViews.value = [];
    persist();
  }

  function reset(): void {
    visitedViews.value = [];
    persist();
  }

  return { visitedViews, cachedViews, addView, filterViews, delView, moveViewTo, delOthers, delAll, reset };
});
