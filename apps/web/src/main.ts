import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '@admin/shared';
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import ElementPlus from 'element-plus';
import en from 'element-plus/es/locale/lang/en';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import * as ElementPlusIconsVue from '@element-plus/icons-vue';

import 'element-plus/dist/index.css';
import 'element-plus/theme-chalk/dark/css-vars.css';
import 'nprogress/nprogress.css';
import '@/styles/index.scss';

import App from './App.vue';
import router from './router';
import { setupRouterGuard } from './permission';
import { setupDirectives } from './directives';
import i18n from './locales';

/**
 * 应用入口：注册 Pinia、i18n、Router、Element Plus 与全局指令，并在挂载前安装路由守卫。
 * 注意：store 的初始化（暗色主题/语言）在 App.vue 使用 useAppStore 时触发，因此需在 Pinia 安装之后。
 */
const app = createApp(App);

// 全量注册 Element Plus 图标，菜单里可直接用图标名
Object.entries(ElementPlusIconsVue).forEach(([key, component]) => {
  app.component(key, component);
});

app.use(createPinia());
app.use(i18n);
app.use(router);
app.use(ElementPlus, { locale: i18n.global.locale.value === 'zh-CN' ? zhCn : en });

setupDirectives(app);
setupRouterGuard(router);

// 其他标签页退出或切换账号时重载，清理旧身份、动态路由与缓存；静默刷新 token 不打断当前页面
window.addEventListener('storage', (event) => {
  if (event.storageArea !== localStorage) return;
  const tokenRemoved =
    event.newValue === null && (event.key === ACCESS_TOKEN_KEY || event.key === REFRESH_TOKEN_KEY);
  if (event.key === null || tokenRemoved) window.location.reload();
});

app.mount('#app');
