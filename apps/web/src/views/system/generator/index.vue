<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item :label="t('common.keyword')">
        <el-input
          v-model="keyword"
          :placeholder="t('system.generator.keywordPlaceholder')"
          clearable
          style="width: 220px"
          @keyup.enter="loadTables"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="loadTables">{{ t('common.search') }}</el-button>
        <el-button :icon="Refresh" @click="handleReset">{{ t('common.reset') }}</el-button>
      </el-form-item>
    </el-form>

    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button :icon="Tickets" @click="openRecords">{{ t('system.generator.records') }}</el-button>
      </div>
      <div class="table-toolbar__right">
        <TableColumnSetting :columns="columns" @toggle="setVisible" @move="move" @reset="reset" />
        <el-tooltip :content="t('common.refresh')">
          <el-button :icon="Refresh" circle @click="loadTables" />
        </el-tooltip>
      </div>
    </div>

    <DataTable v-loading="loading" :columns="visibleColumns" :data="tables" border stripe>
      <template #comment="{ row }">
        <span v-if="row.comment">{{ row.comment }}</span>
        <span v-else class="text-muted">-</span>
      </template>
      <template #createdAt="{ row }">
        <span class="text-muted">{{ row.createdAt || '-' }}</span>
      </template>
      <template #actions="{ row }">
        <el-button
          v-perms="'system:generator:preview'"
          link
          type="primary"
          @click="openWorkbench(row as CodegenTableItem)"
        >
          {{ t('system.generator.generate') }}
        </el-button>
      </template>
    </DataTable>

    <GeneratorWorkbench
      v-model="workbenchVisible"
      :table="currentTable"
      :preset-schema="presetSchema"
      @applied="handleApplied"
    />

    <!-- 生成记录 -->
    <el-dialog
      v-model="recordsVisible"
      :title="t('system.generator.recordsTitle')"
      width="780px"
      destroy-on-close
    >
      <el-table
        v-loading="recordsLoading"
        :data="records"
        border
        stripe
        :empty-text="t('system.generator.recordsEmpty')"
      >
        <el-table-column :label="t('system.generator.recordColumns.resource')" min-width="160">
          <template #default="{ row }">
            {{ row.schema.businessName }} ({{ row.schema.resourceName }})
          </template>
        </el-table-column>
        <el-table-column :label="t('system.generator.recordColumns.table')" min-width="150">
          <template #default="{ row }">{{ row.schema.tableName }}</template>
        </el-table-column>
        <el-table-column :label="t('system.generator.recordColumns.time')" min-width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column :label="t('system.generator.recordColumns.version')" width="100" align="center">
          <template #default="{ row }">v{{ row.generatorVersion || '1.0' }}</template>
        </el-table-column>
        <el-table-column :label="t('system.generator.recordColumns.status')" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.rolledBackAt ? 'info' : 'success'" size="small">
              {{
                row.rolledBackAt
                  ? t('system.generator.recordRolledBack')
                  : t('system.generator.recordApplied')
              }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="t('system.generator.recordColumns.actions')" width="170" align="center">
          <template #default="{ row }">
            <el-button
              v-perms="'system:generator:preview'"
              link
              type="primary"
              @click="handleUpgrade(row as CodegenApplyRecord)"
            >
              {{ t('system.generator.upgradePreview') }}
            </el-button>
            <el-button
              v-perms="'system:generator:rollback'"
              link
              type="warning"
              :disabled="!!row.rolledBackAt"
              @click="handleRollback(row as CodegenApplyRecord)"
            >
              {{ t('system.generator.rollback') }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
// 代码生成：展示数据库表清单，选择表后打开工作台完成配置、预览、下载、写入与撤销。
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import GeneratorWorkbench from './components/GeneratorWorkbench.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { listGeneratorRecords, listGeneratorTables, rollbackGenerator } from '@/api/generator';
import type { CodegenApplyRecord, CodegenSchema, CodegenTableItem } from '@admin/shared';
import { formatDateTime } from '@/utils/format';
import { Refresh, Search, Tickets } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'SystemGeneratorPage' });

const { t } = useI18n();

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-generator', [
  { key: 'name', labelKey: 'system.generator.columns.name', prop: 'name', minWidth: 200 },
  { key: 'comment', labelKey: 'system.generator.columns.comment', minWidth: 160 },
  { key: 'engine', labelKey: 'system.generator.columns.engine', prop: 'engine', width: 120 },
  {
    key: 'columns',
    labelKey: 'system.generator.columns.columns',
    prop: 'columns',
    width: 90,
    align: 'center'
  },
  {
    key: 'tableRows',
    labelKey: 'system.generator.columns.tableRows',
    prop: 'tableRows',
    width: 90,
    align: 'center'
  },
  { key: 'createdAt', labelKey: 'system.generator.columns.createdAt', width: 170 },
  { key: 'actions', labelKey: 'system.generator.columns.actions', width: 120, fixed: 'right' }
]);

const keyword = ref('');
const loading = ref(false);
const tables = ref<CodegenTableItem[]>([]);

const workbenchVisible = ref(false);
const currentTable = ref<CodegenTableItem | null>(null);
const presetSchema = ref<CodegenSchema | null>(null);

const recordsVisible = ref(false);
const recordsLoading = ref(false);
const records = ref<CodegenApplyRecord[]>([]);

async function loadTables(): Promise<void> {
  loading.value = true;
  try {
    tables.value = await listGeneratorTables(keyword.value);
  } finally {
    loading.value = false;
  }
}

function handleReset(): void {
  keyword.value = '';
  loadTables();
}

function openWorkbench(row: CodegenTableItem): void {
  presetSchema.value = null;
  currentTable.value = row;
  workbenchVisible.value = true;
}

function handleUpgrade(row: CodegenApplyRecord): void {
  recordsVisible.value = false;
  presetSchema.value = row.schema;
  currentTable.value = null;
  workbenchVisible.value = true;
}

async function loadRecords(): Promise<void> {
  recordsLoading.value = true;
  try {
    records.value = await listGeneratorRecords();
  } finally {
    recordsLoading.value = false;
  }
}

function openRecords(): void {
  recordsVisible.value = true;
  loadRecords();
}

function handleApplied(): void {
  if (recordsVisible.value) loadRecords();
}

async function handleRollback(row: CodegenApplyRecord): Promise<void> {
  try {
    await ElMessageBox.confirm(t('system.generator.rollbackConfirm'), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }
  await rollbackGenerator(row.id);
  ElMessage.success(t('system.generator.rollbackSuccess'));
  await loadRecords();
}

onMounted(loadTables);
</script>
