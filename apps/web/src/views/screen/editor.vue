<template>
  <div v-loading="loading" class="editor">
    <!-- 顶部工具栏：返回、名称、撤销重做、分享、预览与保存 -->
    <header class="editor__toolbar">
      <div class="editor__toolbar-left">
        <el-button text :icon="ArrowLeft" @click="goBack">{{ t('screen.editor.back') }}</el-button>
        <el-input
          v-model="screenName"
          class="editor__name"
          :placeholder="t('screen.editor.namePlaceholder')"
          maxlength="64"
        />
        <span v-if="dirty" class="editor__dirty">{{ t('screen.editor.unsaved') }}</span>
      </div>
      <div class="editor__toolbar-right">
        <el-tooltip :content="t('screen.editor.undo')">
          <el-button :icon="RefreshLeft" :disabled="!canUndo" circle @click="undo" />
        </el-tooltip>
        <el-tooltip :content="t('screen.editor.redo')">
          <el-button :icon="RefreshRight" :disabled="!canRedo" circle @click="redo" />
        </el-tooltip>
        <el-button v-perms="'system:screen:share'" :icon="Link" @click="shareVisible = true">
          {{ t('screen.share') }}
        </el-button>
        <el-button :icon="View" @click="previewVisible = true">
          {{ t('screen.editor.preview') }}
        </el-button>
        <el-button
          v-perms="'system:screen:update'"
          type="primary"
          :icon="Check"
          :loading="saving"
          @click="saveScreen"
        >
          {{ t('screen.editor.save') }}
        </el-button>
      </div>
    </header>

    <div class="editor__body">
      <!-- 左侧：组件库 + 图层列表 -->
      <aside class="editor__left">
        <div class="panel-title">{{ t('screen.editor.components') }}</div>
        <div class="palette">
          <div class="palette__section">{{ t('screen.editor.charts') }}</div>
          <div class="palette__grid">
            <button
              v-for="item in CHART_PALETTE"
              :key="item.key"
              type="button"
              class="palette__item"
              draggable="true"
              @click="addPaletteWidget(item)"
              @dragstart="handlePaletteDragStart($event, item)"
            >
              <el-icon><component :is="item.icon" /></el-icon>
              <span>{{ t(item.labelKey) }}</span>
            </button>
          </div>
          <div class="palette__section">{{ t('screen.editor.basic') }}</div>
          <div class="palette__grid">
            <button
              v-for="item in BASIC_PALETTE"
              :key="item.key"
              type="button"
              class="palette__item"
              draggable="true"
              @click="addPaletteWidget(item)"
              @dragstart="handlePaletteDragStart($event, item)"
            >
              <el-icon><component :is="item.icon" /></el-icon>
              <span>{{ t(item.labelKey) }}</span>
            </button>
          </div>
        </div>

        <div class="layers">
          <div class="panel-title panel-title--sub">{{ t('screen.editor.layers') }}</div>
          <div v-if="layers.length === 0" class="layers__empty">
            {{ t('screen.editor.emptyLayers') }}
          </div>
          <div v-else class="layers__list">
            <div
              v-for="widget in layers"
              :key="widget.id"
              class="layers__item"
              :class="{ 'layers__item--active': widget.id === selectedId }"
              @click="selectWidget(widget.id)"
            >
              <span class="layers__name" :title="widget.name">{{ widget.name }}</span>
              <el-button link type="danger" :icon="Delete" @click.stop="removeWidget(widget.id)" />
            </div>
          </div>
        </div>
      </aside>

      <!-- 中间：设计画布（按视口等比缩放），支持拖动、缩放与从组件库拖入 -->
      <main ref="viewportRef" class="editor__viewport" @pointerdown.self="selectNone">
        <div
          ref="stageRef"
          class="editor__stage"
          :style="stageStyle"
          @pointerdown.self="selectNone"
          @dragover.prevent
          @drop.prevent="handleDrop"
        >
          <div
            v-for="(widget, index) in config.widgets"
            :key="widget.id"
            class="editor-widget"
            :class="{ 'editor-widget--selected': widget.id === selectedId }"
            :style="widgetStyle(widget, index)"
            @pointerdown.stop="handleWidgetPointerDown($event, widget)"
          >
            <ScreenWidgetView :widget="widget" editable />
          </div>

          <!-- 选中框与 8 个缩放手柄 -->
          <div v-if="selectedWidget" class="selection" :style="selectionStyle">
            <span
              v-for="dir in RESIZE_HANDLES"
              :key="dir"
              class="selection__handle"
              :class="`selection__handle--${dir}`"
              @pointerdown.stop="handleResizePointerDown($event, dir)"
            />
          </div>
        </div>
      </main>

      <!-- 右侧：选中组件属性 / 画布设置 -->
      <aside class="editor__right">
        <template v-if="selectedWidget">
          <div class="panel-title">{{ t('screen.editor.properties') }}</div>
          <el-form label-position="top" size="small" class="props" @submit.prevent>
            <el-form-item :label="t('screen.editor.name')">
              <el-input v-model="selectedWidget.name" @change="commitHistory" />
            </el-form-item>

            <div class="props__section">{{ t('screen.editor.position') }}</div>
            <div class="props__grid">
              <el-form-item :label="t('screen.editor.x')">
                <el-input-number
                  v-model="selectedWidget.x"
                  :min="0"
                  :step="1"
                  controls-position="right"
                  style="width: 100%"
                  @change="commitWidgetChange"
                />
              </el-form-item>
              <el-form-item :label="t('screen.editor.y')">
                <el-input-number
                  v-model="selectedWidget.y"
                  :min="0"
                  :step="1"
                  controls-position="right"
                  style="width: 100%"
                  @change="commitWidgetChange"
                />
              </el-form-item>
              <el-form-item :label="t('screen.editor.width')">
                <el-input-number
                  v-model="selectedWidget.width"
                  :min="20"
                  :step="1"
                  controls-position="right"
                  style="width: 100%"
                  @change="commitWidgetChange"
                />
              </el-form-item>
              <el-form-item :label="t('screen.editor.height')">
                <el-input-number
                  v-model="selectedWidget.height"
                  :min="20"
                  :step="1"
                  controls-position="right"
                  style="width: 100%"
                  @change="commitWidgetChange"
                />
              </el-form-item>
            </div>

            <!-- 图表属性 -->
            <template v-if="selectedWidget.type === 'chart'">
              <div class="props__section">{{ t('screen.editor.chartType') }}</div>
              <el-form-item>
                <div class="props__inline">
                  <el-select
                    :model-value="selectedWidget.chartType ?? 'line'"
                    style="flex: 1"
                    @change="handleChartTypeChange"
                  >
                    <el-option
                      v-for="item in CHART_PALETTE"
                      :key="item.key"
                      :label="t(item.labelKey)"
                      :value="item.chartType ?? item.key"
                    />
                  </el-select>
                  <el-button @click="resetTemplate">{{ t('screen.editor.resetTemplate') }}</el-button>
                </div>
              </el-form-item>
              <el-form-item :label="t('screen.editor.chartOption')">
                <el-input
                  v-model="optionText"
                  type="textarea"
                  :rows="14"
                  class="props__code"
                  :class="{ 'props__code--error': optionError }"
                  spellcheck="false"
                />
              </el-form-item>
              <el-button type="primary" plain size="small" @click="applyOption">
                {{ t('screen.editor.applyOption') }}
              </el-button>
            </template>

            <!-- 文本属性 -->
            <template v-else-if="selectedWidget.type === 'text'">
              <div class="props__section">{{ t('screen.editor.textContent') }}</div>
              <el-form-item>
                <el-input v-model="selectedWidget.text" type="textarea" :rows="3" @change="commitHistory" />
              </el-form-item>
              <div class="props__grid">
                <el-form-item :label="t('screen.editor.fontSize')">
                  <el-input-number
                    v-model="selectedWidget.fontSize"
                    :min="8"
                    :max="200"
                    controls-position="right"
                    style="width: 100%"
                    @change="commitHistory"
                  />
                </el-form-item>
                <el-form-item :label="t('screen.editor.color')">
                  <el-input v-model="selectedWidget.color" placeholder="#e2e8f0" @change="commitHistory" />
                </el-form-item>
                <el-form-item :label="t('screen.editor.bold')">
                  <el-switch
                    :model-value="(selectedWidget.fontWeight ?? 400) >= 600"
                    @update:model-value="handleBoldChange"
                  />
                </el-form-item>
                <el-form-item :label="t('screen.editor.align')">
                  <el-select v-model="selectedWidget.align" style="width: 100%" @change="commitHistory">
                    <el-option :label="t('screen.editor.alignLeft')" value="left" />
                    <el-option :label="t('screen.editor.alignCenter')" value="center" />
                    <el-option :label="t('screen.editor.alignRight')" value="right" />
                  </el-select>
                </el-form-item>
              </div>
            </template>

            <!-- 指标卡属性 -->
            <template v-else-if="selectedWidget.type === 'stat'">
              <div class="props__section">{{ t('screen.editor.statLabel') }}</div>
              <div class="props__grid">
                <el-form-item :label="t('screen.editor.statLabel')">
                  <el-input v-model="selectedWidget.label" @change="commitHistory" />
                </el-form-item>
                <el-form-item :label="t('screen.editor.statValue')">
                  <el-input v-model="selectedWidget.value" @change="commitHistory" />
                </el-form-item>
                <el-form-item :label="t('screen.editor.statUnit')">
                  <el-input v-model="selectedWidget.unit" @change="commitHistory" />
                </el-form-item>
                <el-form-item :label="t('screen.editor.fontSize')">
                  <el-input-number
                    v-model="selectedWidget.fontSize"
                    :min="12"
                    :max="200"
                    controls-position="right"
                    style="width: 100%"
                    @change="commitHistory"
                  />
                </el-form-item>
              </div>
              <el-form-item :label="t('screen.editor.color')">
                <el-input v-model="selectedWidget.color" placeholder="#38bdf8" @change="commitHistory" />
              </el-form-item>
            </template>

            <!-- 时钟属性 -->
            <template v-else-if="selectedWidget.type === 'clock'">
              <div class="props__section">{{ t('screen.editor.clockFormat') }}</div>
              <el-form-item>
                <el-input
                  v-model="selectedWidget.format"
                  placeholder="YYYY-MM-DD HH:mm:ss"
                  @change="commitHistory"
                />
              </el-form-item>
              <div class="props__grid">
                <el-form-item :label="t('screen.editor.fontSize')">
                  <el-input-number
                    v-model="selectedWidget.fontSize"
                    :min="8"
                    :max="200"
                    controls-position="right"
                    style="width: 100%"
                    @change="commitHistory"
                  />
                </el-form-item>
                <el-form-item :label="t('screen.editor.color')">
                  <el-input v-model="selectedWidget.color" placeholder="#e2e8f0" @change="commitHistory" />
                </el-form-item>
              </div>
            </template>

            <!-- 图片属性 -->
            <template v-else-if="selectedWidget.type === 'image'">
              <div class="props__section">{{ t('screen.editor.imageUrl') }}</div>
              <el-form-item>
                <el-input v-model="selectedWidget.src" placeholder="https://..." @change="commitHistory" />
              </el-form-item>
              <el-form-item :label="t('screen.editor.imageFit')">
                <el-select v-model="selectedWidget.fit" style="width: 100%" @change="commitHistory">
                  <el-option :label="t('screen.editor.fitCover')" value="cover" />
                  <el-option :label="t('screen.editor.fitContain')" value="contain" />
                  <el-option :label="t('screen.editor.fitFill')" value="fill" />
                </el-select>
              </el-form-item>
            </template>

            <div class="props__section">{{ t('screen.editor.style') }}</div>
            <div class="props__grid">
              <el-form-item :label="t('screen.editor.background')">
                <el-input
                  v-model="selectedWidget.style.background"
                  placeholder="transparent"
                  @change="commitHistory"
                />
              </el-form-item>
              <el-form-item :label="t('screen.editor.borderColor')">
                <el-input
                  v-model="selectedWidget.style.borderColor"
                  placeholder="transparent"
                  @change="commitHistory"
                />
              </el-form-item>
              <el-form-item :label="t('screen.editor.borderRadius')">
                <el-input-number
                  v-model="selectedWidget.style.borderRadius"
                  :min="0"
                  :step="1"
                  controls-position="right"
                  style="width: 100%"
                  @change="commitHistory"
                />
              </el-form-item>
              <el-form-item :label="t('screen.editor.padding')">
                <el-input-number
                  v-model="selectedWidget.style.padding"
                  :min="0"
                  :step="1"
                  controls-position="right"
                  style="width: 100%"
                  @change="commitHistory"
                />
              </el-form-item>
            </div>

            <div class="props__actions">
              <el-button size="small" @click="moveLayer(1)">
                {{ t('screen.editor.bringForward') }}
              </el-button>
              <el-button size="small" @click="moveLayer(-1)">
                {{ t('screen.editor.sendBackward') }}
              </el-button>
              <el-button size="small" type="danger" plain @click="deleteSelected">
                {{ t('screen.editor.deleteWidget') }}
              </el-button>
            </div>
          </el-form>
        </template>

        <template v-else>
          <div class="panel-title">{{ t('screen.editor.canvas') }}</div>
          <el-form label-position="top" size="small" class="props" @submit.prevent>
            <div class="props__grid">
              <el-form-item :label="t('screen.editor.canvasWidth')">
                <el-input-number
                  v-model="config.width"
                  :min="320"
                  :max="7680"
                  :step="10"
                  controls-position="right"
                  style="width: 100%"
                  @change="commitHistory"
                />
              </el-form-item>
              <el-form-item :label="t('screen.editor.canvasHeight')">
                <el-input-number
                  v-model="config.height"
                  :min="240"
                  :max="4320"
                  :step="10"
                  controls-position="right"
                  style="width: 100%"
                  @change="commitHistory"
                />
              </el-form-item>
            </div>
            <el-form-item :label="t('screen.editor.canvasBackground')">
              <el-input v-model="config.background" placeholder="#0b1220" @change="commitHistory" />
            </el-form-item>
            <el-form-item :label="t('screen.editor.canvasBackgroundImage')">
              <el-input
                v-model="config.backgroundImage"
                :placeholder="t('screen.editor.backgroundImagePlaceholder')"
                @change="commitHistory"
              />
            </el-form-item>
            <el-form-item :label="t('screen.editor.gridSize')">
              <el-input-number
                v-model="config.gridSize"
                :min="0"
                :max="100"
                :step="1"
                controls-position="right"
                style="width: 100%"
                @change="commitHistory"
              />
              <div class="props__tip">{{ t('screen.editor.gridSizeTip') }}</div>
            </el-form-item>
          </el-form>
          <div class="props__tip props__tip--empty">{{ t('screen.editor.selectTip') }}</div>
        </template>
      </aside>
    </div>

    <!-- 全屏预览：复用查看页画布渲染当前未保存配置 -->
    <div v-if="previewVisible" class="preview-overlay">
      <ScreenCanvas :config="config" />
      <el-button class="preview-overlay__exit" type="primary" :icon="Close" @click="previewVisible = false">
        {{ t('screen.editor.exitPreview') }}
      </el-button>
    </div>

    <ScreenShareDialog v-model="shareVisible" :screen="shareTarget" @saved="handleShareSaved" />
  </div>
