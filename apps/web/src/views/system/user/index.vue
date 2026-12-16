<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item :label="t('common.keyword')">
        <el-input
          v-model="query.keyword"
          :placeholder="t('system.user.keywordPlaceholder')"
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
        <el-button v-perms="'system:user:create'" type="primary" :icon="Plus" @click="openCreate">
          {{ t('system.user.create') }}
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
      <template #roles="{ row }">
        <el-tag v-for="role in row.roles" :key="role.id" size="small" class="role-tag">
          {{ role.name }}
        </el-tag>
        <span v-if="!row.roles?.length" class="text-muted">{{ t('system.user.unassigned') }}</span>
      </template>
      <template #status="{ row }">
        <!-- el-table 会用空 row 预渲染列插槽，此处跳过，避免开关拿到 undefined 报错 -->
        <!-- 内置 admin 账号不允许通过行内开关禁用 -->
        <el-switch
          v-if="row?.status !== undefined"
          v-model="row.status"
          :active-value="1"
          :inactive-value="0"
          :disabled="isProtectedUser(row as UserItem)"
          @change="handleStatusChange(row as UserItem)"
        />
      </template>
      <template #lastLoginAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row.lastLoginAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button v-perms="'system:user:update'" link type="primary" @click="openEdit(row as UserItem)">
          {{ t('common.edit') }}
        </el-button>
        <el-button
          v-perms="'system:user:assign-role'"
          link
          type="primary"
          @click="openAssignRoles(row as UserItem)"
        >
          {{ t('system.user.assignRoles') }}
        </el-button>
        <el-button
          v-perms="'system:user:reset-password'"
          link
          type="warning"
          @click="openResetPassword(row as UserItem)"
        >
          {{ t('system.user.resetPassword') }}
        </el-button>
        <!-- 禁止删除内置 admin 与当前登录账号自身 -->
        <el-button
          v-perms="'system:user:delete'"
          link
          type="danger"
          :disabled="isProtectedUser(row as UserItem) || deletingIds.has(row.id)"
          :loading="deletingIds.has(row.id)"
          @click="handleDelete(row as UserItem)"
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
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item :label="t('system.user.username')" prop="username">
          <el-input
            v-model="form.username"
            :placeholder="t('system.user.usernamePlaceholder')"
            :disabled="!!editingId"
          />
        </el-form-item>
        <el-form-item v-if="!editingId" :label="t('system.user.password')" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            :placeholder="t('system.user.passwordPlaceholder')"
          />
        </el-form-item>
        <el-form-item :label="t('system.user.nickname')" prop="nickname">
          <el-input v-model="form.nickname" :placeholder="t('system.user.nicknamePlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('profile.email')" prop="email">
          <el-input v-model="form.email" :placeholder="t('common.optional')" />
        </el-form-item>
        <el-form-item :label="t('profile.phone')" prop="phone">
          <el-input v-model="form.phone" :placeholder="t('common.optional')" />
        </el-form-item>
        <el-form-item :label="t('common.status')">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">{{ t('common.enabled') }}</el-radio>
            <el-radio :value="0" :disabled="editingProtected">{{ t('common.disabled') }}</el-radio>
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

    <!-- 分配角色 -->
    <el-dialog v-model="roleDialogVisible" :title="t('system.user.assignTitle')" width="460px">
      <el-form label-width="90px">
        <el-form-item :label="t('system.user.user')">
          <span>{{ currentRow?.username }}</span>
        </el-form-item>
        <el-form-item :label="t('system.user.roles')">
          <el-select
            v-model="roleForm.roleIds"
            multiple
            :placeholder="t('system.user.rolesPlaceholder')"
            style="width: 100%"
          >
            <el-option v-for="role in roleOptions" :key="role.id" :label="role.name" :value="role.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="roleDialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="submitting" @click="handleAssignRoles">
          {{ t('common.confirm') }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 重置密码 -->
    <el-dialog v-model="passwordDialogVisible" :title="t('system.user.resetTitle')" width="420px">
      <el-form ref="passwordFormRef" :model="passwordForm" :rules="passwordRules" label-width="100px">
        <el-form-item :label="t('system.user.username')">
          <span>{{ currentRow?.username }}</span>
        </el-form-item>
        <el-form-item :label="t('system.user.newPassword')" prop="password">
          <el-input
            v-model="passwordForm.password"
            type="password"
            show-password
            :placeholder="t('system.user.passwordPlaceholder')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordDialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="submitting" @click="handleResetPassword">
          {{ t('common.confirm') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
// 用户管理：用户增删改查、行内启停、分配角色与重置密码；内置 admin 与当前登录账号受保护不可禁用/删除。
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
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'SystemUserPage' });

const { t } = useI18n();
const userStore = useUserStore();

// 列配置：表名 'system-user' 同时作为本地持久化 key；labelKey 交给 DataTable 做多语言解析
const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-user', [
  { key: 'id', label: 'ID', prop: 'id', width: 70 },
  { key: 'username', labelKey: 'system.user.columns.username', prop: 'username', minWidth: 120 },
  { key: 'nickname', labelKey: 'system.user.columns.nickname', prop: 'nickname', minWidth: 120 },
  { key: 'roles', labelKey: 'system.user.columns.roles', minWidth: 160 },
  {
    key: 'email',
    labelKey: 'system.user.columns.email',
    prop: 'email',
    minWidth: 180,
    showOverflowTooltip: true
  },
  { key: 'status', labelKey: 'system.user.columns.status', width: 90 },
  { key: 'lastLoginAt', labelKey: 'system.user.columns.lastLoginAt', width: 170 },
  // 操作列固定在右侧；360px 为英文文案（Edit / Assign Roles / Reset Password / Delete）预留单行宽度
  { key: 'actions', labelKey: 'system.user.columns.actions', width: 360, fixed: 'right' }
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
  remark: ''
});

