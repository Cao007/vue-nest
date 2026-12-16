<template>
  <div class="page-card">
    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button v-perms="'system:menu:create'" type="primary" :icon="Plus" @click="openCreate()">
          新增菜单
        </el-button>
      </div>
      <div class="table-toolbar__right">
        <TableColumnSetting :columns="columns" @toggle="setVisible" @move="move" @reset="reset" />
        <el-tooltip content="刷新">
          <el-button :icon="Refresh" circle @click="loadData" />
        </el-tooltip>
      </div>
    </div>

    <DataTable
      v-loading="loading"
      :columns="visibleColumns"
      :data="menuTree"
      row-key="id"
      :tree-props="{ children: 'children' }"
      default-expand-all
      border
    >
      <template #icon="{ row }">
        <el-icon v-if="row.icon" :size="16">
          <component :is="row.icon" />
        </el-icon>
        <span v-else class="text-muted">-</span>
      </template>
      <template #type="{ row }">
        <el-tag :type="typeTagMap[row.type as MenuType]" size="small">{{
          typeLabel(row.type as MenuType)
        }}</el-tag>
      </template>
      <template #visible="{ row }">
        <el-tag :type="row.visible === 1 ? 'primary' : 'info'" size="small">
          {{ row.visible === 1 ? '显示' : '隐藏' }}
        </el-tag>
      </template>
      <template #status="{ row }">
        <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
          {{ row.status === 1 ? '启用' : '禁用' }}
        </el-tag>
      </template>
      <template #actions="{ row }">
        <el-button
          v-perms="'system:menu:create'"
          link
          type="primary"
          :disabled="row.type === 'button'"
          @click="openCreate(row as MenuItem)"
        >
          新增子级
        </el-button>
        <el-button v-perms="'system:menu:update'" link type="primary" @click="openEdit(row as MenuItem)">
          编辑
        </el-button>
        <el-button v-perms="'system:menu:delete'" link type="danger" @click="handleDelete(row as MenuItem)">
          删除
        </el-button>
      </template>
    </DataTable>

    <!-- 新增 / 编辑 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="620px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-form-item label="上级菜单">
          <el-tree-select
            v-model="form.parentId"
            :data="parentTree"
            node-key="id"
            :props="{ label: 'name', children: 'children' }"
            check-strictly
            clearable
            default-expand-all
            placeholder="不选择则为顶级菜单"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" placeholder="菜单名称" />
        </el-form-item>
        <el-form-item label="类型" prop="type">
          <el-radio-group v-model="form.type">
            <el-radio value="dir">目录</el-radio>
            <el-radio value="menu">页面</el-radio>
            <el-radio value="button">按钮</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.type !== 'button'" label="路由地址" prop="path">
          <el-input v-model="form.path" placeholder="如：/system/user" />
        </el-form-item>
        <el-form-item v-if="form.type === 'menu'" label="组件路径">
          <el-input v-model="form.component" placeholder="如：system/user/index" />
        </el-form-item>
        <el-form-item v-if="form.type !== 'button'" label="图标">
          <el-input v-model="form.icon" placeholder="如：User" />
        </el-form-item>
        <el-form-item v-if="form.type === 'button'" label="权限标识">
          <el-input v-model="form.permission" placeholder="如：system:user:create" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="9999" controls-position="right" />
        </el-form-item>
        <el-form-item label="显示">
          <el-radio-group v-model="form.visible">
            <el-radio :value="1">显示</el-radio>
            <el-radio :value="0">隐藏</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="缓存">
          <el-radio-group v-model="form.keepAlive">
            <el-radio :value="1">缓存</el-radio>
            <el-radio :value="0">不缓存</el-radio>
          </el-radio-group>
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
  </div>
</template>

<script setup lang="ts">
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { createMenu, deleteMenu, getMenuTree, updateMenu } from '@/api/menu';
import type { MenuItem, MenuType } from '@/api/types';
import { Plus, Refresh } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';