</template>

<script setup lang="ts">
// 数据大屏低代码编辑器：左侧组件库/图层、中间可拖拽缩放的设计画布、右侧属性面板；
// 配置保存为 ScreenConfig JSON，支持撤销重做、快捷键、全屏预览与公开分享。
import type { ScreenChartType, ScreenConfig, ScreenWidget } from '@admin/shared';
import { createDefaultScreenConfig } from '@admin/shared';
import { getScreen, updateScreen, type ScreenShareInfo } from '@/api/screen';
import {
  ArrowLeft,
  Check,
  Close,
  Delete,
  Link,
  RefreshLeft,
  RefreshRight,
  View
} from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import ScreenCanvas from './components/ScreenCanvas.vue';
import ScreenShareDialog from './components/ScreenShareDialog.vue';
import ScreenWidgetView from './components/ScreenWidget.vue';
import {
  BASIC_PALETTE,
  CHART_PALETTE,
  createChartOption,
  createPaletteWidget,
  normalizeScreenConfig,
  type PaletteItem
} from './presets';

defineOptions({ name: 'ScreenEditorPage' });

type ResizeDirection = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const RESIZE_HANDLES: ResizeDirection[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const ALL_PALETTE: PaletteItem[] = [...CHART_PALETTE, ...BASIC_PALETTE];
const MIN_WIDGET_SIZE = 40;
const HISTORY_LIMIT = 60;

interface InteractionState {
  mode: 'move' | 'resize';
  dir?: ResizeDirection;
  startClientX: number;
  startClientY: number;
  start: { x: number; y: number; width: number; height: number };
  moved: boolean;
}

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const screenId = computed(() => Number(route.params.id));
const loading = ref(true);
const saving = ref(false);
const screenName = ref('');
const remark = ref('');
const shareInfo = reactive({
  shareEnabled: 0,
  shareToken: null as string | null,
  shareExpireAt: null as string | null
});
const shareVisible = ref(false);
const previewVisible = ref(false);

const config = reactive<ScreenConfig>(createDefaultScreenConfig());
const selectedId = ref<string | null>(null);
const optionText = ref('');
const optionError = ref(false);

/** 当前选中组件：属性面板与画布交互都以它为准 */
const selectedWidget = computed<ScreenWidget | null>(
  () => config.widgets.find((item) => item.id === selectedId.value) ?? null
);

/** 图层列表：数组顺序即从底到顶，这里倒序展示让顶层排在最上方 */
const layers = computed(() => [...config.widgets].reverse());

/* ---------------- 历史记录（撤销 / 重做） ---------------- */

const history = ref<string[]>([]);
const historyIndex = ref(-1);
const savedSnapshot = ref(JSON.stringify(config));

function serializeConfig(): string {
  return JSON.stringify(config);
}

const dirty = computed(() => serializeConfig() !== savedSnapshot.value);
const canUndo = computed(() => historyIndex.value > 0);
const canRedo = computed(() => historyIndex.value < history.value.length - 1);

function resetHistory(): void {
  history.value = [serializeConfig()];
  historyIndex.value = 0;
}

/** 在每次完整操作（新增/删除/拖动结束/属性修改）后记录一条快照 */
function commitHistory(): void {
  const snapshot = serializeConfig();
  if (history.value[historyIndex.value] === snapshot) return;
  history.value = history.value.slice(0, historyIndex.value + 1);
  history.value.push(snapshot);
  if (history.value.length > HISTORY_LIMIT) history.value.shift();
  historyIndex.value = history.value.length - 1;
}

/** 还原快照到画布：保留响应式对象，用 Object.assign 整体覆盖字段 */
function applySnapshot(snapshot: string): void {
  const parsed = JSON.parse(snapshot) as ScreenConfig;
  Object.assign(config, parsed);
  if (selectedId.value && !config.widgets.some((item) => item.id === selectedId.value)) {
    selectedId.value = null;
  }
}

function undo(): void {
  if (!canUndo.value) return;
  historyIndex.value -= 1;
  applySnapshot(history.value[historyIndex.value]);
}

function redo(): void {
  if (!canRedo.value) return;
  historyIndex.value += 1;
  applySnapshot(history.value[historyIndex.value]);
}

/* ---------------- 画布缩放与布局 ---------------- */

const viewportRef = ref<HTMLElement>();
const stageRef = ref<HTMLElement>();
const viewportWidth = ref(0);
const viewportHeight = ref(0);
let viewportObserver: ResizeObserver | null = null;

/** 画布在视口内等比缩放居中，四周留出间距 */
const scale = computed(() => {
  if (!viewportWidth.value || !viewportHeight.value) return 1;
  const padding = 48;
  const fit = Math.min(
    (viewportWidth.value - padding) / config.width,
    (viewportHeight.value - padding) / config.height
  );
  return Math.max(0.1, fit);
});

const stageStyle = computed(() => ({
  width: `${config.width}px`,
  height: `${config.height}px`,
  transform: `translate(-50%, -50%) scale(${scale.value})`,
  background: config.background,
  backgroundImage: config.backgroundImage ? `url("${config.backgroundImage}")` : 'none',
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundRepeat: 'no-repeat'
}));

const selectionStyle = computed(() => {
  const widget = selectedWidget.value;
  if (!widget) return {};
  return {
    left: `${widget.x}px`,
    top: `${widget.y}px`,
    width: `${widget.width}px`,
    height: `${widget.height}px`
  };
});

function widgetStyle(widget: ScreenWidget, index: number) {
  return {
    left: `${widget.x}px`,
    top: `${widget.y}px`,
    width: `${widget.width}px`,
    height: `${widget.height}px`,
    zIndex: index + 1
  };
}

/* ---------------- 数据加载与保存 ---------------- */

async function loadScreen(): Promise<void> {
  loading.value = true;
  try {
    const detail = await getScreen(screenId.value);
    screenName.value = detail.name;
    remark.value = detail.remark;
    shareInfo.shareEnabled = detail.shareEnabled;
    shareInfo.shareToken = detail.shareToken;
    shareInfo.shareExpireAt = detail.shareExpireAt;
    Object.assign(config, normalizeScreenConfig(detail.config));
    selectedId.value = null;
    savedSnapshot.value = serializeConfig();
    resetHistory();
  } catch {
    // 大屏不存在或无权限时返回列表页；错误提示已由 request 拦截器统一弹出
    router.replace('/screen');
  } finally {
    loading.value = false;
  }
}

async function saveScreen(): Promise<boolean> {
  if (saving.value) return false;
  if (!screenName.value.trim()) {
    ElMessage.warning(t('screen.nameRequired'));
    return false;
  }

  saving.value = true;
  try {
    const updated = await updateScreen(screenId.value, {
      name: screenName.value.trim(),
      remark: remark.value,
      config: JSON.parse(serializeConfig()) as ScreenConfig
    });
    screenName.value = updated.name;
    savedSnapshot.value = serializeConfig();
    ElMessage.success(t('screen.editor.saved'));
    return true;
  } catch {
    return false;
  } finally {
    saving.value = false;
  }
}

function goBack(): void {
  router.push('/screen');
}

/* ---------------- 选中与组件增删 ---------------- */

function selectWidget(id: string | null): void {
  selectedId.value = id;
}

function selectNone(): void {
  selectedId.value = null;
}

function clamp(value: number, min: number, max: number): number {
  const upper = Math.max(min, max);
  return Math.min(Math.max(value, min), upper);
}

/** 按画布网格步长取整，步长为 0 时仅取整像素 */
function snapCoord(value: number): number {
  const grid = config.gridSize;
  return grid > 0 ? Math.round(value / grid) * grid : Math.round(value);
}

/** 点击组件库时新组件的落点：从画布中心附近逐次偏移，避免完全重叠 */
function nextPlacement(width: number, height: number): { x: number; y: number } {
  const step = (config.widgets.length % 8) * 30;
  return {
    x: (config.width - width) / 2 - 90 + step,
    y: (config.height - height) / 2 - 60 + step
  };
}

/** 添加组件：point 为拖放落点（设计画布坐标），不传则使用级联落点 */
function addPaletteWidget(item: PaletteItem, point?: { x: number; y: number }): void {
  const widget = createPaletteWidget(item, 0, 0, t(item.labelKey));
  const fallback = nextPlacement(widget.width, widget.height);
  const rawX = point ? point.x - widget.width / 2 : fallback.x;
  const rawY = point ? point.y - widget.height / 2 : fallback.y;
  widget.x = clamp(snapCoord(rawX), 0, config.width - widget.width);
  widget.y = clamp(snapCoord(rawY), 0, config.height - widget.height);
  config.widgets.push(widget);
  selectedId.value = widget.id;
  commitHistory();
}

function removeWidget(id: string): void {
  const index = config.widgets.findIndex((item) => item.id === id);
  if (index < 0) return;
  config.widgets.splice(index, 1);
  if (selectedId.value === id) selectedId.value = null;
  commitHistory();
}

function deleteSelected(): void {
  if (!selectedId.value) return;
  removeWidget(selectedId.value);
}

/** 调整图层顺序：数组末尾在最上层，offset=1 上移一层，-1 下移一层 */
function moveLayer(offset: number): void {
  const id = selectedId.value;
  if (!id) return;
  const index = config.widgets.findIndex((item) => item.id === id);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= config.widgets.length) return;
  const [item] = config.widgets.splice(index, 1);
  config.widgets.splice(target, 0, item);
  commitHistory();
}

