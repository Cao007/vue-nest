<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item :label="t('common.keyword')">
        <el-input
          v-model="query.keyword"
          :placeholder="t('system.job.keywordPlaceholder')"
          clearable
          style="width: 220px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item :label="t('common.status')">
        <el-select v-model="query.status" :placeholder="t('common.all')" clearable style="width: 140px">
          <el-option :label="t('common.enabled')" :value="1" />
          <el-option :label="t('common.disabled')" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="handleSearch">{{ t('common.search') }}</el-button>
        <el-button :icon="Refresh" @click="handleReset">{{ t('common.reset') }}</el-button>
      </el-form-item>
    </el-form>

    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button v-perms="'system:job:create'" type="primary" :icon="Plus" @click="openCreate">
          {{ t('system.job.create') }}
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
        <!-- el-table 会用空 row 预渲染列插槽，此处跳过，避免开关拿到 undefined 报错 -->
        <el-switch
          v-if="row?.status !== undefined"
          v-model="row.status"
          :active-value="1"
          :inactive-value="0"
          @change="handleStatusChange(row as JobItem)"
        />
      </template>
      <template #lastRunAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row.lastRunAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button v-perms="'system:job:update'" link type="primary" @click="openEdit(row as JobItem)">
          {{ t('common.edit') }}
        </el-button>
        <el-button v-perms="'system:job:run'" link type="warning" @click="handleRun(row as JobItem)">
          {{ t('system.job.runOnce') }}
        </el-button>
        <el-button
          v-perms="'system:job:delete'"
          link
          type="danger"
          :disabled="deletingIds.has(row.id)"
          :loading="deletingIds.has(row.id)"
          @click="handleDelete(row as JobItem)"
        >
          {{ t('common.delete') }}
        </el-button>
      </template>
    </DataTable>

    <Pagination
      v-model:page="query.page"
      v-model:page-size="query.pageSize"
      :total="total"
      @change="loadData"
    />

    <!-- 新增 / 编辑 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="110px">
        <el-form-item :label="t('system.job.name')" prop="name">
          <el-input v-model="form.name" :placeholder="t('system.job.namePlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('system.job.handler')" prop="handler">
          <el-select
            v-model="form.handler"
            :placeholder="t('system.job.handlerPlaceholder')"
            style="width: 100%"
          >
            <el-option v-for="handler in handlerOptions" :key="handler" :label="handler" :value="handler" />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('system.job.cron')" prop="cron">
          <el-input v-model="form.cron" :placeholder="t('system.job.cronPlaceholder')" />
          <div class="text-muted">{{ t('system.job.cronHint') }}</div>
        </el-form-item>
        <el-form-item :label="t('system.job.params')">
          <el-input
            v-model="form.params"
            type="textarea"
            :rows="3"
            :placeholder="t('system.job.paramsPlaceholder')"
          />
        </el-form-item>
        <el-form-item :label="t('common.status')">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">{{ t('common.enabled') }}</el-radio>
            <el-radio :value="0">{{ t('common.disabled') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="t('common.remark')">
          <el-input v-model="form.remark" type="textarea" :rows="2" :placeholder="t('common.optional')" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ t('common.confirm') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
// 定时任务：维护任务名、处理器（后端注册的 handler）、Cron 表达式与 JSON 参数，支持启停、立即执行。
import Pagination from '@/components/Pagination.vue';
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import {
  changeJobStatus,
  createJob,
  deleteJob,
  listJobHandlers,
  listJobs,
  runJob,
  updateJob
} from '@/api/job';
import type { JobItem } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'SystemJobPage' });

const { t } = useI18n();

// 'system-job' 为列显示/顺序的本地持久化 key，列标题通过 labelKey 交给 DataTable 做多语言解析
const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-job', [
  { key: 'name', labelKey: 'system.job.columns.name', prop: 'name', minWidth: 140 },
  {
    key: 'handler',
    labelKey: 'system.job.columns.handler',
    prop: 'handler',
    minWidth: 160,
    showOverflowTooltip: true
  },
  { key: 'cron', labelKey: 'system.job.columns.cron', prop: 'cron', width: 150 },
  {
    key: 'params',
    labelKey: 'system.job.columns.params',
    prop: 'params',
    minWidth: 160,
    showOverflowTooltip: true
  },
  { key: 'status', labelKey: 'system.job.columns.status', width: 90 },
  { key: 'lastRunAt', labelKey: 'system.job.columns.lastRunAt', width: 170 },
  { key: 'runCount', labelKey: 'system.job.columns.runCount', prop: 'runCount', width: 120, align: 'center' },
  { key: 'actions', labelKey: 'system.job.columns.actions', width: 240, fixed: 'right' }
]);

const loading = ref(false);
const list = ref<JobItem[]>([]);
const total = ref(0);
const handlerOptions = ref<string[]>([]);

const query = reactive({
  page: 1,
  pageSize: 10,
  keyword: '',
  status: undefined as number | undefined
});

const dialogVisible = ref(false);
const submitting = ref(false);
const editingId = ref<number | null>(null);
const formRef = ref<FormInstance>();

const form = reactive({
  name: '',
  handler: '',
  cron: '',
  params: '',
  status: 1,
  remark: ''
});

