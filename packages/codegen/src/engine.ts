/**
 * 生成引擎：渲染模板 → 合并共享文件 → 计算差异 → 写入/撤销。
 * 所有文件操作都限制在工作区根目录内，预览阶段只读不写。
 */
import type {
  CodegenApplyRecord,
  CodegenApplyResult,
  CodegenFieldConfig,
  CodegenFileResult,
  CodegenFileStatus,
  CodegenPreviewResult,
  CodegenSchema
} from '@admin/shared';
import { strToU8, zipSync } from 'fflate';
import { createHash, randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { mergeApiTypes, mergeAppModule, mergeLocale, mergeMenuMap, mergeSeed } from './ast-merge';
import { createUnifiedDiff } from './diff';
import { formatCode } from './format';
import { renderBackendFiles } from './templates/backend';
import { GENERATED_MARKER, GENERATOR_VERSION, stampGeneratedMeta } from './templates/common';
import { renderFrontendFiles } from './templates/frontend';

/** 已存在的手写实体信息 */
export interface ExistingEntityInfo {
  className: string;
  importPath: string;
}

const NAME_PATTERNS = {
  tableName: /^[a-z][a-z0-9_]*$/,
  moduleName: /^[a-z][a-z0-9]*$/,
  resourceName: /^[a-z][a-z0-9-]*$/,
  entityName: /^[A-Z][A-Za-z0-9]*$/,
  apiPath: /^[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)+$/,
  routePath: /^\/[a-z][a-z0-9/-]*$/,
  fieldName: /^[a-z][A-Za-z0-9]*$/,
  columnName: /^[a-z][a-z0-9_]*$/,
  businessName: /^[^\u0000-\u001f\u007f\u2028\u2029'"`\\]+$/,
  enumValue: /^(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")(?:\s*,\s*(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"))*$/
};

const ALLOWED_TS_TYPES = new Set(['string', 'number', 'boolean', 'Date']);
const ALLOWED_COMPONENTS = new Set(['input', 'textarea', 'number', 'switch', 'datetime']);
const COLUMN_TYPE_BASES = new Set([
  'varchar',
  'char',
  'text',
  'tinytext',
  'mediumtext',
  'longtext',
  'json',
  'date',
  'datetime',
  'timestamp',
  'time',
  'decimal',
  'numeric',
  'double',
  'float',
  'tinyint',
  'smallint',
  'mediumint',
  'int',
  'integer',
  'bigint',
  'enum',
  'set',
  'blob',
  'tinyblob',
  'mediumblob',
  'longblob',
  'binary',
  'varbinary',
  'bit',
  'year'
]);
const FOREIGN_KEY_TYPES = new Set(['tinyint', 'smallint', 'mediumint', 'int', 'integer', 'bigint']);

/** 向上查找 pnpm-workspace.yaml 定位仓库根目录 */
export function resolveWorkspaceRoot(startDir = process.cwd()): string {
  let current = resolve(startDir);
  for (let depth = 0; depth < 10; depth += 1) {
    if (existsSync(join(current, 'pnpm-workspace.yaml'))) return current;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return resolve(startDir);
}

function checkPattern(label: string, value: string, pattern: RegExp): void {
  if (!value || !pattern.test(value)) throw new Error(`${label}不合法：${value || '(空)'}`);
}

/** 业务名用于菜单、注释与生成文案：限制长度并排除换行、引号、反斜杠等可破坏源码的字符 */
function validateBusinessName(label: string, value: string, maxLength: number, required = true): void {
  if (!value) {
    if (required) throw new Error(`${label}不能为空`);
    return;
  }
  if (typeof value !== 'string' || value.length > maxLength || !NAME_PATTERNS.businessName.test(value)) {
    throw new Error(`${label}不合法：${String(value).slice(0, 64)}`);
  }
}

/** 校验 MySQL 列类型片段，避免任意文本进入生成的装饰器选项 */
function validateColumnType(field: CodegenFieldConfig): void {
  if (typeof field.columnType !== 'string') {
    throw new Error(`列类型不合法：${field.name}`);
  }
  const match = field.columnType
    .trim()
    .toLowerCase()
    .match(/^([a-z]+)(?:\(([^)]*)\))?(?:\s+unsigned)?$/);
  const base = match?.[1];
  if (!base || !COLUMN_TYPE_BASES.has(base)) {
    throw new Error(`列类型不合法：${field.name}（${field.columnType}）`);
  }
  const args = match?.[2];
  if (args === undefined) return;
  const trimmed = args.trim();
  if (base === 'enum' || base === 'set') {
    if (!NAME_PATTERNS.enumValue.test(trimmed)) {
      throw new Error(`枚举列类型不合法：${field.name}（${field.columnType}）`);
    }
    return;
  }
  if (!/^\d+(?:\s*,\s*\d+)?$/.test(trimmed)) {
    throw new Error(`列长度/精度不合法：${field.name}（${field.columnType}）`);
  }
}

function validateFieldConfig(field: CodegenFieldConfig, fieldNames: Set<string>): void {
  checkPattern(`字段名 ${field.name}`, field.name, NAME_PATTERNS.fieldName);
  checkPattern(`列名 ${field.columnName}`, field.columnName, NAME_PATTERNS.columnName);
  if (fieldNames.has(field.name)) throw new Error(`字段名重复：${field.name}`);
  fieldNames.add(field.name);
  if (!ALLOWED_TS_TYPES.has(field.tsType)) throw new Error(`字段类型不合法：${field.name}`);
  if (!ALLOWED_COMPONENTS.has(field.component)) throw new Error(`表单组件不合法：${field.name}`);
  if (typeof field.label !== 'string' || !field.label) throw new Error(`字段标签不能为空：${field.name}`);
  if (field.labelEn !== undefined && typeof field.labelEn !== 'string') {
    throw new Error(`英文字段标签不合法：${field.name}`);
  }
  if (
    field.maxLength !== undefined &&
    field.maxLength !== null &&
    (!Number.isInteger(field.maxLength) || field.maxLength < 1 || field.maxLength > 65535)
  ) {
    throw new Error(`字段最大长度不合法：${field.name}`);
  }
  validateColumnType(field);
  if (field.defaultValue !== undefined && field.defaultValue !== null) {
    if (typeof field.defaultValue !== 'string') throw new Error(`默认值必须为字符串：${field.name}`);
    if (field.tsType === 'number' && !/^-?\d+(?:\.\d+)?$/.test(field.defaultValue.trim())) {
      throw new Error(`数字字段默认值不合法：${field.name}`);
    }
  }
  if (field.dictCode) {
    checkPattern(`字典编码 ${field.name}`, field.dictCode, /^[a-z][a-z0-9_-]*$/);
  }
  if (field.relation) {
    checkPattern(`关联表名 ${field.name}`, field.relation.tableName, NAME_PATTERNS.tableName);
    checkPattern(`关联接口路径 ${field.name}`, field.relation.apiPath, NAME_PATTERNS.apiPath);
    checkPattern(`关联展示字段 ${field.name}`, field.relation.labelField, NAME_PATTERNS.fieldName);
  }
}

/** 校验 Schema 中的标识符与路径，防止非法命名或越界写入 */
export function assertValidSchema(schema: CodegenSchema): void {
  const check = checkPattern;
  check('表名', schema.tableName, NAME_PATTERNS.tableName);
  check('模块标识', schema.moduleName, NAME_PATTERNS.moduleName);
  check('资源标识', schema.resourceName, NAME_PATTERNS.resourceName);
  check('实体类名', schema.entityName, NAME_PATTERNS.entityName);
  check('接口路径', schema.apiPath, NAME_PATTERNS.apiPath);
  check('路由地址', schema.routePath, NAME_PATTERNS.routePath);
  validateBusinessName('业务名', schema.businessName, 64);
  validateBusinessName('英文业务名', schema.businessNameEn, 128, false);
  if (schema.parentMenuPath) check('上级菜单路径', schema.parentMenuPath, NAME_PATTERNS.routePath);
  if (schema.parentMenuName) validateBusinessName('上级菜单名称', schema.parentMenuName, 64, false);
  if (schema.menuIcon && !/^[A-Za-z][A-Za-z0-9]*$/.test(schema.menuIcon)) {
    throw new Error(`菜单图标不合法：${schema.menuIcon}`);
  }
  if (!Number.isInteger(schema.menuSort) || schema.menuSort < 0) {
    throw new Error(`菜单排序不合法：${String(schema.menuSort)}`);
  }
  if (!Array.isArray(schema.fields) || schema.fields.length === 0) throw new Error('字段列表不能为空');
  const fieldNames = new Set<string>();
  for (const field of schema.fields) validateFieldConfig(field, fieldNames);

  if (schema.tree) {
    if (schema.children && schema.children.length > 0) {
      throw new Error('树形表暂不支持同时配置主子表');
    }
    const parent = schema.fields.find((field) => field.name === schema.tree!.parentField);
    if (!parent || parent.system) throw new Error(`树形父字段不存在：${schema.tree.parentField}`);
    if (parent.tsType !== 'number') throw new Error('树形父字段必须为数字类型');
    const label = schema.fields.find((field) => field.name === schema.tree!.labelField);
    if (!label || label.system) throw new Error(`树形显示字段不存在：${schema.tree.labelField}`);
  }

  const children = schema.children ?? [];
  if (children.length > 1) {
    throw new Error('当前版本主子表仅支持配置一个子表');
  }
  if (children.length > 0) {
    const childResources = new Set<string>();
    const childEntities = new Set<string>();
    for (const child of children) {
      check('子表表名', child.tableName, NAME_PATTERNS.tableName);
      check('子表资源标识', child.resourceName, NAME_PATTERNS.resourceName);
      check('子表实体类名', child.entityName, NAME_PATTERNS.entityName);
      check('子表外键字段', child.foreignKey, NAME_PATTERNS.fieldName);
      check('子表外键列', child.foreignKeyColumn, NAME_PATTERNS.columnName);
      const foreignKeyType = child.foreignKeyType || 'int';
      if (!FOREIGN_KEY_TYPES.has(foreignKeyType)) {
        throw new Error(`子表外键类型不合法：${foreignKeyType}`);
      }
      validateBusinessName(`子表业务名（${child.tableName}）`, child.businessName, 64);
      validateBusinessName(`子表英文业务名（${child.tableName}）`, child.businessNameEn, 128, false);
      if (child.tableName === schema.tableName) throw new Error('子表不能与主表为同一张表');
      if (child.resourceName === schema.resourceName)
        throw new Error(`子表资源标识不能与主表相同：${child.resourceName}`);
      if (childResources.has(child.resourceName)) throw new Error(`子表资源标识重复：${child.resourceName}`);
      if (childEntities.has(child.entityName)) throw new Error(`子表实体类名重复：${child.entityName}`);
      childResources.add(child.resourceName);
      childEntities.add(child.entityName);
      if (!Array.isArray(child.fields) || child.fields.length === 0) {
        throw new Error(`子表字段列表不能为空：${child.tableName}`);
      }
      const childFieldNames = new Set<string>();
      for (const field of child.fields) {
        if (field.name === child.foreignKey || field.columnName === child.foreignKeyColumn) {
          throw new Error(`子表字段不能包含外键列：${child.foreignKeyColumn}`);
        }
        validateFieldConfig(field, childFieldNames);
      }
    }
  }
}

/** 递归按键名排序序列化，保证同一份 Schema 的摘要稳定 */
function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const item = (value as Record<string, unknown>)[key];
      if (item !== undefined) result[key] = stableValue(item);
    }
    return result;
  }
  return value;
}