/* ---------------- 组件库拖拽 ---------------- */

function handlePaletteDragStart(event: DragEvent, item: PaletteItem): void {
  if (!event.dataTransfer) return;
  event.dataTransfer.setData('application/x-screen-widget', item.key);
  event.dataTransfer.setData('text/plain', item.key);
  event.dataTransfer.effectAllowed = 'copy';
}

function handleDrop(event: DragEvent): void {
  const key =
    event.dataTransfer?.getData('application/x-screen-widget') || event.dataTransfer?.getData('text/plain');
  const item = ALL_PALETTE.find((entry) => entry.key === key);
  if (!item) return;

  const rect = stageRef.value?.getBoundingClientRect();
  const point = rect
    ? {
        x: (event.clientX - rect.left) / scale.value,
        y: (event.clientY - rect.top) / scale.value
      }
    : undefined;
  addPaletteWidget(item, point);
}

/* ---------------- 画布内拖动与缩放 ---------------- */

let interaction: InteractionState | null = null;

function beginInteraction(
  event: PointerEvent,
  widget: ScreenWidget,
  mode: 'move' | 'resize',
  dir?: ResizeDirection
): void {
  if (event.button !== 0) return;
  event.preventDefault();
  selectWidget(widget.id);
  interaction = {
    mode,
    dir,
    startClientX: event.clientX,
    startClientY: event.clientY,
    start: { x: widget.x, y: widget.y, width: widget.width, height: widget.height },
    moved: false
  };
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', handlePointerUp);
  window.addEventListener('pointercancel', handlePointerUp);
}

