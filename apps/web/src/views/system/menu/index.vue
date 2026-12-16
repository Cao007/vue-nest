<template>
  <div class="page-card">
    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button v-perms="'system:menu:create'" type="primary" :icon="Plus" @click="openCreate()">
          {{ t('system.menu.create') }}
        </el-button>
      </div>
      <div class="table-toolbar__right">
        <TableColumnSetting :columns="columns" @toggle="setVisible" @move="move" @reset="reset" />
        <el-tooltip :content="t('common.refresh')">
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
          {{ row.visible === 1 ? t('system.menu.show') : t('system.menu.hide') }}
        </el-tag>
      </template>
      <template #status="{ row }">
        <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
          {{ row.status === 1 ? t('common.enabled') : t('common.disabled') }}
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
          {{ t('system.menu.createChild') }}
        </el-button>
        <el-button v-perms="'system:menu:update'" link type="primary" @click="openEdit(row as MenuItem)">
          {{ t('common.edit') }}
        </el-button>
        <el-button
          v-perms="'system:menu:delete'"
          link
          type="danger"
          :disabled="deletingIds.has(row.id)"
          :loading="deletingIds.has(row.id)"
          @click="handleDelete(row as MenuItem)"
        >
          {{ t('common.delete') }}
        </el-button>
      </template>
    </DataTable>

    <!-- 新增 / 编辑 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="640px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="130px">
        <el-form-item :label="t('system.menu.parent')">
          <el-tree-select
            v-model="form.parentId"
            :data="parentTree"
            node-key="id"
            :props="{ label: 'name', children: 'children' }"
            check-strictly
            clearable
            default-expand-all
            :placeholder="t('system.menu.parentPlaceholder')"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="t('system.menu.name')" prop="name">
          <el-input v-model="form.name" :placeholder="t('system.menu.namePlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('system.menu.type')" prop="type">
          <el-radio-group v-model="form.type" @change="handleTypeChange">
            <el-radio value="dir">{{ t('system.menu.typeDir') }}</el-radio>
            <el-radio value="menu">{{ t('system.menu.typeMenu') }}</el-radio>
            <el-radio value="button">{{ t('system.menu.typeButton') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.type !== 'button'" :label="t('system.menu.path')" prop="path">
          <el-input v-model="form.path" :placeholder="t('system.menu.pathPlaceholder')" />
        </el-form-item>
        <el-form-item v-if="form.type === 'menu'" :label="t('system.menu.component')">
          <el-input v-model="form.component" :placeholder="t('system.menu.componentPlaceholder')" />
        </el-form-item>
        <el-form-item v-if="form.type !== 'button'" :label="t('system.menu.icon')">
          <el-input v-model="form.icon" :placeholder="t('system.menu.iconPlaceholder')" />
        </el-form-item>
        <el-form-item v-if="form.type !== 'dir'" :label="t('system.menu.permission')" prop="permission">
          <el-input v-model="form.permission" :placeholder="t('system.menu.permissionPlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('common.sort')">
          <el-input-number v-model="form.sort" :min="0" :max="9999" controls-position="right" />
        </el-form-item>
        <el-form-item :label="t('system.menu.visible')">
          <el-radio-group v-model="form.visible">
            <el-radio :value="1">{{ t('system.menu.show') }}</el-radio>
            <el-radio :value="0">{{ t('system.menu.hide') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="t('system.menu.cache')">
          <el-radio-group v-model="form.keepAlive">
            <el-radio :value="1">{{ t('system.menu.cacheOn') }}</el-radio>
            <el-radio :value="0">{{ t('system.menu.cacheOff') }}</el-radio>
          </el-radio-group>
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
  </div>
</template>

<script setup lang="ts">
// 菜单管理：以树表格维护目录/菜单/按钮三级节点；菜单的 path、component、permission 决定前端动态路由与按钮权限。
import DataTable from '@/components/DataTable.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { createMenu, deleteMenu, getMenuTree, updateMenu } from '@/api/menu';
import type { MenuItem, MenuType } from '@/api/types';
import { Plus, Refresh } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'SystemMenuPage' });

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const { t } = useI18n();

const typeTagMap: Record<MenuType, TagType> = { dir: 'warning', menu: 'primary', button: 'info' };

// 'system-menu' 为列显示/顺序的本地持久化 key，列标题通过 labelKey 交给 DataTable 做多语言解析
const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('system-menu', [
  { key: 'name', labelKey: 'system.menu.columns.name', prop: 'name', minWidth: 200 },
  { key: 'icon', labelKey: 'system.menu.columns.icon', width: 80, align: 'center' },
  { key: 'type', labelKey: 'system.menu.columns.type', width: 100, align: 'center' },
  {
    key: 'path',
    labelKey: 'system.menu.columns.path',
    prop: 'path',
    minWidth: 150,
    showOverflowTooltip: true
  },
  {
    key: 'component',
    labelKey: 'system.menu.columns.component',
    prop: 'component',
    minWidth: 180,
    showOverflowTooltip: true
  },
  {
    key: 'permission',
    labelKey: 'system.menu.columns.permission',
    prop: 'permission',
    minWidth: 180,
    showOverflowTooltip: true
  },
  { key: 'sort', labelKey: 'system.menu.columns.sort', prop: 'sort', width: 80, align: 'center' },
  { key: 'visible', labelKey: 'system.menu.columns.visible', width: 90, align: 'center' },
  { key: 'status', labelKey: 'system.menu.columns.status', width: 90, align: 'center' },
  { key: 'actions', labelKey: 'system.menu.columns.actions', width: 230, fixed: 'right' }
]);

const loading = ref(false);
const menuTree = ref<MenuItem[]>([]);
const deletingIds = reactive(new Set<number>());
let listRequestId = 0;

const dialogVisible = ref(false);
const submitting = ref(false);
const editingId = ref<number | null>(null);
const parentName = ref('');
const formRef = ref<FormInstance>();

const form = reactive({
  parentId: undefined as number | undefined,
  name: '',
  type: 'menu' as MenuType,
  path: '',
  component: '',
  redirect: '',
  icon: '',
  permission: '',
  sort: 0,
  visible: 1,
  keepAlive: 0,
  status: 1,
  remark: ''
});

const dialogTitle = computed(() => {
  if (editingId.value) return t('system.menu.editTitle', { name: form.name });
  if (parentName.value) return t('system.menu.createChildTitle', { name: parentName.value });
  return t('system.menu.createTitle');
});

// 校验规则依赖 t()，使用 computed 保证切换语言后提示同步更新；按钮类型无路由路径，跳过 path 必填
const formRules = computed<FormRules>(() => ({
  name: [{ required: true, message: t('system.menu.nameRequired'), trigger: 'blur' }],
  type: [{ required: true, message: t('system.menu.typeRequired'), trigger: 'change' }],
  path:
    form.type === 'button'
      ? []
      : [{ required: true, message: t('system.menu.pathRequired'), trigger: 'blur' }],
  permission:
    form.type === 'button'
      ? [{ required: true, message: t('system.menu.permissionPlaceholder'), trigger: 'blur' }]
      : []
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

// 父级选择器专用树：已剔除所有层级的按钮节点
const parentTree = computed<MenuItem[]>(() => filterParentNodes(menuTree.value));

function typeLabel(type: MenuType): string {
  const map: Record<MenuType, string> = {
    dir: t('system.menu.typeDir'),
    menu: t('system.menu.typeMenu'),
    button: t('system.menu.typeButton')
  };
  return map[type] ?? type;
}

// 菜单树由后端按父子关系整体组装返回，前端不做分页与本地过滤
async function loadData(): Promise<void> {
  const requestId = ++listRequestId;
  loading.value = true;
  try {
    const tree = await getMenuTree();
    if (requestId === listRequestId) menuTree.value = tree;
  } finally {
    if (requestId === listRequestId) loading.value = false;
  }
}

function resetForm(): void {
  Object.assign(form, {
    parentId: undefined,
    name: '',
    type: 'menu',
    path: '',
    component: '',
    redirect: '',
    icon: '',
    permission: '',
    sort: 0,
    visible: 1,
    keepAlive: 0,
    status: 1,
    remark: ''
  });
}

/**
 * 打开新增弹窗：不传 parent 为新增顶层菜单；从行内“新增子级”进入时回填父级，
 * 并按父级类型推断子节点默认类型（菜单下挂按钮权限，目录下默认可继续建菜单）。
 */
function openCreate(parent?: MenuItem): void {
  editingId.value = null;
  parentName.value = parent?.name ?? '';
  resetForm();
  if (parent) {
    form.parentId = parent.id;
    form.type = parent.type === 'menu' ? 'button' : 'menu';
  }
  dialogVisible.value = true;
}

function openEdit(row: MenuItem): void {
  editingId.value = row.id;
  // 清空 parentName，避免弹窗标题误显示为“新增子级”
  parentName.value = '';
  Object.assign(form, {
    parentId: row.parentId ? row.parentId : undefined,
    name: row.name,
    type: row.type,
    path: row.path,
    component: row.component,
    redirect: row.redirect,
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

function handleTypeChange(): void {
  if (form.type === 'button') {
    form.path = '';
    form.component = '';
    form.redirect = '';
  } else {
    // 从按钮切到目录/页面时不保留按钮权限码，由用户在新类型下显式填写
    form.permission = '';
    if (form.type === 'dir') form.component = '';
    if (form.type === 'menu') form.redirect = '';
  }
}

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    const payload = {
      // 顶层节点的 parentId 约定传 0
      parentId: form.parentId ?? 0,
      name: form.name,
      type: form.type,
      path: form.path,
      component: form.component,
      redirect: form.redirect,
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
      ElMessage.success(t('common.updateSuccess'));
    } else {
      await createMenu(payload);
      ElMessage.success(t('common.createSuccess'));
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

/** 删除菜单节点前二次确认；菜单变更会影响动态路由与按钮权限，成功后重新拉取整棵树 */
async function handleDelete(row: MenuItem): Promise<void> {
  if (deletingIds.has(row.id)) return;
  deletingIds.add(row.id);
  try {
    try {
      await ElMessageBox.confirm(t('system.menu.deleteConfirm', { name: row.name }), t('common.tip'), {
        type: 'warning',
        confirmButtonText: t('common.confirm'),
        cancelButtonText: t('common.cancel')
      });
    } catch {
      return;
    }
    await deleteMenu(row.id);
    ElMessage.success(t('common.deleteSuccess'));
    await loadData();
  } finally {
    deletingIds.delete(row.id);
  }
}

onMounted(loadData);
</script>
