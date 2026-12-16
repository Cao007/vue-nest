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

    <div class="dashboard-grid">
      <div class="page-card">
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
import { getLoginTrend, getOverview, getRecentLogins } from '@/api/dashboard';
import type { LoginLogItem, OverviewStats, TrendPoint } from '@/api/types';
import { usePermissionStore } from '@/store/permission';
import { formatDateTime } from '@/utils/format';
import * as echarts from 'echarts';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

const router = useRouter();
const permissionStore = usePermissionStore();
const { t, locale } = useI18n();

const loading = ref(false);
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
const trendDays = ref(7);
const trend = ref<TrendPoint[]>([]);

const chartRef = ref<HTMLElement>();
let chart: echarts.ECharts | null = null;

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

function renderChart(): void {
  if (!chartRef.value) return;
  if (!chart) chart = echarts.init(chartRef.value);

  chart.setOption({
    grid: { left: 40, right: 20, top: 30, bottom: 30 },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: trend.value.map((item) => item.date),
      axisLine: { lineStyle: { color: '#c9d1e0' } }
    },
    yAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { color: 'rgba(140,150,170,0.18)' } } },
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

async function loadTrend(): Promise<void> {
  trend.value = await getLoginTrend(trendDays.value);
  await nextTick();
  renderChart();
}

function resizeChart(): void {
  chart?.resize();
}

// 切换语言后刷新图表内的系列名称
watch(locale, () => {
  if (chart) renderChart();
});

onMounted(async () => {
  loading.value = true;
  try {
    const [overviewData, logins] = await Promise.all([getOverview(), getRecentLogins()]);
    overview.value = overviewData;
    recentLogins.value = logins;
  } finally {
    loading.value = false;
  }
  await loadTrend();
  window.addEventListener('resize', resizeChart);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeChart);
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
