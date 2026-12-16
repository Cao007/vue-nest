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

const permissionStore = usePermissionStore();
const route = useRoute();
const { t } = useI18n();

const trail = computed(() => {
  const items = findMenuTrail(permissionStore.menus, route.path);
  // 首页已单独展示，避免重复
  return items.filter((item) => item.path !== '/dashboard');
});
</script>
