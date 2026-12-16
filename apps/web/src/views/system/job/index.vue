<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item label="关键字">
        <el-input
          v-model="query.keyword"
          placeholder="任务名称 / 处理器"
          clearable
          style="width: 220px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px">
          <el-option label="启用" :value="1" />
          <el-option label="禁用" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </el-form-item>
    </el-form>

    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button v-perms="'system:job:create'" type="primary" :icon="Plus" @click="openCreate">
          新增任务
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
          编辑
        </el-button>
        <el-button v-perms="'system:job:run'" link type="warning" @click="handleRun(row as JobItem)">
          执行一次
        </el-button>
        <el-button v-perms="'system:job:delete'" link type="danger" @click="handleDelete(row as JobItem)">
          删除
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
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="580px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="任务名称" prop="name">
          <el-input v-model="form.name" placeholder="如：清理临时文件" />
        </el-form-item>
        <el-form-item label="处理器" prop="handler">
          <el-select v-model="form.handler" placeholder="请选择任务处理器" style="width: 100%">
            <el-option v-for="handler in handlerOptions" :key="handler" :label="handler" :value="handler" />
          </el-select>
        </el-form-item>
        <el-form-item label="Cron" prop="cron">
          <el-input v-model="form.cron" placeholder="0 0 2 * * *" />
          <div class="text-muted">六段式：秒 分 时 日 月 周</div>
        </el-form-item>
        <el-form-item label="参数">
          <el-input v-model="form.params" type="textarea" :rows="3" placeholder="JSON 格式，选填" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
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
import { onMounted, reactive, ref } from 'vue';

defineOptions({ name: 'SystemJobPage' });

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-job', [
  { key: 'name', label: '任务名称', prop: 'name', minWidth: 140 },
  { key: 'handler', label: '处理器', prop: 'handler', minWidth: 160, showOverflowTooltip: true },
  { key: 'cron', label: 'Cron 表达式', prop: 'cron', width: 140 },
  { key: 'params', label: '参数', prop: 'params', minWidth: 160, showOverflowTooltip: true },
  { key: 'status', label: '状态', width: 90 },
  { key: 'lastRunAt', label: '最近执行', width: 170 },
  { key: 'runCount', label: '执行次数', prop: 'runCount', width: 100, align: 'center' },
  { key: 'actions', label: '操作', width: 210, fixed: 'right' }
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
const dialogTitle = ref('新增任务');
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

const formRules: FormRules = {
  name: [{ required: true, message: '请输入任务名称', trigger: 'blur' }],
  handler: [{ required: true, message: '请选择处理器', trigger: 'change' }],
  cron: [{ required: true, message: '请输入 Cron 表达式', trigger: 'blur' }]
};

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await listJobs({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      status: query.status
    });
    list.value = data.list;
    total.value = data.total;
  } finally {
    loading.value = false;
  }
}

async function loadHandlers(): Promise<void> {
  handlerOptions.value = await listJobHandlers();
}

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
  dialogTitle.value = '新增任务';
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: JobItem): void {
  editingId.value = row.id;
  dialogTitle.value = `编辑任务 - ${row.name}`;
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

  if (form.params.trim()) {
    try {
      JSON.parse(form.params);
    } catch {
      ElMessage.warning('参数不是合法的 JSON');
      return;
    }
  }

  submitting.value = true;
  try {
    const payload = {
      name: form.name,
      handler: form.handler,
      cron: form.cron,
      params: form.params || undefined,
      status: form.status,
      remark: form.remark
    };
    if (editingId.value) {
      await updateJob(editingId.value, payload);
      ElMessage.success('修改成功');
    } else {
      await createJob(payload);
      ElMessage.success('新增成功');
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

async function handleStatusChange(row: JobItem): Promise<void> {
  try {
    await changeJobStatus(row.id, row.status);
    ElMessage.success(row.status === 1 ? '已启用' : '已禁用');
  } catch {
    row.status = row.status === 1 ? 0 : 1;
  }
}

async function handleRun(row: JobItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定立即执行任务「${row.name}」吗？`, '提示', { type: 'warning' });
  } catch {
    return;
  }
  await runJob(row.id);
  ElMessage.success('任务已加入执行队列');
  setTimeout(() => loadData(), 1000);
}

async function handleDelete(row: JobItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定删除任务「${row.name}」吗？`, '提示', { type: 'warning' });
  } catch {
    return;
  }
  await deleteJob(row.id);
  ElMessage.success('删除成功');
  await loadData();
}

onMounted(async () => {
  await Promise.all([loadData(), loadHandlers()]);
});
</script>
