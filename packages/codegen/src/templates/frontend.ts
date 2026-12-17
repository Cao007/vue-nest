/** 前端模板：接口封装与列表/表单页面。 */
import type { CodegenFieldConfig, CodegenSchema } from '@admin/shared';
import { pluralizeEntity, toPascalCase } from '../naming';
import type { RenderedFile } from '../types';
import { generatedHeader, getDisplayField } from './common';

/** 字段在接口返回结构（Item）中的 TypeScript 类型：日期字段经过 JSON 序列化后为字符串 */
export function itemFieldType(field: CodegenFieldConfig): string {
  if (field.tsType === 'Date') return 'string';
  return field.tsType;
}

/** 在 api/types.ts 中插入的实体接口属性列表 */
export function buildItemInterfaceProperties(schema: CodegenSchema): Array<{ name: string; type: string }> {
  const properties: Array<{ name: string; type: string }> = [{ name: 'id', type: 'number' }];
  for (const field of schema.fields.filter((item) => !item.system)) {
    properties.push({ name: field.name, type: itemFieldType(field) });
  }
  properties.push({ name: 'createdAt', type: 'string' }, { name: 'updatedAt', type: 'string' });
  return properties;
}

/** 接口封装模板 */
function renderApi(schema: CodegenSchema): string {
  const entity = schema.entityName;
  const plural = pluralizeEntity(entity);
  const queryFields = schema.fields.filter(
    (field) => field.query && !field.system && field.tsType !== 'Date'
  );
  const formFields = schema.fields.filter((field) => field.form && !field.system);

  const queryProps = queryFields
    .map((field) => `  ${field.name}?: ${field.tsType === 'number' ? 'number' : 'string'};`)
    .join('\n');
  const payloadProps = formFields
    .map((field) => `  ${field.name}: ${field.tsType === 'number' ? 'number' : 'string'};`)
    .join('\n');

  return `${generatedHeader(`${schema.businessName}接口：分页查询与增删改`)}
import type { ${entity}Item, PageParams, PageResult } from './types';
import { request } from './request';

export interface ${entity}Query extends PageParams {${queryProps ? `\n${queryProps}\n` : ''}}

export interface ${entity}Payload {${payloadProps ? `\n${payloadProps}\n` : ''}}

export const list${plural} = (params: ${entity}Query) =>
  request<PageResult<${entity}Item>>({ url: '/${schema.apiPath}', method: 'get', params });

export const get${entity} = (id: number) =>
  request<${entity}Item>({ url: \`/${schema.apiPath}/\${id}\`, method: 'get' });

export const create${entity} = (data: ${entity}Payload) =>
  request<${entity}Item>({ url: '/${schema.apiPath}', method: 'post', data });

export const update${entity} = (id: number, data: ${entity}Payload) =>
  request<${entity}Item>({ url: \`/${schema.apiPath}/\${id}\`, method: 'put', data });

export const delete${entity} = (id: number) =>
  request<{ success: boolean }>({ url: \`/${schema.apiPath}/\${id}\`, method: 'delete' });
`;
}

/** 表单字段默认值字面量 */
function defaultValueLiteral(field: CodegenFieldConfig): string {
  if (field.tsType === 'number') {
    if (
      field.defaultValue !== null &&
      field.defaultValue !== undefined &&
      Number.isFinite(Number(field.defaultValue))
    ) {
      return String(Number(field.defaultValue));
    }
    return field.component === 'switch' ? '1' : '0';
  }
  if (field.defaultValue !== null && field.defaultValue !== undefined) {
    return JSON.stringify(field.defaultValue);
  }
  return "''";
}

