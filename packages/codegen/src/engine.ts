/**
 * 生成引擎：渲染模板 → 合并共享文件 → 计算差异 → 写入/撤销。
 * 所有文件操作都限制在工作区根目录内，预览阶段只读不写。
 */
import type {
  CodegenApplyRecord,
  CodegenApplyResult,
  CodegenFileResult,
  CodegenFileStatus,
  CodegenPreviewResult,
  CodegenSchema
} from '@admin/shared';
import { strToU8, zipSync } from 'fflate';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { mergeApiTypes, mergeAppModule, mergeLocale, mergeMenuMap, mergeSeed } from './ast-merge';
import { createUnifiedDiff } from './diff';
import { formatCode } from './format';
import { renderBackendFiles } from './templates/backend';
import { GENERATED_MARKER } from './templates/common';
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
  columnName: /^[a-z][a-z0-9_]*$/
};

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

/** 校验 Schema 中的标识符与路径，防止非法命名或越界写入 */
export function assertValidSchema(schema: CodegenSchema): void {
  const check = (label: string, value: string, pattern: RegExp): void => {
    if (!value || !pattern.test(value)) throw new Error(`${label}不合法：${value || '(空)'}`);
  };
  check('表名', schema.tableName, NAME_PATTERNS.tableName);
  check('模块标识', schema.moduleName, NAME_PATTERNS.moduleName);
  check('资源标识', schema.resourceName, NAME_PATTERNS.resourceName);
  check('实体类名', schema.entityName, NAME_PATTERNS.entityName);
  check('接口路径', schema.apiPath, NAME_PATTERNS.apiPath);
  check('路由地址', schema.routePath, NAME_PATTERNS.routePath);
  if (!schema.businessName) throw new Error('业务名不能为空');
  if (!Array.isArray(schema.fields) || schema.fields.length === 0) throw new Error('字段列表不能为空');
  const fieldNames = new Set<string>();
  for (const field of schema.fields) {
    check(`字段名 ${field.name}`, field.name, NAME_PATTERNS.fieldName);
    check(`列名 ${field.columnName}`, field.columnName, NAME_PATTERNS.columnName);
    if (fieldNames.has(field.name)) throw new Error(`字段名重复：${field.name}`);
    fieldNames.add(field.name);
  }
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
  const warnings: string[] = [];
  const existingEntity = findExistingEntity(workspaceRoot, schema.tableName);
  if (existingEntity) {
    warnings.push(
      `检测到已有手写实体 ${existingEntity.className}（${existingEntity.importPath}），已跳过实体生成，其余文件复用该实体`
    );
  }

  const rendered = [
    ...renderBackendFiles(schema, { existingEntity: existingEntity ?? undefined }),
    ...renderFrontendFiles(schema)
  ];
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
  const preview = await previewGeneration(schema, workspaceRoot);
  const conflicts = preview.files.filter((file) => file.status === 'conflict');
  if (conflicts.length > 0 && !options.overwrite) {
    throw new Error(
      `以下文件已存在且不是生成产物，请确认后再覆盖：${conflicts.map((file) => file.path).join('、')}`
    );
  }
  const pending = preview.files.filter((file) => file.status !== 'unchanged');
  if (pending.length === 0) throw new Error('没有需要写入的变更');

  const id = `${new Date()
    .toISOString()
    .replace(/[-:.TZ]/g, '')
    .slice(0, 14)}-${randomUUID().slice(0, 8)}`;
  const record: CodegenApplyRecord = {
    id,
    createdAt: new Date().toISOString(),
    schema,
    files: []
  };

  for (const file of pending) {
    const abs = assertInsideWorkspace(workspaceRoot, file.path);
    const isCreate = file.originalContent === null;
    if (!isCreate) {
      const backupPath = assertInsideWorkspace(workspaceRoot, join('.codegen', 'backups', id, file.path));
      mkdirSync(dirname(backupPath), { recursive: true });
      writeFileSync(backupPath, file.originalContent as string, 'utf8');
    }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, file.content, 'utf8');
    record.files.push({ path: file.path, action: isCreate ? 'create' : 'update' });
  }

  mkdirSync(recordsDir(workspaceRoot), { recursive: true });
  writeFileSync(join(recordsDir(workspaceRoot), `${id}.json`), JSON.stringify(record, null, 2), 'utf8');
  return { record };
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
  const { record, filePath } = readRecord(workspaceRoot, recordId);
  if (record.rolledBackAt) throw new Error('该生成记录已经撤销过');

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
      if (!existsSync(backupPath)) throw new Error(`缺少备份文件，无法恢复：${file.path}`);
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, readFileSync(backupPath, 'utf8'), 'utf8');
    }
  }

  record.rolledBackAt = new Date().toISOString();
  writeFileSync(filePath, JSON.stringify(record, null, 2), 'utf8');
  return record;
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
