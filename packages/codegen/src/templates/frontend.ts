/** 前端模板：接口封装与列表/表单页面（支持字典、关联、树形、主子表与 Excel 导入导出）。 */
import type { CodegenFieldConfig, CodegenSchema } from '@admin/shared';
import { pluralizeEntity, toPascalCase } from '../naming';
import type { RenderedFile } from '../types';
import { escapeComment, escapeSingleQuote, generatedHeader, getDisplayField } from './common';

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

function isTreeParent(schema: CodegenSchema, field: CodegenFieldConfig): boolean {
  return schema.tree?.parentField === field.name;
}

function isFieldRequired(schema: CodegenSchema, field: CodegenFieldConfig): boolean {
  return field.required && !isTreeParent(schema, field);
}

/** 接口封装模板 */
function renderApi(schema: CodegenSchema): string {
  const entity = schema.entityName;
  const plural = pluralizeEntity(entity);
  const queryFields = schema.fields.filter(
    (field) => field.query && !field.system && field.tsType !== 'Date'
  );
  const formFields = schema.fields.filter((field) => field.form && !field.system);
  const relationFields = schema.fields.filter((field) => field.relation && !field.system);
  const child = schema.children?.[0];
  const hasTree = Boolean(schema.tree);
  const needsPageResult = !hasTree || relationFields.length > 0;

  const queryProps = queryFields
    .map((field) => {
      const type =
        field.dictCode || field.relation
          ? field.tsType === 'number'
            ? 'number | string'
            : 'string'
          : field.tsType === 'number'
            ? 'number'
            : 'string';
      return `  ${field.name}?: ${type};`;
    })
    .join('\n');

  const payloadProps = formFields
    .map((field) => {
      const type = field.tsType === 'number' ? 'number' : 'string';
      const optional = !isFieldRequired(schema, field);
      return `  ${field.name}${optional ? '?' : ''}: ${type};`;
    })
    .join('\n');

  const childPayloadName = child ? `${child.entityName}Payload` : '';
  const childPayloadSection = child
    ? `export interface ${childPayloadName} {
${child.fields
  .filter((field) => field.form && !field.system)
  .map((field) => {
    const type = field.tsType === 'number' ? 'number' : 'string';
    return `  ${field.name}${field.required ? '' : '?'}: ${type};`;
  })
  .join('\n')}
}

`
    : '';

  const parentPayloadProps = child
    ? `${payloadProps ? `${payloadProps}\n` : ''}  children?: ${childPayloadName}[];`
    : payloadProps;

  const relationHelpers = relationFields
    .map((field) => {
      const pascalField = toPascalCase(field.name);
      const valueType = field.tsType === 'number' ? 'number' : 'string';
      const valueExpr = field.tsType === 'number' ? 'Number(item.id)' : 'String(item.id)';
      return `export interface ${entity}${pascalField}Option {
  label: string;
  value: ${valueType};
}

export const list${entity}${pascalField}Options = async (): Promise<${entity}${pascalField}Option[]> => {
  const data = await request<PageResult<Record<string, unknown>> | Record<string, unknown>[]>({
    url: '${field.relation!.apiPath}',
    method: 'get',
    params: { page: 1, pageSize: 200 }
  });
  const items = Array.isArray(data) ? data : data.list;
  return items.map((item) => ({
    label: String(item['${field.relation!.labelField}'] ?? item.id ?? ''),
    value: ${valueExpr}
  }));
};`;
    })
    .join('\n\n');

  const listFunction = hasTree
    ? `export const list${plural} = (params: ${entity}Query) =>
  request<${entity}Item[]>({ url: '/${schema.apiPath}', method: 'get', params });`
    : `export const list${plural} = (params: ${entity}Query) =>
  request<PageResult<${entity}Item>>({ url: '/${schema.apiPath}', method: 'get', params });`;

  const importApi = schema.excel
    ? `
export const import${plural} = (file: File) => {
  const data = new FormData();
  data.append('file', file);
  return request<ExcelImportResult>({ url: '/${schema.apiPath}/import', method: 'post', data });
};
`
    : '';

  const typeImports = [`${entity}Item`, 'PageParams', ...(needsPageResult ? ['PageResult'] : [])];

  return `${generatedHeader(`${schema.businessName}接口：分页查询与增删改`)}
${schema.excel ? `import type { ExcelImportResult } from '@admin/shared';\n` : ''}import type { ${typeImports.join(', ')} } from './types';
import { request } from './request';

export interface ${entity}Query extends PageParams {${queryProps ? `\n${queryProps}\n` : ''}}

${childPayloadSection}export interface ${entity}Payload {${parentPayloadProps ? `\n${parentPayloadProps}\n` : ''}}

${relationHelpers ? `${relationHelpers}\n\n` : ''}${listFunction}

export const get${entity} = (id: number) =>
  request<${entity}Item>({ url: \`/${schema.apiPath}/\${id}\`, method: 'get' });

export const create${entity} = (data: ${entity}Payload) =>
  request<${entity}Item>({ url: '/${schema.apiPath}', method: 'post', data });

export const update${entity} = (id: number, data: ${entity}Payload) =>
  request<${entity}Item>({ url: \`/${schema.apiPath}/\${id}\`, method: 'put', data });

export const delete${entity} = (id: number) =>
  request<{ success: boolean }>({ url: \`/${schema.apiPath}/\${id}\`, method: 'delete' });
${importApi}`;
}

