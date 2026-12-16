<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item :label="t('common.keyword')">
        <el-input
          v-model="query.keyword"
          :placeholder="t('system.role.keywordPlaceholder')"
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
        <el-button v-perms="'system:role:create'" type="primary" :icon="Plus" @click="openCreate">
          {{ t('system.role.create') }}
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
          :disabled="row.code === 'super_admin'"
          @change="handleStatusChange(row as RoleItem)"
        />
      </template>
      <template #createdAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row.createdAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button v-perms="'system:role:update'" link type="primary" @click="openEdit(row as RoleItem)">
          {{ t('common.edit') }}
        </el-button>
        <el-button
          v-perms="'system:role:assign-menu'"
          link
          type="primary"
          @click="openAssignMenu(row as RoleItem)"
        >
          {{ t('system.role.assignMenu') }}
        </el-button>
        <el-button
          v-perms="'system:role:delete'"
          link
          type="danger"
          :disabled="deletingIds.has(row.id)"
          :loading="deletingIds.has(row.id)"
          @click="handleDelete(row as RoleItem)"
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
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="110px">
        <el-form-item :label="t('system.role.name')" prop="name">
          <el-input v-model="form.name" :placeholder="t('system.role.namePlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('system.role.code')" prop="code">
          <el-input
            v-model="form.code"
            :placeholder="t('system.role.codePlaceholder')"
            :disabled="!!editingId"
          />
        </el-form-item>
        <el-form-item :label="t('common.sort')" prop="sort">
          <el-input-number v-model="form.sort" :min="0" :max="9999" controls-position="right" />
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

    <!-- 分配权限 -->
    <el-drawer
      v-model="menuDrawerVisible"
      :title="t('system.role.assignTitle', { name: currentRow?.name ?? '' })"
      size="420px"
      destroy-on-close
    >
      <!-- 内置菜单按 path 做多语言翻译，自定义菜单回退为数据库中的 name -->
      <el-tree
        ref="menuTreeRef"
        v-loading="menuLoading"
        :data="menuTree"
        node-key="id"
        :props="treeProps"
        show-checkbox
        default-expand-all
      >
        <template #default="{ data }">
          <span>{{ translateMenuTitle(data.path, data.name) }}</span>
        </template>
      </el-tree>
      <template #footer>
        <el-button @click="menuDrawerVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :disabled="menuLoading" :loading="submitting" @click="handleAssignMenu">
          {{ t('common.save') }}
        </el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
// 角色管理：角色增删改查与行内启停，并通过抽屉中的菜单树为角色分配菜单/按钮权限。
import Pagination from '@/components/Pagination.vue';
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { getMenuTree } from '@/api/menu';
import { assignRoleMenus, createRole, deleteRole, getRoleMenuIds, listRoles, updateRole } from '@/api/role';
import type { MenuItem, RoleItem } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { translateMenuTitle } from '@/utils/i18n';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules, type TreeInstance } from 'element-plus';
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'SystemRolePage' });

const { t } = useI18n();

// 列配置：表名 'system-role' 同时作为本地持久化 key；labelKey 交给 DataTable 做多语言解析
const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-role', [
  { key: 'name', labelKey: 'system.role.columns.name', prop: 'name', minWidth: 140 },
  { key: 'code', labelKey: 'system.role.columns.code', prop: 'code', minWidth: 140 },
  { key: 'sort', labelKey: 'system.role.columns.sort', prop: 'sort', width: 80, align: 'center' },
  { key: 'status', labelKey: 'system.role.columns.status', width: 90 },
  {
    key: 'remark',
    labelKey: 'system.role.columns.remark',
    prop: 'remark',
    minWidth: 180,
    showOverflowTooltip: true
  },
  { key: 'createdAt', labelKey: 'system.role.columns.createdAt', width: 170 },
  // 操作列固定在右侧；280px 为英文文案（Edit / Assign Permissions / Delete）预留单行宽度
  { key: 'actions', labelKey: 'system.role.columns.actions', width: 280, fixed: 'right' }
]);

const loading = ref(false);
const list = ref<RoleItem[]>([]);
const total = ref(0);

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
  code: '',
  sort: 0,
  status: 1,
  remark: ''
});

const dialogTitle = computed(() =>
  editingId.value ? t('system.role.editTitle', { name: form.name }) : t('system.role.createTitle')
);

// 表单校验规则依赖 t()，用 computed 保证语言切换后提示实时更新
const formRules = computed<FormRules>(() => ({
  name: [
    { required: true, message: t('system.role.nameRequired'), trigger: 'blur' },
    { min: 2, max: 32, message: t('system.role.nameLength'), trigger: 'blur' }
  ],
  code: [
    { required: true, message: t('system.role.codeRequired'), trigger: 'blur' },
    {
      // 角色编码创建后不可修改，限制为小写字母开头，仅包含小写字母、数字、下划线
      pattern: /^[a-z][a-z0-9_]{1,63}$/,
      message: t('system.role.codePattern'),
      trigger: 'blur'
    }
  ]
}));