function handleWidgetPointerDown(event: PointerEvent, widget: ScreenWidget): void {
  if (previewVisible.value) return;
  beginInteraction(event, widget, 'move');
}

function handleResizePointerDown(event: PointerEvent, dir: ResizeDirection): void {
  if (previewVisible.value) return;
  const widget = selectedWidget.value;
  if (!widget) return;
  beginInteraction(event, widget, 'resize', dir);
}

/** 指针移动：客户端位移除以缩放比例换算为设计稿坐标，按住 Alt 临时关闭网格吸附 */
function handlePointerMove(event: PointerEvent): void {
  if (!interaction) return;
  const widget = selectedWidget.value;
  if (!widget) return;

  const dx = (event.clientX - interaction.startClientX) / scale.value;
  const dy = (event.clientY - interaction.startClientY) / scale.value;
  const snap = event.altKey ? 0 : config.gridSize;
  const snapValue = (value: number): number =>
    snap > 0 ? Math.round(value / snap) * snap : Math.round(value);
  const start = interaction.start;

  if (interaction.mode === 'move') {
    widget.x = clamp(snapValue(start.x + dx), 0, config.width - widget.width);
    widget.y = clamp(snapValue(start.y + dy), 0, config.height - widget.height);
  } else {
    const dir = interaction.dir ?? 'se';
    let left = start.x;
    let top = start.y;
    let right = start.x + start.width;
    let bottom = start.y + start.height;

    if (dir.includes('w')) left = snapValue(start.x + dx);
    if (dir.includes('e')) right = snapValue(start.x + start.width + dx);
    if (dir.includes('n')) top = snapValue(start.y + dy);
    if (dir.includes('s')) bottom = snapValue(start.y + start.height + dy);

    // 限制最小尺寸与画布边界，防止组件被拖出画布或翻转
    left = clamp(left, 0, right - MIN_WIDGET_SIZE);
    top = clamp(top, 0, bottom - MIN_WIDGET_SIZE);
    right = clamp(right, left + MIN_WIDGET_SIZE, config.width);
    bottom = clamp(bottom, top + MIN_WIDGET_SIZE, config.height);

    widget.x = left;
    widget.y = top;
    widget.width = right - left;
    widget.height = bottom - top;
  }

  interaction.moved = true;
}

