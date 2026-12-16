<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item label="关键字">
        <el-input
          v-model="query.keyword"
          placeholder="名称 / 编码"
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
        <el-button v-perms="'system:role:create'" type="primary" :icon="Plus" @click="openCreate">
          新增角色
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
          @change="handleStatusChange(row as RoleItem)"
        />
      </template>
      <template #createdAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row.createdAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button v-perms="'system:role:update'" link type="primary" @click="openEdit(row as RoleItem)">
          编辑
        </el-button>
        <el-button
          v-perms="'system:role:assign-menu'"
          link
          type="primary"
          @click="openAssignMenu(row as RoleItem)"
        >
          分配权限
        </el-button>
        <el-button v-perms="'system:role:delete'" link type="danger" @click="handleDelete(row as RoleItem)">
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
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="form.name" placeholder="如：运营人员" />
        </el-form-item>
        <el-form-item label="角色编码" prop="code">
          <el-input v-model="form.code" placeholder="小写字母开头，如：operator" :disabled="!!editingId" />
        </el-form-item>
        <el-form-item label="排序" prop="sort">
          <el-input-number v-model="form.sort" :min="0" :max="9999" controls-position="right" />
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

    <!-- 分配权限 -->
    <el-drawer
      v-model="menuDrawerVisible"
      :title="`分配权限 - ${currentRow?.name ?? ''}`"
      size="420px"
      destroy-on-close
    >
      <el-tree
        ref="menuTreeRef"
        v-loading="menuLoading"
        :data="menuTree"
        node-key="id"
        :props="treeProps"
        show-checkbox
        default-expand-all
      />
      <template #footer>
        <el-button @click="menuDrawerVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleAssignMenu">保存</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import Pagination from '@/components/Pagination.vue';
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { getMenuTree } from '@/api/menu';
import { assignRoleMenus, createRole, deleteRole, getRoleMenuIds, listRoles, updateRole } from '@/api/role';
import type { MenuItem, RoleItem } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules, type TreeInstance } from 'element-plus';
import { nextTick, onMounted, reactive, ref } from 'vue';

defineOptions({ name: 'SystemRolePage' });

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-role', [
  { key: 'name', label: '角色名称', prop: 'name', minWidth: 140 },
  { key: 'code', label: '角色编码', prop: 'code', minWidth: 140 },
  { key: 'sort', label: '排序', prop: 'sort', width: 80, align: 'center' },
  { key: 'status', label: '状态', width: 90 },
  { key: 'remark', label: '备注', prop: 'remark', minWidth: 180, showOverflowTooltip: true },
  { key: 'createdAt', label: '创建时间', width: 170 },
  { key: 'actions', label: '操作', width: 240, fixed: 'right' }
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
const dialogTitle = ref('新增角色');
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

const formRules: FormRules = {
  name: [
    { required: true, message: '请输入角色名称', trigger: 'blur' },
    { min: 2, max: 32, message: '名称长度为 2-32 位', trigger: 'blur' }
  ],
  code: [
    { required: true, message: '请输入角色编码', trigger: 'blur' },
    {
      pattern: /^[a-z][a-z0-9_]{1,63}$/,
      message: '小写字母开头，可包含小写字母、数字、下划线，长度 2-64 位',
      trigger: 'blur'
    }
  ]
};

const menuDrawerVisible = ref(false);
const menuLoading = ref(false);
const currentRow = ref<RoleItem | null>(null);
const menuTree = ref<MenuItem[]>([]);
const menuTreeRef = ref<TreeInstance>();
const treeProps = { label: 'name', children: 'children' };

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await listRoles({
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
  dialogTitle.value = '新增角色';
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: RoleItem): void {
  editingId.value = row.id;
  dialogTitle.value = `编辑角色 - ${row.name}`;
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
      ElMessage.success('修改成功');
    } else {
      await createRole(payload);
      ElMessage.success('新增成功');
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

async function handleStatusChange(row: RoleItem): Promise<void> {
  try {
    await updateRole(row.id, { name: row.name, code: row.code, status: row.status });
    ElMessage.success(row.status === 1 ? '已启用' : '已禁用');
  } catch {
    row.status = row.status === 1 ? 0 : 1;
  }
}

async function openAssignMenu(row: RoleItem): Promise<void> {
  currentRow.value = row;
  menuDrawerVisible.value = true;

  menuLoading.value = true;
  try {
    if (!menuTree.value.length) menuTree.value = await getMenuTree();
    const checkedIds = await getRoleMenuIds(row.id);
    await nextTick();
    menuTreeRef.value?.setCheckedKeys(checkedIds);
  } finally {
    menuLoading.value = false;
  }
}

async function handleAssignMenu(): Promise<void> {
  if (!menuTreeRef.value || !currentRow.value) return;

  const checked = menuTreeRef.value.getCheckedKeys();
  const halfChecked = menuTreeRef.value.getHalfCheckedKeys();
  const menuIds = checked.concat(halfChecked).map(Number);

  submitting.value = true;
  try {
    await assignRoleMenus(currentRow.value.id, menuIds);
    ElMessage.success('权限分配成功');
    menuDrawerVisible.value = false;
  } finally {
    submitting.value = false;
  }
}

async function handleDelete(row: RoleItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定删除角色「${row.name}」吗？`, '提示', { type: 'warning' });
  } catch {
    return;
  }
  await deleteRole(row.id);
  ElMessage.success('删除成功');
  await loadData();
}

onMounted(loadData);
</script>