const menuDrawerVisible = ref(false);
const menuLoading = ref(false);
const currentRow = ref<RoleItem | null>(null);
const menuTree = ref<MenuItem[]>([]);
const menuTreeRef = ref<TreeInstance>();
const treeProps = { label: 'name', children: 'children' };
const deletingIds = reactive(new Set<number>());
let listRequestId = 0;
let menuRequestId = 0;

watch(menuDrawerVisible, (visible) => {
  if (!visible) {
    // 关闭后立即作废旧回显，避免慢响应写入下一次打开的角色
    menuRequestId++;
    menuLoading.value = false;
  }
});

async function loadData(): Promise<void> {
  const requestId = ++listRequestId;
  loading.value = true;
  try {
    const data = await listRoles({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      status: query.status
    });
    if (requestId !== listRequestId) return;
    list.value = data.list;
    total.value = data.total;
  } finally {
    if (requestId === listRequestId) loading.value = false;
  }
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
  Object.assign(form, { name: '', code: '', sort: 0, status: 1, remark: '' });
}

function openCreate(): void {
  editingId.value = null;
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: RoleItem): void {
  editingId.value = row.id;
  Object.assign(form, {
    name: row.name,
    code: row.code,
    sort: row.sort,
    status: row.status,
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
      code: form.code,
      sort: form.sort,
      status: form.status,
      remark: form.remark
    };
    if (editingId.value) {
      await updateRole(editingId.value, payload);
      ElMessage.success(t('common.updateSuccess'));
    } else {
      await createRole(payload);
      ElMessage.success(t('common.createSuccess'));
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

/** 行内开关变更后立即保存；接口失败时把本地状态翻转回去，避免界面与后端不一致 */
async function handleStatusChange(row: RoleItem): Promise<void> {
  if (row.code === 'super_admin' && row.status === 0) {
    row.status = 1;
    return;
  }
  try {
    await updateRole(row.id, { name: row.name, code: row.code, status: row.status });
    ElMessage.success(row.status === 1 ? t('common.statusEnabled') : t('common.statusDisabled'));
  } catch {
    row.status = row.status === 1 ? 0 : 1;
  }
}

function isMenuRequestCurrent(requestId: number, roleId: number): boolean {
  return requestId === menuRequestId && menuDrawerVisible.value && currentRow.value?.id === roleId;
}

/** 仅回显叶子节点，父级由树组件根据子级自动计算全选/半选，避免父 ID 展开为整棵子树授权 */
function filterLeafIds(nodes: MenuItem[], checkedIds: Set<number>): number[] {
  return nodes.reduce<number[]>((leafIds, node) => {
    if (node.children?.length) {
      leafIds.push(...filterLeafIds(node.children, checkedIds));
    } else if (checkedIds.has(node.id)) {
      leafIds.push(node.id);
    }
    return leafIds;
  }, []);
}

/** 打开权限分配抽屉：菜单树全局只请求一次，再回显当前角色已有的菜单权限 */
async function openAssignMenu(row: RoleItem): Promise<void> {
  const requestId = ++menuRequestId;
  currentRow.value = row;
  menuDrawerVisible.value = true;
  menuLoading.value = true;

  try {
    await nextTick();
    if (!isMenuRequestCurrent(requestId, row.id)) return;
    menuTreeRef.value?.setCheckedKeys([]);

    const [tree, checkedIds] = await Promise.all([
      menuTree.value.length ? Promise.resolve(menuTree.value) : getMenuTree(),
      getRoleMenuIds(row.id)
    ]);
    if (!isMenuRequestCurrent(requestId, row.id)) return;
    if (!menuTree.value.length) menuTree.value = tree;

    const leafIds = filterLeafIds(menuTree.value, new Set(checkedIds));
    await nextTick();
    if (!isMenuRequestCurrent(requestId, row.id)) return;
    menuTreeRef.value?.setCheckedKeys(leafIds);
  } finally {
    if (isMenuRequestCurrent(requestId, row.id)) menuLoading.value = false;
  }
}

async function handleAssignMenu(): Promise<void> {
  if (!menuTreeRef.value || !currentRow.value) return;

  // 仅勾选叶子节点时父级是半选状态，需要一并提交，否则后端构建菜单树会缺失父级链路
  const checked = menuTreeRef.value.getCheckedKeys();
  const halfChecked = menuTreeRef.value.getHalfCheckedKeys();
  const menuIds = checked.concat(halfChecked).map(Number);

  submitting.value = true;
  try {
    await assignRoleMenus(currentRow.value.id, menuIds);
    ElMessage.success(t('system.role.assigned'));
    menuDrawerVisible.value = false;
  } finally {
    submitting.value = false;
  }
}

/** 删除角色前二次确认 */
async function handleDelete(row: RoleItem): Promise<void> {
  if (deletingIds.has(row.id)) return;
  deletingIds.add(row.id);
  try {
    try {
      await ElMessageBox.confirm(t('system.role.deleteConfirm', { name: row.name }), t('common.tip'), {
        type: 'warning',
        confirmButtonText: t('common.confirm'),
        cancelButtonText: t('common.cancel')
      });
    } catch {
      return;
    }
    await deleteRole(row.id);
    ElMessage.success(t('common.deleteSuccess'));
    await loadData();
  } finally {
    deletingIds.delete(row.id);
  }
}

onMounted(loadData);
</script>
