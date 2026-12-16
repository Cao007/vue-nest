<template>
  <el-breadcrumb separator="/">
    <el-breadcrumb-item :to="{ path: '/' }">{{ t('menu.dashboard') }}</el-breadcrumb-item>
    <el-breadcrumb-item v-for="item in trail" :key="item.id">
      {{ translateMenuTitle(item.path, item.name) }}
    </el-breadcrumb-item>
  </el-breadcrumb>
</template>

<script setup lang="ts">
import { usePermissionStore } from '@/store/permission';
import { translateMenuTitle } from '@/utils/i18n';
import { findMenuTrail } from '@/utils/tree';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

/**
 * 面包屑：用当前路由 path 在权限菜单树中反查完整祖先链（findMenuTrail），
 * 标题经 translateMenuTitle 按内置菜单映射翻译，首页项固定展示并从链路中剔除避免重复。
 */
const permissionStore = usePermissionStore();
const route = useRoute();
const { t } = useI18n();

const trail = computed(() => {
  const items = findMenuTrail(permissionStore.menus, route.path);
  // 首页已单独展示，避免重复
  return items.filter((item) => item.path !== '/dashboard');
});
</script>
