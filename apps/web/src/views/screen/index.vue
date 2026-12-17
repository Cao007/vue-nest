<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item :label="t('common.keyword')">
        <el-input
          v-model="query.keyword"
          :placeholder="t('screen.keywordPlaceholder')"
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
        <el-button v-perms="'system:screen:create'" type="primary" :icon="Plus" @click="openCreate">
          {{ t('screen.create') }}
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
      <template #name="{ row }">
        <span v-if="row" class="screen-name">{{ row.name }}</span>
      </template>
      <template #shareStatus="{ row }">
        <el-tag v-if="row" :type="shareState(row as ScreenListItem).type" size="small">
          {{ shareState(row as ScreenListItem).label }}
        </el-tag>
      </template>
      <template #remark="{ row }">
        <span v-if="row" class="text-muted">{{ row.remark || '-' }}</span>
      </template>
      <template #updatedAt="{ row }">
        <span v-if="row" class="text-muted">{{ formatDateTime(row.updatedAt) }}</span>
      </template>
      <template #createdAt="{ row }">
        <span v-if="row" class="text-muted">{{ formatDateTime(row.createdAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button
          v-if="row"
          v-perms="'system:screen:update'"
          link
          type="primary"
          @click="openEditor(row as ScreenListItem)"
        >
          {{ t('screen.openEditor') }}
        </el-button>
        <el-button
          v-if="row"
          v-perms="'system:screen:share'"
          link
          type="primary"
          @click="openShare(row as ScreenListItem)"
        >
          {{ t('screen.share') }}
        </el-button>
        <el-button
          v-if="row"
          v-perms="'system:screen:delete'"
          link
          type="danger"
          @click="handleDelete(row as ScreenListItem)"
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

    <!-- 新建大屏：创建后直接进入编辑器 -->
    <el-dialog v-model="createVisible" :title="t('screen.createTitle')" width="520px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="96px">
        <el-form-item :label="t('screen.name')" prop="name">
          <el-input
            v-model="form.name"
            maxlength="64"
            show-word-limit
            :placeholder="t('screen.namePlaceholder')"
            @keyup.enter="handleCreate"
          />
        </el-form-item>
        <el-form-item :label="t('screen.remark')">
          <el-input
            v-model="form.remark"
            type="textarea"
            :rows="3"
            maxlength="255"
            :placeholder="t('common.optional')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="submitting" @click="handleCreate">
          {{ t('common.confirm') }}
        </el-button>
      </template>
    </el-dialog>

    <ScreenShareDialog v-model="shareVisible" :screen="shareTarget" @saved="loadData" />
  </div>
</template>

<script setup lang="ts">
// 数据大屏列表：分页查询、新建（创建后进入编辑器）、删除，以及分享弹窗入口。
import DataTable from '@/components/DataTable.vue';
import Pagination from '@/components/Pagination.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { createScreen, deleteScreen, listScreens, type ScreenListItem } from '@/api/screen';
import { formatDateTime } from '@/utils/format';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import ScreenShareDialog from './components/ScreenShareDialog.vue';

defineOptions({ name: 'ScreenListPage' });

const { t } = useI18n();
const router = useRouter();

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-screen', [
  { key: 'name', labelKey: 'screen.columns.name', prop: 'name', minWidth: 180 },
  { key: 'shareStatus', labelKey: 'screen.columns.shareStatus', width: 120, align: 'center' },
  {
    key: 'remark',
    labelKey: 'screen.columns.remark',
    prop: 'remark',
    minWidth: 180,
    showOverflowTooltip: true
  },
  { key: 'updatedAt', labelKey: 'screen.columns.updatedAt', width: 180 },
  { key: 'createdAt', labelKey: 'screen.columns.createdAt', width: 180 },
  { key: 'actions', labelKey: 'screen.columns.actions', width: 220, fixed: 'right' }
]);

const loading = ref(false);
const list = ref<ScreenListItem[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 10,
  keyword: ''
});

const createVisible = ref(false);
const submitting = ref(false);
const formRef = ref<FormInstance>();
const form = reactive({
  name: '',
  remark: ''
});

const formRules = computed<FormRules>(() => ({
  name: [{ required: true, message: t('screen.nameRequired'), trigger: 'blur' }]
}));

const shareVisible = ref(false);
const shareTarget = ref<ScreenListItem | null>(null);

/** 分享状态标签：启用但已过期时展示「已过期」，关闭时展示「未分享」 */
function shareState(row: ScreenListItem): {
  type: 'success' | 'info' | 'warning';
  label: string;
} {
  if (row.shareEnabled !== 1 || !row.shareToken) {
    return { type: 'info', label: t('screen.shareDisabled') };
  }
  if (row.shareExpireAt && new Date(row.shareExpireAt).getTime() <= Date.now()) {
    return { type: 'warning', label: t('screen.shareExpired') };
  }
  return { type: 'success', label: t('screen.shareEnabled') };
}

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await listScreens({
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

function openCreate(): void {
  Object.assign(form, { name: '', remark: '' });
  createVisible.value = true;
}

async function handleCreate(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    const created = await createScreen({ name: form.name, remark: form.remark });
    ElMessage.success(t('common.createSuccess'));
    createVisible.value = false;
    // 新建后直接进入编辑器，避免多一步点击
    await router.push(`/screen/editor/${created.id}`);
  } finally {
    submitting.value = false;
  }
}

function openEditor(row: ScreenListItem): void {
  router.push(`/screen/editor/${row.id}`);
}

function openShare(row: ScreenListItem): void {
  shareTarget.value = row;
  shareVisible.value = true;
}

async function handleDelete(row: ScreenListItem): Promise<void> {
  try {
    await ElMessageBox.confirm(t('screen.deleteConfirm', { name: row.name }), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }

  await deleteScreen(row.id);
  ElMessage.success(t('common.deleteSuccess'));
  // 删除最后一条后回退一页，避免停留在空页
  if (list.value.length === 1 && query.page > 1) query.page -= 1;
  await loadData();
}

onMounted(loadData);
</script>

<style scoped lang="scss">
.screen-name {
  font-weight: 500;
}
</style>
