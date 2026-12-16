<template>
  <div class="dashboard">
    <div class="stat-grid">
      <div v-for="card in statCards" :key="card.label" class="stat-card">
        <div class="stat-card__icon" :style="{ background: card.color }">
          <el-icon><component :is="card.icon" /></el-icon>
        </div>
        <div>
          <div class="stat-card__value">{{ card.value }}</div>
          <div class="stat-card__label">{{ card.label }}</div>
        </div>
      </div>
    </div>

    <div class="page-card">
      <div class="table-toolbar">
        <span class="page-title" style="margin: 0">{{ t('dashboard.loginTrend') }}</span>
        <el-radio-group v-model="trendDays" size="small" @change="loadTrend">
          <el-radio-button :value="7">{{ t('dashboard.days7') }}</el-radio-button>
          <el-radio-button :value="14">{{ t('dashboard.days14') }}</el-radio-button>
          <el-radio-button :value="30">{{ t('dashboard.days30') }}</el-radio-button>
        </el-radio-group>
      </div>
      <div ref="chartRef" class="chart"></div>
    </div>

    <div class="dashboard-grid" :class="{ 'is-single': !canViewRecentLogins }">
      <div v-if="canViewRecentLogins" class="page-card">
        <div class="table-toolbar">
          <span class="page-title" style="margin: 0">{{ t('dashboard.recentLogins') }}</span>
        </div>
        <el-table v-loading="loading" :data="recentLogins" size="small">
          <el-table-column prop="username" :label="t('dashboard.account')" min-width="100" />
          <el-table-column prop="ip" label="IP" min-width="120" />
          <el-table-column :label="t('dashboard.status')" width="90">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
                {{ row.status === 1 ? t('common.success') : t('common.failed') }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="t('dashboard.time')" min-width="160">
            <template #default="{ row }">{{ formatDateTime(row.createdAt, 'MM-DD HH:mm:ss') }}</template>
          </el-table-column>
        </el-table>
      </div>

      <div class="page-card">
        <div class="table-toolbar">
          <span class="page-title" style="margin: 0">{{ t('dashboard.quickEntry') }}</span>
        </div>
        <div class="quick-links">
          <el-button
            v-for="link in quickLinks"
            :key="link.path"
            class="quick-link"
            @click="router.push(link.path)"
          >
            <el-icon><component :is="link.icon" /></el-icon>
            <span>{{ link.label }}</span>
          </el-button>
        </div>
        <el-alert class="quick-tip" type="info" :closable="false" :title="t('dashboard.tip')" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 首页仪表盘：概览统计卡片、登录趋势图（ECharts）、最近登录记录与按权限过滤的快捷入口。
import { getLoginTrend, getOverview, getRecentLogins } from '@/api/dashboard';
import type { LoginLogItem, OverviewStats, TrendPoint } from '@/api/types';
import { useAppStore } from '@/store/app';
import { usePermissionStore } from '@/store/permission';
import { formatDateTime } from '@/utils/format';
import * as echarts from 'echarts';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

const router = useRouter();
const appStore = useAppStore();
const permissionStore = usePermissionStore();
const { t, locale } = useI18n();

const loading = ref(false);
// 接口返回前使用完整默认值，避免模板读取 undefined
const overview = ref<OverviewStats>({
  userCount: 0,
  roleCount: 0,
  menuCount: 0,
  jobCount: 0,
  todayLoginCount: 0,
  operationCount: 0,
  onlineCount: 0
});
const recentLogins = ref<LoginLogItem[]>([]);
const canViewRecentLogins = computed(() => permissionStore.hasPermission('system:log:list'));
const trendDays = ref(7);
const trend = ref<TrendPoint[]>([]);

const chartRef = ref<HTMLElement>();
// ECharts 实例与尺寸监听不放进响应式系统，统一在组件卸载时手动销毁
let chart: echarts.ECharts | null = null;
let chartObserver: ResizeObserver | null = null;
let disposed = false;
let latestTrendRequest = 0;

const statCards = computed(() => [
  {
    label: t('dashboard.userCount'),
    value: overview.value.userCount,
    icon: 'User',
    color: 'linear-gradient(135deg,#4f8cff,#2563eb)'
  },
  {
    label: t('dashboard.roleCount'),
    value: overview.value.roleCount,
    icon: 'UserFilled',
    color: 'linear-gradient(135deg,#a78bfa,#7c3aed)'
  },
  {
    label: t('dashboard.todayLogin'),
    value: overview.value.todayLoginCount,
    icon: 'TrendCharts',
    color: 'linear-gradient(135deg,#34d399,#059669)'
  },
  {
    label: t('dashboard.onlineCount'),
    value: overview.value.onlineCount,
    icon: 'Connection',
    color: 'linear-gradient(135deg,#fbbf24,#f59e0b)'
  }
]);

// 快捷入口静态配置：permission 与菜单权限标识一致，无权限的入口会被过滤掉
const allLinks = [
  { path: '/system/user', labelKey: 'menu.systemUser', icon: 'User', permission: 'system:user:list' },
  { path: '/system/role', labelKey: 'menu.systemRole', icon: 'UserFilled', permission: 'system:role:list' },
  { path: '/system/menu', labelKey: 'menu.systemMenu', icon: 'Menu', permission: 'system:menu:list' },
  { path: '/system/dict', labelKey: 'menu.systemDict', icon: 'Collection', permission: 'system:dict:list' },
  { path: '/system/job', labelKey: 'menu.systemJob', icon: 'Timer', permission: 'system:job:list' },
  { path: '/log/operation', labelKey: 'menu.logOperation', icon: 'Tickets', permission: 'system:log:list' }
];

const quickLinks = computed(() =>
  allLinks
    .filter((link) => permissionStore.hasPermission(link.permission))
    .map((link) => ({ ...link, label: t(link.labelKey) }))
);

/**
 * 渲染登录趋势折线图。
 * ECharts 画在 canvas 上，无法直接使用 CSS 变量换肤，因此需要根据 appStore.dark 显式切换配色。
 */
function renderChart(): void {
  if (disposed || !chartRef.value) return;
  if (!chart) chart = echarts.init(chartRef.value);

  const dark = appStore.dark;
  const axisTextColor = dark ? '#a3a6ad' : '#606266';
  const axisLineColor = dark ? '#3a3a3f' : '#c9d1e0';
  const splitLineColor = dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(140, 150, 170, 0.18)';

  chart.setOption({
    grid: { left: 40, right: 20, top: 30, bottom: 30 },
    tooltip: {
      trigger: 'axis',
      backgroundColor: dark ? '#1f1f23' : '#ffffff',
      borderColor: dark ? '#3a3a3f' : '#e4e7ed',
      textStyle: { color: dark ? '#e5eaf3' : '#303133' }
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: trend.value.map((item) => item.date),
      axisLine: { lineStyle: { color: axisLineColor } },
      axisLabel: { color: axisTextColor }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: axisTextColor },
      splitLine: { lineStyle: { color: splitLineColor } }
    },
    series: [
      {
        name: t('dashboard.loginCount'),
        type: 'line',
        smooth: true,
        symbolSize: 6,
        data: trend.value.map((item) => item.count),
        lineStyle: { width: 3, color: '#409eff' },
        itemStyle: { color: '#409eff' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(64,158,255,0.28)' },
            { offset: 1, color: 'rgba(64,158,255,0.02)' }
          ])
        }
      }
    ]
  });
}