function handlePointerUp(): void {
  window.removeEventListener('pointermove', handlePointerMove);
  window.removeEventListener('pointerup', handlePointerUp);
  window.removeEventListener('pointercancel', handlePointerUp);
  const moved = interaction?.moved ?? false;
  interaction = null;
  // 拖动/缩放过程中实时更新视图，结束后才记入历史，避免产生大量中间快照
  if (moved) commitHistory();
}

/* ---------------- 属性面板事件 ---------------- */

function commitWidgetChange(): void {
  const widget = selectedWidget.value;
  if (widget) {
    widget.x = Number.isFinite(widget.x) ? widget.x : 0;
    widget.y = Number.isFinite(widget.y) ? widget.y : 0;
    widget.width = Number.isFinite(widget.width) && widget.width >= 20 ? widget.width : 200;
    widget.height = Number.isFinite(widget.height) && widget.height >= 20 ? widget.height : 120;
  }
  commitHistory();
}

function handleBoldChange(value: boolean | string | number): void {
  const widget = selectedWidget.value;
  if (!widget) return;
  widget.fontWeight = value ? 600 : 400;
  commitHistory();
}

function handleChartTypeChange(value: ScreenChartType): void {
  const widget = selectedWidget.value;
  if (!widget || widget.type !== 'chart') return;
  widget.chartType = value;
  widget.option = createChartOption(value);
  optionText.value = JSON.stringify(widget.option, null, 2);
  optionError.value = false;
  commitHistory();
}

