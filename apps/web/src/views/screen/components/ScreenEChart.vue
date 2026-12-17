<template>
  <div ref="chartRef" class="screen-echart"></div>
</template>

<script setup lang="ts">
// 大屏图表容器：封装 ECharts 初始化、option 响应式更新与容器尺寸变化自适应，卸载时释放实例。
import * as echarts from 'echarts';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{
  option: Record<string, unknown>;
}>();

const chartRef = ref<HTMLElement>();
let chart: echarts.ECharts | null = null;
let observer: ResizeObserver | null = null;

/** 按当前 option 全量重绘（notMerge 避免切换模板后残留旧系列） */
function render(): void {
  if (!chartRef.value) return;
  if (!chart) chart = echarts.init(chartRef.value);
  chart.setOption(props.option ?? {}, { notMerge: true });
}

onMounted(() => {
  render();
  // 侧栏展开、大屏缩放等会改变容器尺寸，统一用 ResizeObserver 触发重绘尺寸
  observer = new ResizeObserver(() => chart?.resize());
  if (chartRef.value) observer.observe(chartRef.value);
});

watch(
  () => props.option,
  () => render(),
  { deep: true }
);

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  chart?.dispose();
  chart = null;
});
</script>

<style scoped lang="scss">
.screen-echart {
  width: 100%;
  height: 100%;
  min-height: 0;
}
</style>
