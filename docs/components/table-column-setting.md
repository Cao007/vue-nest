# TableColumnSetting 列设置

列显隐与拖拽排序的弹层入口，配合 `useTableColumns` 使用。文件：`apps/web/src/components/TableColumnSetting.vue`。

## 基础用法

```vue
<template>
  <TableColumnSetting :columns="columns" @toggle="setVisible" @move="move" @reset="reset" />
</template>

<script setup lang="ts">
import { useTableColumns } from '@/composables/useTableColumns';

const { columns, setVisible, move, reset } = useTableColumns('system:notice', [
  { key: 'title', prop: 'title', label: '标题' },
  { key: 'status', prop: 'status', label: '状态' }
]);
</script>
```

## API

### Attributes

| 属性名    | 说明                                              | 类型            | 默认值 |
| --------- | ------------------------------------------------- | --------------- | ------ |
| `columns` | 全量列定义，传 `useTableColumns` 返回的 `columns` | `TableColumn[]` | —      |

### Events

| 事件名   | 说明                | 类型                                      |
| -------- | ------------------- | ----------------------------------------- |
| `toggle` | 勾选 / 取消勾选某列 | `(key: string, visible: boolean) => void` |
| `move`   | 拖拽调整列顺序      | `(from: number, to: number) => void`      |
| `reset`  | 点击重置按钮        | `() => void`                              |

### Slots

无自定义插槽。

### Exposes

无额外暴露。

## 说明

组件内部使用 `el-popover` + `el-button` 触发器与原生 HTML5 拖拽，触发按钮标题、提示文案与重置按钮均已接入 i18n，无需额外传文案。
