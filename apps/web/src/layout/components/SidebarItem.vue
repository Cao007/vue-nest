<template>
  <el-sub-menu v-if="item.type === 'dir'" :index="item.path || `dir-${item.id}`">
    <template #title>
      <el-icon v-if="item.icon"><component :is="item.icon" /></el-icon>
      <span>{{ title }}</span>
    </template>
    <SidebarItem v-for="child in visibleChildren" :key="child.id" :item="child" />
  </el-sub-menu>

  <el-menu-item v-else :index="item.path">
    <el-icon v-if="item.icon"><component :is="item.icon" /></el-icon>
    <template #title>{{ title }}</template>
  </el-menu-item>
</template>

<script setup lang="ts">
/**
 * 侧边栏菜单项递归组件：dir 类型渲染 el-sub-menu（无 path 时用 dir-{id} 作为 index 避免冲突），
 * 其余渲染 el-menu-item；子级同样过滤按钮与隐藏项。
 */
import type { MenuItem } from '@/api/types';
import { translateMenuTitle } from '@/utils/i18n';
import { computed } from 'vue';

defineOptions({ name: 'SidebarItem' });

const props = defineProps<{ item: MenuItem }>();

const visibleChildren = computed(() =>
  (props.item.children ?? []).filter((child) => child.type !== 'button' && child.visible === 1)
);

const title = computed(() => translateMenuTitle(props.item.path, props.item.name));
</script>