function resetTemplate(): void {
  const widget = selectedWidget.value;
  if (!widget || widget.type !== 'chart') return;
  const chartType = widget.chartType ?? 'line';
  widget.option = createChartOption(chartType);
  optionText.value = JSON.stringify(widget.option, null, 2);
  optionError.value = false;
  commitHistory();
}

/** 应用图表 JSON：必须是普通对象，解析失败时保留原 option 并提示错误 */
function applyOption(): void {
  const widget = selectedWidget.value;
  if (!widget || widget.type !== 'chart') return;
  try {
    const parsed = JSON.parse(optionText.value) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('option must be an object');
    }
    widget.option = parsed as Record<string, unknown>;
    optionError.value = false;
    commitHistory();
    ElMessage.success(t('screen.editor.optionApplied'));
  } catch {
    optionError.value = true;
    ElMessage.error(t('screen.editor.optionInvalid'));
  }
}

/** 切换选中组件或撤销重做后，同步图表 JSON 文本框内容 */
watch(selectedWidget, (widget) => {
  optionText.value = widget?.type === 'chart' ? JSON.stringify(widget.option ?? {}, null, 2) : '';
  optionError.value = false;
});

/* ---------------- 分享 ---------------- */

const shareTarget = computed(() => ({
  id: screenId.value,
  name: screenName.value,
  shareEnabled: shareInfo.shareEnabled,
  shareToken: shareInfo.shareToken,
  shareExpireAt: shareInfo.shareExpireAt
}));

