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
import { useAppStore } from '@/store/app';
import AppMain from './components/AppMain.vue';
import Navbar from './components/Navbar.vue';
import Sidebar from './components/Sidebar.vue';
import TagsView from './components/TagsView.vue';

const appStore = useAppStore();
</script>
