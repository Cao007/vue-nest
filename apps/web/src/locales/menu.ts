/**
 * 后端内置菜单 path -> i18n key 的映射。
 * 菜单表仍保存中文 name 作为兜底，命中映射时按当前语言翻译；自定义菜单未命中则直接展示后端名称。
 */
const MENU_TITLE_KEYS: Record<string, string> = {
  '/dashboard': 'menu.dashboard',
  '/profile': 'menu.profile',
  '/system': 'menu.system',
  '/system/user': 'menu.systemUser',
  '/system/role': 'menu.systemRole',
  '/system/menu': 'menu.systemMenu',
  '/system/dict': 'menu.systemDict',
  '/system/config': 'menu.systemConfig',
  '/system/job': 'menu.systemJob',
  '/log': 'menu.log',
  '/log/operation': 'menu.logOperation',
  '/log/login': 'menu.logLogin'
};

export function getMenuTitleKey(path?: string): string | undefined {
  if (!path) return undefined;
  return MENU_TITLE_KEYS[path];
}