function handleShareSaved(info: ScreenShareInfo): void {
  shareInfo.shareEnabled = info.shareEnabled;
  shareInfo.shareToken = info.shareToken;
  shareInfo.shareExpireAt = info.shareExpireAt;
}

/* ---------------- 键盘快捷键与离开提醒 ---------------- */

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    if (previewVisible.value) previewVisible.value = false;
    else if (!shareVisible.value) selectedId.value = null;
    return;
  }
  if (isEditableTarget(event.target)) return;

  const mod = event.metaKey || event.ctrlKey;
  const key = event.key.toLowerCase();

  if (mod && key === 's') {
    event.preventDefault();
    void saveScreen();
    return;
  }
  if (mod && key === 'z') {
    event.preventDefault();
    if (event.shiftKey) redo();
    else undo();
    return;
  }
  if (mod && key === 'y') {
    event.preventDefault();
    redo();
    return;
  }

  const widget = selectedWidget.value;
  if (!widget) return;

  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault();
    deleteSelected();
    return;
  }

  // 方向键微调位置：Shift 加速 10px，与面板输入框保持一致
  const step = event.shiftKey ? 10 : 1;
  let dx = 0;
  let dy = 0;
  if (event.key === 'ArrowLeft') dx = -step;
  else if (event.key === 'ArrowRight') dx = step;
  else if (event.key === 'ArrowUp') dy = -step;
  else if (event.key === 'ArrowDown') dy = step;
  else return;

  event.preventDefault();
  widget.x = clamp(widget.x + dx, 0, config.width - widget.width);
  widget.y = clamp(widget.y + dy, 0, config.height - widget.height);
  commitHistory();
}

function handleBeforeUnload(event: BeforeUnloadEvent): void {
  if (!dirty.value) return;
  event.preventDefault();
  event.returnValue = '';
}

onBeforeRouteLeave(async () => {
  if (!dirty.value) return true;
  try {
    await ElMessageBox.confirm(t('screen.editor.unsavedLeave'), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
    return true;
  } catch {
    return false;
  }
});

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('beforeunload', handleBeforeUnload);

  if (viewportRef.value) {
    const updateSize = (): void => {
      if (!viewportRef.value) return;
      viewportWidth.value = viewportRef.value.clientWidth;
      viewportHeight.value = viewportRef.value.clientHeight;
    };
    updateSize();
    viewportObserver = new ResizeObserver(updateSize);
    viewportObserver.observe(viewportRef.value);
  }

  void loadScreen();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('beforeunload', handleBeforeUnload);
  window.removeEventListener('pointermove', handlePointerMove);
  window.removeEventListener('pointerup', handlePointerUp);
  window.removeEventListener('pointercancel', handlePointerUp);
  viewportObserver?.disconnect();
  viewportObserver = null;
});
</script>

