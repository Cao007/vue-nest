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

app.mount('#app');
