# 前端组件

项目内通用组件位于 `apps/web/src/components/`，配套组合式函数位于 `apps/web/src/composables/`。这些组件统一了列表页的表格、列设置、分页与字典展示方式；其余交互优先直接使用 Element Plus 组件，不要重复封装。

## 组件一览

| 组件 / 组合式函数                               | 说明                                               |
| ----------------------------------------------- | -------------------------------------------------- |
| [DataTable](./data-table.md)                    | 基于 `el-table` 的配置化表格，列定义驱动渲染与插槽 |
| [TableColumnSetting](./table-column-setting.md) | 列显隐与拖拽排序弹层                               |
| [Pagination](./pagination.md)                   | 统一分页条，`v-model` 双向绑定页码与每页条数       |
| [DictTag](./dict-tag.md)                        | 按字典编码与值渲染 `el-tag`                        |
| [IconPicker](./icon-picker.md)                  | 图标搜索选择弹层，`v-model` 绑定图标名             |
| [useTableColumns](./use-table-columns.md)       | 管理列定义、显隐、顺序及 `localStorage` 持久化     |

## 列表页标准组合

`useTableColumns` 管理列状态，`TableColumnSetting` 提供列设置入口，`DataTable` 渲染表格，`Pagination` 负责分页：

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

## 新增组件的约定

- 只在多个页面复用且有统一行为差异时才封装；单纯样式调整优先在页面内通过 SCSS 完成。
- 组件样式统一 `<style scoped lang="scss">` 并使用 BEM 嵌套，颜色与圆角使用 CSS 变量，断点使用 `$breakpoint-*`。
- 组件内文案走 `useI18n()`，并同时补齐 `zh-CN.ts` 与 `en-US.ts`；表格类组件保持 `labelKey` 延迟翻译能力。
- 新增通用组件后在 `docs/components/` 下补充对应页面，并更新本文档的组件一览与 VitePress 侧边栏。