/** Schema 内容摘要：写入文件头与生成记录，用于识别模板/Schema 变更 */
export function computeSchemaHash(schema: CodegenSchema): string {
  return createHash('sha256')
    .update(JSON.stringify(stableValue(schema)))
    .digest('hex')
    .slice(0, 12);
}

/** 文件内容哈希：写入记录并用于并发冲突与撤销前校验 */
export function hashContent(content: string): string {
  return createHash('sha256').update(content).digest('hex');
}

/** 获取仓库级生成锁，避免多个写入/撤销任务同时修改共享文件 */
function acquireWorkspaceLock(workspaceRoot: string): () => void {
  const dir = join(workspaceRoot, '.codegen');
  mkdirSync(dir, { recursive: true });
  const lockPath = join(dir, 'lock');
  const create = (): void => {
    writeFileSync(lockPath, JSON.stringify({ pid: process.pid, at: Date.now() }), {
      encoding: 'utf8',
      flag: 'wx'
    });
  };
  try {
    create();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    // 超过 5 分钟的锁视为残留锁（进程异常退出），自动清理后重试一次
    if (Date.now() - statSync(lockPath).mtimeMs > 5 * 60 * 1000) {
      rmSync(lockPath, { force: true });
      create();
    } else {
      throw new Error('已有代码生成写入或撤销任务正在进行，请稍后重试');
    }
  }
  return () => {
    try {
      rmSync(lockPath, { force: true });
    } catch {
      // 释放锁失败不影响主流程
    }
  };
}

