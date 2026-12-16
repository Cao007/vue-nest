import { applyLocale, LOCALE_STORAGE_KEY, resolveInitialLocale, type AppLocale } from '@/locales';
import { defineStore } from 'pinia';
import { ref } from 'vue';

const COLLAPSED_KEY = 'app_sidebar_collapsed';
const DARK_KEY = 'app_dark_mode';

/** 应用级 UI 状态：侧边栏折叠、暗色模式、界面语言 */
export const useAppStore = defineStore('app', () => {
  const collapsed = ref(localStorage.getItem(COLLAPSED_KEY) === '1');
  const dark = ref(localStorage.getItem(DARK_KEY) === '1');
  const locale = ref<AppLocale>(resolveInitialLocale());

  function applyDark(): void {
    document.documentElement.classList.toggle('dark', dark.value);
  }

  function toggleCollapsed(): void {
    collapsed.value = !collapsed.value;
    localStorage.setItem(COLLAPSED_KEY, collapsed.value ? '1' : '0');
  }

  function toggleDark(): void {
    dark.value = !dark.value;
    localStorage.setItem(DARK_KEY, dark.value ? '1' : '0');
    applyDark();
  }

  function setLocale(value: AppLocale): void {
    locale.value = value;
    localStorage.setItem(LOCALE_STORAGE_KEY, value);
    applyLocale(value);
  }

  applyDark();
  applyLocale(locale.value);

  return { collapsed, dark, locale, toggleCollapsed, toggleDark, setLocale };
});
