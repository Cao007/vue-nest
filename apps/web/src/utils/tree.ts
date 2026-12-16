import type { MenuItem } from '@/api/types';

/** 在菜单树中查找某个路径的完整链路（用于面包屑） */
export function findMenuTrail(menus: MenuItem[], path: string): MenuItem[] {
  const trail: MenuItem[] = [];

  const walk = (items: MenuItem[], ancestors: MenuItem[]): boolean => {
    for (const item of items) {
      const nextAncestors = [...ancestors, item];
      if (item.path === path && item.type !== 'button') {
        trail.push(...nextAncestors);
        return true;
      }
      if (item.children?.length && walk(item.children, nextAncestors)) return true;
    }
    return false;
  };

  walk(menus, []);
  return trail;
}
