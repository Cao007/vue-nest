import { defineStore } from 'pinia';
import { ref } from 'vue';

const COLLAPSED_KEY = 'app_sidebar_collapsed';
const DARK_KEY = 'app_dark_mode';

/** 应用级 UI 状态：侧边栏折叠、暗色模式 */
export const useAppStore = defineStore('app', () => {
  const collapsed = ref(localStorage.getItem(COLLAPSED_KEY) === '1');
  const dark = ref(localStorage.getItem(DARK_KEY) === '1');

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

  applyDark();

  return { collapsed, dark, toggleCollapsed, toggleDark };
});
