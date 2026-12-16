<template>
  <el-breadcrumb separator="/">
    <el-breadcrumb-item :to="{ path: '/' }">首页</el-breadcrumb-item>
    <el-breadcrumb-item v-for="item in trail" :key="item.id">{{ item.name }}</el-breadcrumb-item>
  </el-breadcrumb>
</template>

<script setup lang="ts">
import { usePermissionStore } from '@/store/permission';
import { findMenuTrail } from '@/utils/tree';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const permissionStore = usePermissionStore();
const route = useRoute();

const trail = computed(() => {
  const items = findMenuTrail(permissionStore.menus, route.path);
  // 首页已单独展示，避免重复
  return items.filter((item) => item.path !== '/dashboard');
});
</script>