const dialogTitle = computed(() =>
  editingId.value ? t('system.job.editTitle', { name: form.name }) : t('system.job.createTitle')
);

// 校验规则依赖 t()，使用 computed 保证切换语言后提示文案同步更新
const formRules = computed<FormRules>(() => ({
  name: [{ required: true, message: t('system.job.nameRequired'), trigger: 'blur' }],
  handler: [{ required: true, message: t('system.job.handlerRequired'), trigger: 'change' }],
  cron: [{ required: true, message: t('system.job.cronRequired'), trigger: 'blur' }]
}));

let latestListRequest = 0;
let disposed = false;

async function loadData(): Promise<void> {
  const requestId = ++latestListRequest;
  loading.value = true;
  try {
    const data = await listJobs({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      status: query.status
    });
    if (disposed || requestId !== latestListRequest) return;
    list.value = data.list;
    total.value = data.total;
  } catch {
    // 请求拦截器已统一提示，避免搜索等未 await 的事件处理器产生未捕获拒绝
  } finally {
    if (!disposed && requestId === latestListRequest) loading.value = false;
  }
}

// 处理器下拉来自后端已注册的 handler 列表，仅可从中选择
async function loadHandlers(): Promise<void> {
  handlerOptions.value = await listJobHandlers();
}

// 修改筛选条件后必须回到第一页，避免停留在旧结果集里不存在的页码
function handleSearch(): void {
  query.page = 1;
  loadData();
}

function handleReset(): void {
  query.keyword = '';
  query.status = undefined;
  query.page = 1;
  loadData();
}

function resetForm(): void {
  Object.assign(form, { name: '', handler: '', cron: '', params: '', status: 1, remark: '' });
}

function openCreate(): void {
  editingId.value = null;
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: JobItem): void {
  editingId.value = row.id;
  Object.assign(form, {
    name: row.name,
    handler: row.handler,
    cron: row.cron,
    params: row.params,
    status: row.status,
    remark: row.remark
  });
  dialogVisible.value = true;
}

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  // 参数以自由文本编辑，空白归一化为空串；非空时必须是 JSON 对象，且不能为 null 或数组
  form.params = form.params.trim();
  if (form.params) {
    try {
      const params: unknown = JSON.parse(form.params);
      if (typeof params !== 'object' || params === null || Array.isArray(params)) {
        ElMessage.warning(t('system.job.paramsInvalid'));
        return;
      }
    } catch {
      ElMessage.warning(t('system.job.paramsInvalid'));
      return;
    }
  }

  submitting.value = true;
  try {
    const payload = {
      name: form.name,
      handler: form.handler,
      cron: form.cron,
      // 空参数转为 undefined，不把空串写入后端
      params: form.params || undefined,
      status: form.status,
      remark: form.remark
    };
    if (editingId.value) {
      await updateJob(editingId.value, payload);
      ElMessage.success(t('common.updateSuccess'));
    } else {
      await createJob(payload);
      ElMessage.success(t('common.createSuccess'));
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

/** 行内开关变更后立即保存；接口失败时把本地状态翻转回去，避免界面与后端不一致 */
async function handleStatusChange(row: JobItem): Promise<void> {
  try {
    await changeJobStatus(row.id, row.status);
    ElMessage.success(row.status === 1 ? t('common.statusEnabled') : t('common.statusDisabled'));
  } catch {
    row.status = row.status === 1 ? 0 : 1;
  }
}

const runRefreshTimers = new Set<number>();

/** 手动触发一次任务执行（异步排队），二次确认后延迟刷新以拿到最新执行时间与次数 */
async function handleRun(row: JobItem): Promise<void> {
  try {
    await ElMessageBox.confirm(t('system.job.runConfirm', { name: row.name }), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }
  if (disposed) return;
  await runJob(row.id);
  if (disposed) return;
  ElMessage.success(t('system.job.runQueued'));
  // 执行是异步的，稍等片刻再刷新列表，避免立刻请求时 lastRunAt/runCount 还没更新
  const timerId = window.setTimeout(() => {
    runRefreshTimers.delete(timerId);
    if (!disposed) loadData();
  }, 1000);
  runRefreshTimers.add(timerId);
}

const deletingIds = reactive(new Set<number>());

/** 删除任务前二次确认；pending 从确认框打开起生效，取消或失败后均释放 */
async function handleDelete(row: JobItem): Promise<void> {
  if (deletingIds.has(row.id)) return;
  deletingIds.add(row.id);
  try {
    try {
      await ElMessageBox.confirm(t('system.job.deleteConfirm', { name: row.name }), t('common.tip'), {
        type: 'warning',
        confirmButtonText: t('common.confirm'),
        cancelButtonText: t('common.cancel')
      });
    } catch {
      return;
    }
    await deleteJob(row.id);
    ElMessage.success(t('common.deleteSuccess'));
    await loadData();
  } finally {
    deletingIds.delete(row.id);
  }
}

onBeforeUnmount(() => {
  disposed = true;
  runRefreshTimers.forEach((timerId) => window.clearTimeout(timerId));
  runRefreshTimers.clear();
});

onMounted(async () => {
  // 列表与处理器下拉互不依赖，并行加载
  await Promise.all([loadData(), loadHandlers()]);
});
</script>
