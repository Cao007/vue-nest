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

/**
 * 递归复制 option 并中和可注入 HTML 的字段。
 * option 来自大屏配置（任何有编辑权限的人都能写入，并由公开分享页匿名渲染），必须按不可信数据处理。
 * 已核对 echarts@5.6.0 源码，可由 JSON option 触达的 HTML 汇点有：
 * 1. tooltip：默认 renderMode 为 html，TooltipHTMLContent.setContent 会把 formatter 结果直接写进 innerHTML；
 *    extraCssText 则被拼进 tooltip 的 style.cssText。强制 richText 后改用 TooltipRichContent（zrender 文本），全程不经过 innerHTML。
 * 2. toolbox.feature.dataView：lang/title 会写进 header 与按钮的 innerHTML；saveAsImage：lang 被拼进 document.write 输出的 HTML 属性。
 * 3. 函数无法由配置 JSON 传入，复制时直接剔除，顺带堵住 optionToContent 这类回调汇点。
 */
function sanitizeOption(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeOption);
  if (!value || typeof value !== 'object') return value;

  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'function') continue;
    // tooltip 可能出现在全局、series 或数据项上，逐层强制 richText 并去掉 extraCssText
    if (key === 'tooltip' && item && typeof item === 'object' && !Array.isArray(item)) {
      const tooltip = sanitizeOption(item) as Record<string, unknown>;
      tooltip.renderMode = 'richText';
      delete tooltip.extraCssText;
      result[key] = tooltip;
      continue;
    }
    if (key === 'toolbox') {
      result[key] = sanitizeToolbox(item);
      continue;
    }
    result[key] = sanitizeOption(item);
  }
  return result;
}

/** 剔除 toolbox 中会写入 innerHTML / document.write 的字段，其余配置保持原样 */
function sanitizeToolbox(toolbox: unknown): unknown {
  if (Array.isArray(toolbox)) return toolbox.map(sanitizeToolbox);
  if (!toolbox || typeof toolbox !== 'object') return toolbox;

  const result = sanitizeOption(toolbox) as Record<string, unknown>;
  const features = result.feature;
  if (!features || typeof features !== 'object' || Array.isArray(features)) return result;

  // dataView 标题与按钮文案都走 innerHTML，lang 去掉后会回退到同样可写的 title，因此两个都要剔除
  const dataView = (features as Record<string, unknown>).dataView;
  if (dataView && typeof dataView === 'object' && !Array.isArray(dataView)) {
    delete (dataView as Record<string, unknown>).lang;
    delete (dataView as Record<string, unknown>).title;
  }
  // saveAsImage 的 lang 会被拼进 document.write 生成的 img title 属性
  const saveAsImage = (features as Record<string, unknown>).saveAsImage;
  if (saveAsImage && typeof saveAsImage === 'object' && !Array.isArray(saveAsImage)) {
    delete (saveAsImage as Record<string, unknown>).lang;
  }
  return result;
}

/** 按当前 option 全量重绘（notMerge 避免切换模板后残留旧系列） */
function render(): void {
  if (!chartRef.value) return;
  if (!chart) chart = echarts.init(chartRef.value);
  // 始终渲染中和后的副本，不改动 props（编辑器要保留用户填写的原始 JSON）
  chart.setOption(sanitizeOption(props.option ?? {}) as Record<string, unknown>, { notMerge: true });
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
