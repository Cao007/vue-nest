import type { App } from 'vue';
import { usePermissionStore } from '@/store/permission';

/**
 * v-perms 指令：没有权限时直接移除元素。
 * 用法：<el-button v-perms="'system:user:create'">新增</el-button>
 * 也支持数组（满足任意一个即可）：v-perms="['a:b:c', 'd:e:f']"
 */
export function setupDirectives(app: App): void {
  app.directive('perms', {
    mounted(el: HTMLElement, binding) {
      const permissionStore = usePermissionStore();
      if (permissionStore.isSuperAdmin) return;

      const required = (Array.isArray(binding.value) ? binding.value : [binding.value]).filter(Boolean);
      if (required.length === 0) return;

      const granted = required.some((permission: string) => permissionStore.permissions.includes(permission));
      if (!granted) el.parentNode?.removeChild(el);
    }
  });
}
