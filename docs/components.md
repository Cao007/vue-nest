# 前端组件文档

项目内通用组件位于 `apps/web/src/components/`，配套组合式函数位于 `apps/web/src/composables/`。这些组件统一了列表页的表格、列设置、分页与字典展示方式；其余交互优先直接使用 Element Plus 组件，不要重复封装。

## 组件一览

| 组件 / 组合式函数        | 职责                                               |
| ------------------------ | -------------------------------------------------- |
| `DataTable.vue`          | 基于 `el-table` 的配置化表格，列定义驱动渲染与插槽 |
| `TableColumnSetting.vue` | 列显隐与拖拽排序弹层                               |
| `Pagination.vue`         | 统一分页条，`v-model` 双向绑定页码与每页条数       |
| `DictTag.vue`            | 按字典编码与值渲染 `el-tag`                        |
| `useTableColumns.ts`     | 管理列定义、显隐、顺序及 `localStorage` 持久化     |

## 列表页标准组合

```vue
<template>
  <div class="page-card">
    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button v-perms="'system:notice:create'" type="primary" @click="openCreate">新增</el-button>
      </div>
      <div class="table-toolbar__right">
        <TableColumnSetting :columns="columns" @toggle="setVisible" @move="move" @reset="reset" />
        <el-tooltip :content="t('common.refresh')">
          <el-button :icon="Refresh" circle @click="loadData" />
        </el-tooltip>
      </div>
    </div>

    <DataTable v-loading="loading" :columns="visibleColumns" :data="list" border stripe>
      <template #status="{ row }">
        <!-- Element Plus 会用空 row 预渲染列插槽，必须先做空值守卫 -->
        <el-switch
          v-if="row?.status !== undefined"
          v-model="row.status"
          :active-value="1"
          :inactive-value="0"
        />
      </template>
      <template #actions="{ row }">
        <el-button v-perms="'system:notice:delete'" link type="danger" @click="handleDelete(row)"
          >删除</el-button
        >
      </template>
    </DataTable>

    <Pagination
      v-model:page="query.page"
      v-model:page-size="query.pageSize"
      :total="total"
      @change="loadData"
    />
  </div>
</template>

<script setup lang="ts">
import { useTableColumns } from '@/composables/useTableColumns';

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system:notice', [
  { key: 'title', prop: 'title', labelKey: 'system.notice.columns.title', minWidth: 160 },
  { key: 'status', prop: 'status', labelKey: 'system.notice.columns.status', width: 100, align: 'center' },
  { key: 'actions', labelKey: 'table.actions', width: 140, align: 'center', fixed: 'right' }
]);
</script>
```

## `useTableColumns`

```ts
useTableColumns(tableId: string, defaults: TableColumn[]): {
  columns: ComputedRef<TableColumn[]>;
  visibleColumns: ComputedRef<TableColumn[]>;
  setVisible: (key: string, visible: boolean) => void;
  move: (from: number, to: number) => void;
  reset: () => void;
}
```

### TableColumn 字段

| 字段                  | 类型                            | 说明                                          |
| --------------------- | ------------------------------- | --------------------------------------------- |
| `key`                 | `string`                        | 唯一键，同时作为 `DataTable` 的插槽名（必填） |
| `label`               | `string`                        | 列标题；传入 `labelKey` 时忽略该值            |
| `labelKey`            | `string`                        | 列标题的 i18n key，随语言切换实时翻译         |
| `prop`                | `string`                        | 字段路径，未提供插槽时回退显示该字段值        |
| `width` / `minWidth`  | `number \| string`              | 透传给 `el-table-column`                      |
| `align`               | `'left' \| 'center' \| 'right'` | 对齐方式                                      |
| `fixed`               | `boolean \| 'left' \| 'right'`  | 固定列                                        |
| `sortable`            | `boolean \| 'custom'`           | 排序                                          |
| `showOverflowTooltip` | `boolean`                       | 超长省略提示                                  |
| `visible`             | `boolean`                       | 默认是否显示，缺省为显示                      |

