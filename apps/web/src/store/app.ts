import { applyLocale, LOCALE_STORAGE_KEY, resolveInitialLocale, type AppLocale } from '@/locales';
import { defineStore } from 'pinia';
import { ref } from 'vue';

// 以下 UI 偏好直接存 localStorage，store 创建时同步读取并立即应用，避免刷新闪烁
const COLLAPSED_KEY = 'app_sidebar_collapsed';
const DARK_KEY = 'app_dark_mode';

/** 应用级 UI 状态：侧边栏折叠、暗色模式、界面语言 */
export const useAppStore = defineStore('app', () => {
  const collapsed = ref(localStorage.getItem(COLLAPSED_KEY) === '1');
  const dark = ref(localStorage.getItem(DARK_KEY) === '1');
  const locale = ref<AppLocale>(resolveInitialLocale());

  // 与 element-plus/theme-chalk/dark/css-vars.css 约定一致：html.dark 驱动暗色变量
  function applyDark(): void {
    document.documentElement.classList.toggle('dark', dark.value);
  }

  function toggleCollapsed(): void {
    collapsed.value = !collapsed.value;
    localStorage.setItem(COLLAPSED_KEY, collapsed.value ? '1' : '0');
  }

  /** 切换暗色模式：持久化并立即切换 html.dark；暗色仅跟随用户手动切换，不监听系统配色 */
  function toggleDark(): void {
    dark.value = !dark.value;
    localStorage.setItem(DARK_KEY, dark.value ? '1' : '0');
    applyDark();
  }

  /** 切换界面语言：写 localStorage 并同步 vue-i18n、dayjs、html lang */
  function setLocale(value: AppLocale): void {
    locale.value = value;
    localStorage.setItem(LOCALE_STORAGE_KEY, value);
    applyLocale(value);
  }

  applyDark();
  applyLocale(locale.value);

  return { collapsed, dark, locale, toggleCollapsed, toggleDark, setLocale };
});