// 天数切换与首次进入共用：请求序号保证只有最后一次趋势请求可以更新数据与图表
async function loadTrend(): Promise<void> {
  const requestId = ++latestTrendRequest;
  const data = await getLoginTrend(trendDays.value);
  if (disposed || requestId !== latestTrendRequest) return;

  trend.value = data;
  // 等待数据更新并完成 DOM patch 后再绘制，保证图表拿到最新数据与容器宽度
  await nextTick();
  if (disposed || requestId !== latestTrendRequest) return;
  renderChart();
}

function resizeChart(): void {
  if (!disposed) chart?.resize();
}

// 切换语言或明暗主题后刷新图表内的文案与配色
watch([locale, () => appStore.dark], () => {
  if (!disposed && chart) renderChart();
});

async function loadDashboard(): Promise<void> {
  loading.value = true;
  try {
    // 无日志权限时不发起 recent-logins 请求，概览仍正常加载
    const loginsRequest = canViewRecentLogins.value ? getRecentLogins() : Promise.resolve<LoginLogItem[]>([]);
    const [overviewData, logins] = await Promise.all([getOverview(), loginsRequest]);
    if (disposed) return;
    overview.value = overviewData;
    recentLogins.value = logins;
  } finally {
    if (!disposed) loading.value = false;
  }
  await loadTrend();
}

onMounted(async () => {
  // 所有全局监听都在首个 await 前注册，卸载清理不再与晚到的异步响应竞争
  window.addEventListener('resize', resizeChart);
  // 侧边栏折叠 / 展开会改变容器宽度（不触发 window resize），用 ResizeObserver 让图表自适应
  if (chartRef.value) {
    chartObserver = new ResizeObserver(resizeChart);
    chartObserver.observe(chartRef.value);
  }
  await loadDashboard();
});

// 离开页面时使未完成请求失效，并统一释放全局监听、observer 与 echarts 实例
onBeforeUnmount(() => {
  disposed = true;
  latestTrendRequest++;
  window.removeEventListener('resize', resizeChart);
  chartObserver?.disconnect();
  chartObserver = null;
  chart?.dispose();
  chart = null;
});
</script>

<style scoped lang="scss">
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chart {
  height: 320px;
  width: 100%;
}

.dashboard-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 16px;

  &.is-single {
    grid-template-columns: 1fr;
  }

  @media (max-width: $breakpoint-md) {
    grid-template-columns: 1fr;
  }
}

.quick-links {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.quick-link {
  justify-content: flex-start;
  width: 100%;
  margin-left: 0;
}

.quick-tip {
  margin-top: 16px;
}
</style>