const dialogTitle = computed(() =>
  editingId.value ? t('system.user.editTitle', { name: form.username }) : t('system.user.createTitle')
);

// 表单校验规则依赖 t()，用 computed 保证语言切换后提示实时更新
const formRules = computed<FormRules>(() => ({
  username: [
    { required: true, message: t('system.user.usernameRequired'), trigger: 'blur' },
    { min: 2, max: 32, message: t('system.user.usernameLength'), trigger: 'blur' }
  ],
  password: [
    { required: true, message: t('system.user.passwordRequired'), trigger: 'blur' },
    { min: 6, max: 64, message: t('system.user.passwordLength'), trigger: 'blur' }
  ],
  email: [{ type: 'email', message: t('system.user.emailInvalid'), trigger: 'blur' }]
}));

const currentRow = ref<UserItem | null>(null);
const roleDialogVisible = ref(false);
const roleForm = reactive({ roleIds: [] as number[] });

const passwordDialogVisible = ref(false);
const passwordFormRef = ref<FormInstance>();
const passwordForm = reactive({ password: '' });
const passwordRules = computed<FormRules>(() => ({
  password: [
    { required: true, message: t('system.user.newPasswordRequired'), trigger: 'blur' },
    { min: 6, max: 64, message: t('system.user.passwordLength'), trigger: 'blur' }
  ]
}));

const deletingIds = reactive(new Set<number>());
let listRequestId = 0;
let rolesRequestId = 0;

function isProtectedUser(row: Pick<UserItem, 'id' | 'username'>): boolean {
  const currentUser = userStore.profile?.user;
  return row.username === 'admin' || row.id === currentUser?.id || row.username === currentUser?.username;
}

const editingProtected = computed(() => {
  const id = editingId.value;
  return id !== null && isProtectedUser({ id, username: form.username });
});

async function loadData(): Promise<void> {
  const requestId = ++listRequestId;
  loading.value = true;
  try {
    const data = await listUsers({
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

async function loadRoles(): Promise<void> {
  const requestId = ++rolesRequestId;
  const roles = await listAllRoles();
  if (requestId === rolesRequestId) roleOptions.value = roles;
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
    remark: ''
  });
}

function openCreate(): void {
  editingId.value = null;
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: UserItem): void {
  editingId.value = row.id;
  Object.assign(form, {
    username: row.username,
    password: '',
    nickname: row.nickname,
    email: row.email,
    phone: row.phone,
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
    // 编辑分支不提交 password：密码字段仅在新增时展示，修改密码统一走“重置密码”入口
    if (editingId.value) {
      await updateUser(editingId.value, {
        username: form.username,
        nickname: form.nickname,
        email: form.email,
        phone: form.phone,
        status: form.status,
        remark: form.remark
      });
      ElMessage.success(t('common.updateSuccess'));
    } else {
      await createUser({
        username: form.username,
        password: form.password,
        nickname: form.nickname,
        email: form.email,
        phone: form.phone,
        status: form.status,
        remark: form.remark
      });
      ElMessage.success(t('common.createSuccess'));
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

/** 行内开关变更后立即保存；接口失败时把本地状态翻转回去，避免界面与后端不一致 */
async function handleStatusChange(row: UserItem): Promise<void> {
  if (isProtectedUser(row) && row.status === 0) {
    row.status = 1;
    return;
  }
  try {
    await updateUser(row.id, { status: row.status });
    ElMessage.success(row.status === 1 ? t('common.statusEnabled') : t('common.statusDisabled'));
  } catch {
    row.status = row.status === 1 ? 0 : 1;
  }
}

// 分配角色弹窗：记录目标用户并回填其当前已有角色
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
    ElMessage.success(t('system.user.roleAssigned'));
    roleDialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

// 重置密码弹窗：复用 currentRow 记录目标用户，每次打开清空上次输入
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
    ElMessage.success(t('system.user.passwordReset'));
    passwordDialogVisible.value = false;
  } finally {
    submitting.value = false;
  }
}

/** 删除用户前二次确认；内置 admin 与当前账号的删除按钮已在模板中禁用 */
async function handleDelete(row: UserItem): Promise<void> {
  if (isProtectedUser(row) || deletingIds.has(row.id)) return;
  deletingIds.add(row.id);
  try {
    try {
      await ElMessageBox.confirm(t('system.user.deleteConfirm', { name: row.username }), t('common.tip'), {
        type: 'warning',
        confirmButtonText: t('common.confirm'),
        cancelButtonText: t('common.cancel')
      });
    } catch {
      return;
    }
    await deleteUser(row.id);
    ElMessage.success(t('common.deleteSuccess'));
    await loadData();
  } finally {
    deletingIds.delete(row.id);
  }
}

onMounted(async () => {
  // 用户列表与角色下拉互不依赖，并行加载
  await Promise.all([loadData(), loadRoles()]);
});
</script>

<style scoped lang="scss">
.role-tag {
  margin-right: 6px;
}
</style>
