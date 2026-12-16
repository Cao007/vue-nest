<template>
  <router-view />
</template>

<script setup lang="ts">
import { useAppStore } from '@/store/app';

// 初始化主题（暗色模式）
useAppStore();
</script>
