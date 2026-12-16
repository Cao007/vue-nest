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
/**
 * DataTable：基于 el-table 的轻量封装。
 * - 列由 columns 声明（通常传 useTableColumns 的 visibleColumns），其余 el-table 属性/事件（data、loading 等）经 $attrs 透传；
 * - 每列提供同名作用域插槽（{ row, column, index }），未传插槽时回退渲染 prop 原值；
 * - 可选 `${key}-header` 插槽用于自定义列头。
 */
import type { TableColumn } from '@/composables/useTableColumns';
import { useSlots } from 'vue';

// 关闭属性继承，让 data 等属性直接透传给内部 el-table
defineOptions({ name: 'DataTable', inheritAttrs: false });

// data 与其余 el-table 属性一并走 $attrs 透传，避免在这里重复声明表格的行类型
defineProps<{
  /** 已按显示状态与顺序排好的列，直接透传 useTableColumns 的 visibleColumns */
  columns: TableColumn[];
}>();

const slots = useSlots();
</script>
