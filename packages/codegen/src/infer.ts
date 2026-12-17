/** 规则推断：把数据库表结构映射成可编辑的生成 Schema，承担“智能默认值”的职责。 */
import type { CodegenFieldConfig, CodegenFieldType, CodegenSchema } from '@admin/shared';
import { stripTablePrefix, toCamelCase, toKebabCase, toPascalCase } from './naming';
import type { TableColumnMeta, TableMeta } from './types';

const NUMERIC_TYPES = new Set([
  'tinyint',
  'smallint',
  'mediumint',
  'int',
  'integer',
  'bigint',
  'decimal',
  'float',
  'double'
]);
const TEXT_TYPES = new Set(['text', 'tinytext', 'mediumtext', 'longtext', 'json']);
const DATE_TYPES = new Set(['date', 'datetime', 'timestamp', 'time']);

/** 解析数据库默认值：过滤表达式默认值，去引号后按类型归一化 */
function parseDefaultValue(raw: string | null, tsType: CodegenFieldType): string | null {
  if (raw === null || raw === undefined) return null;
  let value = raw.trim();
  if (!value || /^(current_timestamp|null|now\(\))/i.test(value)) return null;
  if ((value.startsWith("'") && value.endsWith("'")) || (value.startsWith('"') && value.endsWith('"'))) {
    value = value.slice(1, -1);
  }
  if (tsType === 'number') {
    const num = Number(value);
    return Number.isFinite(num) ? String(num) : null;
  }
  return value;
}

/** 推断单个字段的生成配置 */
export function inferField(column: TableColumnMeta, dictCodes: string[] = []): CodegenFieldConfig {
  const name = toCamelCase(column.name) || column.name;
  const dataType = column.dataType.toLowerCase();
  const label = column.comment.trim() || name;
  const base = {
    columnName: column.name,
    columnType: column.columnType,
    name,
    label,
    labelEn: label,
    nullable: column.nullable
  };

  if (column.name === 'id') {
    return {
      ...base,
      tsType: 'number',
      component: 'number',
      required: false,
      list: false,
      query: false,
      form: false,
      system: true,
      defaultValue: null
    };
  }

  if (column.name === 'created_at' || column.name === 'updated_at') {
    return {
      ...base,
      label: column.comment.trim() || (column.name === 'created_at' ? '创建时间' : '更新时间'),
      labelEn: column.comment.trim() || (column.name === 'created_at' ? 'Created At' : 'Updated At'),
      tsType: 'Date',
      component: 'datetime',
      required: false,
      list: column.name === 'created_at',
      query: false,
      form: false,
      system: true,
      defaultValue: null
    };
  }

  let tsType: CodegenFieldType = 'string';
  if (NUMERIC_TYPES.has(dataType)) tsType = 'number';
  else if (DATE_TYPES.has(dataType)) tsType = 'Date';

  let maxLength: number | undefined;
  if (tsType === 'string' && !TEXT_TYPES.has(dataType) && column.maxLength !== null) {
    maxLength = column.maxLength;
  }

  let component: CodegenFieldConfig['component'] = 'input';
  if (tsType === 'Date') {
    component = 'datetime';
  } else if (TEXT_TYPES.has(dataType)) {
    component = 'textarea';
  } else if (tsType === 'number') {
    const isFlag = dataType === 'tinyint' && /^(status|state|is_|has_|enabled)/i.test(column.name);
    component = isFlag ? 'switch' : 'number';
  }

  const form = component !== 'datetime';
  const defaultValue = form ? parseDefaultValue(column.defaultValue, tsType) : null;
  const required = form && !column.nullable && defaultValue === null;
  const list = component !== 'textarea';
  const query =
    form &&
    (component === 'switch' || (component === 'input' && /(name|title|code|no|sn|keyword)$/i.test(name)));
  // 列名与字典编码完全一致时自动绑定字典，未命中则不猜测，避免误绑
  const dictCode = dictCodes.includes(column.name) ? column.name : undefined;

  return {
    ...base,
    tsType,
    component,
    ...(maxLength !== undefined ? { maxLength } : {}),
    required,
    list,
    query,
    form,
    system: false,
    defaultValue,
    ...(dictCode ? { dictCode } : {})
  };
}

/** 根据表与列元信息推断一份完整的生成配置 */
export function inferSchema(
  table: TableMeta,
  columns: TableColumnMeta[],
  options: { dictCodes?: string[] } = {}
): CodegenSchema {
  const resourceName = toKebabCase(stripTablePrefix(table.name)) || toKebabCase(table.name) || 'resource';
  const moduleName = table.name.startsWith('sys_') ? 'system' : 'business';
  const entityName = toPascalCase(resourceName) || 'Resource';
  const businessName = table.comment.trim() || entityName;
  const fields = columns.map((column) => inferField(column, options.dictCodes ?? []));

  // 存在 parent_id 列时默认启用树形配置，父字段设为非必填并允许通过表单选择上级
  const parentField = fields.find((field) => !field.system && field.columnName === 'parent_id');
  let tree: CodegenSchema['tree'] = null;
  if (parentField) {
    parentField.required = false;
    parentField.query = false;
    const labelCandidate =
      fields.find((field) => field.name === 'name' && !field.system) ??
      fields.find((field) => field.tsType === 'string' && field.component === 'input' && !field.system);
    if (labelCandidate) {
      tree = { parentField: parentField.name, labelField: labelCandidate.name };
    }
  }

  return {
    tableName: table.name,
    tableComment: table.comment.trim(),
    moduleName,
    resourceName,
    entityName,
    businessName,
    businessNameEn: businessName,
    apiPath: `${moduleName}/${resourceName}s`,
    routePath: `/${moduleName}/${resourceName}`,
    parentMenuPath: moduleName === 'system' ? '/system' : '',
    parentMenuName: '',
    menuIcon: 'Document',
    menuSort: 10,
    fields,
    excel: false,
    tree,
    children: []
  };
}
