# IconPicker 图标选择器

点击输入框弹出图标搜索面板，以网格形式展示 Element Plus 全量图标，点击即选中。文件：`apps/web/src/components/IconPicker.vue`。

## 基础用法

`v-model` 绑定图标组件名（与菜单表 `icon` 字段一致），支持清空：

```vue
<template>
  <IconPicker v-model="form.icon" />
</template>

<script setup lang="ts">
import IconPicker from '@/components/IconPicker.vue';
</script>
```

## API

### Attributes

| 属性名        | 说明                            | 类型     | 默认值                          |
| ------------- | ------------------------------- | -------- | ------------------------------- |
| `modelValue`  | 当前选中的图标名                | `string` | `''`                            |
| `placeholder` | 输入框占位文案，不传走内置 i18n | `string` | `请选择图标` / `Select an icon` |

### Events

| 事件名              | 说明                 | 回调参数          |
| ------------------- | -------------------- | ----------------- |
| `update:modelValue` | 选中或清空图标时触发 | `(value: string)` |

### Slots

无自定义插槽。

### Exposes

无额外暴露。

## 行为说明

- 图标列表来自 `@element-plus/icons-vue` 全量导出，按名称排序展示。
- 弹层顶部搜索框按图标名做不区分大小写的包含匹配，关闭弹层时自动清空关键字。
- 输入框前缀实时预览当前图标；已选时右侧出现清空按钮，点击清空绑定值。
- 项目已在 `main.ts` 全量注册 Element Plus 图标，所选图标名可直接用于 `<component :is="iconName" />`。
