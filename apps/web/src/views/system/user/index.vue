<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item label="关键字">
        <el-input
          v-model="query.keyword"
          placeholder="账号 / 昵称 / 手机号"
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
        <el-button v-perms="'system:user:create'" type="primary" :icon="Plus" @click="openCreate">
          新增用户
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
      <template #roles="{ row }">
        <el-tag v-for="role in row.roles" :key="role.id" size="small" class="role-tag">
          {{ role.name }}
        </el-tag>
        <span v-if="!row.roles?.length" class="text-muted">未分配</span>
      </template>
      <template #status="{ row }">
        <!-- el-table 会用空 row 预渲染列插槽，此处跳过，避免开关拿到 undefined 报错 -->
        <el-switch
          v-if="row?.status !== undefined"
          v-model="row.status"
          :active-value="1"
          :inactive-value="0"
          :disabled="row.username === 'admin'"
          @change="handleStatusChange(row as UserItem)"
        />
      </template>
      <template #lastLoginAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row.lastLoginAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button v-perms="'system:user:update'" link type="primary" @click="openEdit(row as UserItem)">
          编辑
        </el-button>
        <el-button
          v-perms="'system:user:assign-role'"
          link
          type="primary"
          @click="openAssignRoles(row as UserItem)"
        >
          分配角色
        </el-button>
        <el-button
          v-perms="'system:user:reset-password'"
          link
          type="warning"
          @click="openResetPassword(row as UserItem)"
        >
          重置密码
        </el-button>
        <el-button
          v-perms="'system:user:delete'"
          link
          type="danger"
          :disabled="row.username === 'admin' || row.id === userStore.profile?.user.id"
          @click="handleDelete(row as UserItem)"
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
        <el-form-item label="账号" prop="username">
          <el-input v-model="form.username" placeholder="登录账号" :disabled="!!editingId" />
        </el-form-item>
        <el-form-item v-if="!editingId" label="密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="至少 6 位" />
        </el-form-item>
        <el-form-item label="昵称" prop="nickname">
          <el-input v-model="form.nickname" placeholder="展示名称" />
        </el-form-item>
        <el-form-item label="角色" prop="roleIds">
          <el-select v-model="form.roleIds" multiple placeholder="请选择角色" style="width: 100%">
            <el-option v-for="role in roleOptions" :key="role.id" :label="role.name" :value="role.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" placeholder="选填" />
        </el-form-item>
        <el-form-item label="手机号" prop="phone">
          <el-input v-model="form.phone" placeholder="选填" />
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

    <!-- 分配角色 -->
    <el-dialog v-model="roleDialogVisible" title="分配角色" width="460px">
      <el-form label-width="80px">
        <el-form-item label="用户">
          <span>{{ currentRow?.username }}</span>
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="roleForm.roleIds" multiple placeholder="请选择角色" style="width: 100%">
            <el-option v-for="role in roleOptions" :key="role.id" :label="role.name" :value="role.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="roleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleAssignRoles">确定</el-button>
      </template>
    </el-dialog>

    <!-- 重置密码 -->
    <el-dialog v-model="passwordDialogVisible" title="重置密码" width="420px">
      <el-form ref="passwordFormRef" :model="passwordForm" :rules="passwordRules" label-width="80px">
        <el-form-item label="账号">
          <span>{{ currentRow?.username }}</span>
        </el-form-item>
        <el-form-item label="新密码" prop="password">
          <el-input v-model="passwordForm.password" type="password" show-password placeholder="至少 6 位" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleResetPassword">确定</el-button>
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
  assignUserRoles,
  createUser,
  deleteUser,
  listUsers,
  resetUserPassword,
  updateUser
} from '@/api/user';
import { listAllRoles } from '@/api/role';
import type { RoleItem, UserItem } from '@/api/types';
import { useUserStore } from '@/store/user';
import { formatDateTime } from '@/utils/format';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';

defineOptions({ name: 'SystemUserPage' });

const userStore = useUserStore();

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-user', [
  { key: 'id', label: 'ID', prop: 'id', width: 70 },
  { key: 'username', label: '账号', prop: 'username', minWidth: 120 },
  { key: 'nickname', label: '昵称', prop: 'nickname', minWidth: 120 },
  { key: 'roles', label: '角色', minWidth: 160 },
  { key: 'email', label: '邮箱', prop: 'email', minWidth: 180, showOverflowTooltip: true },
  { key: 'status', label: '状态', width: 90 },
  { key: 'lastLoginAt', label: '最近登录', width: 170 },
  { key: 'actions', label: '操作', width: 300, fixed: 'right' }
]);

