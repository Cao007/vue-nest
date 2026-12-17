/**
 * 代码生成服务：数据库表反查、生成 Schema 推断、预览/写入/撤销/打包。
 * 生成引擎位于 @admin/codegen，本服务只负责数据源探查、权限与环境校验以及 HTTP 适配。
 */
import { BusinessException } from '@/common/exceptions/business.exception';
import {
  applyGeneration,
  buildZip,
  inferSchema,
  listGenerationRecords,
  previewGeneration,
  resolveWorkspaceRoot,
  rollbackGeneration,
  type TableColumnMeta
} from '@admin/codegen';
import type {
  CodegenApplyRecord,
  CodegenApplyResult,
  CodegenMenuNode,
  CodegenMeta,
  CodegenPreviewResult,
  CodegenSchema,
  CodegenTableItem
} from '@admin/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import dayjs from 'dayjs';
import { DataSource } from 'typeorm';
import { PermissionService } from '@/modules/permission/permission.service';
import { ApplyCodegenDto, QueryCodegenTablesDto } from './dto/generator.dto';

interface TableRow {
  name: string;
  comment: string;
  engine: string | null;
  tableRows: number | string | null;
  createdAt: Date | string | null;
  columns: number | string;
}

interface ColumnRow {
  name: string;
  dataType: string;
  columnType: string;
  nullable: string;
  key: string | null;
  extra: string | null;
  defaultValue: string | null;
  comment: string | null;
  maxLength: number | string | null;
}