defineOptions({ name: 'SystemMenuPage' });

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const typeTagMap: Record<MenuType, TagType> = { dir: 'warning', menu: 'primary', button: 'info' };
const typeLabelMap: Record<MenuType, string> = { dir: '目录', menu: '页面', button: '按钮' };

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-menu', [
  { key: 'name', label: '名称', prop: 'name', minWidth: 200 },
  { key: 'icon', label: '图标', width: 80, align: 'center' },
  { key: 'type', label: '类型', width: 90, align: 'center' },
  { key: 'path', label: '路由地址', prop: 'path', minWidth: 150, showOverflowTooltip: true },
  { key: 'component', label: '组件路径', prop: 'component', minWidth: 180, showOverflowTooltip: true },
  { key: 'permission', label: '权限标识', prop: 'permission', minWidth: 180, showOverflowTooltip: true },
  { key: 'sort', label: '排序', prop: 'sort', width: 80, align: 'center' },
  { key: 'visible', label: '显示', width: 90, align: 'center' },
  { key: 'status', label: '状态', width: 90, align: 'center' },
  { key: 'actions', label: '操作', width: 230, fixed: 'right' }
]);

const loading = ref(false);
const menuTree = ref<MenuItem[]>([]);

const dialogVisible = ref(false);
const dialogTitle = ref('新增菜单');
const submitting = ref(false);
const editingId = ref<number | null>(null);
const formRef = ref<FormInstance>();

const form = reactive({
  parentId: undefined as number | undefined,
  name: '',
  type: 'menu' as MenuType,
  path: '',
  component: '',
  icon: '',
  permission: '',
  sort: 0,
  visible: 1,
  keepAlive: 0,
  status: 1,
  remark: ''
});

const formRules = computed<FormRules>(() => ({
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择类型', trigger: 'change' }],
  path: form.type === 'button' ? [] : [{ required: true, message: '请输入路由地址', trigger: 'blur' }]
}));

/** 按钮节点不能作为父级 */
function filterParentNodes(nodes: MenuItem[]): MenuItem[] {
  return nodes
    .filter((node) => node.type !== 'button')
    .map((node) => ({
      ...node,
      children: node.children?.length ? filterParentNodes(node.children) : undefined
    }));
}

const parentTree = computed<MenuItem[]>(() => filterParentNodes(menuTree.value));

function typeLabel(type: MenuType): string {
  return typeLabelMap[type] ?? type;
}

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    menuTree.value = await getMenuTree();
  } finally {
    loading.value = false;
  }
}

function resetForm(): void {
  Object.assign(form, {
    parentId: undefined,
    name: '',
    type: 'menu',
    path: '',
    component: '',
    icon: '',
    permission: '',
    sort: 0,
    visible: 1,
    keepAlive: 0,
    status: 1,
    remark: ''
  });
}

function openCreate(parent?: MenuItem): void {
  editingId.value = null;
  resetForm();
  if (parent) {
    form.parentId = parent.id;
    form.type = parent.type === 'menu' ? 'button' : 'menu';
  }
  dialogTitle.value = parent ? `新增子级 - ${parent.name}` : '新增菜单';
  dialogVisible.value = true;
}

function openEdit(row: MenuItem): void {
  editingId.value = row.id;
  dialogTitle.value = `编辑菜单 - ${row.name}`;
  Object.assign(form, {
    parentId: row.parentId ? row.parentId : undefined,
    name: row.name,
    type: row.type,
    path: row.path,
    component: row.component,
    icon: row.icon,
    permission: row.permission,
    sort: row.sort,
    visible: row.visible,
    keepAlive: row.keepAlive,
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
      parentId: form.parentId ?? 0,
      name: form.name,
      type: form.type,
      path: form.path,
      component: form.component,
      icon: form.icon,
      permission: form.permission,
      sort: form.sort,
      visible: form.visible,
      keepAlive: form.keepAlive,
      status: form.status,
      remark: form.remark
    };
    if (editingId.value) {
      await updateMenu(editingId.value, payload);
      ElMessage.success('修改成功');
    } else {
      await createMenu(payload);
      ElMessage.success('新增成功');
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

async function handleDelete(row: MenuItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定删除菜单「${row.name}」吗？`, '提示', { type: 'warning' });
  } catch {
    return;
  }
  await deleteMenu(row.id);
  ElMessage.success('删除成功');
  await loadData();
}

onMounted(loadData);
</script>
