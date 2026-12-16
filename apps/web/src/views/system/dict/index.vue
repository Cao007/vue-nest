<template>
  <div class="dict-split">
    <!-- 字典类型 -->
    <div class="page-card">
      <el-form class="search-form" inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="名称 / 编码"
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 110px">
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
          <el-button v-perms="'system:dict:create'" type="primary" :icon="Plus" @click="openTypeCreate">
            新增类型
          </el-button>
        </div>
        <div class="table-toolbar__right">
          <TableColumnSetting
            :columns="typeColumns"
            @toggle="setTypeVisible"
            @move="moveType"
            @reset="resetType"
          />
          <el-tooltip content="刷新">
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
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
        <template #actions="{ row }">
          <el-button
            v-perms="'system:dict:update'"
            link
            type="primary"
            @click.stop="openTypeEdit(row as DictTypeItem)"
          >
            编辑
          </el-button>
          <el-button
            v-perms="'system:dict:delete'"
            link
            type="danger"
            @click.stop="handleTypeDelete(row as DictTypeItem)"
          >
            删除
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
              新增字典项
            </el-button>
            <TableColumnSetting
              :columns="itemColumns"
              @toggle="setItemVisible"
              @move="moveItem"
              @reset="resetItem"
            />
            <el-tooltip content="刷新">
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
              {{ row.status === 1 ? '启用' : '禁用' }}
            </el-tag>
          </template>
          <template #actions="{ row }">
            <el-button
              v-perms="'system:dict:update'"
              link
              type="primary"
              @click="openItemEdit(row as DictItemEntry)"
            >
              编辑
            </el-button>
            <el-button
              v-perms="'system:dict:delete'"
              link
              type="danger"
              @click="handleItemDelete(row as DictItemEntry)"
            >
              删除
            </el-button>
          </template>
        </DataTable>
      </template>
      <el-empty v-else description="请先选择左侧字典类型" />
    </div>

    <!-- 类型弹窗 -->
    <el-dialog v-model="typeDialogVisible" :title="typeDialogTitle" width="520px" destroy-on-close>
      <el-form ref="typeFormRef" :model="typeForm" :rules="typeRules" label-width="80px">
        <el-form-item label="名称" prop="name">
          <el-input v-model="typeForm.name" placeholder="如：用户性别" />
        </el-form-item>
        <el-form-item label="编码" prop="code">
          <el-input v-model="typeForm.code" placeholder="如：sys_user_sex" :disabled="!!editingTypeId" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="typeForm.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="typeForm.remark" type="textarea" :rows="2" placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="typeDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleTypeSubmit">确定</el-button>
      </template>
    </el-dialog>

    <!-- 字典项弹窗 -->
    <el-dialog v-model="itemDialogVisible" :title="itemDialogTitle" width="520px" destroy-on-close>
      <el-form ref="itemFormRef" :model="itemForm" :rules="itemRules" label-width="90px">
        <el-form-item label="所属类型">
          <span>{{ selectedType?.name }}（{{ selectedType?.code }}）</span>
        </el-form-item>
        <el-form-item label="标签" prop="label">
          <el-input v-model="itemForm.label" placeholder="展示文本，如：男" />
        </el-form-item>
        <el-form-item label="键值" prop="value">
          <el-input v-model="itemForm.value" placeholder="存储值，如：1" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="itemForm.sort" :min="0" :max="9999" controls-position="right" />
        </el-form-item>
        <el-form-item label="标签样式">
          <el-select v-model="itemForm.tagType" clearable placeholder="默认" style="width: 100%">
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
        <el-form-item label="状态">
          <el-radio-group v-model="itemForm.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">禁用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="itemForm.remark" type="textarea" :rows="2" placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="itemDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleItemSubmit">确定</el-button>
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
import { onMounted, reactive, ref } from 'vue';

defineOptions({ name: 'SystemDictPage' });

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const dictStore = useDictStore();

const {
  columns: typeColumns,
  visibleColumns: visibleTypeColumns,
  setVisible: setTypeVisible,
  move: moveType,
  reset: resetType
} = useTableColumns('system-dict-type', [
  { key: 'name', label: '名称', prop: 'name', minWidth: 110 },
  { key: 'code', label: '编码', prop: 'code', minWidth: 110 },
  { key: 'status', label: '状态', width: 80, align: 'center' },
  { key: 'remark', label: '备注', prop: 'remark', minWidth: 120, showOverflowTooltip: true },
  { key: 'actions', label: '操作', width: 150, fixed: 'right' }
]);

