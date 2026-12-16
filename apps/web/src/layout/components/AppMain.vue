<template>
  <router-view v-slot="{ Component, route }">
    <transition name="fade-transform" mode="out-in">
      <component :is="Component" :key="route.path" />
    </transition>
  </router-view>
</template>

<script setup lang="ts">
// 页面缓存扩展点：如需 keep-alive，可在此处按 route.meta.keepAlive 包裹 <keep-alive>
</script>
