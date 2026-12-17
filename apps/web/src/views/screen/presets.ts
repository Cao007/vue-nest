/**
 * 大屏组件预设：左侧组件面板清单、ECharts 默认模板与新建组件工厂。
 * 所有 option 必须是纯 JSON 对象（不使用 echarts.graphic.LinearGradient 实例），
 * 这样属性面板可以直接以 JSON 文本编辑并随配置持久化。
 */
import type { ScreenChartType, ScreenConfig, ScreenWidget, ScreenWidgetType } from '@admin/shared';
import { createDefaultScreenConfig, SCREEN_DEFAULT_HEIGHT, SCREEN_DEFAULT_WIDTH } from '@admin/shared';

/** 组件面板条目：key 为面板唯一标识，widgetType 决定创建的组件类型 */
export interface PaletteItem {
  key: string;
  labelKey: string;
  icon: string;
  widgetType: ScreenWidgetType;
  chartType?: ScreenChartType;
}

/** 图表类组件面板（每个条目对应一种 ECharts 预设模板） */
export const CHART_PALETTE: PaletteItem[] = [
  {
    key: 'line',
    labelKey: 'screen.editor.widgets.line',
    icon: 'TrendCharts',
    widgetType: 'chart',
    chartType: 'line'
  },
  {
    key: 'bar',
    labelKey: 'screen.editor.widgets.bar',
    icon: 'Histogram',
    widgetType: 'chart',
    chartType: 'bar'
  },
  {
    key: 'area',
    labelKey: 'screen.editor.widgets.area',
    icon: 'DataLine',
    widgetType: 'chart',
    chartType: 'area'
  },
  {
    key: 'pie',
    labelKey: 'screen.editor.widgets.pie',
    icon: 'PieChart',
    widgetType: 'chart',
    chartType: 'pie'
  },
  {
    key: 'scatter',
    labelKey: 'screen.editor.widgets.scatter',
    icon: 'Aim',
    widgetType: 'chart',
    chartType: 'scatter'
  },
  {
    key: 'radar',
    labelKey: 'screen.editor.widgets.radar',
    icon: 'Odometer',
    widgetType: 'chart',
    chartType: 'radar'
  },
  {
    key: 'gauge',
    labelKey: 'screen.editor.widgets.gauge',
    icon: 'Odometer',
    widgetType: 'chart',
    chartType: 'gauge'
  }
];

/** 基础组件面板 */
export const BASIC_PALETTE: PaletteItem[] = [
  { key: 'text', labelKey: 'screen.editor.widgets.text', icon: 'EditPen', widgetType: 'text' },
  { key: 'stat', labelKey: 'screen.editor.widgets.stat', icon: 'Monitor', widgetType: 'stat' },
  { key: 'clock', labelKey: 'screen.editor.widgets.clock', icon: 'Clock', widgetType: 'clock' },
  { key: 'image', labelKey: 'screen.editor.widgets.image', icon: 'Picture', widgetType: 'image' }
];

/** 大屏统一配色（暗底亮色） */
const COLOR_SERIES = ['#38bdf8', '#22d3ee', '#a78bfa', '#f59e0b', '#34d399', '#f472b6'];
const TEXT_COLOR = '#cbd5e1';
const AXIS_LINE = '#334155';
const SPLIT_LINE = 'rgba(148, 163, 184, 0.16)';

/** 图表通用的轴、提示框与网格配置，各模板通过展开复用 */
function baseChartOption(): Record<string, unknown> {
  return {
    backgroundColor: 'transparent',
    color: COLOR_SERIES,
    textStyle: { color: TEXT_COLOR },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(15, 23, 42, 0.92)',
      borderColor: 'rgba(56, 189, 248, 0.35)',
      textStyle: { color: '#e2e8f0' }
    },
    grid: { left: 48, right: 24, top: 48, bottom: 36, containLabel: true }
  };
}

/** 分类轴 + 数值轴模板 */
function categoryAxisOption(categories: string[]): Record<string, unknown> {
  return {
    xAxis: {
      type: 'category',
      boundaryGap: true,
      data: categories,
      axisLine: { lineStyle: { color: AXIS_LINE } },
      axisLabel: { color: TEXT_COLOR }
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: TEXT_COLOR },
      splitLine: { lineStyle: { color: SPLIT_LINE } }
    }
  };
}

