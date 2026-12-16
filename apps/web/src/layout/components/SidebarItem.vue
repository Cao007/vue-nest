<template>
  <el-sub-menu v-if="item.type === 'dir'" :index="item.path || `dir-${item.id}`">
    <template #title>
      <el-icon v-if="item.icon"><component :is="item.icon" /></el-icon>
      <span>{{ item.name }}</span>
    </template>
    <SidebarItem v-for="child in visibleChildren" :key="child.id" :item="child" />
  </el-sub-menu>

  <el-menu-item v-else :index="item.path">
    <el-icon v-if="item.icon"><component :is="item.icon" /></el-icon>
    <template #title>{{ item.name }}</template>
  </el-menu-item>
</template>

<script setup lang="ts">
import type { MenuItem } from '@/api/types';
import { computed } from 'vue';

defineOptions({ name: 'SidebarItem' });

const props = defineProps<{ item: MenuItem }>();

const visibleChildren = computed(() =>
  (props.item.children ?? []).filter((child) => child.type !== 'button' && child.visible === 1)
);
</script>
