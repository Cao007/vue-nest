<template>
  <div class="pagination-wrap">
    <el-pagination
      v-model:current-page="pageModel"
      v-model:page-size="pageSizeModel"
      :total="total"
      :page-sizes="[10, 20, 50, 100]"
      layout="total, sizes, prev, pager, next, jumper"
      background
      @current-change="emit('change')"
      @size-change="handleSizeChange"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 分页器：受控组件，page/pageSize 通过 v-model:page、v-model:pageSize 双向绑定。
 * 翻页触发 change；切换每页条数时会先把页码重置为 1 再触发 change，调用方只需在 change 中重新拉取列表。
 */
import { computed } from 'vue';

const props = defineProps<{
  total: number;
  page: number;
  pageSize: number;
}>();

const emit = defineEmits<{
  'update:page': [value: number];
  'update:pageSize': [value: number];
  change: [];
}>();

const pageModel = computed({
  get: () => props.page,
  set: (value: number) => emit('update:page', value)
});

const pageSizeModel = computed({
  get: () => props.pageSize,
  set: (value: number) => emit('update:pageSize', value)
});

function handleSizeChange(): void {
  emit('update:page', 1);
  emit('change');
}
</script>
