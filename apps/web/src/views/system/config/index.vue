<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item :label="t('common.keyword')">
        <el-input
          v-model="query.keyword"
          :placeholder="t('system.config.keywordPlaceholder')"
          clearable
          style="width: 220px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="handleSearch">{{ t('common.search') }}</el-button>
        <el-button :icon="Refresh" @click="handleReset">{{ t('common.reset') }}</el-button>
      </el-form-item>
    </el-form>

    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button v-perms="'system:config:create'" type="primary" :icon="Plus" @click="openCreate">
          {{ t('system.config.create') }}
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
      <template #builtin="{ row }">
        <el-tag v-if="row.builtin === 1" type="warning" size="small">
          {{ t('system.config.builtin') }}
        </el-tag>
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
          {{ t('common.edit') }}
        </el-button>
        <el-button
          v-perms="'system:config:delete'"
          link
          type="danger"
          :disabled="row.builtin === 1 || deletingIds.has(row.id)"
          :loading="deletingIds.has(row.id)"
          @click="handleDelete(row as SystemConfigItem)"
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
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="120px">
        <el-form-item :label="t('system.config.name')" prop="name">
          <el-input v-model="form.name" :placeholder="t('system.config.namePlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('system.config.configKey')" prop="configKey">
          <el-input
            v-model="form.configKey"
            :placeholder="t('system.config.configKeyPlaceholder')"
            :disabled="!!editingId"
          />
        </el-form-item>
        <el-form-item :label="t('system.config.configValue')" prop="configValue">
          <el-input
            v-model="form.configValue"
            type="textarea"
            :rows="4"
            :placeholder="t('system.config.configValuePlaceholder')"
          />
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
// 系统配置：键值参数增删改查；configKey 创建后不可修改，内置配置（builtin=1）禁止删除。
import Pagination from '@/components/Pagination.vue';
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { createConfig, deleteConfig, listConfigs, updateConfig } from '@/api/config';
import type { SystemConfigItem } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'SystemConfigPage' });

const { t } = useI18n();

// 'system-config' 为列显示/顺序的本地持久化 key，列标题通过 labelKey 交给 DataTable 做多语言解析
const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-config', [
  { key: 'name', labelKey: 'system.config.columns.name', prop: 'name', minWidth: 140 },
  {
    key: 'configKey',
    labelKey: 'system.config.columns.configKey',
    prop: 'configKey',
    minWidth: 180,
    showOverflowTooltip: true
  },
  {
    key: 'configValue',
    labelKey: 'system.config.columns.configValue',
    prop: 'configValue',
    minWidth: 200,
    showOverflowTooltip: true
  },
  { key: 'builtin', labelKey: 'system.config.columns.builtin', width: 100, align: 'center' },
  {
    key: 'remark',
    labelKey: 'system.config.columns.remark',
    prop: 'remark',
    minWidth: 160,
    showOverflowTooltip: true
  },
  { key: 'createdAt', labelKey: 'system.config.columns.createdAt', width: 170 },
  { key: 'actions', labelKey: 'system.config.columns.actions', width: 140, fixed: 'right' }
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
const submitting = ref(false);
const editingId = ref<number | null>(null);
const formRef = ref<FormInstance>();

const form = reactive({
  name: '',
  configKey: '',
  configValue: '',
  remark: ''
});

const dialogTitle = computed(() =>
  editingId.value ? t('system.config.editTitle', { name: form.name }) : t('system.config.createTitle')
);

// 校验规则依赖 t()，使用 computed 保证切换语言后提示文案同步更新
const formRules = computed<FormRules>(() => ({
  name: [{ required: true, message: t('system.config.nameRequired'), trigger: 'blur' }],
  configKey: [{ required: true, message: t('system.config.configKeyRequired'), trigger: 'blur' }],
  configValue: [{ required: true, message: t('system.config.configValueRequired'), trigger: 'blur' }]
}));

let latestListRequest = 0;

async function loadData(): Promise<void> {
  const requestId = ++latestListRequest;
  loading.value = true;
  try {
    const data = await listConfigs({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined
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
  query.keyword = '';
  query.page = 1;
  loadData();
}

function resetForm(): void {
  Object.assign(form, { name: '', configKey: '', configValue: '', remark: '' });
}

// editingId 同时决定弹窗标题与提交分支：为空表示新增，否则为编辑
function openCreate(): void {
  editingId.value = null;
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: SystemConfigItem): void {
  editingId.value = row.id;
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
      ElMessage.success(t('common.updateSuccess'));
    } else {
      await createConfig(payload);
      ElMessage.success(t('common.createSuccess'));
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

const deletingIds = reactive(new Set<number>());

/** 删除配置前二次确认；pending 从确认框打开起生效，取消或失败后均释放 */
async function handleDelete(row: SystemConfigItem): Promise<void> {
  if (deletingIds.has(row.id)) return;
  deletingIds.add(row.id);
  try {
    try {
      await ElMessageBox.confirm(t('system.config.deleteConfirm', { name: row.name }), t('common.tip'), {
        type: 'warning',
        confirmButtonText: t('common.confirm'),
        cancelButtonText: t('common.cancel')
      });
    } catch {
      return;
    }
    await deleteConfig(row.id);
    ElMessage.success(t('common.deleteSuccess'));
    await loadData();
  } finally {
    deletingIds.delete(row.id);
  }
}

onMounted(loadData);
</script>
