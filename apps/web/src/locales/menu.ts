/**
 * 后端内置菜单 path -> i18n key 的映射。
 * 菜单表仍保存中文 name 作为兜底，命中映射时按当前语言翻译；自定义菜单未命中则直接展示后端名称。
 */
const MENU_TITLE_KEYS: Record<string, string> = {
  '/dashboard': 'menu.dashboard',
  '/screen': 'menu.screen',
  '/profile': 'menu.profile',
  '/system': 'menu.system',
  '/system/user': 'menu.systemUser',
  '/system/role': 'menu.systemRole',
  '/system/menu': 'menu.systemMenu',
  '/system/dict': 'menu.systemDict',
  '/system/config': 'menu.systemConfig',
  '/system/job': 'menu.systemJob',
  '/system/generator': 'menu.systemGenerator',
  '/log': 'menu.log',
  '/log/operation': 'menu.logOperation',
  '/log/login': 'menu.logLogin'
};

/** 按菜单/路由 path 精确匹配内置菜单的 i18n key，未配置的 path 返回 undefined（调用方回退后端名称） */
export function getMenuTitleKey(path?: string): string | undefined {
  if (!path) return undefined;
  return MENU_TITLE_KEYS[path];
}
