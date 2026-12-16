# DataTable 数据表格

基于 `el-table` 的轻量包装，由列定义驱动渲染与单元格插槽，统一列表页的表格写法。文件：`apps/web/src/components/DataTable.vue`。

## 基础用法

传入 `useTableColumns` 返回的 `visibleColumns`，其余 `el-table` 属性与事件原样透传：

```vue
<template>
  <DataTable v-loading="loading" :columns="visibleColumns" :data="list" border stripe>
    <template #status="{ row }">
      <el-tag v-if="row?.status !== undefined" :type="row.status === 1 ? 'success' : 'info'">
        {{ row.status === 1 ? '启用' : '停用' }}
      </el-tag>
    </template>
  </DataTable>
</template>

<script setup lang="ts">
import { useTableColumns } from '@/composables/useTableColumns';

const { visibleColumns } = useTableColumns('system:notice', [
  { key: 'title', prop: 'title', label: '标题' },
  { key: 'status', prop: 'status', label: '状态' }
]);
</script>
```

## API

### Attributes

| 属性名    | 说明                                                                             | 类型            | 默认值 |
| --------- | -------------------------------------------------------------------------------- | --------------- | ------ |
| `columns` | 已按显示状态与顺序排好的列定义，通常直接传 `useTableColumns` 的 `visibleColumns` | `TableColumn[]` | —      |

组件设置 `inheritAttrs: false`，除 `columns` 外的所有属性（如 `data`、`v-loading`、`border`、`stripe`、`height`）以及事件均通过 `$attrs` 透传给 `el-table`。

### Slots

| 插槽名         | 说明                                                                                      | 参数                     |
| -------------- | ----------------------------------------------------------------------------------------- | ------------------------ |
| `{key}`        | 按列 `key` 自定义单元格渲染；未传入时回退显示 `row[col.prop]`                             | `{ row, column, index }` |
| `{key}-header` | 自定义表头；仅当父组件传入该插槽时才渲染，作用域参数与 `el-table-column` 的 `header` 一致 | `{ column, index }`      |

> `el-table` 会使用空 row 预渲染列插槽，插槽内容必须做空值守卫（如 `v-if="row?.status !== undefined"`），否则组件可能拿到 `undefined` 报错或误发请求。

### Exposes

无额外暴露，表格实例方法与事件可通过模板 ref 或透传事件使用。

## 相关文档

- 列定义与偏好持久化：[useTableColumns](./use-table-columns.md)
- 列设置入口：[TableColumnSetting](./table-column-setting.md)
