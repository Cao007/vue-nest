<template>
  <div class="screen-widget" :style="containerStyle">
    <ScreenEChart v-if="widget.type === 'chart'" :option="widget.option ?? {}" />

    <div v-else-if="widget.type === 'text'" class="screen-text" :style="textStyle">
      {{ widget.text }}
    </div>

    <div v-else-if="widget.type === 'stat'" class="screen-stat">
      <div class="screen-stat__label" :style="{ color: widget.color }">{{ widget.label }}</div>
      <div
        class="screen-stat__value"
        :style="{ color: widget.color, fontSize: `${widget.fontSize ?? 40}px` }"
      >
        {{ widget.value }}<span v-if="widget.unit" class="screen-stat__unit">{{ widget.unit }}</span>
      </div>
    </div>

    <div
      v-else-if="widget.type === 'clock'"
      class="screen-clock"
      :style="{ color: widget.color, fontSize: `${widget.fontSize ?? 24}px` }"
    >
      {{ clockText }}
    </div>

    <div v-else-if="widget.type === 'image'" class="screen-image">
      <img
        v-if="widget.src"
        class="screen-image__img"
        :src="widget.src"
        :style="imageStyle"
        alt=""
        draggable="false"
      />
      <div v-else-if="editable" class="screen-image__empty">{{ t('screen.editor.widgets.image') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 大屏单个组件渲染器：编辑器画布与公开查看页共用，按 type 分发到图表/文本/指标卡/时钟/图片。
import type { ScreenWidget } from '@admin/shared';
import dayjs from 'dayjs';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ScreenEChart from './ScreenEChart.vue';

const props = defineProps<{
  widget: ScreenWidget;
  /** 编辑器模式：无内容时展示占位提示，查看页不显示 */
  editable?: boolean;
}>();

const { t } = useI18n();

/** 时钟当前时间：每秒刷新，用 dayjs 格式化对象而非字符串，避免重复解析 */
const now = ref(dayjs());
let timer: number | undefined;
const clockText = computed(() => now.value.format(props.widget.format || 'YYYY-MM-DD HH:mm:ss'));

onMounted(() => {
  if (props.widget.type === 'clock') {
    timer = window.setInterval(() => {
      now.value = dayjs();
    }, 1000);
  }
});

onBeforeUnmount(() => {
  if (timer !== undefined) window.clearInterval(timer);
});

/** 容器统一样式：背景、描边、圆角与内边距均来自组件配置 */
const containerStyle = computed(() => {
  const style = props.widget.style ?? {};
  return {
    background: style.background || 'transparent',
    border: style.borderColor ? `1px solid ${style.borderColor}` : 'none',
    borderRadius: `${style.borderRadius ?? 0}px`,
    padding: `${style.padding ?? 0}px`
  };
});

/** 文本组件样式：对齐方式同时控制水平排布与文本对齐 */
const textStyle = computed(() => {
  const align = props.widget.align ?? 'left';
  const justifyContent = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';
  return {
    color: props.widget.color || '#e2e8f0',
    fontSize: `${props.widget.fontSize ?? 24}px`,
    fontWeight: props.widget.fontWeight ?? 400,
    textAlign: align,
    justifyContent
  };
});

const imageStyle = computed(() => ({
  objectFit: props.widget.fit ?? 'cover'
}));
</script>

<style scoped lang="scss">
.screen-widget {
  width: 100%;
  height: 100%;
  overflow: hidden;
  box-sizing: border-box;
}

.screen-text {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  white-space: pre-wrap;
  line-height: 1.3;
  overflow: hidden;
  word-break: break-word;
}

.screen-stat {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  overflow: hidden;

  &__label {
    font-size: 16px;
    opacity: 0.85;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__value {
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: 1px;
    font-variant-numeric: tabular-nums;
  }

  &__unit {
    font-size: 16px;
    font-weight: 400;
    margin-left: 6px;
    opacity: 0.85;
  }
}

.screen-clock {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  letter-spacing: 1px;
}

.screen-image {
  width: 100%;
  height: 100%;

  &__img {
    width: 100%;
    height: 100%;
    display: block;
    user-select: none;
  }

  &__empty {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(148, 163, 184, 0.7);
    font-size: 14px;
    border: 1px dashed rgba(148, 163, 184, 0.4);
    box-sizing: border-box;
  }
}
</style>
