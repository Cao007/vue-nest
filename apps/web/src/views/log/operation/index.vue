<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item :label="t('log.operation.operator')">
        <el-input
          v-model="query.username"
          :placeholder="t('log.operation.operatorPlaceholder')"
          clearable
          style="width: 160px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item :label="t('log.operation.path')">
        <el-input
          v-model="query.path"
          :placeholder="t('log.operation.pathPlaceholder')"
          clearable
          style="width: 180px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item :label="t('common.status')">
        <el-select v-model="query.status" :placeholder="t('common.all')" clearable style="width: 120px">
          <el-option :label="t('common.success')" :value="1" />
          <el-option :label="t('common.failed')" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item :label="t('log.operation.time')">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          value-format="YYYY-MM-DD HH:mm:ss"
          :range-separator="t('log.operation.rangeSeparator')"
          :start-placeholder="t('log.operation.startPlaceholder')"
          :end-placeholder="t('log.operation.endPlaceholder')"
          style="width: 380px"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="handleSearch">{{ t('common.search') }}</el-button>
        <el-button :icon="Refresh" @click="handleReset">{{ t('common.reset') }}</el-button>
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
          {{ t('log.operation.clear') }}
        </el-button>
      </div>
      <div class="table-toolbar__right">
        <TableColumnSetting :columns="columns" @toggle="setVisible" @move="move" @reset="reset" />
        <el-tooltip :content="t('common.refresh')">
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
          {{ row.status === 1 ? t('common.success') : t('common.failed') }}
        </el-tag>
      </template>
      <template #duration="{ row }">{{ row.duration }} ms</template>
      <template #createdAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row.createdAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="openDetail(row as OperationLogItem)">
          {{ t('common.detail') }}
        </el-button>
      </template>
    </DataTable>

    <Pagination
      v-model:page="query.page"
      v-model:page-size="query.pageSize"
      :total="total"
      @change="loadData"
    />

    <!-- 详情 -->
    <el-dialog v-model="detailVisible" :title="t('log.operation.detailTitle')" width="760px" destroy-on-close>
      <el-descriptions v-if="currentRow" :column="2" border>
        <el-descriptions-item label="ID">{{ currentRow.id }}</el-descriptions-item>
        <el-descriptions-item :label="t('log.operation.operator')">
          {{ currentRow.username || '-' }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('log.operation.module')">
          {{ currentRow.module || '-' }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('log.operation.action')">
          {{ currentRow.action || '-' }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('log.operation.method')">
          <el-tag :type="methodTag(currentRow.method)" size="small">{{ currentRow.method }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item :label="t('common.status')">
          <el-tag :type="currentRow.status === 1 ? 'success' : 'danger'" size="small">
            {{ currentRow.status === 1 ? t('common.success') : t('common.failed') }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item :label="t('log.operation.path')">
          {{ currentRow.path || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="IP">{{ currentRow.ip || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="t('log.operation.duration')">
          {{ currentRow.duration }} ms
        </el-descriptions-item>
        <el-descriptions-item :label="t('log.operation.operatedAt')">
          {{ formatDateTime(currentRow.createdAt) }}
        </el-descriptions-item>
        <el-descriptions-item label="User-Agent" :span="2">
          {{ currentRow.userAgent || '-' }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('log.operation.errorMsg')" :span="2">
          {{ currentRow.errorMsg || '-' }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('log.operation.params')" :span="2">
          <pre class="log-params">{{ formatParams(currentRow.params) }}</pre>
        </el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button @click="detailVisible = false">{{ t('common.close') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
// 操作日志：按操作人、请求路径、状态与时间范围分页查询；支持查看请求参数详情与清空日志。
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
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'LogOperationPage' });

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const { t } = useI18n();

// 'log-operation' 为列显示/顺序的本地持久化 key，列标题通过 labelKey 交给 DataTable 做多语言解析
const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('log-operation', [
  { key: 'module', labelKey: 'log.operation.columns.module', prop: 'module', minWidth: 110 },
  { key: 'action', labelKey: 'log.operation.columns.action', prop: 'action', minWidth: 120 },
  { key: 'username', labelKey: 'log.operation.columns.username', prop: 'username', minWidth: 110 },
  { key: 'method', labelKey: 'log.operation.columns.method', width: 110, align: 'center' },
  {
    key: 'path',
    labelKey: 'log.operation.columns.path',
    prop: 'path',
    minWidth: 180,
    showOverflowTooltip: true
  },
  { key: 'ip', labelKey: 'log.operation.columns.ip', prop: 'ip', width: 140 },
  { key: 'status', labelKey: 'log.operation.columns.status', width: 90, align: 'center' },
  { key: 'duration', labelKey: 'log.operation.columns.duration', width: 110, align: 'center' },
  { key: 'createdAt', labelKey: 'log.operation.columns.createdAt', width: 170 },
  { key: 'actions', labelKey: 'log.operation.columns.actions', width: 100, fixed: 'right' }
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

// 日期范围单独保存，请求时拆成 startTime/endTime 两个参数
const dateRange = ref<[string, string] | null>(null);

const detailVisible = ref(false);
const currentRow = ref<OperationLogItem | null>(null);

// 不同 HTTP 方法映射到不同标签色，未知方法兜底为 info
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

/** 请求参数以 JSON 字符串落库，展示前尝试格式化；非合法 JSON 时原样输出 */
function formatParams(raw: string): string {
  if (!raw) return '-';
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

let latestListRequest = 0;

async function loadData(): Promise<void> {
  const requestId = ++latestListRequest;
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
    if (requestId !== latestListRequest) return;
    list.value = data.list;
    total.value = data.total;
  } finally {
    if (requestId === latestListRequest) loading.value = false;
  }
}

// 修改筛选条件后必须回到第一页，避免停留在旧结果集里不存在的页码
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

// 详情直接复用列表行数据，不做额外接口请求
function openDetail(row: OperationLogItem): void {
  currentRow.value = row;
  detailVisible.value = true;
}

/** 清空全部操作日志不可恢复，先二次确认；成功后回到第一页重新加载 */
async function handleClear(): Promise<void> {
  try {
    await ElMessageBox.confirm(t('log.operation.clearConfirm'), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }
  clearing.value = true;
  try {
    const result = await clearOperationLogs();
    ElMessage.success(t('log.operation.cleared', { count: result.deleted }));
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
