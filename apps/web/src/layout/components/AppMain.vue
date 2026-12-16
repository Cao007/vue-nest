<template>
  <router-view v-slot="{ Component, route }">
    <transition name="fade-transform" mode="out-in">
      <keep-alive :include="tagsViewStore.cachedViews">
        <component :is="Component" :key="route.path" />
      </keep-alive>
    </transition>
  </router-view>
</template>

<script setup lang="ts">
import { useTagsViewStore } from '@/store/tags-view';
import { watch } from 'vue';
import { useRoute } from 'vue-router';

/** 主内容区按页签中的组件名缓存页面，并在路由切换后滚动实际内容容器 */
const tagsViewStore = useTagsViewStore();
const route = useRoute();

watch(
  () => route.fullPath,
  () => {
    document.querySelector<HTMLElement>('.app-main')?.scrollTo({ top: 0 });
  },
  { flush: 'post' }
);
</script>
