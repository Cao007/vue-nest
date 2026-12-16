<template>
  <el-table v-bind="$attrs">
    <el-table-column
      v-for="col in columns"
      :key="col.key"
      :prop="col.prop"
      :label="col.label"
      :width="col.width"
      :min-width="col.minWidth"
      :align="col.align"
      :fixed="col.fixed"
      :sortable="col.sortable"
      :show-overflow-tooltip="col.showOverflowTooltip"
    >
      <!-- 始终提供默认插槽：父级传了同名插槽就渲染它，否则回退为字段原值 -->
      <template #default="scope">
        <slot :name="col.key" :row="scope.row" :column="scope.column" :index="scope.$index">
          {{ col.prop ? scope.row[col.prop] : '' }}
        </slot>
      </template>
      <template v-if="slots[`${col.key}-header`]" #header="scope">
        <slot :name="`${col.key}-header`" v-bind="scope" />
      </template>
    </el-table-column>
  </el-table>
</template>

<script setup lang="ts">
import type { TableColumn } from '@/composables/useTableColumns';
import { useSlots } from 'vue';

defineOptions({ name: 'DataTable', inheritAttrs: false });

// data 与其余 el-table 属性一并走 $attrs 透传，避免在这里重复声明表格的行类型
defineProps<{
  /** 已按显示状态与顺序排好的列，直接透传 useTableColumns 的 visibleColumns */
  columns: TableColumn[];
}>();

const slots = useSlots();
</script>