const {
  columns: itemColumns,
  visibleColumns: visibleItemColumns,
  setVisible: setItemVisible,
  move: moveItem,
  reset: resetItem
} = useTableColumns('system-dict-item', [
  { key: 'label', label: '标签', prop: 'label', minWidth: 130 },
  { key: 'value', label: '键值', prop: 'value', minWidth: 130 },
  { key: 'sort', label: '排序', prop: 'sort', width: 80, align: 'center' },
  { key: 'tagType', label: '标签样式', width: 110, align: 'center' },
  { key: 'status', label: '状态', width: 80, align: 'center' },
  { key: 'remark', label: '备注', prop: 'remark', minWidth: 140, showOverflowTooltip: true },
  { key: 'actions', label: '操作', width: 130, fixed: 'right' }
]);

const tagTypeOptions: { label: string; value: TagType }[] = [
  { label: '主要', value: 'primary' },
  { label: '成功', value: 'success' },
  { label: '警告', value: 'warning' },
  { label: '危险', value: 'danger' },
  { label: '信息', value: 'info' }
];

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
const typeDialogTitle = ref('新增字典类型');
const editingTypeId = ref<number | null>(null);
const typeFormRef = ref<FormInstance>();
const typeForm = reactive({
  name: '',
  code: '',
  status: 1,
  remark: ''
});
const typeRules: FormRules = {
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入编码', trigger: 'blur' }]
};

const itemDialogVisible = ref(false);
const itemDialogTitle = ref('新增字典项');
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
const itemRules: FormRules = {
  label: [{ required: true, message: '请输入标签', trigger: 'blur' }],
  value: [{ required: true, message: '请输入键值', trigger: 'blur' }]
};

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

async function handleSelectType(row: DictTypeItem): Promise<void> {
  selectedType.value = row;
  await loadItems();
}

function openTypeCreate(): void {
  editingTypeId.value = null;
  typeDialogTitle.value = '新增字典类型';
  Object.assign(typeForm, { name: '', code: '', status: 1, remark: '' });
  typeDialogVisible.value = true;
}

function openTypeEdit(row: DictTypeItem): void {
  editingTypeId.value = row.id;
  typeDialogTitle.value = `编辑字典类型 - ${row.name}`;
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
      ElMessage.success('修改成功');
    } else {
      await createDictType(payload);
      ElMessage.success('新增成功');
    }
    typeDialogVisible.value = false;
    dictStore.clear();
    await loadTypes();
    if (selectedType.value) await loadItems();
  } finally {
    submitting.value = false;
  }
}

async function handleTypeDelete(row: DictTypeItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定删除字典类型「${row.name}」及其字典项吗？`, '提示', {
      type: 'warning'
    });
  } catch {
    return;
  }
  await deleteDictType(row.id);
  ElMessage.success('删除成功');
  dictStore.clear();
  if (selectedType.value?.id === row.id) {
    selectedType.value = null;
    items.value = [];
  }
  await loadTypes();
}

function openItemCreate(): void {
  editingItemId.value = null;
  itemDialogTitle.value = '新增字典项';
  Object.assign(itemForm, { label: '', value: '', sort: 0, tagType: '', status: 1, remark: '' });
  itemDialogVisible.value = true;
}

function openItemEdit(row: DictItemEntry): void {
  editingItemId.value = row.id;
  itemDialogTitle.value = `编辑字典项 - ${row.label}`;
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
      ElMessage.success('修改成功');
    } else {
      await createDictItem(payload);
      ElMessage.success('新增成功');
    }
    itemDialogVisible.value = false;
    dictStore.clear();
    await loadItems();
  } finally {
    submitting.value = false;
  }
}

async function handleItemDelete(row: DictItemEntry): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定删除字典项「${row.label}」吗？`, '提示', { type: 'warning' });
  } catch {
    return;
  }
  await deleteDictItem(row.id);
  ElMessage.success('删除成功');
  dictStore.clear();
  await loadItems();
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