### 行为约定

- **持久化**：按 `tableId` 将 `{ order, hidden }` 差异写入 `localStorage` 的 `admin:table-columns:{tableId}`；读取时与默认列定义合并，**新增列自动追加到末尾**，不会因旧偏好丢失。
- **标题翻译**：`columns` 是计算属性，`labelKey` 通过 `useI18n().t()` 实时翻译，`TableColumnSetting` 与表头会随语言切换同步更新。
- **顺序调整**：`move(from, to)` 同时被拖拽排序与 `TableColumnSetting` 使用；`reset()` 恢复默认并清除本地存储。
- **空值异常**：本地存储损坏或清空时会自动回退默认列定义。

## `DataTable`

对 `el-table` 的轻量包装：`inheritAttrs: false`，除 `columns` 外的所有属性（如 `:data`、`v-loading`、`border`、`stripe`、`height`）原样透传给 `el-table`。

| Props / 插槽                               | 说明                                                                        |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| `columns: TableColumn[]`                   | 已按显示状态与顺序排好的列，直接传 `visibleColumns`                         |
| 默认插槽 `#<key>="{ row, column, index }"` | 按列的 `key` 提供自定义单元格渲染；未提供时回退显示 `row[col.prop]`         |
| 表头插槽 `#<key>-header="{ ... }"`         | 仅当传入时才渲染自定义表头，作用域参数与 `el-table-column` 的 `header` 一致 |

> `el-table` 会使用空 row 预渲染列插槽，插槽内容必须做空值守卫（如 `v-if="row?.status !== undefined"`），否则组件可能拿到 `undefined` 报错或误发请求。

## `TableColumnSetting`

| Props / Events           | 说明                                            |
| ------------------------ | ----------------------------------------------- |
| `columns: TableColumn[]` | 全量列定义（传 `useTableColumns` 的 `columns`） |
| `@toggle(key, visible)`  | 勾选 / 取消勾选某列                             |
| `@move(from, to)`        | 拖拽调整列顺序                                  |
| `@reset`                 | 点击重置按钮                                    |

组件内部使用 `el-popover` + `el-button` 触发器与原生 HTML5 拖拽，触发按钮与提示文案已接入 i18n，无需额外传文案。

## `Pagination`

| Props / Events      | 说明                                                        |
| ------------------- | ----------------------------------------------------------- |
| `total: number`     | 总条数                                                      |
| `v-model:page`      | 当前页                                                      |
| `v-model:page-size` | 每页条数，可选 `10 / 20 / 50 / 100`                         |
| `@change`           | 页码变化或每页条数变化时触发；切换每页条数会自动回到第 1 页 |

布局固定为 `total, sizes, prev, pager, next, jumper`，带背景样式；父组件只需把 `query.page`、`query.pageSize`、`total` 传入并监听 `@change="loadData"`。

## `DictTag`

| Props          | 说明                                      |
| -------------- | ----------------------------------------- |
| `code: string` | 字典类型编码，对应「字典管理」中的 `code` |
| `value`        | 当前值（字符串或数字）                    |

组件挂载时调用 `dictStore.load(code)` 按需加载字典（同一编码会话内只请求一次、并发去重）；命中时按字典项的 `tagType` 渲染 `el-tag`，未命中或非法 `tagType` 回退为显示原始值 / `info` 样式。

## 新增组件的约定

- 只在多个页面复用且有统一行为差异时才封装；单纯样式调整优先在页面内通过 SCSS 完成。
- 组件样式统一 `<style scoped lang="scss">` 并使用 BEM 嵌套，颜色与圆角使用 CSS 变量，断点使用 `$breakpoint-*`。
- 组件内文案走 `useI18n()`，并同时补齐 `zh-CN.ts` 与 `en-US.ts`；表格类组件保持 `labelKey` 延迟翻译能力。
- 新增通用组件后同步更新本文档。
