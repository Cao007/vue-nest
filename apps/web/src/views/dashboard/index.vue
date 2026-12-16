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
        <span class="page-title" style="margin: 0">登录趋势</span>
        <el-radio-group v-model="trendDays" size="small" @change="loadTrend">
          <el-radio-button :value="7">近 7 天</el-radio-button>
          <el-radio-button :value="14">近 14 天</el-radio-button>
          <el-radio-button :value="30">近 30 天</el-radio-button>
        </el-radio-group>
      </div>
      <div ref="chartRef" class="chart"></div>
    </div>

    <div class="dashboard-grid">
      <div class="page-card">
        <div class="table-toolbar">
          <span class="page-title" style="margin: 0">最近登录</span>
        </div>
        <el-table v-loading="loading" :data="recentLogins" size="small">
          <el-table-column prop="username" label="账号" min-width="100" />
          <el-table-column prop="ip" label="IP" min-width="120" />
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
                {{ row.status === 1 ? '成功' : '失败' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="时间" min-width="160">
            <template #default="{ row }">{{ formatDateTime(row.createdAt, 'MM-DD HH:mm:ss') }}</template>
          </el-table-column>
        </el-table>
      </div>

      <div class="page-card">
        <div class="table-toolbar">
          <span class="page-title" style="margin: 0">快捷入口</span>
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
        <el-alert
          class="quick-tip"
          type="info"
          :closable="false"
          title="当前为通用脚手架，业务模块可按 system 模块的分层方式快速复制。"
        />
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
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();
const permissionStore = usePermissionStore();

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
    label: '用户总数',
    value: overview.value.userCount,
    icon: 'User',
    color: 'linear-gradient(135deg,#4f8cff,#2563eb)'
  },
  {
    label: '角色数量',
    value: overview.value.roleCount,
    icon: 'UserFilled',
    color: 'linear-gradient(135deg,#a78bfa,#7c3aed)'
  },
  {
    label: '今日登录',
    value: overview.value.todayLoginCount,
    icon: 'TrendCharts',
    color: 'linear-gradient(135deg,#34d399,#059669)'
  },
  {
    label: '当前在线',
    value: overview.value.onlineCount,
    icon: 'Connection',
    color: 'linear-gradient(135deg,#fbbf24,#f59e0b)'
  }
]);

const allLinks = [
  { path: '/system/user', label: '用户管理', icon: 'User', permission: 'system:user:list' },
  { path: '/system/role', label: '角色管理', icon: 'UserFilled', permission: 'system:role:list' },
  { path: '/system/menu', label: '菜单管理', icon: 'Menu', permission: 'system:menu:list' },
  { path: '/system/dict', label: '数据字典', icon: 'Collection', permission: 'system:dict:list' },
  { path: '/system/job', label: '定时任务', icon: 'Timer', permission: 'system:job:list' },
  { path: '/log/operation', label: '操作日志', icon: 'Tickets', permission: 'system:log:list' }
];

const quickLinks = computed(() => allLinks.filter((link) => permissionStore.hasPermission(link.permission)));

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
        name: '登录次数',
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