/** 校验路径必须落在工作区内，返回绝对路径 */
function assertInsideWorkspace(workspaceRoot: string, relativePath: string): string {
  const rootAbs = resolve(workspaceRoot);
  const abs = resolve(rootAbs, relativePath);
  if (abs !== rootAbs && !abs.startsWith(rootAbs + sep)) {
    throw new Error(`非法文件路径：${relativePath}`);
  }
  return abs;
}

/** 递归收集目录下的实体文件 */
function collectEntityFiles(dir: string, result: string[] = []): string[] {
  if (!existsSync(dir)) return result;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) collectEntityFiles(fullPath, result);
    else if (entry.isFile() && entry.name.endsWith('.entity.ts')) result.push(fullPath);
  }
  return result;
}

/** 查找表中已有的手写实体（忽略带生成标记的文件，便于重复生成时同步更新） */
export function findExistingEntity(workspaceRoot: string, tableName: string): ExistingEntityInfo | null {
  const modulesDir = join(workspaceRoot, 'apps/server/src/modules');
  for (const filePath of collectEntityFiles(modulesDir)) {
    const content = readFileSync(filePath, 'utf8');
    if (content.includes(GENERATED_MARKER)) continue;
    const tableMatch = content.match(/@Entity\(\s*['"]([^'"]+)['"]\s*\)/);
    if (!tableMatch || tableMatch[1] !== tableName) continue;
    const classMatch = content.match(/export\s+class\s+(\w+)/);
    if (!classMatch) continue;
    const relativePath = relative(join(workspaceRoot, 'apps/server/src'), filePath)
      .split(sep)
      .join('/')
      .replace(/\.ts$/, '');
    return { className: classMatch[1], importPath: `@/${relativePath}` };
  }
  return null;
}

