<template>
  <el-config-provider :locale="elementLocale">
    <router-view />
  </el-config-provider>
</template>

<script setup lang="ts">
/**
 * 根组件：用 el-config-provider 把 Element Plus 组件语言绑定到 appStore.locale，
 * 并监听语言变化同步刷新浏览器标签页标题。
 */
import { useAppStore } from '@/store/app';
import { updateDocumentTitle } from '@/utils/i18n';
import en from 'element-plus/es/locale/lang/en';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';

const appStore = useAppStore();
const route = useRoute();

// 初始化主题（暗色模式）与语言
const elementLocale = computed(() => (appStore.locale === 'zh-CN' ? zhCn : en));

// 切换语言时 Element Plus 由 ConfigProvider 自动更新，这里同步刷新标签页标题
watch(
  () => appStore.locale,
  () => updateDocumentTitle(route)
);
</script>
