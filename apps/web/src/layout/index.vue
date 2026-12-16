<template>
  <el-container class="app-layout">
    <el-aside
      class="app-aside"
      :width="appStore.collapsed ? 'var(--app-aside-collapsed-width)' : 'var(--app-aside-width)'"
    >
      <Sidebar />
    </el-aside>

    <el-container class="app-main-container">
      <el-header class="app-header" height="var(--app-header-height)">
        <Navbar />
      </el-header>
      <TagsView />
      <el-main class="app-main">
        <AppMain />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
/**
 * 后台整体布局：左侧边栏 + 顶部导航栏 + 多页签 + 主内容区。
 * 侧边栏宽度随 appStore.collapsed 在展开/折叠两个 CSS 变量之间切换，由样式过渡动画衔接。
 */
import { useAppStore } from '@/store/app';
import AppMain from './components/AppMain.vue';
import Navbar from './components/Navbar.vue';
import Sidebar from './components/Sidebar.vue';
import TagsView from './components/TagsView.vue';

const appStore = useAppStore();
</script>
