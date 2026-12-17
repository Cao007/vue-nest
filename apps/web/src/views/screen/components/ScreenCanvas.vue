<template>
  <div ref="rootRef" class="screen-canvas" :style="{ background: config.background }">
    <div class="screen-canvas__stage" :style="stageStyle">
      <div
        v-for="widget in config.widgets"
        :key="widget.id"
        class="screen-canvas__item"
        :style="itemStyle(widget)"
      >
        <ScreenWidgetView :widget="widget" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 大屏展示画布：设计稿尺寸固定，按容器宽高等比缩放居中（contain），供公开查看页与编辑器预览复用。
import type { ScreenConfig, ScreenWidget } from '@admin/shared';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ScreenWidgetView from './ScreenWidget.vue';

const props = defineProps<{
  config: ScreenConfig;
}>();

const rootRef = ref<HTMLElement>();
const containerWidth = ref(0);
const containerHeight = ref(0);
let observer: ResizeObserver | null = null;

/** 缩放比例取宽高比例的较小值，保证设计稿完整可见且不变形 */
const scale = computed(() => {
  if (!containerWidth.value || !containerHeight.value) return 0;
  return Math.min(containerWidth.value / props.config.width, containerHeight.value / props.config.height);
});

const stageStyle = computed(() => ({
  width: `${props.config.width}px`,
  height: `${props.config.height}px`,
  transform: `translate(-50%, -50%) scale(${scale.value})`,
  background: props.config.background,
  backgroundImage: props.config.backgroundImage ? `url("${props.config.backgroundImage}")` : 'none',
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundRepeat: 'no-repeat'
}));

function itemStyle(widget: ScreenWidget) {
  return {
    left: `${widget.x}px`,
    top: `${widget.y}px`,
    width: `${widget.width}px`,
    height: `${widget.height}px`
  };
}

onMounted(() => {
  if (!rootRef.value) return;
  const update = (): void => {
    if (!rootRef.value) return;
    containerWidth.value = rootRef.value.clientWidth;
    containerHeight.value = rootRef.value.clientHeight;
  };
  update();
  observer = new ResizeObserver(update);
  observer.observe(rootRef.value);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
});
</script>

<style scoped lang="scss">
.screen-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;

  &__stage {
    position: absolute;
    left: 50%;
    top: 50%;
    transform-origin: center center;
  }

  &__item {
    position: absolute;
    box-sizing: border-box;
  }
}
</style>
