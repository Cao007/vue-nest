import type { App } from 'vue';
import { usePermissionStore } from '@/store/permission';

/**
 * v-perms 指令：没有权限时隐藏元素。
 * 用法：<el-button v-perms="'system:user:create'">新增</el-button>
 * 也支持数组（满足任意一个即可）：v-perms="['a:b:c', 'd:e:f']"
 * 超管直接放行；绑定值为空视为不做校验。只在 mounted 时判定，权限数据在路由守卫中已加载完毕。
 * 用 display:none 而非 removeChild：表格行内按钮在重渲染时依赖原有 DOM 位置，直接摘除会让
 * Vue 的 patch 找不到锚点而抛 insertBefore 异常；隐藏元素语义等价且不破坏 DOM 结构。
 */
export function setupDirectives(app: App): void {
  app.directive('perms', {
    mounted(el: HTMLElement, binding) {
      const permissionStore = usePermissionStore();
      if (permissionStore.isSuperAdmin) return;

      const required = (Array.isArray(binding.value) ? binding.value : [binding.value]).filter(Boolean);
      if (required.length === 0) return;

      const granted = required.some((permission: string) => permissionStore.permissions.includes(permission));
      if (!granted) el.style.display = 'none';
    }
  });
}