/** 按图表类型生成默认 ECharts option（均为可 JSON 序列化的纯对象） */
export function createChartOption(chartType: ScreenChartType): Record<string, unknown> {
  const categories = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  switch (chartType) {
    case 'line':
      return {
        ...baseChartOption(),
        ...categoryAxisOption(categories),
        series: [
          {
            name: '访问量',
            type: 'line',
            smooth: true,
            symbolSize: 7,
            data: [120, 200, 150, 280, 240, 320, 360],
            lineStyle: { width: 3 },
            areaStyle: { opacity: 0.08 }
          }
        ]
      };

    case 'area':
      return {
        ...baseChartOption(),
        ...categoryAxisOption(categories),
        series: [
          {
            name: '活跃用户',
            type: 'line',
            smooth: true,
            symbol: 'none',
            data: [820, 932, 901, 1290, 1330, 1620, 1480],
            lineStyle: { width: 3 },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(56, 189, 248, 0.55)' },
                  { offset: 1, color: 'rgba(56, 189, 248, 0.02)' }
                ]
              }
            }
          }
        ]
      };

    case 'bar':
      return {
        ...baseChartOption(),
        ...categoryAxisOption(categories),
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          borderColor: 'rgba(56, 189, 248, 0.35)',
          textStyle: { color: '#e2e8f0' }
        },
        series: [
          {
            name: '订单量',
            type: 'bar',
            barWidth: '42%',
            data: [180, 260, 220, 340, 300, 420, 390],
            itemStyle: { borderRadius: [4, 4, 0, 0] }
          }
        ]
      };

    case 'pie':
      return {
        backgroundColor: 'transparent',
        color: COLOR_SERIES,
        textStyle: { color: TEXT_COLOR },
        tooltip: {
          trigger: 'item',
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          borderColor: 'rgba(56, 189, 248, 0.35)',
          textStyle: { color: '#e2e8f0' }
        },
        legend: { bottom: 8, textStyle: { color: TEXT_COLOR } },
        series: [
          {
            name: '来源分布',
            type: 'pie',
            radius: ['42%', '68%'],
            center: ['50%', '46%'],
            avoidLabelOverlap: true,
            itemStyle: { borderColor: '#0b1220', borderWidth: 2, borderRadius: 4 },
            label: { color: TEXT_COLOR },
            data: [
              { value: 1048, name: '直接访问' },
              { value: 735, name: '搜索引擎' },
              { value: 580, name: '邮件营销' },
              { value: 484, name: '联盟广告' },
              { value: 300, name: '视频广告' }
            ]
          }
        ]
      };

    case 'scatter':
      return {
        ...baseChartOption(),
        tooltip: {
          trigger: 'item',
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          borderColor: 'rgba(56, 189, 248, 0.35)',
          textStyle: { color: '#e2e8f0' }
        },
        xAxis: {
          type: 'value',
          axisLine: { lineStyle: { color: AXIS_LINE } },
          axisLabel: { color: TEXT_COLOR },
          splitLine: { lineStyle: { color: SPLIT_LINE } }
        },
        yAxis: {
          type: 'value',
          axisLine: { lineStyle: { color: AXIS_LINE } },
          axisLabel: { color: TEXT_COLOR },
          splitLine: { lineStyle: { color: SPLIT_LINE } }
        },
        series: [
          {
            name: '样本',
            type: 'scatter',
            symbolSize: 12,
            data: [
              [12, 32],
              [24, 58],
              [36, 41],
              [48, 76],
              [60, 55],
              [72, 88],
              [84, 64]
            ]
          }
        ]
      };

    case 'radar':
      return {
        backgroundColor: 'transparent',
        color: COLOR_SERIES,
        textStyle: { color: TEXT_COLOR },
        tooltip: {
          trigger: 'item',
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          borderColor: 'rgba(56, 189, 248, 0.35)',
          textStyle: { color: '#e2e8f0' }
        },
        legend: { bottom: 8, textStyle: { color: TEXT_COLOR } },
        radar: {
          center: ['50%', '48%'],
          radius: '62%',
          indicator: [
            { name: '性能', max: 100 },
            { name: '稳定', max: 100 },
            { name: '安全', max: 100 },
            { name: '体验', max: 100 },
            { name: '成本', max: 100 }
          ],
          axisName: { color: TEXT_COLOR },
          splitLine: { lineStyle: { color: SPLIT_LINE } },
          splitArea: { show: false },
          axisLine: { lineStyle: { color: SPLIT_LINE } }
        },
        series: [
          {
            name: '系统评分',
            type: 'radar',
            areaStyle: { opacity: 0.18 },
            data: [{ value: [88, 92, 80, 95, 72], name: '当前' }]
          }
        ]
      };

    case 'gauge':
    default:
      return {
        backgroundColor: 'transparent',
        color: COLOR_SERIES,
        textStyle: { color: TEXT_COLOR },
        series: [
          {
            name: '完成率',
            type: 'gauge',
            progress: { show: true, width: 12 },
            axisLine: { lineStyle: { width: 12, color: [[1, 'rgba(148, 163, 184, 0.2)']] } },
            axisTick: { show: false },
            splitLine: { show: false },
            axisLabel: { show: false },
            pointer: { show: false },
            title: { show: true, color: TEXT_COLOR, fontSize: 14, offsetCenter: [0, '62%'] },
            detail: {
              valueAnimation: true,
              formatter: '{value}%',
              color: '#e2e8f0',
              fontSize: 28,
              offsetCenter: [0, '8%']
            },
            data: [{ value: 72, name: '完成率' }]
          }
        ]
      };
  }
}