/** 表单字段默认值字面量 */
function defaultValueLiteral(field: CodegenFieldConfig, schema: CodegenSchema): string {
  if (isTreeParent(schema, field)) return 'undefined as number | undefined';
  if (field.relation && field.tsType === 'number') return 'undefined as number | undefined';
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
  const child = schema.children?.[0];
  const tree = schema.tree ?? undefined;
  const hasTree = Boolean(tree);
  const hasExcel = Boolean(schema.excel);
  const hasChildren = Boolean(child);
  const queryFields = schema.fields.filter(
    (field) => field.query && !field.system && field.tsType !== 'Date' && !isTreeParent(schema, field)
  );
  const listFields = schema.fields.filter((field) => field.list && !field.system);
  const formFields = schema.fields.filter((field) => field.form && !field.system);
  const relationFields = schema.fields.filter((field) => field.relation && !field.system);
  const dictCodes = new Set<string>();
  for (const field of schema.fields) {
    if (field.dictCode) dictCodes.add(field.dictCode);
  }
  for (const field of child?.fields ?? []) {
    if (field.dictCode) dictCodes.add(field.dictCode);
  }
  const hasDict = dictCodes.size > 0;
  const hasDictList = listFields.some((field) => field.dictCode);
  const display = getDisplayField(schema);
  const safeBusinessName = escapeSingleQuote(schema.businessName);

  // ---------- 查询条件 ----------
  const queryItems = queryFields
    .map((field) => {
      const label = `:label="t('${p}.fields.${field.name}')"`;
      if (field.dictCode) {
        return `      <el-form-item ${label}>
        <el-select v-model="query.${field.name}" :placeholder="t('common.all')" clearable filterable style="width: 160px">
          <el-option v-for="item in dictOptions('${field.dictCode}')" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>`;
      }
      if (field.relation) {
        return `      <el-form-item ${label}>
        <el-select v-model="query.${field.name}" :placeholder="t('common.all')" clearable filterable style="width: 180px">
          <el-option v-for="item in relationOptions.${field.name} ?? []" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>`;
      }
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
    if (field.dictCode) {
      return `  { key: '${field.name}', labelKey: '${p}.fields.${field.name}', prop: '${field.name}', width: 120, align: 'center' }`;
    }
    if (field.relation) {
      return `  { key: '${field.name}', labelKey: '${p}.fields.${field.name}', prop: '${field.name}', minWidth: 140 }`;
    }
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
  for (const field of listFields) {
    if (field.dictCode) {
      slotBlocks.push(`        <template #${field.name}="{ row }">
          <DictTag :code="'${field.dictCode}'" :value="row.${field.name}" />
        </template>`);
    } else if (field.relation) {
      slotBlocks.push(`        <template #${field.name}="{ row }">
          <span>{{ relationLabel('${field.name}', row.${field.name}) }}</span>
        </template>`);
    } else if (field.component === 'switch') {
      slotBlocks.push(`        <template #${field.name}="{ row }">
          <el-tag :type="row.${field.name} === 1 ? 'success' : 'danger'" size="small">
            {{ row.${field.name} === 1 ? t('common.enabled') : t('common.disabled') }}
          </el-tag>
        </template>`);
    }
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
      if (tree && field.name === tree.parentField) {
        return `        <el-form-item ${label} prop="${field.name}">
          <el-tree-select
            v-model="form.${field.name}"
            :data="treeSelectData"
            :props="{ label: 'label', children: 'children' }"
            node-key="value"
            check-strictly
            clearable
            :render-after-expand="false"
            style="width: 100%"
          />
        </el-form-item>`;
      }
      if (field.dictCode) {
        return `        <el-form-item ${label} prop="${field.name}">
          <el-select v-model="form.${field.name}" :placeholder="t('${p}.fields.${field.name}')" clearable filterable style="width: 100%">
            <el-option v-for="item in dictOptions('${field.dictCode}')" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>`;
      }
      if (field.relation) {
        return `        <el-form-item ${label} prop="${field.name}">
          <el-select v-model="form.${field.name}" :placeholder="t('${p}.fields.${field.name}')" clearable filterable style="width: 100%">
            <el-option v-for="item in relationOptions.${field.name} ?? []" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>`;
      }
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

  // ---------- 子表配置（主子表） ----------
  const childFormFields = child ? child.fields.filter((field) => field.form && !field.system) : [];
  const childTableColumns = childFormFields
    .map((field) => {
      let editor: string;
      if (field.dictCode) {
        editor = `<el-select v-model="row.${field.name}" size="small" clearable filterable style="width: 130px">
                  <el-option v-for="item in dictOptions('${field.dictCode}')" :key="item.value" :label="item.label" :value="item.value" />
                </el-select>`;
      } else if (field.component === 'switch') {
        editor = `<el-switch v-model="row.${field.name}" :active-value="1" :inactive-value="0" size="small" />`;
      } else if (field.component === 'number') {
        editor = `<el-input-number v-model="row.${field.name}" size="small" controls-position="right" style="width: 110px" />`;
      } else {
        editor = `<el-input v-model="row.${field.name}" size="small" />`;
      }
      return `            <el-table-column :label="t('${p}.fields.${field.name}')" min-width="150">
              <template #default="{ row }">
                ${editor}
              </template>
            </el-table-column>`;
    })
    .join('\n');
  const childSection = child
    ? `
        <el-divider content-position="left">{{ t('${p}.childrenTitle') }}</el-divider>
        <div class="child-toolbar">
          <el-button type="primary" link :icon="Plus" @click="addChild">
            {{ t('${p}.addChild') }}
          </el-button>
        </div>
        <el-table :data="form.children ?? []" border size="small">
${childTableColumns}
          <el-table-column :label="t('common.actions')" width="80" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" @click="removeChild($index)">
                {{ t('common.delete') }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>
`
    : '';
  const childDefaults = childFormFields
    .map((field) => {
      let literal: string;
      if (field.tsType === 'number') {
        literal =
          field.defaultValue !== null &&
          field.defaultValue !== undefined &&
          Number.isFinite(Number(field.defaultValue))
            ? String(Number(field.defaultValue))
            : field.component === 'switch'
              ? '1'
              : '0';
      } else if (field.defaultValue !== null && field.defaultValue !== undefined) {
        literal = JSON.stringify(field.defaultValue);
      } else {
        literal = "''";
      }
      return `${field.name}: ${literal}`;
    })
    .join(', ');
  const childEditAssign = childFormFields.map((field) => `${field.name}: item.${field.name}`).join(', ');
  const childPayloadScript = child
    ? `
const defaultChild = (): ${child.entityName}Payload => ({${childDefaults ? ` ${childDefaults} ` : ''}});

function addChild(): void {
  if (!form.children) form.children = [];
  form.children.push(defaultChild());
}

function removeChild(index: number): void {
  form.children?.splice(index, 1);
}
`
    : '';

  // ---------- 表单默认值 / 编辑回填 / 校验规则 ----------
  const defaultValues = formFields
    .map((field) => `${field.name}: ${defaultValueLiteral(field, schema)}`)
    .join(', ');
  const editAssign = formFields
    .map((field) => {
      if (isTreeParent(schema, field)) return `${field.name}: row.${field.name} ?? undefined`;
      return `${field.name}: row.${field.name}`;
    })
    .join(', ');
  const requiredFields = formFields.filter(
    (field) => isFieldRequired(schema, field) && field.tsType === 'string'
  );
  const ruleEntries = requiredFields
    .map(
      (field) => `  ${field.name}: [
    {
      required: true,
      message: t('${p}.required', { field: t('${p}.fields.${field.name}') }),
      trigger: '${field.dictCode || field.relation ? 'change' : 'blur'}'
    }
  ]`
    )
    .join(',\n');

  const queryFieldDefaults = queryFields
    .map((field) => {
      if (field.dictCode || field.relation) {
        const type = field.tsType === 'number' ? 'number | string' : 'string';
        return `  ${field.name}: undefined as ${type} | undefined`;
      }
      return `  ${field.name}: ${field.tsType === 'number' ? 'undefined as number | undefined' : "''"}`;
    })
    .join(',\n');
  const queryFieldReset = queryFields
    .map(
      (field) =>
        `  query.${field.name} = ${field.tsType === 'number' || field.dictCode || field.relation ? 'undefined' : "''"};`
    )
    .join('\n');
  const queryFieldParams = queryFields
    .map((field) => {
      if (field.dictCode || field.relation) {
        return `      ${field.name}: query.${field.name} === undefined || query.${field.name} === '' ? undefined : query.${field.name}`;
      }
      return `      ${field.name}: ${field.tsType === 'number' ? `query.${field.name}` : `query.${field.name} || undefined`}`;
    })
    .join(',\n');

  const dialogTitle = display
    ? `  editingId.value ? t('${p}.editTitle', { ${display.name}: form.${display.name} }) : t('${p}.createTitle')`
    : `  editingId.value ? t('${p}.editTitle') : t('${p}.createTitle')`;
  const deleteConfirm = display
    ? `t('${p}.deleteConfirm', { ${display.name}: row.${display.name} })`
    : `t('${p}.deleteConfirm')`;

  // ---------- 导入导出 ----------
  const toolbarExcel = hasExcel
    ? `        <el-button v-perms="'${perm}:export'" :icon="Download" :loading="exporting" @click="handleExport">
          {{ t('${p}.export') }}
        </el-button>
        <el-button v-perms="'${perm}:import'" :icon="Upload" @click="openImport">
          {{ t('${p}.import') }}
        </el-button>`
    : '';
  const importDialog = hasExcel
    ? `
    <!-- 导入 -->
    <el-dialog v-model="importVisible" :title="t('${p}.importTitle')" width="620px" destroy-on-close>
      <div class="import-actions">
        <el-button :loading="templateExporting" @click="handleDownloadTemplate">
          {{ t('${p}.downloadTemplate') }}
        </el-button>
      </div>
      <el-upload
        :auto-upload="false"
        :limit="1"
        accept=".xlsx"
        :on-change="handleImportFileChange"
        :on-remove="handleImportFileRemove"
        :on-exceed="handleImportFileExceed"
      >
        <el-button type="primary">{{ t('${p}.chooseFile') }}</el-button>
      </el-upload>
      <div v-if="importResult && importResult.errors.length > 0" class="import-errors">
        <el-alert
          type="warning"
          :closable="false"
          show-icon
          :title="t('${p}.importErrors', { total: importResult.total, errorCount: importResult.errors.length })"
        />
        <el-table :data="importResult.errors" size="small" border max-height="220">
          <el-table-column :label="t('${p}.importRow')" prop="row" width="80" />
          <el-table-column :label="t('${p}.importColumn')" prop="column" width="140" />
          <el-table-column :label="t('${p}.importMessage')" prop="message" />
        </el-table>
      </div>
      <template #footer>
        <el-button @click="importVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="importing" @click="handleImportSubmit">
          {{ t('${p}.import') }}
        </el-button>
      </template>
    </el-dialog>`
    : '';

  // ---------- 导入 / 组合式 / 依赖 ----------
  const componentImports = [
    `import DataTable from '@/components/DataTable.vue';`,
    ...(hasDictList ? [`import DictTag from '@/components/DictTag.vue';`] : []),
    ...(!hasTree ? [`import Pagination from '@/components/Pagination.vue';`] : []),
    `import TableColumnSetting from '@/components/TableColumnSetting.vue';`
  ];
  const composableImports = [
    ...(hasExcel
      ? [
          `import { useExport } from '@/composables/useExport';`,
          `import { useImport } from '@/composables/useImport';`
        ]
      : []),
    `import { useTableColumns } from '@/composables/useTableColumns';`
  ];
  const relationApiImports = relationFields.map((field) => `list${entity}${toPascalCase(field.name)}Options`);
  const apiFunctions = [
    `create${entity}`,
    `delete${entity}`,
    ...(hasChildren ? [`get${entity}`] : []),
    ...(hasExcel ? [`import${plural}`] : []),
    `list${plural}`,
    ...relationApiImports,
    `update${entity}`
  ];
  const apiTypeImports = [`${entity}Payload`, ...(child ? [`${child.entityName}Payload`] : [])];
  const iconNames = [
    ...(hasExcel ? ['Download'] : []),
    'Plus',
    'Refresh',
    'Search',
    ...(hasExcel ? ['Upload'] : [])
  ];
  const elementImports = [
    'ElMessage',
    'ElMessageBox',
    'type FormInstance',
    'type FormRules',
    ...(hasExcel ? ['type UploadFile'] : [])
  ];
  const dictStoreImport = hasDict ? [`import { useDictStore } from '@/store/dict';`] : [];
  const sharedTypeImport = hasExcel ? [`import type { ExcelImportResult } from '@admin/shared';`] : [];

  const relationScript = relationFields.length
    ? `const relationOptions = reactive<Record<string, Array<{ label: string; value: number | string }>>>({});
async function loadRelationOptions(): Promise<void> {
${relationFields
  .map(
    (field) => `  relationOptions.${field.name} = await list${entity}${toPascalCase(field.name)}Options();`
  )
  .join('\n')}
}
function relationLabel(fieldName: string, value: number | string): string {
  const option = relationOptions[fieldName]?.find((item) => item.value === value);
  return option?.label ?? String(value ?? '');
}`
    : `async function loadRelationOptions(): Promise<void> {
  // 未配置关联字段时无需加载选项
}`;

  const dictScript = hasDict
    ? `const dictStore = useDictStore();
function dictOptions(code: string) {
  return dictStore.cache[code] ?? [];
}`
    : '';

  const treeScript =
    hasTree && tree
      ? `
interface TreeSelectOption {
  value: number;
  label: string;
  children?: TreeSelectOption[];
}

function toTreeSelectOptions(nodes: ${entity}Item[], excludeId: number | null): TreeSelectOption[] {
  const options: TreeSelectOption[] = [];
  for (const node of nodes) {
    if (excludeId !== null && node.id === excludeId) continue;
    const children = node.children?.length ? toTreeSelectOptions(node.children, excludeId) : [];
    options.push({
      value: node.id,
      label: String(node.${tree.labelField} ?? node.id),
      ...(children.length > 0 ? { children } : {})
    });
  }
  return options;
}

const treeSelectData = computed(() => toTreeSelectOptions(list.value, editingId.value));
`
      : '';

  const openEditFunction = child
    ? `async function openEdit(row: ${entity}Item): Promise<void> {
  editingId.value = row.id;
  const detail = await get${entity}(row.id);
  Object.assign(form, {
    ${editAssign ? `${editAssign}, ` : ''}children: (detail.children ?? []).map((item) => ({${childEditAssign ? ` ${childEditAssign} ` : ''}}))
  });
  dialogVisible.value = true;
}`
    : `function openEdit(row: ${entity}Item): void {
  editingId.value = row.id;
  Object.assign(form, {${editAssign ? ` ${editAssign} ` : ''}});
  dialogVisible.value = true;
}`;

  const loadDataFunction = hasTree
    ? `async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const data = await list${plural}({${queryFieldParams ? `\n${queryFieldParams}\n    ` : ''}});
    list.value = data;
    total.value = data.length;
  } finally {
    loading.value = false;
  }
}`
    : `async function loadData(): Promise<void> {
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
}`;

  const excelScript = hasExcel
    ? `const { exporting, exportFile } = useExport();
const { exporting: templateExporting, exportFile: templateExportFile } = useExport();
const { importing, runImport } = useImport();
const importVisible = ref(false);
const importFile = ref<File | null>(null);
const importResult = ref<ExcelImportResult | null>(null);

function openImport(): void {
  importFile.value = null;
  importResult.value = null;
  importVisible.value = true;
}

function handleImportFileChange(uploadFile: UploadFile): void {
  importFile.value = uploadFile.raw ?? null;
  importResult.value = null;
}

function handleImportFileRemove(): void {
  importFile.value = null;
  importResult.value = null;
}

function handleImportFileExceed(): void {
  ElMessage.warning(t('${p}.importLimitOne'));
}

async function handleDownloadTemplate(): Promise<void> {
  try {
    await templateExportFile(
      { url: '/${schema.apiPath}/import/template', method: 'get' },
      '${safeBusinessName}导入模板.xlsx'
    );
  } catch {
    // 失败提示已由请求拦截器统一处理
  }
}

async function handleExport(): Promise<void> {
  try {
    await exportFile(
      { url: '/${schema.apiPath}/export', method: 'post', data: { ...query } },
      '${safeBusinessName}.xlsx'
    );
    ElMessage.success(t('${p}.exportSuccess'));
  } catch {
    // 失败提示已由请求拦截器统一处理
  }
}

async function handleImportSubmit(): Promise<void> {
  if (!importFile.value) {
    ElMessage.warning(t('${p}.importSelectFile'));
    return;
  }
  const result = await runImport(() => import${plural}(importFile.value as File));
  importResult.value = result;
  if (result.errors.length === 0) {
    ElMessage.success(t('${p}.importSuccess', { count: result.success }));
    importVisible.value = false;
    await loadData();
  }
}`
    : '';

  const onMountedCalls = [
    'loadData()',
    'loadRelationOptions()',
    ...[...dictCodes].map((code) => `dictStore.load('${code}')`)
  ];
  const uploadDialog = hasExcel ? importDialog : '';
  const excelToolbar = toolbarExcel;
  const styleBlock =
    hasExcel || child
      ? `
<style scoped lang="scss">
${hasExcel ? `.import-actions {\n  margin-bottom: 12px;\n}\n\n.import-errors {\n  margin-top: 12px;\n}\n` : ''}${child ? `.child-toolbar {\n  margin-bottom: 8px;\n}\n` : ''}</style>
`
      : '';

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
${excelToolbar ? `${excelToolbar}\n` : ''}      </div>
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
      :data="list"
      border
      stripe${hasTree ? `\n      row-key="id"\n      :tree-props="{ children: 'children' }"\n      default-expand-all` : ''}
    >
${slotBlocks.join('\n')}
    </DataTable>

${
  !hasTree
    ? `    <Pagination
      v-model:page="query.page"
      v-model:page-size="query.pageSize"
      :total="total"
      @change="loadData"
    />
`
    : ''
}
    <!-- 新增 / 编辑 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="${child ? '820px' : '560px'}" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="120px">
${formItems}
      </el-form>${childSection}
      <template #footer>
        <el-button @click="dialogVisible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          {{ t('common.confirm') }}
        </el-button>
      </template>
    </el-dialog>${uploadDialog}
  </div>
</template>

<script setup lang="ts">
// ${escapeComment(schema.businessName)}管理：分页查询与增删改（由代码生成器按 ${schema.tableName} 表结构生成）。
${sharedTypeImport.length ? `${sharedTypeImport.join('\n')}\n` : ''}${componentImports.join('\n')}
${composableImports.join('\n')}
import {
  ${apiFunctions.join(',\n  ')}
} from '@/api/${schema.resourceName}';
import type { ${apiTypeImports.join(', ')} } from '@/api/${schema.resourceName}';
import type { ${entity}Item } from '@/api/types';
${dictStoreImport.length ? `${dictStoreImport.join('\n')}\n` : ''}import { formatDateTime } from '@/utils/format';
import { ${iconNames.join(', ')} } from '@element-plus/icons-vue';
import { ${elementImports.join(', ')} } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';

defineOptions({ name: '${toPascalCase(schema.moduleName)}${entity}Page' });

const { t } = useI18n();
${dictScript}
${relationScript}
${excelScript}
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

const defaultForm = (): ${entity}Payload => ({${defaultValues ? ` ${defaultValues}${child ? ', children: []' : ''} ` : child ? ' children: [] ' : ''}});
const form = reactive<${entity}Payload>(defaultForm());
${childPayloadScript}
const dialogTitle = computed(() =>
${dialogTitle}
);

const formRules = computed<FormRules>(() => (${ruleEntries ? `{\n${ruleEntries}\n}` : '{}'}));
${treeScript}
${loadDataFunction}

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
${child ? '  // 新增时默认带一条空明细，便于直接填写\n  addChild();\n' : ''}  dialogVisible.value = true;
}

${openEditFunction}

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

onMounted(async () => {
  await Promise.all([${onMountedCalls.join(', ')}]);
});
</script>${styleBlock}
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
