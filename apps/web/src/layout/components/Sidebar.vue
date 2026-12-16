<template>
  <div class="app-logo">
    <el-icon :size="24" color="var(--el-color-primary)"><Platform /></el-icon>
    <span v-show="!appStore.collapsed" class="app-logo__title">{{ title }}</span>
  </div>

  <el-scrollbar class="app-sidebar-scroll">
    <el-menu
      class="app-sidebar"
      :default-active="activePath"
      :collapse="appStore.collapsed"
      :collapse-transition="false"
      router
      unique-opened
    >
      <SidebarItem v-for="item in menuItems" :key="item.id" :item="item" />
    </el-menu>
  </el-scrollbar>
</template>

<script setup lang="ts">
import { useAppStore } from '@/store/app';
import { usePermissionStore } from '@/store/permission';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import SidebarItem from './SidebarItem.vue';

/**
 * 侧边栏菜单：数据来自 permissionStore.menus（后端返回的权限菜单树）。
 * el-menu 开启 router 模式，菜单项 index 即路由 path，点击直接跳转；默认语言取 VITE_APP_TITLE，缺省走 i18n。
 */
const appStore = useAppStore();
const permissionStore = usePermissionStore();
const route = useRoute();
const { t } = useI18n();

const envTitle = import.meta.env.VITE_APP_TITLE;
const title = computed(() => envTitle || t('app.title'));

/** 只展示目录与页面，按钮与隐藏菜单不进侧边栏 */
const menuItems = computed(() =>
  permissionStore.menus.filter((item) => item.type !== 'button' && item.visible === 1)
);

const activePath = computed(() => route.path);
</script>
