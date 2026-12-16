<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item :label="t('log.login.account')">
        <el-input
          v-model="query.username"
          :placeholder="t('log.login.accountPlaceholder')"
          clearable
          style="width: 160px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item :label="t('common.status')">
        <el-select v-model="query.status" :placeholder="t('common.all')" clearable style="width: 120px">
          <el-option :label="t('common.success')" :value="1" />
          <el-option :label="t('common.failed')" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item :label="t('log.login.time')">
        <el-date-picker
          v-model="dateRange"
          type="datetimerange"
          value-format="YYYY-MM-DD HH:mm:ss"
          :range-separator="t('log.login.rangeSeparator')"
          :start-placeholder="t('log.login.startPlaceholder')"
          :end-placeholder="t('log.login.endPlaceholder')"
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
          {{ t('log.login.clear') }}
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
      <template #status="{ row }">
        <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
          {{ row.status === 1 ? t('common.success') : t('common.failed') }}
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
// 登录日志：按账号、状态与时间范围分页查询登录记录，支持清空全部日志。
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
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'LogLoginPage' });

const { t } = useI18n();

// 'log-login' 为列显示/顺序的本地持久化 key，列标题通过 labelKey 交给 DataTable 做多语言解析
const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('log-login', [
  { key: 'username', labelKey: 'log.login.columns.username', prop: 'username', minWidth: 120 },
  { key: 'ip', labelKey: 'log.login.columns.ip', prop: 'ip', width: 140 },
  { key: 'status', labelKey: 'log.login.columns.status', width: 90, align: 'center' },
  {
    key: 'message',
    labelKey: 'log.login.columns.message',
    prop: 'message',
    minWidth: 160,
    showOverflowTooltip: true
  },
  {
    key: 'userAgent',
    labelKey: 'log.login.columns.userAgent',
    prop: 'userAgent',
    minWidth: 240,
    showOverflowTooltip: true
  },
  { key: 'createdAt', labelKey: 'log.login.columns.createdAt', width: 170 }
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

// 日期范围单独保存，请求时拆成 startTime/endTime 两个参数
const dateRange = ref<[string, string] | null>(null);

let latestListRequest = 0;

async function loadData(): Promise<void> {
  const requestId = ++latestListRequest;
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
  query.status = undefined;
  dateRange.value = null;
  query.page = 1;
  loadData();
}

/** 清空全部登录日志不可恢复，先二次确认；成功后回到第一页重新加载 */
async function handleClear(): Promise<void> {
  try {
    await ElMessageBox.confirm(t('log.login.clearConfirm'), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }
  clearing.value = true;
  try {
    const result = await clearLoginLogs();
    ElMessage.success(t('log.login.cleared', { count: result.deleted }));
    query.page = 1;
    await loadData();
  } finally {
    clearing.value = false;
  }
}

onMounted(loadData);
</script>