<style scoped lang="scss">
.editor {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);

  &__toolbar {
    height: 56px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 0 16px;
    border-bottom: 1px solid var(--el-border-color-lighter);
    background: var(--el-bg-color);
  }

  &__toolbar-left,
  &__toolbar-right {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  &__name {
    width: 240px;

    :deep(.el-input__wrapper) {
      box-shadow: none;
      background: transparent;
    }

    :deep(.el-input__inner) {
      font-size: 15px;
      font-weight: 600;
    }
  }

  &__dirty {
    font-size: 12px;
    color: var(--el-color-warning);
    white-space: nowrap;
  }

  &__body {
    flex: 1;
    min-height: 0;
    display: flex;
  }

  &__left {
    width: 224px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    border-right: 1px solid var(--el-border-color-lighter);
    background: var(--el-bg-color);
    overflow: hidden;
  }

  &__right {
    width: 304px;
    flex-shrink: 0;
    padding: 12px 16px 24px;
    border-left: 1px solid var(--el-border-color-lighter);
    background: var(--el-bg-color);
    overflow-y: auto;
  }

  &__viewport {
    flex: 1;
    min-width: 0;
    position: relative;
    overflow: hidden;
    background-color: var(--el-fill-color-light);
    background-image: radial-gradient(var(--el-border-color) 1px, transparent 1px);
    background-size: 16px 16px;
  }

  &__stage {
    position: absolute;
    left: 50%;
    top: 50%;
    transform-origin: center center;
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.35);
    user-select: none;
  }
}

.panel-title {
  padding: 12px 16px 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);

  &--sub {
    padding: 10px 16px 6px;
    border-top: 1px solid var(--el-border-color-lighter);
  }
}

.palette {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 12px 12px;

  &__section {
    margin: 8px 0 6px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }

  &__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 62px;
    padding: 6px;
    font-size: 12px;
    color: var(--el-text-color-regular);
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--el-border-radius-base);
    cursor: grab;
    transition:
      border-color 0.2s ease,
      color 0.2s ease,
      background-color 0.2s ease;

    &:hover {
      color: var(--el-color-primary);
      border-color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
    }

    &:active {
      cursor: grabbing;
    }

    .el-icon {
      font-size: 18px;
    }
  }
}

.layers {
  flex-shrink: 0;
  max-height: 220px;
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--el-border-color-lighter);

  &__empty {
    padding: 4px 16px 14px;
    font-size: 12px;
    line-height: 1.6;
    color: var(--el-text-color-secondary);
  }

  &__list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 8px 10px;
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    height: 30px;
    padding: 0 6px 0 10px;
    border-radius: var(--el-border-radius-base);
    cursor: pointer;
    font-size: 12px;

    &:hover {
      background: var(--el-fill-color-light);
    }

    &--active {
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
    }
  }

  &__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}

.editor-widget {
  position: absolute;
  box-sizing: border-box;
  cursor: move;
  touch-action: none;

  // 编辑态下禁用内部元素事件，避免 ECharts 拦截拖动
  > :deep(*) {
    pointer-events: none;
  }

  &:hover {
    outline: 1px dashed var(--el-color-primary-light-5);
  }

  &--selected:hover {
    outline: none;
  }
}

.selection {
  position: absolute;
  z-index: 9999;
  border: 1.5px solid var(--el-color-primary);
  box-sizing: border-box;
  pointer-events: none;

  &__handle {
    position: absolute;
    width: 10px;
    height: 10px;
    background: var(--el-bg-color);
    border: 1.5px solid var(--el-color-primary);
    border-radius: 2px;
    box-sizing: border-box;
    pointer-events: auto;
    touch-action: none;

    &--nw {
      left: 0;
      top: 0;
      transform: translate(-50%, -50%);
      cursor: nwse-resize;
    }

    &--n {
      left: 50%;
      top: 0;
      transform: translate(-50%, -50%);
      cursor: ns-resize;
    }

    &--ne {
      left: 100%;
      top: 0;
      transform: translate(-50%, -50%);
      cursor: nesw-resize;
    }

    &--e {
      left: 100%;
      top: 50%;
      transform: translate(-50%, -50%);
      cursor: ew-resize;
    }

    &--se {
      left: 100%;
      top: 100%;
      transform: translate(-50%, -50%);
      cursor: nwse-resize;
    }

    &--s {
      left: 50%;
      top: 100%;
      transform: translate(-50%, -50%);
      cursor: ns-resize;
    }

    &--sw {
      left: 0;
      top: 100%;
      transform: translate(-50%, -50%);
      cursor: nesw-resize;
    }

    &--w {
      left: 0;
      top: 50%;
      transform: translate(-50%, -50%);
      cursor: ew-resize;
    }
  }
}

.props {
  &__section {
    margin: 6px 0 10px;
    padding-top: 12px;
    border-top: 1px solid var(--el-border-color-lighter);
    font-size: 12px;
    font-weight: 600;
    color: var(--el-text-color-secondary);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 10px;
  }

  &__inline {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__code {
    :deep(textarea) {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      line-height: 1.5;
    }

    &--error :deep(.el-textarea__inner) {
      box-shadow: 0 0 0 1px var(--el-color-danger) inset;
    }
  }

  &__tip {
    margin-top: 4px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);

    &--empty {
      margin-top: 16px;
    }
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid var(--el-border-color-lighter);
  }
}

.preview-overlay {
  position: fixed;
  inset: 0;
  z-index: 3000;
  background: #000;

  &__exit {
    position: absolute;
    top: 16px;
    right: 16px;
    z-index: 1;
  }
}
</style>
