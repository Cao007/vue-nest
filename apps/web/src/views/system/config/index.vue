<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item label="关键字">
        <el-input
          v-model="query.keyword"
          placeholder="名称 / 键名"
          clearable
          style="width: 220px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </el-form-item>
    </el-form>

    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button v-perms="'system:config:create'" type="primary" :icon="Plus" @click="openCreate">
          新增参数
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
      <template #builtin="{ row }">
        <el-tag v-if="row.builtin === 1" type="warning" size="small">内置</el-tag>
        <span v-else class="text-muted">-</span>
      </template>
      <template #createdAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row.createdAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button
          v-perms="'system:config:update'"
          link
          type="primary"
          @click="openEdit(row as SystemConfigItem)"
        >
          编辑
        </el-button>
        <el-button
          v-perms="'system:config:delete'"
          link
          type="danger"
          :disabled="row.builtin === 1"
          @click="handleDelete(row as SystemConfigItem)"
        >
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
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="参数名称" prop="name">
          <el-input v-model="form.name" placeholder="如：系统名称" />
        </el-form-item>
        <el-form-item label="参数键名" prop="configKey">
          <el-input v-model="form.configKey" placeholder="如：sys.name" :disabled="!!editingId" />
        </el-form-item>
        <el-form-item label="参数键值" prop="configValue">
          <el-input v-model="form.configValue" type="textarea" :rows="4" placeholder="参数值" />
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
import { createConfig, deleteConfig, listConfigs, updateConfig } from '@/api/config';
import type { SystemConfigItem } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';

defineOptions({ name: 'SystemConfigPage' });

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-config', [
  { key: 'name', label: '参数名称', prop: 'name', minWidth: 140 },
  { key: 'configKey', label: '参数键名', prop: 'configKey', minWidth: 180, showOverflowTooltip: true },
  {
    key: 'configValue',
    label: '参数键值',
    prop: 'configValue',
    minWidth: 200,
    showOverflowTooltip: true
  },
  { key: 'builtin', label: '内置', width: 90, align: 'center' },
  { key: 'remark', label: '备注', prop: 'remark', minWidth: 160, showOverflowTooltip: true },
  { key: 'createdAt', label: '创建时间', width: 170 },
  { key: 'actions', label: '操作', width: 140, fixed: 'right' }
]);

const loading = ref(false);
const list = ref<SystemConfigItem[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 10,
  keyword: ''
});

const dialogVisible = ref(false);
const dialogTitle = ref('新增参数');
const submitting = ref(false);
const editingId = ref<number | null>(null);
const formRef = ref<FormInstance>();

const form = reactive({
  name: '',
  configKey: '',
  configValue: '',
  remark: ''
});

const formRules: FormRules = {
  name: [{ required: true, message: '请输入参数名称', trigger: 'blur' }],
  configKey: [{ required: true, message: '请输入参数键名', trigger: 'blur' }],
  configValue: [{ required: true, message: '请输入参数键值', trigger: 'blur' }]
};

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await listConfigs({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined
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
  query.keyword = '';
  query.page = 1;
  loadData();
}

function resetForm(): void {
  Object.assign(form, { name: '', configKey: '', configValue: '', remark: '' });
}

function openCreate(): void {
  editingId.value = null;
  dialogTitle.value = '新增参数';
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: SystemConfigItem): void {
  editingId.value = row.id;
  dialogTitle.value = `编辑参数 - ${row.name}`;
  Object.assign(form, {
    name: row.name,
    configKey: row.configKey,
    configValue: row.configValue,
    remark: row.remark
  });
  dialogVisible.value = true;
}

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    const payload = {
      name: form.name,
      configKey: form.configKey,
      configValue: form.configValue,
      remark: form.remark
    };
    if (editingId.value) {
      await updateConfig(editingId.value, payload);
      ElMessage.success('修改成功');
    } else {
      await createConfig(payload);
      ElMessage.success('新增成功');
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

async function handleDelete(row: SystemConfigItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定删除参数「${row.name}」吗？`, '提示', { type: 'warning' });
  } catch {
    return;
  }
  await deleteConfig(row.id);
  ElMessage.success('删除成功');
  await loadData();
}

onMounted(loadData);
</script>
