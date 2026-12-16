import dayjs from 'dayjs';
import 'dayjs/locale/en';
import 'dayjs/locale/zh-cn';
import { createI18n } from 'vue-i18n';
import enUS from './en-US';
import zhCN from './zh-CN';

/**
 * i18n 初始化：vue-i18n 语言包切换 + dayjs 语言联动 + html lang 同步。
 * 模块加载时立即把初始语言应用到 vue-i18n/dayjs/dom，因此必须在任何翻译调用前被引入（utils/i18n.ts 已引入）。
 */
export type AppLocale = 'zh-CN' | 'en-US';

export const SUPPORTED_LOCALES: AppLocale[] = ['zh-CN', 'en-US'];
export const LOCALE_STORAGE_KEY = 'app_locale';

const DAYJS_LOCALES: Record<AppLocale, string> = {
  'zh-CN': 'zh-cn',
  'en-US': 'en'
};

/** 优先读取本地保存的语言，否则根据浏览器语言自动选择 */
export function resolveInitialLocale(): AppLocale {
  const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (saved === 'zh-CN' || saved === 'en-US') return saved;
  return navigator.language?.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US';
}

// legacy: false 使用 Composition API 模式，globalInjection 让模板可直接使用 $t
const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: resolveInitialLocale(),
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zhCN,
    'en-US': enUS
  }
});

/** 同步 vue-i18n、dayjs 与 html lang，保证切换语言后运行时立即生效 */
export function applyLocale(locale: AppLocale): void {
  (i18n.global.locale as unknown as { value: string }).value = locale;
  dayjs.locale(DAYJS_LOCALES[locale]);
  document.documentElement.setAttribute('lang', locale);
}

applyLocale(i18n.global.locale.value as AppLocale);

export default i18n;