const loading = ref(false);
const list = ref<UserItem[]>([]);
const total = ref(0);
const roleOptions = ref<RoleItem[]>([]);

const query = reactive({
  page: 1,
  pageSize: 10,
  keyword: '',
  status: undefined as number | undefined
});

const dialogVisible = ref(false);
const dialogTitle = ref('新增用户');
const submitting = ref(false);
const editingId = ref<number | null>(null);
const formRef = ref<FormInstance>();

const form = reactive({
  username: '',
  password: '',
  nickname: '',
  email: '',
  phone: '',
  status: 1,
  remark: '',
  roleIds: [] as number[]
});

const formRules: FormRules = {
  username: [
    { required: true, message: '请输入账号', trigger: 'blur' },
    { min: 2, max: 32, message: '账号长度为 2-32 位', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 64, message: '密码长度为 6-64 位', trigger: 'blur' }
  ],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }]
};

const currentRow = ref<UserItem | null>(null);
const roleDialogVisible = ref(false);
const roleForm = reactive({ roleIds: [] as number[] });

const passwordDialogVisible = ref(false);
const passwordFormRef = ref<FormInstance>();
const passwordForm = reactive({ password: '' });
const passwordRules: FormRules = {
  password: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 64, message: '密码长度为 6-64 位', trigger: 'blur' }
  ]
};

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await listUsers({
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

async function loadRoles(): Promise<void> {
  roleOptions.value = await listAllRoles();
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
  Object.assign(form, {
    username: '',
    password: '',
    nickname: '',
    email: '',
    phone: '',
    status: 1,
    remark: '',
    roleIds: []
  });
}

function openCreate(): void {
  editingId.value = null;
  dialogTitle.value = '新增用户';
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: UserItem): void {
  editingId.value = row.id;
  dialogTitle.value = `编辑用户 - ${row.username}`;
  Object.assign(form, {
    username: row.username,
    password: '',
    nickname: row.nickname,
    email: row.email,
    phone: row.phone,
    status: row.status,
    remark: row.remark,
    roleIds: row.roles?.map((role) => role.id) ?? []
  });
  dialogVisible.value = true;
}

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    if (editingId.value) {
      await updateUser(editingId.value, {
        username: form.username,
        nickname: form.nickname,
        email: form.email,
        phone: form.phone,
        status: form.status,
        remark: form.remark,
        roleIds: form.roleIds
      });
      ElMessage.success('修改成功');
    } else {
      await createUser({
        username: form.username,
        password: form.password,
        nickname: form.nickname,
        email: form.email,
        phone: form.phone,
        status: form.status,
        remark: form.remark,
        roleIds: form.roleIds
      });
      ElMessage.success('新增成功');
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

async function handleStatusChange(row: UserItem): Promise<void> {
  try {
    await updateUser(row.id, { status: row.status });
    ElMessage.success(row.status === 1 ? '已启用' : '已禁用');
  } catch {
    row.status = row.status === 1 ? 0 : 1;
  }
}

function openAssignRoles(row: UserItem): void {
  currentRow.value = row;
  roleForm.roleIds = row.roles?.map((role) => role.id) ?? [];
  roleDialogVisible.value = true;
}

async function handleAssignRoles(): Promise<void> {
  if (!currentRow.value) return;
  submitting.value = true;
  try {
    await assignUserRoles(currentRow.value.id, roleForm.roleIds);
    ElMessage.success('角色分配成功');
    roleDialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

function openResetPassword(row: UserItem): void {
  currentRow.value = row;
  passwordForm.password = '';
  passwordDialogVisible.value = true;
}

async function handleResetPassword(): Promise<void> {
  if (!passwordFormRef.value || !currentRow.value) return;
  const valid = await passwordFormRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    await resetUserPassword(currentRow.value.id, passwordForm.password);
    ElMessage.success('密码已重置，该用户需要重新登录');
    passwordDialogVisible.value = false;
  } finally {
    submitting.value = false;
  }
}

async function handleDelete(row: UserItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定删除用户「${row.username}」吗？`, '提示', { type: 'warning' });
  } catch {
    return;
  }
  await deleteUser(row.id);
  ElMessage.success('删除成功');
  await loadData();
}

onMounted(async () => {
  await Promise.all([loadData(), loadRoles()]);
});
</script>

<style scoped lang="scss">
.role-tag {
  margin-right: 6px;
}
</style>
