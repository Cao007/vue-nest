# Pagination 分页

统一分页条，`v-model` 双向绑定页码与每页条数。文件：`apps/web/src/components/Pagination.vue`。

## 基础用法

配合后端 `toPageResult` 输出的 `total` 使用，在 `@change` 中重新加载数据：

```vue
<template>
  <Pagination
    v-model:page="query.page"
    v-model:page-size="query.pageSize"
    :total="total"
    @change="loadData"
  />
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';

const total = ref(0);
const query = reactive({ page: 1, pageSize: 10 });

function loadData(): void {
  // 使用 query.page、query.pageSize 请求列表并更新 total
}
</script>
```

## API

### Attributes

| 属性名     | 说明                                                                  | 类型     | 默认值 |
| ---------- | --------------------------------------------------------------------- | -------- | ------ |
| `total`    | 总条数                                                                | `number` | —      |
| `page`     | 当前页，支持 `v-model:page`                                           | `number` | —      |
| `pageSize` | 每页条数，支持 `v-model:page-size`；可选值固定为 `10 / 20 / 50 / 100` | `number` | —      |

### Events

| 事件名            | 说明                                                        | 类型                      |
| ----------------- | ----------------------------------------------------------- | ------------------------- |
| `update:page`     | 当前页变化时触发，用于 `v-model:page`                       | `(value: number) => void` |
| `update:pageSize` | 每页条数变化时触发，用于 `v-model:page-size`                | `(value: number) => void` |
| `change`          | 页码变化或每页条数变化时触发；切换每页条数会自动回到第 1 页 | `() => void`              |

### Slots

无自定义插槽。

### Exposes

无额外暴露。

## 说明

内部固定 `layout="total, sizes, prev, pager, next, jumper"` 并开启 `background`，不对外暴露 `el-pagination` 的样式配置。