@Injectable()
export class GeneratorService {
  private readonly workspaceRoot: string;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly permissionService: PermissionService
  ) {
    this.workspaceRoot = resolveWorkspaceRoot(process.cwd());
  }

  /** 当前环境是否允许直接写入源码（仅非生产环境允许），并返回字典与关联表可选项 */
  async getMeta(): Promise<CodegenMeta> {
    const env = this.configService.get<string>('app.env') ?? 'development';
    const canApply = env !== 'production';

    let dicts: NonNullable<CodegenMeta['dicts']> = [];
    try {
      dicts = (await this.dataSource.query(
        `SELECT code, name FROM sys_dict_type WHERE status = 1 ORDER BY id ASC`
      )) as Array<{ code: string; name: string }>;
    } catch {
      dicts = [];
    }

    let relationTables: NonNullable<CodegenMeta['relationTables']> = [];
    try {
      const rows = (await this.dataSource.query(
        `SELECT t.TABLE_NAME AS name,
                t.TABLE_COMMENT AS comment,
                c.COLUMN_NAME AS columnName,
                c.COLUMN_COMMENT AS columnComment,
                c.DATA_TYPE AS dataType
           FROM information_schema.TABLES t
           JOIN information_schema.COLUMNS c
             ON c.TABLE_SCHEMA = t.TABLE_SCHEMA
            AND c.TABLE_NAME = t.TABLE_NAME
          WHERE t.TABLE_SCHEMA = DATABASE()
            AND t.TABLE_TYPE = 'BASE TABLE'
          ORDER BY t.TABLE_NAME ASC, c.ORDINAL_POSITION ASC`
      )) as Array<{
        name: string;
        comment: string | null;
        columnName: string;
        columnComment: string | null;
        dataType: string;
      }>;
      const tableMap = new Map<string, NonNullable<CodegenMeta['relationTables']>[number]>();
      for (const row of rows) {
        let table = tableMap.get(row.name);
        if (!table) {
          table = { name: row.name, comment: row.comment ?? '', columns: [] };
          tableMap.set(row.name, table);
        }
        table.columns.push({
          name: row.columnName,
          label: row.columnComment ?? row.columnName,
          dataType: String(row.dataType).toLowerCase()
        });
      }
      relationTables = [...tableMap.values()];
    } catch {
      relationTables = [];
    }

    return { canApply, dicts, relationTables };
  }

  /** 查询当前数据库的全部业务表（含行数与字段数） */
  async listTables(query: QueryCodegenTablesDto): Promise<CodegenTableItem[]> {
    const keyword = query.keyword?.trim();
    const params: string[] = [];
    let keywordCondition = '';
    if (keyword) {
      keywordCondition = 'AND (t.TABLE_NAME LIKE ? OR t.TABLE_COMMENT LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    const rows = (await this.dataSource.query(
      `SELECT t.TABLE_NAME AS name,
              t.TABLE_COMMENT AS comment,
              t.ENGINE AS engine,
              t.TABLE_ROWS AS tableRows,
              t.CREATE_TIME AS createdAt,
              (SELECT COUNT(*)
                 FROM information_schema.COLUMNS c
                WHERE c.TABLE_SCHEMA = t.TABLE_SCHEMA
                  AND c.TABLE_NAME = t.TABLE_NAME) AS columns
         FROM information_schema.TABLES t
        WHERE t.TABLE_SCHEMA = DATABASE()
          AND t.TABLE_TYPE = 'BASE TABLE'
          ${keywordCondition}
        ORDER BY t.TABLE_NAME ASC`,
      params
    )) as TableRow[];

    return rows.map((row) => ({
      name: row.name,
      comment: row.comment ?? '',
      engine: row.engine ?? '',
      columns: Number(row.columns ?? 0),
      tableRows: Number(row.tableRows ?? 0),
      createdAt: row.createdAt ? dayjs(row.createdAt).format('YYYY-MM-DD HH:mm:ss') : null
    }));
  }

  /** 按表结构推断默认生成 Schema（字段名、组件、查询列等可继续在页面调整） */
  async getTableSchema(tableName: string): Promise<CodegenSchema> {
    if (!/^[a-z][a-z0-9_]*$/.test(tableName)) {
      throw BusinessException.badRequest('表名不合法');
    }
    const tableRows = (await this.dataSource.query(
      `SELECT TABLE_NAME AS name, TABLE_COMMENT AS comment
         FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_TYPE = 'BASE TABLE'
          AND TABLE_NAME = ?
        LIMIT 1`,
      [tableName]
    )) as Array<{ name: string; comment: string | null }>;
    if (tableRows.length === 0) throw BusinessException.notFound('数据表不存在');

    const columnRows = (await this.dataSource.query(
      `SELECT COLUMN_NAME AS name,
              DATA_TYPE AS dataType,
              COLUMN_TYPE AS columnType,
              IS_NULLABLE AS nullable,
              COLUMN_KEY AS \`key\`,
              EXTRA AS extra,
              COLUMN_DEFAULT AS defaultValue,
              COLUMN_COMMENT AS comment,
              CHARACTER_MAXIMUM_LENGTH AS maxLength
         FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = ?
        ORDER BY ORDINAL_POSITION ASC`,
      [tableName]
    )) as ColumnRow[];

    const columns: TableColumnMeta[] = columnRows.map((row) => ({
      name: row.name,
      dataType: String(row.dataType).toLowerCase(),
      columnType: row.columnType,
      nullable: row.nullable === 'YES',
      key: row.key ?? '',
      extra: row.extra ?? '',
      defaultValue:
        row.defaultValue === null || row.defaultValue === undefined ? null : String(row.defaultValue),
      comment: row.comment ?? '',
      maxLength: row.maxLength === null || row.maxLength === undefined ? null : Number(row.maxLength)
    }));

    let dictCodes: string[] = [];
    try {
      const dictRows = (await this.dataSource.query(
        `SELECT code FROM sys_dict_type WHERE status = 1 ORDER BY id ASC`
      )) as Array<{ code: string }>;
      dictCodes = dictRows.map((row) => row.code);
    } catch {
      dictCodes = [];
    }

    return inferSchema({ name: tableRows[0].name, comment: tableRows[0].comment ?? '' }, columns, {
      dictCodes
    });
  }

  /** 查询可作为上级挂载的菜单树（目录与页面，不含按钮） */
  async listMenus(): Promise<CodegenMenuNode[]> {
    const rows = (await this.dataSource.query(
      `SELECT id, parent_id AS parentId, name, path
         FROM sys_menu
        WHERE type IN ('dir', 'menu')
          AND status = 1
          AND path <> ''
        ORDER BY sort ASC, id ASC`
    )) as Array<{ id: number; parentId: number; name: string; path: string }>;

    const nodeMap = new Map<number, { parentId: number; node: CodegenMenuNode }>();
    for (const row of rows) {
      nodeMap.set(row.id, {
        parentId: row.parentId,
        node: { path: row.path, name: row.name, children: [] }
      });
    }
    const roots: CodegenMenuNode[] = [];
    for (const entry of nodeMap.values()) {
      const parent = nodeMap.get(entry.parentId);
      if (parent) parent.node.children?.push(entry.node);
      else roots.push(entry.node);
    }
    return roots;
  }

  /** 预览生成结果（只读，不写任何文件） */
  async preview(schema: CodegenSchema): Promise<CodegenPreviewResult> {
    return this.run(() => previewGeneration(schema, this.workspaceRoot));
  }

  /** 写入项目源码并生成备份与记录 */
  async apply(dto: ApplyCodegenDto): Promise<CodegenApplyResult> {
    this.assertCanApply();
    return this.run(() =>
      applyGeneration(dto.schema, this.workspaceRoot, { overwrite: dto.overwrite ?? false })
    );
  }

  /** 撤销某次写入：恢复/删除源码文件，并清理此前由 pnpm seed 写入数据库的菜单与按钮权限 */
  async rollback(recordId: string): Promise<CodegenApplyRecord> {
    this.assertCanApply();
    const records = await this.run(() => listGenerationRecords(this.workspaceRoot));
    const existing = records.find((item) => item.id === recordId);
    if (!existing) throw BusinessException.notFound('生成记录不存在');
    // 记录已标记撤销时跳过文件撤销，只重做数据库菜单清理（幂等），保证上次清理失败后可以重试
    const record = existing.rolledBackAt
      ? existing
      : await this.run(() => rollbackGeneration(recordId, this.workspaceRoot));
    try {
      await this.removeGeneratedMenus(record.schema);
    } catch (error) {
      throw BusinessException.business(`源码文件已撤销，但清理数据库菜单失败：${(error as Error).message}`);
    }
    return record;
  }

  /**
   * 清理某次生成对应的菜单与按钮权限：
   * 只匹配生成器写入的 path + component 组合，并只在该菜单之下删除生成器写入的按钮权限，
   * 避免误删其他菜单下同权限码的按钮，并刷新权限缓存版本。
   */
  private async removeGeneratedMenus(schema: CodegenSchema): Promise<void> {
    const permPrefix = `${schema.moduleName}:${schema.resourceName}`;
    const component = `${schema.moduleName}/${schema.resourceName}/index`;
    const menuRows = (await this.dataSource.query(
      `SELECT id FROM sys_menu WHERE type = 'menu' AND path = ? AND component = ?`,
      [schema.routePath, component]
    )) as Array<{ id: number }>;
    // 菜单行不存在时不做按权限码的全局兜底删除，避免误删其他菜单下的按钮
    const menuIds = [...new Set(menuRows.map((row) => Number(row.id)))];
    if (menuIds.length === 0) return;
    const placeholders = menuIds.map(() => '?').join(',');

    // 生成菜单下若挂有手工子页面，删除会让其下按钮悬空，直接拒绝并提示人工处理
    const manualRows = (await this.dataSource.query(
      `SELECT name FROM sys_menu WHERE parent_id IN (${placeholders}) AND type <> 'button'`,
      menuIds
    )) as Array<{ name: string }>;
    if (manualRows.length > 0) {
      throw BusinessException.business(
        `生成菜单下存在手工子页面（${manualRows.map((row) => row.name).join('、')}），请先移除后再撤销，避免其下按钮悬空`
      );
    }

    const actions = ['create', 'update', 'delete', ...(schema.excel ? ['export', 'import'] : [])];
    const buttonRows = (await this.dataSource.query(
      `SELECT id FROM sys_menu
        WHERE type = 'button'
          AND parent_id IN (${placeholders})
          AND permission IN (${actions.map(() => '?').join(', ')})`,
      [...menuIds, ...actions.map((action) => `${permPrefix}:${action}`)]
    )) as Array<{ id: number }>;

    const ids = [...new Set([...menuIds, ...buttonRows.map((row) => Number(row.id))])];

    const idPlaceholders = ids.map(() => '?').join(',');
    await this.dataSource.transaction(async (manager) => {
      await manager.query(`DELETE FROM sys_role_menu WHERE menu_id IN (${idPlaceholders})`, ids);
      await manager.query(`DELETE FROM sys_menu WHERE id IN (${idPlaceholders})`, ids);
    });
    await this.permissionService.bumpVersion();
  }

  /** 查看写入记录 */
  async records(): Promise<CodegenApplyRecord[]> {
    return this.run(() => listGenerationRecords(this.workspaceRoot));
  }

  /** 打包生成文件为 ZIP */
  async download(schema: CodegenSchema): Promise<Buffer> {
    const zip = await this.run(() => buildZip(schema, this.workspaceRoot));
    return Buffer.from(zip);
  }

  /** 生产环境禁止修改源码，统一在服务层拦截 */
  private assertCanApply(): void {
    const env = this.configService.get<string>('app.env') ?? 'development';
    if (env === 'production') {
      throw BusinessException.business('生产环境仅支持预览与下载，禁止直接写入源码');
    }
  }

  /** 把引擎抛出的普通错误转换为业务异常，统一走全局异常过滤器 */
  private async run<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      throw BusinessException.business((error as Error).message || '代码生成失败');
    }
  }
}
