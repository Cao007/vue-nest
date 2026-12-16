# 前端页面开发

本篇面向新同学：先说明**文件写在哪、怎么复制模板把一个页面跑起来**，再看请求、路由、组件与 i18n 等机制细节。后端接口与菜单权限配置见 [后端模块开发](./index.md)，通用组件 API 见 [前端组件](../components/index.md)。

## 三个默认约定

- **请求**：统一用 `@/api/request` 导出的 `request<T>()`，返回业务 `data`（已剥离 `{ code, message, data }`）；失败由拦截器统一弹错，业务层只处理成功分支。
- **权限与文案**：按钮用 `v-perms="'模块:资源:动作'"`；文案统一走 `vue-i18n`，`zh-CN.ts` 与 `en-US.ts` 必须同步补充。
- **列表与样式**：列表页统一 `DataTable + useTableColumns + TableColumnSetting + Pagination`；样式写 `<style scoped lang="scss">`，断点用 `$breakpoint-sm/md/lg`，颜色与圆角用 CSS 变量。

## 新增一个页面

以「公告管理」为例，前端只需 3 处改动：接口封装、页面组件、文案；路由由后端菜单配置自动生成，**不要手写路由表**。

### 1. 文件放哪里

```text
apps/web/src/
├── api/notice.ts                    # 接口封装与前端类型
├── views/business/notice/index.vue  # 页面组件
└── locales/zh-CN.ts / en-US.ts      # 中英文文案
```

