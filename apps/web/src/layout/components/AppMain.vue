<template>
  <router-view v-slot="{ Component, route }">
    <transition name="fade-transform" mode="out-in">
      <component :is="Component" :key="route.path" />
    </transition>
  </router-view>
</template>

<script setup lang="ts">
/**
 * 主内容区路由出口：以 route.path 作为 key 强制切换页面时重新挂载，并套用 fade-transform 过渡。
 */
// 页面缓存扩展点：如需 keep-alive，可在此处按 route.meta.keepAlive 包裹 <keep-alive>
</script>