/** 生成前端唯一的组件 ID（优先使用 crypto.randomUUID，降级为时间戳 + 随机串） */
function createWidgetId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `w_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** 图表类组件的默认容器样式：半透明深色卡片 + 细描边 */
const CARD_STYLE = {
  background: 'rgba(15, 23, 42, 0.65)',
  borderColor: 'rgba(56, 189, 248, 0.28)',
  borderRadius: 8,
  padding: 12
};

/**
 * 按面板条目创建组件并放置在画布指定坐标（通常为鼠标落点或画布中心）。
 * 各类型给出合理的默认尺寸与默认内容，拖入后即可看到可视化效果。
 */
export function createPaletteWidget(palette: PaletteItem, x: number, y: number, name?: string): ScreenWidget {
  const id = createWidgetId();
  const widgetName = name ?? palette.key;

  switch (palette.widgetType) {
    case 'chart': {
      const chartType = palette.chartType ?? 'line';
      return {
        id,
        type: 'chart',
        name: widgetName,
        x,
        y,
        width: 480,
        height: 300,
        chartType,
        option: createChartOption(chartType),
        style: { ...CARD_STYLE }
      };
    }
    case 'text':
      return {
        id,
        type: 'text',
        name: widgetName,
        x,
        y,
        width: 360,
        height: 64,
        text: '数据可视化大屏',
        color: '#e2e8f0',
        fontSize: 30,
        fontWeight: 600,
        align: 'left',
        style: { background: 'transparent', borderColor: 'transparent', borderRadius: 0, padding: 4 }
      };
    case 'stat':
      return {
        id,
        type: 'stat',
        name: widgetName,
        x,
        y,
        width: 260,
        height: 130,
        label: '实时访问量',
        value: '1280',
        unit: '',
        color: '#38bdf8',
        fontSize: 40,
        style: { ...CARD_STYLE }
      };
    case 'clock':
      return {
        id,
        type: 'clock',
        name: widgetName,
        x,
        y,
        width: 340,
        height: 64,
        format: 'YYYY-MM-DD HH:mm:ss',
        color: '#e2e8f0',
        fontSize: 24,
        style: { background: 'transparent', borderColor: 'transparent', borderRadius: 0, padding: 4 }
      };
    case 'image':
    default:
      return {
        id,
        type: 'image',
        name: widgetName,
        x,
        y,
        width: 320,
        height: 200,
        src: '',
        fit: 'cover',
        style: { background: 'transparent', borderColor: 'transparent', borderRadius: 0, padding: 0 }
      };
  }
}

/** 规范化加载到的配置：补齐缺失字段与越界尺寸，避免异常配置导致画布无法渲染 */
export function normalizeScreenConfig(config: ScreenConfig | null | undefined): ScreenConfig {
  const defaults = createDefaultScreenConfig();
  const width =
    Number.isFinite(config?.width) && (config?.width ?? 0) > 0 ? Number(config?.width) : SCREEN_DEFAULT_WIDTH;
  const height =
    Number.isFinite(config?.height) && (config?.height ?? 0) > 0
      ? Number(config?.height)
      : SCREEN_DEFAULT_HEIGHT;
  const widgets = Array.isArray(config?.widgets)
    ? config.widgets
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
        .map((item) => ({
          ...item,
          x: Number(item.x) || 0,
          y: Number(item.y) || 0,
          width: Number(item.width) || 200,
          height: Number(item.height) || 120,
          style: { ...(item.style ?? {}) }
        }))
    : [];

  return {
    ...defaults,
    ...config,
    width,
    height,
    background: config?.background || defaults.background,
    gridSize: typeof config?.gridSize === 'number' ? config.gridSize : defaults.gridSize,
    widgets
  };
}
