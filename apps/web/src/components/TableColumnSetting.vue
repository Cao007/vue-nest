<template>
  <el-popover v-model:visible="visible" placement="bottom-end" :width="230" trigger="click">
    <template #reference>
      <el-button :icon="Setting" circle :title="t('table.settingTitle')" />
    </template>

    <div class="column-setting">
      <div class="column-setting__head">
        <span class="column-setting__title">{{ t('table.settingTitle') }}</span>
        <el-button link type="primary" size="small" @click="emit('reset')">
          {{ t('common.reset') }}
        </el-button>
      </div>

      <ul class="column-setting__list">
        <li
          v-for="(col, index) in columns"
          :key="col.key"
          class="column-setting__item"
          :class="{ 'is-dragging': dragIndex === index }"
          draggable="true"
          @dragstart="dragIndex = index"
          @dragover.prevent
          @drop="handleDrop(index)"
          @dragend="dragIndex = -1"
        >
          <el-icon class="column-setting__handle"><Rank /></el-icon>
          <el-checkbox
            :model-value="col.visible !== false"
            @update:model-value="(value) => emit('toggle', col.key, Boolean(value))"
          >
            {{ col.label }}
          </el-checkbox>
        </li>
      </ul>

      <p class="column-setting__tip">{{ t('table.settingTip') }}</p>
    </div>
  </el-popover>
</template>

<script setup lang="ts">
/**
 * 表格列设置弹层：列出全部列（含隐藏列），支持勾选显隐与拖拽排序。
 * 仅负责交互并 emit(toggle / move / reset)，列状态与 localStorage 持久化由 useTableColumns 负责。
 */
import type { TableColumn } from '@/composables/useTableColumns';
import { Rank, Setting } from '@element-plus/icons-vue';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineProps<{ columns: TableColumn[] }>();

const emit = defineEmits<{
  toggle: [key: string, visible: boolean];
  move: [from: number, to: number];
  reset: [];
}>();

const { t } = useI18n();
const visible = ref(false);
const dragIndex = ref(-1);

function handleDrop(targetIndex: number): void {
  if (dragIndex.value >= 0 && dragIndex.value !== targetIndex) {
    emit('move', dragIndex.value, targetIndex);
  }
  dragIndex.value = -1;
}
</script>

<style scoped lang="scss">
.column-setting {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  &__title {
    font-size: 13px;
    font-weight: 600;
  }

  &__list {
    max-height: 280px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 6px;
    border-radius: 4px;
    cursor: move;

    &:hover {
      background: var(--el-fill-color-light);
    }

    &.is-dragging {
      opacity: 0.5;
    }
  }

  &__handle {
    color: var(--el-text-color-placeholder);
  }

  &__tip {
    margin: 8px 0 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}
</style>