/** 列表/表单页面模板 */
function renderView(schema: CodegenSchema): string {
  const p = `${schema.moduleName}.${schema.resourceName}`;
  const entity = schema.entityName;
  const plural = pluralizeEntity(entity);
  const perm = `${schema.moduleName}:${schema.resourceName}`;
  const queryFields = schema.fields.filter(
    (field) => field.query && !field.system && field.tsType !== 'Date'
  );
  const listFields = schema.fields.filter((field) => field.list && !field.system);
  const formFields = schema.fields.filter((field) => field.form && !field.system);
  const requiredFields = formFields.filter((field) => field.required && field.tsType === 'string');
  const display = getDisplayField(schema);

  // ---------- 查询条件 ----------
  const queryItems = queryFields
    .map((field) => {
      const label = `:label="t('${p}.fields.${field.name}')"`;
      if (field.tsType === 'number' && field.component === 'switch') {
        return `      <el-form-item ${label}>
        <el-select v-model="query.${field.name}" :placeholder="t('common.all')" clearable style="width: 120px">
          <el-option :label="t('common.enabled')" :value="1" />
          <el-option :label="t('common.disabled')" :value="0" />
        </el-select>
      </el-form-item>`;
      }
      if (field.tsType === 'number') {
        return `      <el-form-item ${label}>
        <el-input-number v-model="query.${field.name}" controls-position="right" style="width: 140px" />
      </el-form-item>`;
      }
      return `      <el-form-item ${label}>
        <el-input
          v-model="query.${field.name}"
          :placeholder="t('${p}.fields.${field.name}')"
          clearable
          style="width: 180px"
          @keyup.enter="handleSearch"
        />
      </el-form-item>`;
    })
    .join('\n');

  // ---------- 表格列 ----------
  const columnDefs = listFields.map((field) => {
    if (field.component === 'switch') {
      return `  { key: '${field.name}', labelKey: '${p}.fields.${field.name}', width: 100, align: 'center' }`;
    }
    if (field.tsType === 'number') {
      return `  { key: '${field.name}', labelKey: '${p}.fields.${field.name}', prop: '${field.name}', width: 110, align: 'center' }`;
    }
    return `  { key: '${field.name}', labelKey: '${p}.fields.${field.name}', prop: '${field.name}', minWidth: 140 }`;
  });
  columnDefs.push(
    `  { key: 'createdAt', labelKey: '${p}.createdAt', prop: 'createdAt', width: 170 }`,
    `  { key: 'actions', labelKey: 'common.actions', width: 150, fixed: 'right' }`
  );

  // ---------- 表格插槽 ----------
  const slotBlocks: string[] = [];
  for (const field of listFields.filter((item) => item.component === 'switch')) {
    slotBlocks.push(`        <template #${field.name}="{ row }">
          <el-tag :type="row.${field.name} === 1 ? 'success' : 'danger'" size="small">
            {{ row.${field.name} === 1 ? t('common.enabled') : t('common.disabled') }}
          </el-tag>
        </template>`);
  }
  slotBlocks.push(`        <template #createdAt="{ row }">
          <span class="text-muted">{{ formatDateTime(row.createdAt) }}</span>
        </template>`);
  slotBlocks.push(`        <template #actions="{ row }">
          <el-button
            v-perms="'${perm}:update'"
            link
            type="primary"
            @click="openEdit(row as ${entity}Item)"
          >
            {{ t('common.edit') }}
          </el-button>
          <el-button
            v-perms="'${perm}:delete'"
            link
            type="danger"
            @click="handleDelete(row as ${entity}Item)"
          >
            {{ t('common.delete') }}
          </el-button>
        </template>`);

  // ---------- 表单项 ----------
  const formItems = formFields
    .map((field) => {
      const label = `:label="t('${p}.fields.${field.name}')"`;
      if (field.component === 'textarea') {
        return `        <el-form-item ${label} prop="${field.name}">
          <el-input
            v-model="form.${field.name}"
            type="textarea"
            :rows="3"
            :placeholder="t('${p}.fields.${field.name}')"
          />
        </el-form-item>`;
      }
      if (field.component === 'number') {
        return `        <el-form-item ${label} prop="${field.name}">
          <el-input-number v-model="form.${field.name}" controls-position="right" />
        </el-form-item>`;
      }
      if (field.component === 'switch') {
        return `        <el-form-item ${label} prop="${field.name}">
          <el-switch v-model="form.${field.name}" :active-value="1" :inactive-value="0" />
        </el-form-item>`;
      }
      const maxlength = field.maxLength ? ` :maxlength="${field.maxLength}"` : '';
      return `        <el-form-item ${label} prop="${field.name}">
          <el-input
            v-model="form.${field.name}"${maxlength}
            :placeholder="t('${p}.fields.${field.name}')"
          />
        </el-form-item>`;
    })
    .join('\n');

  // ---------- 表单默认值 / 编辑回填 / 校验规则 ----------
  const defaultValues = formFields.map((field) => `${field.name}: ${defaultValueLiteral(field)}`).join(', ');
  const editAssign = formFields.map((field) => `${field.name}: row.${field.name}`).join(', ');
  const ruleEntries = requiredFields
    .map(
      (field) => `  ${field.name}: [
    {
      required: true,
      message: t('${p}.required', { field: t('${p}.fields.${field.name}') }),
      trigger: 'blur'
    }
  ]`
    )
    .join(',\n');

  const queryFieldDefaults = queryFields
    .map(
      (field) => `  ${field.name}: ${field.tsType === 'number' ? 'undefined as number | undefined' : "''"}`
    )
    .join(',\n');
  const queryFieldReset = queryFields
    .map((field) => `  query.${field.name} = ${field.tsType === 'number' ? 'undefined' : "''"};`)
    .join('\n');
  const queryFieldParams = queryFields
    .map(
      (field) =>
        `      ${field.name}: ${field.tsType === 'number' ? `query.${field.name}` : `query.${field.name} || undefined`}`
    )
    .join(',\n');

  const dialogTitle = display
    ? `  editingId.value ? t('${p}.editTitle', { ${display.name}: form.${display.name} }) : t('${p}.createTitle')`
    : `  editingId.value ? t('${p}.editTitle') : t('${p}.createTitle')`;
  const deleteConfirm = display
    ? `t('${p}.deleteConfirm', { ${display.name}: row.${display.name} })`
    : `t('${p}.deleteConfirm')`;

  return `${generatedHeader('', 'vue')}
<template>
  <div class="page-card">
    <el-form class="search-form" inline @submit.prevent>${queryItems ? `\n${queryItems}` : ''}
      <el-form-item>
        <el-button type="primary" :icon="Search" @click="handleSearch">{{ t('common.search') }}</el-button>
        <el-button :icon="Refresh" @click="handleReset">{{ t('common.reset') }}</el-button>
      </el-form-item>
    </el-form>

    <div class="table-toolbar">
      <div class="table-toolbar__left">
        <el-button v-perms="'${perm}:create'" type="primary" :icon="Plus" @click="openCreate">
          {{ t('${p}.create') }}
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
${slotBlocks.join('\n')}
    </DataTable>

    <Pagination
      v-model:page="query.page"
      v-model:page-size="query.pageSize"
      :total="total"
      @change="loadData"
    />

    <!-- 新增 / 编辑 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="120px">
${formItems}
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
// ${schema.businessName}管理：分页查询与增删改（由代码生成器按 ${schema.tableName} 表结构生成）。
import DataTable from '@/components/DataTable.vue';
import Pagination from '@/components/Pagination.vue';
import TableColumnSetting from '@/components/TableColumnSetting.vue';
import { useTableColumns } from '@/composables/useTableColumns';
import { create${entity}, delete${entity}, list${plural}, update${entity} } from '@/api/${schema.resourceName}';
import type { ${entity}Payload } from '@/api/${schema.resourceName}';
import type { ${entity}Item } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { Plus, Refresh, Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: '${toPascalCase(schema.moduleName)}${entity}Page' });

const { t } = useI18n();

const { columns, visibleColumns, setVisible, move, reset } = useTableColumns('${schema.moduleName}-${schema.resourceName}', [
${columnDefs.join(',\n')}
]);

const loading = ref(false);
const list = ref<${entity}Item[]>([]);
const total = ref(0);

const query = reactive({
  page: 1,
  pageSize: 10${queryFieldDefaults ? `,\n${queryFieldDefaults}` : ''}
});

const dialogVisible = ref(false);
const submitting = ref(false);
const editingId = ref<number | null>(null);
const formRef = ref<FormInstance>();

const defaultForm = (): ${entity}Payload => ({${defaultValues ? ` ${defaultValues} ` : ''}});
const form = reactive<${entity}Payload>(defaultForm());

const dialogTitle = computed(() =>
${dialogTitle}
);

const formRules = computed<FormRules>(() => (${ruleEntries ? `{\n${ruleEntries}\n}` : '{}'}));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await list${plural}({
      page: query.page,
      pageSize: query.pageSize${queryFieldParams ? `,\n${queryFieldParams}` : ''}
    });
    list.value = data.list;
    total.value = data.total;
  } finally {
    loading.value = false;
  }
}

// 修改筛选条件后必须回到第一页，避免停留在旧结果集里不存在的页码
function handleSearch(): void {
  query.page = 1;
  loadData();
}

function handleReset(): void {
${queryFieldReset ? `${queryFieldReset}\n` : ''}  query.page = 1;
  loadData();
}

function openCreate(): void {
  editingId.value = null;
  Object.assign(form, defaultForm());
  dialogVisible.value = true;
}

function openEdit(row: ${entity}Item): void {
  editingId.value = row.id;
  Object.assign(form, {${editAssign ? ` ${editAssign} ` : ''}});
  dialogVisible.value = true;
}

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    const payload: ${entity}Payload = { ...form };
    if (editingId.value) {
      await update${entity}(editingId.value, payload);
      ElMessage.success(t('common.updateSuccess'));
    } else {
      await create${entity}(payload);
      ElMessage.success(t('common.createSuccess'));
    }
    dialogVisible.value = false;
    await loadData();
  } finally {
    submitting.value = false;
  }
}

/** 删除前二次确认 */
async function handleDelete(row: ${entity}Item): Promise<void> {
  try {
    await ElMessageBox.confirm(${deleteConfirm}, t('common.tip'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel')
    });
  } catch {
    return;
  }
  await delete${entity}(row.id);
  ElMessage.success(t('common.deleteSuccess'));
  await loadData();
}

onMounted(loadData);
</script>
`;
}

/** 渲染一个资源的全部前端文件 */
export function renderFrontendFiles(schema: CodegenSchema): RenderedFile[] {
  return [
    {
      path: `apps/web/src/api/${schema.resourceName}.ts`,
      parser: 'typescript',
      content: renderApi(schema)
    },
    {
      path: `apps/web/src/views/${schema.moduleName}/${schema.resourceName}/index.vue`,
      parser: 'vue',
      content: renderView(schema)
    }
  ];
}
