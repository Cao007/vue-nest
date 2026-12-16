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
            :disabled="deletingTypeIds.has(row.id)"
            :loading="deletingTypeIds.has(row.id)"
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
              :disabled="deletingItemIds.has(row.id)"
              :loading="deletingItemIds.has(row.id)"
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

    <!-- 字典项弹窗 -->
    <el-dialog v-model="itemDialogVisible" :title="itemDialogTitle" width="520px" destroy-on-close>
      <el-form ref="itemFormRef" :model="itemForm" :rules="itemRules" label-width="120px">
        <el-form-item :label="t('system.dict.itemType')">
          <span>{{ itemDialogType?.name }} ({{ itemDialogType?.code }})</span>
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
import {
  createDictItem,
  createDictType,
  deleteDictItem,
  deleteDictType,
  listDictItems,
  listDictTypes,
  updateDictItem,
  updateDictType
} from '@/api/dict';
import type { DictItemEntry, DictTypeItem } from '@/api/types';
import { useDictStore } from '@/store/dict';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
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
const itemDialogTypeId = ref<number | null>(null);
const itemDialogType = ref<DictTypeItem | null>(null);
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

const deletingTypeIds = reactive(new Set<number>());
const deletingItemIds = reactive(new Set<number>());
let typeRequestId = 0;
let itemRequestId = 0;

/** 数据库中的 tagType 为自由字符串，只放行 Element Plus 支持的标签类型，其余兜底为 info */
function tagTypeOf(value: string): TagType {
  const allowed: TagType[] = ['primary', 'success', 'info', 'warning', 'danger'];
  return allowed.includes(value as TagType) ? (value as TagType) : 'info';
}

function clearSelectedType(): void {
  selectedType.value = null;
  items.value = [];
  itemRequestId++;
  itemLoading.value = false;
}

async function loadTypes(): Promise<void> {
  const requestId = ++typeRequestId;
  typeLoading.value = true;
  try {
    const data = await listDictTypes({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      status: query.status
    });
    if (requestId !== typeRequestId) return;
    types.value = data.list;
    total.value = data.total;

    if (selectedType.value) {
      const latestSelected = data.list.find((type) => type.id === selectedType.value?.id);
      if (latestSelected) selectedType.value = latestSelected;
      else clearSelectedType();
    }
  } finally {
    if (requestId === typeRequestId) typeLoading.value = false;
  }
}

async function loadItems(): Promise<void> {
  const typeId = selectedType.value?.id;
  if (typeId === undefined) {
    itemRequestId++;
    items.value = [];
    itemLoading.value = false;
    return;
  }

  const requestId = ++itemRequestId;
  itemLoading.value = true;
  try {
    const data = await listDictItems(typeId);
    if (requestId !== itemRequestId || selectedType.value?.id !== typeId) return;
    items.value = data.items;
  } finally {
    if (requestId === itemRequestId) itemLoading.value = false;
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
  items.value = [];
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
    // 类型名称/编码可能已变化，若右侧正在查看该类型需同步刷新字典项
    if (selectedType.value) await loadItems();
  } finally {
    submitting.value = false;
  }
}

/** 删除字典类型前二次确认；若删除的是当前选中类型，同时清空右侧选中态与字典项 */
async function handleTypeDelete(row: DictTypeItem): Promise<void> {
  if (deletingTypeIds.has(row.id)) return;
  deletingTypeIds.add(row.id);
  try {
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
    if (selectedType.value?.id === row.id) clearSelectedType();
    await loadTypes();
  } finally {
    deletingTypeIds.delete(row.id);
  }
}

function openItemCreate(): void {
  if (!selectedType.value) return;
  editingItemId.value = null;
  itemDialogTypeId.value = selectedType.value.id;
  itemDialogType.value = selectedType.value;
  Object.assign(itemForm, { label: '', value: '', sort: 0, tagType: '', status: 1, remark: '' });
  itemDialogVisible.value = true;
}

function openItemEdit(row: DictItemEntry): void {
  editingItemId.value = row.id;
  itemDialogTypeId.value = row.typeId;
  itemDialogType.value =
    types.value.find((type) => type.id === row.typeId) ??
    (selectedType.value?.id === row.typeId ? selectedType.value : null);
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
  const typeId = itemDialogTypeId.value;
  if (!itemFormRef.value || typeId === null) return;
  const valid = await itemFormRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    const payload = {
      typeId,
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
  if (deletingItemIds.has(row.id)) return;
  deletingItemIds.add(row.id);
  try {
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
  } finally {
    deletingItemIds.delete(row.id);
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
</style>
