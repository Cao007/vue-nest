<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item label="操作人">
        <el-input
          v-model="query.username"
          placeholder="用户账号"
          clearable
          style="width: 160px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="请求路径">
        <el-input
          v-model="query.path"
          placeholder="如：/system/users"
          clearable
          style="width: 180px"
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
          清空日志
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
      <template #method="{ row }">
        <el-tag :type="methodTag(row.method as string)" size="small">{{ row.method }}</el-tag>
      </template>
      <template #status="{ row }">
        <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
          {{ row.status === 1 ? '成功' : '失败' }}
        </el-tag>
      </template>
      <template #duration="{ row }">{{ row.duration }} ms</template>
      <template #createdAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row.createdAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openDetail(row as OperationLogItem)">详情</el-button>
      </template>
    </DataTable>

    <Pagination
      v-model:page="query.page"
      v-model:page-size="query.pageSize"
      :total="total"
      @change="loadData"
    />

    <!-- 详情 -->
    <el-dialog v-model="detailVisible" title="日志详情" width="760px" destroy-on-close>
      <el-descriptions v-if="currentRow" :column="2" border>
        <el-descriptions-item label="ID">{{ currentRow.id }}</el-descriptions-item>
        <el-descriptions-item label="操作人">
          {{ currentRow.username || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="模块">{{ currentRow.module || '-' }}</el-descriptions-item>
        <el-descriptions-item label="操作">{{ currentRow.action || '-' }}</el-descriptions-item>
        <el-descriptions-item label="请求方法">
          <el-tag :type="methodTag(currentRow.method)" size="small">{{ currentRow.method }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="currentRow.status === 1 ? 'success' : 'danger'" size="small">
            {{ currentRow.status === 1 ? '成功' : '失败' }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="请求路径">{{ currentRow.path || '-' }}</el-descriptions-item>
        <el-descriptions-item label="IP">{{ currentRow.ip || '-' }}</el-descriptions-item>
        <el-descriptions-item label="耗时">{{ currentRow.duration }} ms</el-descriptions-item>
        <el-descriptions-item label="操作时间">
          {{ formatDateTime(currentRow.createdAt) }}
        </el-descriptions-item>
        <el-descriptions-item label="User-Agent" :span="2">
          {{ currentRow.userAgent || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="错误信息" :span="2">
          {{ currentRow.errorMsg || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="请求参数" :span="2">
          <pre class="log-params">{{ formatParams(currentRow.params) }}</pre>
        </el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import Pagination from '@/components/Pagination.vue';
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { clearOperationLogs, listOperationLogs } from '@/api/log';
import type { OperationLogItem } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { Delete, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';

defineOptions({ name: 'LogOperationPage' });

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('log-operation', [
  { key: 'module', label: '模块', prop: 'module', minWidth: 110 },
  { key: 'action', label: '操作', prop: 'action', minWidth: 120 },
  { key: 'username', label: '操作人', prop: 'username', minWidth: 110 },
  { key: 'method', label: '请求方法', width: 100, align: 'center' },
  { key: 'path', label: '请求路径', prop: 'path', minWidth: 180, showOverflowTooltip: true },
  { key: 'ip', label: 'IP', prop: 'ip', width: 140 },
  { key: 'status', label: '状态', width: 90, align: 'center' },
  { key: 'duration', label: '耗时', width: 100, align: 'center' },
  { key: 'createdAt', label: '操作时间', width: 170 },
  { key: 'actions', label: '操作', width: 80, fixed: 'right' }
]);

const loading = ref(false);
const clearing = ref(false);
const list = ref<OperationLogItem[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 10,
  username: '',
  path: '',
  status: undefined as number | undefined
});

const dateRange = ref<[string, string] | null>(null);

const detailVisible = ref(false);
const currentRow = ref<OperationLogItem | null>(null);

const methodTagMap: Record<string, TagType> = {
  GET: 'success',
  POST: 'primary',
  PUT: 'warning',
  PATCH: 'warning',
  DELETE: 'danger'
};

function methodTag(method: string): TagType {
  return methodTagMap[method?.toUpperCase()] ?? 'info';
}

function formatParams(raw: string): string {
  if (!raw) return '-';
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await listOperationLogs({
      page: query.page,
      pageSize: query.pageSize,
      username: query.username || undefined,
      path: query.path || undefined,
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
  query.path = '';
  query.status = undefined;
  dateRange.value = null;
  query.page = 1;
  loadData();
}

function openDetail(row: OperationLogItem): void {
  currentRow.value = row;
  detailVisible.value = true;
}

async function handleClear(): Promise<void> {
  try {
    await ElMessageBox.confirm('确定清空全部操作日志吗？该操作不可恢复。', '提示', { type: 'warning' });
  } catch {
    return;
  }
  clearing.value = true;
  try {
    const result = await clearOperationLogs();
    ElMessage.success(`已清空 ${result.deleted} 条日志`);
    query.page = 1;
    await loadData();
  } finally {
    clearing.value = false;
  }
}

onMounted(loadData);
</script>

<style scoped lang="scss">
.log-params {
  margin: 0;
  max-height: 260px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
  font-size: 12px;
}
</style>