| 要改的东西 | 位置                                                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 页面组件   | `apps/web/src/views/<模块>/<页面>/index.vue`                                                                                 |
| 路由与菜单 | 后端菜单的 `path` / `component` 驱动，`component` 填 `business/notice/index`；见 [配置菜单与权限](./index.md#配置菜单与权限) |
| 接口封装   | `apps/web/src/api/<name>.ts`，返回值用 `request<T>()` 声明                                                                   |
| 跨端类型   | `PageQuery`、`PageResult` 等从 `@admin/shared` 或 `@/api/types` 获取                                                         |
| 页面文案   | `apps/web/src/locales/zh-CN.ts` 与 `en-US.ts`；内置菜单翻译在 `locales/menu.ts` 维护 `path → key`                            |
| 通用组件   | 优先复用 `apps/web/src/components/`，说明见 [前端组件](../components/index.md)                                               |
| 样式变量   | 编译期断点等放 `styles/variables.scss`，运行时可换肤变量放 `styles/index.scss` 的 `:root`                                    |

### 2. 接口封装：`api/notice.ts`

```ts
import type { PageParams, PageResult } from './types';
import { request } from './request';

export interface NoticeItem {
  id: number;
  title: string;
  content: string;
  status: number;
  createdAt: string;
  updatedAt: string;
}

export interface NoticeQuery extends PageParams {
  keyword?: string;
}

export interface NoticePayload {
  title: string;
  content?: string;
  status: number;
}

export const listNotices = (params: NoticeQuery) =>
  request<PageResult<NoticeItem>>({ url: '/business/notices', method: 'get', params });

export const createNotice = (data: NoticePayload) =>
  request<NoticeItem>({ url: '/business/notices', method: 'post', data });

export const updateNotice = (id: number, data: NoticePayload) =>
  request<NoticeItem>({ url: `/business/notices/${id}`, method: 'put', data });

export const deleteNotice = (id: number) =>
  request<{ success: boolean }>({ url: `/business/notices/${id}`, method: 'delete' });
```

### 3. 页面模板：`views/business/notice/index.vue`

包含查询、工具栏、表格、分页与新增 / 编辑弹窗，可直接复制后改字段：

```vue
<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>
      <el-form-item :label="t('common.keyword')">
        <el-input
          v-model="query.keyword"
          :placeholder="t('business.notice.keywordPlaceholder')"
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
        <el-button v-perms="'business:notice:create'" type="primary" :icon="Plus" @click="openCreate">
          {{ t('business.notice.create') }}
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
        <DictTag v-if="row?.status !== undefined" code="notice_status" :value="row.status" />
      </template>
      <template #createdAt="{ row }">
        <span class="text-muted">{{ formatDateTime(row?.createdAt) }}</span>
      </template>
      <template #actions="{ row }">
        <el-button
          v-perms="'business:notice:update'"
          link
          type="primary"
          @click="openEdit(row as NoticeItem)"
        >
          {{ t('common.edit') }}
        </el-button>
        <el-button
          v-perms="'business:notice:delete'"
          link
          type="danger"
          @click="handleDelete(row as NoticeItem)"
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

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item :label="t('business.notice.title')" prop="title">
          <el-input v-model="form.title" :placeholder="t('business.notice.titlePlaceholder')" />
        </el-form-item>
        <el-form-item :label="t('business.notice.content')" prop="content">
          <el-input v-model="form.content" type="textarea" :rows="4" :placeholder="t('common.optional')" />
        </el-form-item>
        <el-form-item :label="t('common.status')" prop="status">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" />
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
import DataTable from '@/components/DataTable.vue';
import DictTag from '@/components/DictTag.vue';
import Pagination from '@/components/Pagination.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { createNotice, deleteNotice, listNotices, updateNotice } from '@/api/notice';
import type { NoticeItem } from '@/api/notice';
import { formatDateTime } from '@/utils/format';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: 'BusinessNoticePage' });

const { t } = useI18n();

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('business-notice', [
  {
    key: 'title',
    labelKey: 'business.notice.columns.title',
    prop: 'title',
    minWidth: 180,
    showOverflowTooltip: true
  },
  { key: 'status', labelKey: 'business.notice.columns.status', prop: 'status', width: 100, align: 'center' },
  { key: 'createdAt', labelKey: 'business.notice.columns.createdAt', width: 170 },
  { key: 'actions', labelKey: 'business.notice.columns.actions', width: 140, fixed: 'right' }
]);

const loading = ref(false);
const list = ref<NoticeItem[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 10,
  keyword: ''
});

const dialogVisible = ref(false);
const submitting = ref(false);
const editingId = ref<number | null>(null);
const formRef = ref<FormInstance>();

const form = reactive({
  title: '',
  content: '',
  status: 1
});

const dialogTitle = computed(() =>
  editingId.value ? t('business.notice.editTitle') : t('business.notice.createTitle')
);

const formRules = computed<FormRules>(() => ({
  title: [{ required: true, message: t('business.notice.titleRequired'), trigger: 'blur' }]
}));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await listNotices({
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

function resetForm(): void {
  Object.assign(form, { title: '', content: '', status: 1 });
}

function openCreate(): void {
  editingId.value = null;
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: NoticeItem): void {
  editingId.value = row.id;
  Object.assign(form, { title: row.title, content: row.content, status: row.status });
  dialogVisible.value = true;
}

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    if (editingId.value) {
      await updateNotice(editingId.value, form);
      ElMessage.success(t('common.updateSuccess'));
    } else {
      await createNotice(form);
      ElMessage.success(t('common.createSuccess'));
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

async function handleDelete(row: NoticeItem): Promise<void> {
  try {
    await ElMessageBox.confirm(t('business.notice.deleteConfirm', { name: row.title }), t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }
  await deleteNotice(row.id);
  ElMessage.success(t('common.deleteSuccess'));
  await loadData();
}

onMounted(loadData);
</script>
```

> 状态列使用 `DictTag` 前，需要先在「系统管理 → 字典管理」新增编码为 `notice_status` 的字典类型与字典项（并在 `apps/server/src/database/seed.ts` 中补充，便于新环境初始化）；不展示字典时可直接用 `el-tag`。插槽内务必做空值守卫，Element Plus 会用空 row 预渲染列插槽。

### 4. 文案：`locales/zh-CN.ts` 与 `en-US.ts`

```ts
// zh-CN.ts（节选）
business: {
  notice: {
    keywordPlaceholder: '标题关键字',
    create: '新增公告',
    createTitle: '新增公告',
    editTitle: '编辑公告',
    title: '标题',
    titlePlaceholder: '请输入标题',
    titleRequired: '请输入标题',
    content: '内容',
    deleteConfirm: '确定删除公告「{name}」吗？',
    columns: {
      title: '标题',
      status: '状态',
      createdAt: '创建时间',
      actions: '操作'
    }
  }
}
```

`en-US.ts` 补充完全相同的键结构（类型由 `locales/schema.ts` 约束）；组件内用 `useI18n()` 的 `t()`，组件外（拦截器、store 等）用 `@/utils/i18n` 的 `translate()`。

### 5. 配置菜单与权限

在 [后端模块开发 · 配置菜单与权限](./index.md#配置菜单与权限) 中配置菜单：页面 `path` 填 `/business/notice`、`component` 填 `business/notice/index`，按钮填 `business:notice:create/update/delete`；到「角色管理」授权并重新登录即可看到页面。前端不需要改路由文件。

### 6. 自测

```bash
pnpm check && pnpm build && pnpm format:check
```

本地 `pnpm dev` 后验证列表加载、新增 / 编辑 / 删除、按钮权限（`demo` 账号不可见）、中英文切换与暗色模式。

## 常用开发片段

| 场景            | 写法                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------ |
| 调用接口        | `const data = await listNotices(params)`，`request` 已解包并对失败统一提示                                         |
| 文件上传        | `import { uploadFile } from '@/api/file'; const { url } = await uploadFile(file)`                                  |
| 读取系统参数    | `import { getConfigValue } from '@/api/config'; const value = await getConfigValue('参数键')`                      |
| 字典展示 / 取值 | `<DictTag code="..." :value="..." />`；或 `const dictStore = useDictStore(); dictStore.load(code)`                 |
| 提示与确认框    | `ElMessage.success(...)`；`ElMessageBox.confirm(..., { type: 'warning', confirmButtonText: t('common.confirm') })` |
| 当前用户与权限  | `useUserStore().profile`、`usePermissionStore().hasPermission(['a:b:c'])`                                          |
| 格式化          | `formatDateTime(value)`、`formatFileSize(size)`（`@/utils/format`）                                                |
| 路由跳转        | `const router = useRouter(); router.push('/business/notice')`                                                      |
| 空值守卫        | 插槽内使用 `row?.xxx` 判断，避免空 row 预渲染报错                                                                  |

样式优先复用全局类 `page-card`、`search-form`、`table-toolbar`、`text-muted`，页面私有样式写在 `<style scoped lang="scss">` 中，详见 [开发指南 · 样式约定](../development.md#样式约定)。

## 相关文档

- 请求拦截与 401 静默刷新、动态路由、字典缓存与全局样式机制：[前端公共机制](./frontend-core.md)
- `DataTable`、`useTableColumns`、`TableColumnSetting`、`Pagination`、`DictTag` API：[前端组件](../components/index.md)
- 后端新增模块与菜单权限配置：[后端模块开发](./index.md)
