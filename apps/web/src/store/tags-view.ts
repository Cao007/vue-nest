import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { RouteLocationNormalizedLoaded } from 'vue-router';

export interface TagView {
  path: string;
  title: string;
  affix?: boolean;
}

/** 多页签导航 */
export const useTagsViewStore = defineStore('tagsView', () => {
  const visitedViews = ref<TagView[]>([]);

  function addView(route: RouteLocationNormalizedLoaded): void {
    const title = route.meta?.title as string | undefined;
    if (!title || route.meta?.hidden) return;
    if (visitedViews.value.some((view) => view.path === route.path)) return;
    visitedViews.value.push({ path: route.path, title });
  }

  function delView(path: string): void {
    visitedViews.value = visitedViews.value.filter((view) => view.path !== path);
  }

  function delOthers(path: string): void {
    visitedViews.value = visitedViews.value.filter((view) => view.path === path);
  }

  function delAll(): void {
    visitedViews.value = [];
  }

  function reset(): void {
    visitedViews.value = [];
  }

  return { visitedViews, addView, delView, delOthers, delAll, reset };
});
