<template>
  <div class="dict-split">
    <!-- 字典类型 -->
    <div class="page-card">
      <el-form class="search-form" inline @submit.prevent>
        <el-form-item :label="t('common.keyword')">
          <el-input
            v-model="query.keyword"
            :placeholder="t('system.dict.keywordPlaceholder')"
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item :label="t('common.status')">
          <el-select v-model="query.status" :placeholder="t('common.all')" clearable style="width: 120px">
            <el-option :label="t('common.enabled')" :value="1" />
            <el-option :label="t('common.disabled')" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">
            {{ t('common.search') }}
          </el-button>
          <el-button :icon="Refresh" @click="handleReset">{{ t('common.reset') }}</el-button>
        </el-form-item>
      </el-form>

      <div class="table-toolbar">
        <div class="table-toolbar__left">
          <el-button v-perms="'system:dict:create'" type="primary" :icon="Plus" @click="openTypeCreate">
            {{ t('system.dict.createType') }}
          </el-button>
        </div>
        <div class="table-toolbar__right">
          <TableColumnSetting
            :columns="typeColumns"
            @toggle="setTypeVisible"
            @move="moveType"
            @reset="resetType"
          />
          <el-tooltip :content="t('common.refresh')">
            <el-button :icon="Refresh" circle @click="loadTypes" />
          </el-tooltip>
        </div>
      </div>

      <DataTable
        v-loading="typeLoading"
        :columns="visibleTypeColumns"
        :data="types"
        row-key="id"
        highlight-current-row
        border
        @row-click="handleSelectType"
      >
        <template #status="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
            {{ row.status === 1 ? t('common.enabled') : t('common.disabled') }}
          </el-tag>
        </template>
        <template #actions="{ row }">
          <el-button
            v-perms="'system:dict:update'"
            link
            type="primary"
            @click.stop="openTypeEdit(row as DictTypeItem)"
          >
            {{ t('common.edit') }}
          </el-button>
          <el-button
            v-perms="'system:dict:delete'"
            link
            type="danger"
            @click.stop="handleTypeDelete(row as DictTypeItem)"
          >
            {{ t('common.delete') }}
          </el-button>
        </template>
      </DataTable>

      <Pagination
        v-model:page="query.page"
        v-model:page-size="query.pageSize"
        :total="total"
        @change="loadTypes"
      />
    </div>

    <!-- 字典项 -->
    <div class="page-card">
      <template v-if="selectedType">
        <div class="table-toolbar">
          <div class="table-toolbar__left">
            <span class="dict-items__title">{{ selectedType.name }}</span>
            <span class="text-muted">{{ selectedType.code }}</span>
          </div>
          <div class="table-toolbar__right">
            <el-button v-perms="'system:dict:create'" type="primary" :icon="Plus" @click="openItemCreate">
              {{ t('system.dict.createItem') }}
            </el-button>
            <el-button v-perms="'system:dict:import'" :icon="Upload" @click="openImportDialog">
              {{ t('system.dict.import') }}
            </el-button>
            <el-button
              v-perms="'system:dict:export'"
              :icon="Download"
              :loading="exporting"
              @click="handleExport"
            >
              {{ t('system.dict.export') }}
            </el-button>
            <TableColumnSetting
              :columns="itemColumns"
              @toggle="setItemVisible"
              @move="moveItem"
              @reset="resetItem"
            />
            <el-tooltip :content="t('common.refresh')">
              <el-button :icon="Refresh" circle @click="loadItems" />
            </el-tooltip>
          </div>
        </div>

        <DataTable v-loading="itemLoading" :columns="visibleItemColumns" :data="items" border stripe>
          <template #tagType="{ row }">
            <el-tag v-if="row.tagType" :type="tagTypeOf(row.tagType)" size="small">
              {{ row.tagType }}
            </el-tag>
            <span v-else class="text-muted">-</span>
          </template>
          <template #status="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
              {{ row.status === 1 ? t('common.enabled') : t('common.disabled') }}
            </el-tag>
          </template>
          <template #actions="{ row }">
            <el-button
              v-perms="'system:dict:update'"
              link
              type="primary"
              @click="openItemEdit(row as DictItemEntry)"
            >
              {{ t('common.edit') }}
            </el-button>
            <el-button
              v-perms="'system:dict:delete'"
              link
              type="danger"
              @click="handleItemDelete(row as DictItemEntry)"
            >
              {{ t('common.delete') }}
            </el-button>
          </template>
        </DataTable>
      </template>
      <el-empty v-else :description="t('system.dict.selectTypeFirst')" />
    </div>

    <!-- 类型弹窗 -->
    <el-dialog v-model="typeDialogVisible" :title="typeDialogTitle" width="520px" destroy-on-close>
      <el-form ref="typeFormRef" :model="typeForm" :rules="typeRules" label-width="110px">
        <el-form-item :label="t('system.dict.typeName')" prop="name">
          <el-input v-model="typeForm.name" :placeholder="t('system.dict.typeNamePlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('system.dict.typeCode')" prop="code">
          <el-input
            v-model="typeForm.code"
            :placeholder="t('system.dict.typeCodePlaceholder')"
            :disabled="!!editingTypeId"
          />
        </el-form-item>
        <el-form-item :label="t('common.status')">
          <el-radio-group v-model="typeForm.status">
            <el-radio :value="1">{{ t('common.enabled') }}</el-radio>
            <el-radio :value="0">{{ t('common.disabled') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="t('common.remark')">
          <el-input v-model="typeForm.remark" type="textarea" :rows="2" :placeholder="t('common.optional')" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="typeDialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="submitting" @click="handleTypeSubmit">
          {{ t('common.confirm') }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 导入字典项弹窗 -->
    <el-dialog
      v-model="importDialogVisible"
      :title="t('system.dict.importTitle', { name: selectedType?.name ?? '' })"
      width="620px"
      destroy-on-close
      @closed="resetImportState"
    >
      <div class="dict-import">
        <el-alert
          :title="t('system.dict.importTip', { rows: MAX_EXCEL_IMPORT_ROWS })"
          type="info"
          :closable="false"
          show-icon
        />
        <div class="dict-import__template">
          <el-button
            link
            type="primary"
            :icon="Download"
            :loading="templateExporting"
            @click="handleDownloadTemplate"
          >
            {{ t('system.dict.downloadTemplate') }}
          </el-button>
        </div>
        <el-upload
          ref="importUploadRef"
          class="dict-import__upload"
          drag
          action="#"
          accept=".xlsx"
          :auto-upload="false"
          :limit="1"
          :on-change="handleImportFileChange"
          :on-remove="handleImportFileRemove"
          :on-exceed="handleImportFileExceed"
        >
          <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
          <div class="el-upload__text">{{ t('system.dict.importDropText') }}</div>
          <template #tip>
            <div class="el-upload__tip">{{ t('system.dict.importFileTip') }}</div>
          </template>
        </el-upload>

        <!-- 校验未通过时展示失败行明细，本次不会写入任何数据 -->
        <template v-if="importResult && importResult.errors.length > 0">
          <el-alert
            class="dict-import__result"
            type="error"
            :closable="false"
            show-icon
            :title="t('system.dict.importFailedTitle')"
            :description="
              t('system.dict.importFailedSummary', {
                total: importResult.total,
                errorCount: importResult.errors.length
              })
            "
          />
          <el-table :data="importResult.errors" size="small" border max-height="220">
            <el-table-column prop="row" :label="t('system.dict.importErrorRow')" width="80" align="center" />
            <el-table-column prop="column" :label="t('system.dict.importErrorColumn')" width="120" />
            <el-table-column prop="message" :label="t('system.dict.importErrorMsg')" min-width="200" />
          </el-table>
        </template>
      </div>
      <template #footer>
        <el-button @click="importDialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="importing" @click="handleImportSubmit">
          {{ t('system.dict.importStart') }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 字典项弹窗 -->
    <el-dialog v-model="itemDialogVisible" :title="itemDialogTitle" width="520px" destroy-on-close>
      <el-form ref="itemFormRef" :model="itemForm" :rules="itemRules" label-width="120px">
        <el-form-item :label="t('system.dict.itemType')">
          <span>{{ selectedType?.name }} ({{ selectedType?.code }})</span>
        </el-form-item>
        <el-form-item :label="t('system.dict.label')" prop="label">
          <el-input v-model="itemForm.label" :placeholder="t('system.dict.labelPlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('system.dict.value')" prop="value">
          <el-input v-model="itemForm.value" :placeholder="t('system.dict.valuePlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('common.sort')">
          <el-input-number v-model="itemForm.sort" :min="0" :max="9999" controls-position="right" />
        </el-form-item>
        <el-form-item :label="t('system.dict.tagType')">
          <el-select
            v-model="itemForm.tagType"
            clearable
            :placeholder="t('system.dict.tagTypePlaceholder')"
            style="width: 100%"
          >
            <el-option
              v-for="option in tagTypeOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            >
              <el-tag :type="option.value" size="small">{{ option.label }}</el-tag>
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item :label="t('common.status')">
          <el-radio-group v-model="itemForm.status">
            <el-radio :value="1">{{ t('common.enabled') }}</el-radio>
            <el-radio :value="0">{{ t('common.disabled') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="t('common.remark')">
          <el-input v-model="itemForm.remark" type="textarea" :rows="2" :placeholder="t('common.optional')" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="itemDialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="submitting" @click="handleItemSubmit">
          {{ t('common.confirm') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
// 字典管理：左栏维护字典类型，点击类型行后在右栏联动加载并维护对应字典项；写操作后清空全局字典缓存。
import Pagination from '@/components/Pagination.vue';
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { useExport } from '@/composables/useExport';
import { useImport } from '@/composables/useImport';
import {
  buildDictItemExportRequest,
  buildDictItemTemplateRequest,
  createDictItem,
  createDictType,
  deleteDictItem,
  deleteDictType,
  importDictItems,
  listDictItems,
  listDictTypes,
  updateDictItem,
  updateDictType
} from '@/api/dict';
import type { DictItemEntry, DictTypeItem } from '@/api/types';
import { useDictStore } from '@/store/dict';
import { MAX_EXCEL_IMPORT_ROWS, type ExcelImportResult } from '@admin/shared';
import { Download, Plus, Refresh, Search, Upload, UploadFilled } from '@element-plus/icons-vue';
import {
  ElMessage,
  ElMessageBox,
  type FormInstance,
  type FormRules,
  type UploadFile,
  type UploadInstance
} from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'SystemDictPage' });

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const { t } = useI18n();
const dictStore = useDictStore();

// 两张表各自维护列显示/顺序（key 为本地持久化标识），列标题通过 labelKey 交给 DataTable 做多语言解析
const {
  columns: typeColumns,
  visibleColumns: visibleTypeColumns,
  setVisible: setTypeVisible,
  move: moveType,
  reset: resetType
} = useTableColumns('system-dict-type', [
  { key: 'name', labelKey: 'system.dict.columns.type.name', prop: 'name', minWidth: 110 },
  { key: 'code', labelKey: 'system.dict.columns.type.code', prop: 'code', minWidth: 110 },
  { key: 'status', labelKey: 'system.dict.columns.type.status', width: 80, align: 'center' },
  {
    key: 'remark',
    labelKey: 'system.dict.columns.type.remark',
    prop: 'remark',
    minWidth: 120,
    showOverflowTooltip: true
  },
  { key: 'actions', labelKey: 'system.dict.columns.type.actions', width: 150, fixed: 'right' }
]);

const {
  columns: itemColumns,
  visibleColumns: visibleItemColumns,
  setVisible: setItemVisible,
  move: moveItem,
  reset: resetItem
} = useTableColumns('system-dict-item', [
  { key: 'label', labelKey: 'system.dict.columns.item.label', prop: 'label', minWidth: 130 },
  { key: 'value', labelKey: 'system.dict.columns.item.value', prop: 'value', minWidth: 130 },
  { key: 'sort', labelKey: 'system.dict.columns.item.sort', prop: 'sort', width: 80, align: 'center' },
  { key: 'tagType', labelKey: 'system.dict.columns.item.tagType', width: 110, align: 'center' },
  { key: 'status', labelKey: 'system.dict.columns.item.status', width: 80, align: 'center' },
  {
    key: 'remark',
    labelKey: 'system.dict.columns.item.remark',
    prop: 'remark',
    minWidth: 140,
    showOverflowTooltip: true
  },
  { key: 'actions', labelKey: 'system.dict.columns.item.actions', width: 130, fixed: 'right' }
]);

const tagTypeOptions = computed<{ label: string; value: TagType }[]>(() => [
  { label: t('system.dict.tagTypes.primary'), value: 'primary' },
  { label: t('system.dict.tagTypes.success'), value: 'success' },
  { label: t('system.dict.tagTypes.warning'), value: 'warning' },
  { label: t('system.dict.tagTypes.danger'), value: 'danger' },
  { label: t('system.dict.tagTypes.info'), value: 'info' }
]);

const typeLoading = ref(false);
const types = ref<DictTypeItem[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 10,
  keyword: '',
  status: undefined as number | undefined
});

const selectedType = ref<DictTypeItem | null>(null);
const itemLoading = ref(false);
const items = ref<DictItemEntry[]>([]);

const submitting = ref(false);

// 列表导出与模板下载共用 useExport 能力，各自维护独立的 loading 状态
const { exporting, exportFile } = useExport();
const { exporting: templateExporting, exportFile: exportTemplateFile } = useExport();
// 导入提交 loading 由 useImport 统一维护
const { importing, runImport } = useImport();

const importDialogVisible = ref(false);
const importUploadRef = ref<UploadInstance>();
const importFile = ref<File | null>(null);
const importResult = ref<ExcelImportResult | null>(null);

const typeDialogVisible = ref(false);
const editingTypeId = ref<number | null>(null);
const typeFormRef = ref<FormInstance>();
const typeForm = reactive({
  name: '',
  code: '',
  status: 1,
  remark: ''
});
const typeDialogTitle = computed(() =>
  editingTypeId.value
    ? t('system.dict.typeEditTitle', { name: typeForm.name })
    : t('system.dict.typeCreateTitle')
);
// 校验规则依赖 t()，使用 computed 保证切换语言后提示文案同步更新
const typeRules = computed<FormRules>(() => ({
  name: [{ required: true, message: t('system.dict.typeNameRequired'), trigger: 'blur' }],
  code: [{ required: true, message: t('system.dict.typeCodeRequired'), trigger: 'blur' }]
}));

const itemDialogVisible = ref(false);
const editingItemId = ref<number | null>(null);
const itemFormRef = ref<FormInstance>();
const itemForm = reactive({
  label: '',
  value: '',
  sort: 0,
  tagType: '' as string,
  status: 1,
  remark: ''
});
const itemDialogTitle = computed(() =>
  editingItemId.value
    ? t('system.dict.itemEditTitle', { name: itemForm.label })
    : t('system.dict.itemCreateTitle')
);
const itemRules = computed<FormRules>(() => ({
  label: [{ required: true, message: t('system.dict.labelRequired'), trigger: 'blur' }],
  value: [{ required: true, message: t('system.dict.valueRequired'), trigger: 'blur' }]
}));

/** 数据库中的 tagType 为自由字符串，只放行 Element Plus 支持的标签类型，其余兜底为 info */
function tagTypeOf(value: string): TagType {
  const allowed: TagType[] = ['primary', 'success', 'info', 'warning', 'danger'];
  return allowed.includes(value as TagType) ? (value as TagType) : 'info';
}

async function loadTypes(): Promise<void> {
  typeLoading.value = true;
  try {
    const data = await listDictTypes({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      status: query.status
    });
    types.value = data.list;
    total.value = data.total;
  } finally {
    typeLoading.value = false;
  }
}

async function loadItems(): Promise<void> {
  if (!selectedType.value) return;
  itemLoading.value = true;
  try {
    const data = await listDictItems(selectedType.value.id);
    items.value = data.items;
  } finally {
    itemLoading.value = false;
  }
}

// 修改筛选条件后必须回到第一页，避免停留在旧结果集里不存在的页码
function handleSearch(): void {
  query.page = 1;
  loadTypes();
}

function handleReset(): void {
  query.keyword = '';
  query.status = undefined;
  query.page = 1;
  loadTypes();
}

// 点击左侧类型行时切换右侧字典项的数据源
async function handleSelectType(row: DictTypeItem): Promise<void> {
  selectedType.value = row;
  await loadItems();
}

function openTypeCreate(): void {
  editingTypeId.value = null;
  Object.assign(typeForm, { name: '', code: '', status: 1, remark: '' });
  typeDialogVisible.value = true;
}

function openTypeEdit(row: DictTypeItem): void {
  editingTypeId.value = row.id;
  Object.assign(typeForm, {
    name: row.name,
    code: row.code,
    status: row.status,
    remark: row.remark
  });
  typeDialogVisible.value = true;
}

async function handleTypeSubmit(): Promise<void> {
  if (!typeFormRef.value) return;
  const valid = await typeFormRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    const payload = {
      name: typeForm.name,
      code: typeForm.code,
      status: typeForm.status,
      remark: typeForm.remark
    };
    if (editingTypeId.value) {
      await updateDictType(editingTypeId.value, payload);
      ElMessage.success(t('common.updateSuccess'));
    } else {
      await createDictType(payload);
      ElMessage.success(t('common.createSuccess'));
    }
    typeDialogVisible.value = false;
    // 字典数据被业务页面按编码缓存，任何写操作后都要清空全局缓存，保证下次读取到最新值
    dictStore.clear();
    await loadTypes();
    // 类型名称/编码可能已变化，按 id 重新定位选中项，避免右侧标题仍显示旧名称/编码
    const selectedId = selectedType.value?.id;
    selectedType.value = selectedId ? (types.value.find((item) => item.id === selectedId) ?? null) : null;
    if (selectedType.value) await loadItems();
  } finally {
    submitting.value = false;
  }
}

/** 删除字典类型前二次确认；若删除的是当前选中类型，同时清空右侧选中态与字典项 */
async function handleTypeDelete(row: DictTypeItem): Promise<void> {
  try {
    await ElMessageBox.confirm(t('system.dict.typeDeleteConfirm', { name: row.name }), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }
  await deleteDictType(row.id);
  ElMessage.success(t('common.deleteSuccess'));
  dictStore.clear();
  if (selectedType.value?.id === row.id) {
    selectedType.value = null;
    items.value = [];
  }
  // 删除最后一条后回退一页，避免停留在空页
  if (types.value.length === 1 && query.page > 1) query.page -= 1;
  await loadTypes();
}

function openItemCreate(): void {
  editingItemId.value = null;
  Object.assign(itemForm, { label: '', value: '', sort: 0, tagType: '', status: 1, remark: '' });
  itemDialogVisible.value = true;
}

function openItemEdit(row: DictItemEntry): void {
  editingItemId.value = row.id;
  Object.assign(itemForm, {
    label: row.label,
    value: row.value,
    sort: row.sort,
    tagType: row.tagType,
    status: row.status,
    remark: row.remark
  });
  itemDialogVisible.value = true;
}

async function handleItemSubmit(): Promise<void> {
  if (!itemFormRef.value || !selectedType.value) return;
  const valid = await itemFormRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    const payload = {
      typeId: selectedType.value.id,
      label: itemForm.label,
      value: itemForm.value,
      sort: itemForm.sort,
      status: itemForm.status,
      tagType: itemForm.tagType || undefined,
      remark: itemForm.remark
    };
    if (editingItemId.value) {
      await updateDictItem(editingItemId.value, payload);
      ElMessage.success(t('common.updateSuccess'));
    } else {
      await createDictItem(payload);
      ElMessage.success(t('common.createSuccess'));
    }
    itemDialogVisible.value = false;
    dictStore.clear();
    await loadItems();
  } finally {
    submitting.value = false;
  }
}

/** 删除字典项前二次确认，成功后清空缓存并刷新右侧列表 */
async function handleItemDelete(row: DictItemEntry): Promise<void> {
  try {
    await ElMessageBox.confirm(t('system.dict.itemDeleteConfirm', { name: row.label }), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }
  await deleteDictItem(row.id);
  ElMessage.success(t('common.deleteSuccess'));
  dictStore.clear();
  await loadItems();
}

/** 导出当前选中字典类型下的全部字典项 */
async function handleExport(): Promise<void> {
  if (!selectedType.value) return;
  try {
    await exportFile(
      buildDictItemExportRequest(selectedType.value.id),
      `dict-items-${selectedType.value.code}.xlsx`
    );
    ElMessage.success(t('system.dict.exportSuccess'));
  } catch {
    // 失败提示已由请求拦截器统一处理
  }
}

/** 下载导入模板（走与导出相同的鉴权 blob 下载） */
async function handleDownloadTemplate(): Promise<void> {
  try {
    await exportTemplateFile(buildDictItemTemplateRequest(), 'dict-items-template.xlsx');
  } catch {
    // 失败提示已由请求拦截器统一处理
  }
}

function openImportDialog(): void {
  importFile.value = null;
  importResult.value = null;
  importDialogVisible.value = true;
}

/** 弹窗关闭后清空已选文件与上次校验结果，避免下次打开残留 */
function resetImportState(): void {
  importUploadRef.value?.clearFiles();
  importFile.value = null;
  importResult.value = null;
}

function handleImportFileChange(uploadFile: UploadFile): void {
  importFile.value = uploadFile.raw ?? null;
  importResult.value = null;
}

function handleImportFileRemove(): void {
  importFile.value = null;
  importResult.value = null;
}

function handleImportFileExceed(): void {
  ElMessage.warning(t('system.dict.importSingleFile'));
}

/** 提交导入：全部通过才关闭弹窗并刷新列表，存在校验错误时保留弹窗展示失败明细 */
async function handleImportSubmit(): Promise<void> {
  const type = selectedType.value;
  const file = importFile.value;
  if (!type) return;
  if (!file) {
    ElMessage.warning(t('system.dict.importFileRequired'));
    return;
  }
  try {
    const result = await runImport(() => importDictItems(type.id, file));
    importResult.value = result;
    if (result.errors.length === 0) {
      ElMessage.success(t('system.dict.importSuccess', { count: result.success }));
      importDialogVisible.value = false;
      dictStore.clear();
      await loadItems();
    }
  } catch {
    // 失败提示已由请求拦截器统一处理
  }
}

onMounted(loadTypes);
</script>

<style scoped lang="scss">
.dict-split {
  display: grid;
  // 右侧字典项列更多，分到略宽的比例；minmax(0, ...) 允许内部表格横向滚动而不是撑破容器
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 16px;

  // 两栏等高，卡片底边对齐；内容纵向排布，便于空状态填满剩余高度
  > .page-card {
    display: flex;
    flex-direction: column;
  }

  :deep(.el-empty) {
    flex: 1;
    padding: 0;
  }

  @media (max-width: $breakpoint-md) {
    grid-template-columns: 1fr;
  }
}

.dict-items {
  &__title {
    font-size: 15px;
    font-weight: 600;
    margin-right: 6px;
  }
}

.dict-import {
  &__template {
    display: flex;
    justify-content: flex-end;
    margin: 12px 0 8px;
  }

  &__result {
    margin: 16px 0 8px;
  }
}
</style>
