/**
 * 数据大屏共享类型：编辑器保存的 config 结构由前端渲染与后端存储共同遵守。
 * 配置以 JSON 存储，组件坐标与尺寸基于设计画布像素（默认 1920x1080），展示时整体等比缩放适配屏幕。
 */

/** 组件类型：图表 / 文本 / 指标卡 / 时钟 / 图片 */
export type ScreenWidgetType = 'chart' | 'text' | 'stat' | 'clock' | 'image';

/** 图表预设类型：仅用于组件面板展示与重置默认模板，实际渲染以 ECharts option 为准 */
export type ScreenChartType = 'line' | 'bar' | 'area' | 'pie' | 'scatter' | 'radar' | 'gauge';

/** 组件通用样式（颜色、圆角等随大屏配置保存，与管理系统明暗主题无关） */
export interface ScreenWidgetStyle {
  background?: string;
  borderColor?: string;
  borderRadius?: number;
  padding?: number;
}

/** 大屏中的单个组件 */
export interface ScreenWidget {
  /** 前端生成的唯一标识，用于选中、拖拽与列表渲染 key */
  id: string;
  type: ScreenWidgetType;
  /** 图层面板展示名称 */
  name: string;
  /** 设计画布内的位置与尺寸（px） */
  x: number;
  y: number;
  width: number;
  height: number;
  style: ScreenWidgetStyle;
  /** 图表：预设类型 */
  chartType?: ScreenChartType;
  /** 图表：ECharts option，必须是可 JSON 序列化的纯对象 */
  option?: Record<string, unknown>;
  /** 文本：内容 */
  text?: string;
  /** 文本 / 指标卡 / 时钟：主色 */
  color?: string;
  /** 文本 / 指标卡 / 时钟：字号（设计稿 px） */
  fontSize?: number;
  /** 文本：字重 */
  fontWeight?: number;
  /** 文本：水平对齐 */
  align?: 'left' | 'center' | 'right';
  /** 指标卡：标签 */
  label?: string;
  /** 指标卡：数值 */
  value?: string;
  /** 指标卡：单位 */
  unit?: string;
  /** 时钟：dayjs 格式串 */
  format?: string;
  /** 图片：地址 */
  src?: string;
  /** 图片：填充方式 */
  fit?: 'cover' | 'contain' | 'fill';
}

/** 大屏画布配置 */
export interface ScreenConfig {
  width: number;
  height: number;
  /** 画布背景色，可带透明度 */
  background: string;
  /** 画布背景图地址，可选 */
  backgroundImage?: string;
  /** 编辑器拖动/缩放的网格吸附步长（px），0 表示不吸附 */
  gridSize: number;
  /** 组件列表，数组顺序即图层从底到顶的顺序 */
  widgets: ScreenWidget[];
}

export const SCREEN_DEFAULT_WIDTH = 1920;
export const SCREEN_DEFAULT_HEIGHT = 1080;

/** 生成默认画布配置（深色大屏底色 + 1920x1080 + 10px 网格吸附） */
export function createDefaultScreenConfig(): ScreenConfig {
  return {
    width: SCREEN_DEFAULT_WIDTH,
    height: SCREEN_DEFAULT_HEIGHT,
    background: '#0b1220',
    gridSize: 10,
    widgets: []
  };
}
