import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { RouteLocationNormalizedLoaded } from 'vue-router';

export interface TagView {
  path: string;
  title: string;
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

  function persist(): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(visitedViews.value));
  }

  // 仅记录有 title 且未标记 hidden 的路由（404/403 等错误页不生成页签）；按 path 去重
  function addView(route: RouteLocationNormalizedLoaded): void {
    const title = route.meta?.title as string | undefined;
    if (!title || route.meta?.hidden) return;
    if (visitedViews.value.some((view) => view.path === route.path)) return;
    visitedViews.value.push({ path: route.path, title });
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

  return { visitedViews, addView, delView, moveViewTo, delOthers, delAll, reset };
});
