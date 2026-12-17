<template>
  <el-popover
    v-model:visible="visible"
    placement="bottom-start"
    :width="380"
    trigger="click"
    popper-class="icon-picker__popper"
  >
    <template #reference>
      <el-input
        :model-value="modelValue"
        readonly
        class="icon-picker__trigger"
        :placeholder="placeholder || t('common.iconPicker.placeholder')"
      >
        <template #prefix>
          <el-icon v-if="selectedComponent"><component :is="selectedComponent" /></el-icon>
          <el-icon v-else><Grid /></el-icon>
        </template>
        <template #suffix>
          <el-icon
            v-if="modelValue"
            class="icon-picker__clear"
            :title="t('common.iconPicker.clear')"
            @click.stop="handleClear"
          >
            <CircleClose />
          </el-icon>
        </template>
      </el-input>
    </template>

    <div class="icon-picker">
      <el-input
        v-model="keyword"
        clearable
        :prefix-icon="Search"
        :placeholder="t('common.iconPicker.searchPlaceholder')"
      />
      <div v-if="filteredIcons.length" class="icon-picker__grid">
        <button
          v-for="item in filteredIcons"
          :key="item.name"
          type="button"
          class="icon-picker__item"
          :class="{ 'is-active': item.name === modelValue }"
          :title="item.name"
          @click="handleSelect(item.name)"
        >
          <el-icon :size="18"><component :is="item.component" /></el-icon>
        </button>
      </div>
      <el-empty
        v-else
        :description="t('common.iconPicker.empty')"
        :image-size="60"
        class="icon-picker__empty"
      />
    </div>
  </el-popover>
</template>

<script setup lang="ts">
/**
 * 图标选择器：弹层内以搜索 + 网格形式展示 Element Plus 全量图标，点击即选中并回填图标名。
 * 支持按名称关键字过滤与清空；v-model 绑定值为图标组件名（如 User），与菜单表 icon 字段一致。
 */
import { CircleClose, Grid, Search } from '@element-plus/icons-vue';
import * as ElementPlusIconsVue from '@element-plus/icons-vue';
import { computed, ref, watch, type Component as VueComponent } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'IconPicker' });

interface IconOption {
  name: string;
  component: VueComponent;
}

// 模块一次读取并排序，避免每次打开弹层重复整理图标列表
const allIcons: IconOption[] = Object.entries(ElementPlusIconsVue)
  .filter(([, component]) => component)
  .map(([name, component]) => ({ name, component: component as VueComponent }))
  .sort((a, b) => a.name.localeCompare(b.name));

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    placeholder?: string;
  }>(),
  { modelValue: '', placeholder: '' }
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const { t } = useI18n();

const visible = ref(false);
const keyword = ref('');

const selectedComponent = computed(() => allIcons.find((item) => item.name === props.modelValue)?.component);

const filteredIcons = computed(() => {
  const key = keyword.value.trim().toLowerCase();
  if (!key) return allIcons;
  return allIcons.filter((item) => item.name.toLowerCase().includes(key));
});

// 关闭弹层时重置搜索关键字，下次打开回到完整图标列表
watch(visible, (open) => {
  if (!open) keyword.value = '';
});

function handleSelect(name: string): void {
  emit('update:modelValue', name);
  visible.value = false;
}

function handleClear(): void {
  emit('update:modelValue', '');
}
</script>

<style scoped lang="scss">
.icon-picker__trigger {
  width: 100%;
  cursor: pointer;

  :deep(.el-input__inner) {
    cursor: pointer;
  }
}

.icon-picker__clear {
  cursor: pointer;
  color: var(--el-text-color-secondary);
  transition: color $transition-fast;

  &:hover {
    color: var(--el-color-primary);
  }
}

.icon-picker {
  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(38px, 1fr));
    gap: 6px;
    max-height: 260px;
    margin-top: 12px;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 38px;
    padding: 0;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
    background: var(--el-fill-color-blank);
    color: var(--el-text-color-regular);
    cursor: pointer;
    transition:
      color $transition-fast,
      border-color $transition-fast,
      background-color $transition-fast;

    &:hover {
      color: var(--el-color-primary);
      border-color: var(--el-color-primary);
    }

    &.is-active {
      color: var(--el-color-primary);
      border-color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
    }
  }

  &__empty {
    padding: 12px 0;
  }
}
</style>
