<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item label="账号">
        <el-input
          v-model="query.username"
          placeholder="用户账号"
          clearable
          style="width: 160px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 120px">
          <el-option label="成功" :value="1" />
          <el-option label="失败" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="时间">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          value-format="YYYY-MM-DD HH:mm:ss"
          range-separator="至"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          style="width: 360px"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </el-form-item>
    </el-form>

    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button
          v-perms="'system:log:delete'"
          type="danger"
          :icon="Delete"
          :loading="clearing"
          @click="handleClear"
        >
          清空登录日志
        </el-button>
      </div>
      <div class="table-toolbar__right">
        <TableColumnSetting :columns="columns" @toggle="setVisible" @move="move" @reset="reset" />
        <el-tooltip content="刷新">
          <el-button :icon="Refresh" circle @click="loadData" />
        </el-tooltip>
      </div>
    </div>

    <DataTable v-loading="loading" :columns="visibleColumns" :data="list" border stripe>
      <template #status="{ row }">
        <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
          {{ row.status === 1 ? '成功' : '失败' }}
        </el-tag>
      </template>
      <template #createdAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row.createdAt) }}</span>
      </template>
    </DataTable>

    <Pagination
      v-model:page="query.page"
      v-model:page-size="query.pageSize"
      :total="total"
      @change="loadData"
    />
  </div>
</template>

<script setup lang="ts">
import Pagination from '@/components/Pagination.vue';
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { clearLoginLogs, listLoginLogs } from '@/api/log';
import type { LoginLogItem } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { Delete, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';

defineOptions({ name: 'LogLoginPage' });

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('log-login', [
  { key: 'username', label: '账号', prop: 'username', minWidth: 120 },
  { key: 'ip', label: 'IP', prop: 'ip', width: 140 },
  { key: 'status', label: '状态', width: 90, align: 'center' },
  { key: 'message', label: '提示信息', prop: 'message', minWidth: 160, showOverflowTooltip: true },
  {
    key: 'userAgent',
    label: 'User-Agent',
    prop: 'userAgent',
    minWidth: 240,
    showOverflowTooltip: true
  },
  { key: 'createdAt', label: '登录时间', width: 170 }
]);

const loading = ref(false);
const clearing = ref(false);
const list = ref<LoginLogItem[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 10,
  username: '',
  status: undefined as number | undefined
});

const dateRange = ref<[string, string] | null>(null);

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await listLoginLogs({
      page: query.page,
      pageSize: query.pageSize,
      username: query.username || undefined,
      status: query.status,
      startTime: dateRange.value?.[0],
      endTime: dateRange.value?.[1]
    });
    list.value = data.list;
    total.value = data.total;
  } finally {
    loading.value = false;
  }
}

function handleSearch(): void {
  query.page = 1;
  loadData();
}

function handleReset(): void {
  query.username = '';
  query.status = undefined;
  dateRange.value = null;
  query.page = 1;
  loadData();
}

async function handleClear(): Promise<void> {
  try {
    await ElMessageBox.confirm('确定清空全部登录日志吗？该操作不可恢复。', '提示', { type: 'warning' });
  } catch {
    return;
  }
  clearing.value = true;
  try {
    const result = await clearLoginLogs();
    ElMessage.success(`已清空 ${result.deleted} 条日志`);
    query.page = 1;
    await loadData();
  } finally {
    clearing.value = false;
  }
}

onMounted(loadData);
</script>