/** 生成产物中可识别归属的标记：实体表名、控制器接口路径与前端接口地址 */
const ENTITY_TABLE_PATTERN = /@Entity\(\s*['"]([^'"]+)['"]\s*\)/;
const CONTROLLER_PATH_PATTERN = /@Controller\(\s*['"]([^'"]+)['"]\s*\)/;
const API_URL_PATTERN = /url:\s*['"`]\/([a-z0-9-]+(?:\/[a-z0-9-]+)*)/g;

/**
 * 校验目标资源是否已被另一张表占用：模块目录与前端接口文件只按 resourceName 命名，
 * sys_product 与 biz_product 会落到同一批路径，命中其他表的生成产物时必须报错而不是静默覆盖。
 */
function assertResourceOwnership(workspaceRoot: string, schema: CodegenSchema): void {
  const expectedTables = new Set([
    schema.tableName,
    ...(schema.children ?? []).map((child) => child.tableName)
  ]);
  const moduleDir = join(workspaceRoot, 'apps/server/src/modules', schema.resourceName);
  let entityProvesOwnership = false;
  for (const filePath of collectEntityFiles(moduleDir)) {
    const content = readFileSync(filePath, 'utf8');
    if (!content.includes(GENERATED_MARKER)) continue;
    const tableName = content.match(ENTITY_TABLE_PATTERN)?.[1];
    if (!tableName) continue;
    if (!expectedTables.has(tableName)) {
      throw new Error(
        `模块目录 apps/server/src/modules/${schema.resourceName} 下已存在数据表 ${tableName} 的生成产物，本次生成的数据表为 ${schema.tableName}；请调整 moduleName 或 resourceName 后重试，避免覆盖已有代码`
      );
    }
    entityProvesOwnership = true;
  }
  if (entityProvesOwnership) return;

  // 模块目录里没有可证明归属的生成实体时，再按接口路径识别其他模块的同名产物
  const targets = [
    join(moduleDir, `${schema.resourceName}.controller.ts`),
    join(workspaceRoot, 'apps/web/src/api', `${schema.resourceName}.ts`)
  ];
  for (const target of targets) {
    if (!existsSync(target)) continue;
    const content = readFileSync(target, 'utf8');
    if (!content.includes(GENERATED_MARKER)) continue;
    const controllerPath = content.match(CONTROLLER_PATH_PATTERN)?.[1];
    const urls = [...content.matchAll(API_URL_PATTERN)].map((item) => item[1]);
    const foreign =
      controllerPath && controllerPath !== schema.apiPath
        ? controllerPath
        : urls.length > 0 &&
            !urls.some((url) => url === schema.apiPath || url.startsWith(`${schema.apiPath}/`))
          ? urls[0]
          : null;
    if (foreign) {
      throw new Error(
        `文件 ${relative(workspaceRoot, target).split(sep).join('/')} 已存在接口 ${foreign} 的生成产物，本次生成的接口路径为 ${schema.apiPath}；请调整 moduleName 或 resourceName 后重试，避免覆盖已有代码`
      );
    }
  }
}

/** 构建一个独占生成文件的结果（含状态与差异） */
async function buildOwnedFile(
  workspaceRoot: string,
  relativePath: string,
  rawContent: string,
  parser: 'typescript' | 'vue'
): Promise<CodegenFileResult> {
  const content = await formatCode(rawContent, parser);
  const abs = assertInsideWorkspace(workspaceRoot, relativePath);
  const originalContent = existsSync(abs) ? readFileSync(abs, 'utf8') : null;

  let status: CodegenFileStatus;
  if (originalContent === null) status = 'create';
  else if (originalContent === content) status = 'unchanged';
  else if (originalContent.includes(GENERATED_MARKER)) status = 'update';
  else status = 'conflict';

  const diff = createUnifiedDiff(relativePath, originalContent ?? '', content);
  return { path: relativePath, status, content, originalContent, diff };
}

/** 构建一个经 AST 合并后的共享文件结果 */
async function buildMergedFile(
  workspaceRoot: string,
  relativePath: string,
  merge: (original: string) => { content: string; warnings?: string[] },
  warnings: string[]
): Promise<CodegenFileResult> {
  const abs = assertInsideWorkspace(workspaceRoot, relativePath);
  if (!existsSync(abs)) throw new Error(`未找到项目文件：${relativePath}`);
  const originalContent = readFileSync(abs, 'utf8');
  const merged = merge(originalContent);
  if (merged.warnings?.length) warnings.push(...merged.warnings);
  const content = await formatCode(merged.content, 'typescript');
  const status: CodegenFileStatus = content === originalContent ? 'unchanged' : 'update';
  const diff = status === 'unchanged' ? '' : createUnifiedDiff(relativePath, originalContent, content);
  return { path: relativePath, status, content, originalContent, diff };
}

/** 预览生成结果：只计算文件内容与差异，不写入磁盘 */
export async function previewGeneration(
  schema: CodegenSchema,
  workspaceRoot: string
): Promise<CodegenPreviewResult> {
  assertValidSchema(schema);
  assertResourceOwnership(workspaceRoot, schema);
  const warnings: string[] = [];
  const existingEntity = findExistingEntity(workspaceRoot, schema.tableName);
  if (existingEntity) {
    warnings.push(
      `检测到已有手写实体 ${existingEntity.className}（${existingEntity.importPath}），已跳过实体生成，其余文件复用该实体`
    );
  }

  const existingChildren: Record<string, ExistingEntityInfo> = {};
  for (const child of schema.children ?? []) {
    const info = findExistingEntity(workspaceRoot, child.tableName);
    if (info) {
      existingChildren[child.tableName] = info;
      warnings.push(
        `检测到子表 ${child.tableName} 已有手写实体 ${info.className}（${info.importPath}），已跳过子表实体生成，其余子表文件复用该实体`
      );
    }
  }

  const schemaHash = computeSchemaHash(schema);
  const rendered = [
    ...renderBackendFiles(schema, {
      existingEntity: existingEntity ?? undefined,
      existingChildren
    }),
    ...renderFrontendFiles(schema)
  ].map((file) => ({
    ...file,
    content: stampGeneratedMeta(file.content, file.parser, schemaHash)
  }));
  const ownedFiles = await Promise.all(
    rendered.map((file) => buildOwnedFile(workspaceRoot, file.path, file.content, file.parser))
  );

  const appModule = await buildMergedFile(
    workspaceRoot,
    'apps/server/src/app.module.ts',
    (original) => ({ content: mergeAppModule(original, schema) }),
    warnings
  );
  const seed = await buildMergedFile(
    workspaceRoot,
    'apps/server/src/database/seed.ts',
    (original) => mergeSeed(original, schema),
    warnings
  );
  const zhLocale = await buildMergedFile(
    workspaceRoot,
    'apps/web/src/locales/zh-CN.ts',
    (original) => ({ content: mergeLocale(original, schema, 'zh') }),
    warnings
  );
  const enLocale = await buildMergedFile(
    workspaceRoot,
    'apps/web/src/locales/en-US.ts',
    (original) => ({ content: mergeLocale(original, schema, 'en') }),
    warnings
  );
  const menuMap = await buildMergedFile(
    workspaceRoot,
    'apps/web/src/locales/menu.ts',
    (original) => ({ content: mergeMenuMap(original, schema) }),
    warnings
  );
  const apiTypes = await buildMergedFile(
    workspaceRoot,
    'apps/web/src/api/types.ts',
    (original) => ({ content: mergeApiTypes(original, schema) }),
    warnings
  );

  return {
    files: [...ownedFiles, appModule, seed, zhLocale, enLocale, menuMap, apiTypes],
    warnings
  };
}

function recordsDir(workspaceRoot: string): string {
  return join(workspaceRoot, '.codegen', 'records');
}

/** 撤销创建类文件后清理变空的目录（不越过工作区根目录） */
function cleanupEmptyDirs(startDir: string, stopAt: string): void {
  let current = startDir;
  const rootAbs = resolve(stopAt);
  while (current !== rootAbs && current.startsWith(rootAbs + sep)) {
    if (!existsSync(current)) {
      current = dirname(current);
      continue;
    }
    if (readdirSync(current).length > 0) break;
    rmdirSync(current);
    current = dirname(current);
  }
}

/** 写入项目源码并保存备份与记录 */
export async function applyGeneration(
  schema: CodegenSchema,
  workspaceRoot: string,
  options: { overwrite?: boolean } = {}
): Promise<CodegenApplyResult> {
  const releaseLock = acquireWorkspaceLock(workspaceRoot);
  try {
    const preview = await previewGeneration(schema, workspaceRoot);
    const conflicts = preview.files.filter((file) => file.status === 'conflict');
    if (conflicts.length > 0 && !options.overwrite) {
      throw new Error(
        `以下文件已存在且不是生成产物，请确认后再覆盖：${conflicts.map((file) => file.path).join('、')}`
      );
    }
    const pending = preview.files.filter((file) => file.status !== 'unchanged');
    if (pending.length === 0) throw new Error('没有需要写入的变更');

    // 写入前基线校验：预览后若有其他任务修改了目标文件，直接拒绝，避免覆盖他人改动
    const changedPaths: string[] = [];
    for (const file of pending) {
      const abs = assertInsideWorkspace(workspaceRoot, file.path);
      const current = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
      if (current !== file.originalContent) changedPaths.push(file.path);
    }
    if (changedPaths.length > 0) {
      throw new Error(`以下文件在预览后已被其他任务修改，请重新预览后再写入：${changedPaths.join('、')}`);
    }

    const id = `${new Date()
      .toISOString()
      .replace(/[-:.TZ]/g, '')
      .slice(0, 14)}-${randomUUID().slice(0, 8)}`;
    const record: CodegenApplyRecord = {
      id,
      createdAt: new Date().toISOString(),
      schema,
      generatorVersion: GENERATOR_VERSION,
      schemaHash: computeSchemaHash(schema),
      files: []
    };

    // 写入必须原子：任一步失败都要把已处理的文件还原，避免留下既无记录也无法撤销的半成品源码
    const processed: Array<{ abs: string; originalContent: string | null }> = [];
    try {
      for (const file of pending) {
        const abs = assertInsideWorkspace(workspaceRoot, file.path);
        const isCreate = file.originalContent === null;
        if (!isCreate) {
          const backupPath = assertInsideWorkspace(workspaceRoot, join('.codegen', 'backups', id, file.path));
          mkdirSync(dirname(backupPath), { recursive: true });
          writeFileSync(backupPath, file.originalContent as string, 'utf8');
        }
        mkdirSync(dirname(abs), { recursive: true });
        // 先登记再写入：写入中途失败时目标文件可能已被写坏，同样需要还原
        processed.push({ abs, originalContent: file.originalContent });
        writeFileSync(abs, file.content, 'utf8');
        record.files.push({
          path: file.path,
          action: isCreate ? 'create' : 'update',
          hash: hashContent(file.content)
        });
      }
    } catch (error) {
      for (const item of [...processed].reverse()) {
        try {
          if (item.originalContent === null) {
            if (existsSync(item.abs)) {
              rmSync(item.abs);
              cleanupEmptyDirs(dirname(item.abs), workspaceRoot);
            }
          } else {
            mkdirSync(dirname(item.abs), { recursive: true });
            writeFileSync(item.abs, item.originalContent, 'utf8');
          }
        } catch {
          // 还原失败不掩盖原始错误，由调用方根据报错人工处理
        }
      }
      throw error;
    }

    mkdirSync(recordsDir(workspaceRoot), { recursive: true });
    writeFileSync(join(recordsDir(workspaceRoot), `${id}.json`), JSON.stringify(record, null, 2), 'utf8');
    return { record };
  } finally {
    releaseLock();
  }
}

/** 加载生成记录文件 */
function readRecord(
  workspaceRoot: string,
  recordId: string
): { record: CodegenApplyRecord; filePath: string } {
  if (!/^[a-zA-Z0-9-]+$/.test(recordId)) throw new Error('生成记录编号不合法');
  const filePath = join(recordsDir(workspaceRoot), `${recordId}.json`);
  if (!existsSync(filePath)) throw new Error('生成记录不存在');
  return { record: JSON.parse(readFileSync(filePath, 'utf8')) as CodegenApplyRecord, filePath };
}

/** 撤销一次生成：恢复被修改的文件备份，删除新建的文件 */
export async function rollbackGeneration(
  recordId: string,
  workspaceRoot: string
): Promise<CodegenApplyRecord> {
  const releaseLock = acquireWorkspaceLock(workspaceRoot);
  try {
    const { record, filePath } = readRecord(workspaceRoot, recordId);
    if (record.rolledBackAt) throw new Error('该生成记录已经撤销过');

    // 撤销前校验：生成后若目标文件又被其他任务修改，不做任何改动直接拒绝，避免回滚他人代码
    const modifiedPaths: string[] = [];
    for (const file of record.files) {
      const abs = assertInsideWorkspace(workspaceRoot, file.path);
      if (file.action === 'update') {
        const backupPath = assertInsideWorkspace(
          workspaceRoot,
          join('.codegen', 'backups', record.id, file.path)
        );
        if (!existsSync(backupPath)) throw new Error(`缺少备份文件，无法恢复：${file.path}`);
      }
      if (!file.hash) continue;
      if (file.action === 'create') {
        if (existsSync(abs) && hashContent(readFileSync(abs, 'utf8')) !== file.hash) {
          modifiedPaths.push(file.path);
        }
      } else if (!existsSync(abs) || hashContent(readFileSync(abs, 'utf8')) !== file.hash) {
        modifiedPaths.push(file.path);
      }
    }
    if (modifiedPaths.length > 0) {
      throw new Error(`以下文件在生成后已被修改，无法安全撤销，请手工处理：${modifiedPaths.join('、')}`);
    }

    for (const file of [...record.files].reverse()) {
      const abs = assertInsideWorkspace(workspaceRoot, file.path);
      if (file.action === 'create') {
        if (existsSync(abs)) {
          rmSync(abs);
          cleanupEmptyDirs(dirname(abs), workspaceRoot);
        }
      } else {
        const backupPath = assertInsideWorkspace(
          workspaceRoot,
          join('.codegen', 'backups', record.id, file.path)
        );
        mkdirSync(dirname(abs), { recursive: true });
        writeFileSync(abs, readFileSync(backupPath, 'utf8'), 'utf8');
      }
    }

    record.rolledBackAt = new Date().toISOString();
    writeFileSync(filePath, JSON.stringify(record, null, 2), 'utf8');
    return record;
  } finally {
    releaseLock();
  }
}

/** 列出全部生成记录（按时间倒序） */
export async function listGenerationRecords(workspaceRoot: string): Promise<CodegenApplyRecord[]> {
  const dir = recordsDir(workspaceRoot);
  if (!existsSync(dir)) return [];
  const records: CodegenApplyRecord[] = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    try {
      const parsed = JSON.parse(readFileSync(join(dir, name), 'utf8')) as CodegenApplyRecord;
      if (parsed && parsed.id) records.push(parsed);
    } catch {
      // 跳过损坏的记录文件，不影响其余记录读取
    }
  }
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** 把本次生成涉及的全部文件打包为 zip 字节流 */
export async function buildZip(schema: CodegenSchema, workspaceRoot: string): Promise<Uint8Array> {
  const preview = await previewGeneration(schema, workspaceRoot);
  const entries: Record<string, Uint8Array> = {};
  for (const file of preview.files) {
    entries[file.path] = strToU8(file.content);
  }
  return zipSync(entries, { level: 6 });
}
