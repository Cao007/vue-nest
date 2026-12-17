/**
 * 代码生成跨端类型：前端工作台、后端接口与生成引擎共用同一份 Schema，
 * 字段配置只定义一次，避免前后端结构漂移。
 */

/** 字段可选的表单组件 */
export type CodegenFieldComponent = 'input' | 'textarea' | 'number' | 'switch' | 'datetime';

/** 字段对应的 TypeScript 类型 */
export type CodegenFieldType = 'string' | 'number' | 'boolean' | 'Date';

/** 字段的外键关联配置：前端生成下拉选择并回显标签 */
export interface CodegenRelationConfig {
  /** 关联目标表名，如 biz_category */
  tableName: string;
  /** 关联目标列表接口路径，如 business/categorys */
  apiPath: string;
  /** 下拉展示字段（目标实体属性名），如 name */
  labelField: string;
}

/** 单个字段的生成配置 */
export interface CodegenFieldConfig {
  /** 数据库列名，如 product_name */
  columnName: string;
  /** MySQL 完整列类型，如 varchar(64) */
  columnType: string;
  /** 实体属性名（小驼峰），如 productName */
  name: string;
  /** 中文标签 */
  label: string;
  /** 英文标签 */
  labelEn: string;
  /** TypeScript 类型 */
  tsType: CodegenFieldType;
  /** 表单组件 */
  component: CodegenFieldComponent;
  /** 字符串最大长度 */
  maxLength?: number;
  /** 是否必填 */
  required: boolean;
  /** 是否在列表展示 */
  list: boolean;
  /** 是否作为查询条件 */
  query: boolean;
  /** 是否进入新增/编辑表单（同时决定是否写入 DTO） */
  form: boolean;
  /** 是否系统字段（主键/创建更新时间）：不进入表单与 DTO */
  system: boolean;
  /** 数据库列是否可空 */
  nullable: boolean;
  /** 数据库默认值（简单字面量） */
  defaultValue?: string | null;
  /** 绑定的字典编码：列表用 DictTag、表单/查询用下拉选择 */
  dictCode?: string | null;
  /** 外键关联配置：目标资源接口与展示字段 */
  relation?: CodegenRelationConfig | null;
}

/** 树形表配置 */
export interface CodegenTreeConfig {
  /** 父节点字段名（实体属性名），如 parentId */
  parentField: string;
  /** 节点显示字段名（实体属性名），如 name */
  labelField: string;
}

/** 主子表的子表配置 */
export interface CodegenChildConfig {
  /** 子表表名 */
  tableName: string;
  /** 子资源标识（短横线命名） */
  resourceName: string;
  /** 子实体类名（大驼峰） */
  entityName: string;
  /** 中文业务名 */
  businessName: string;
  /** 英文业务名 */
  businessNameEn: string;
  /** 外键属性名（小驼峰），保存父表主键 */
  foreignKey: string;
  /** 外键列名（下划线命名） */
  foreignKeyColumn: string;
  /** 外键列类型（TypeORM 类型字符串），默认 int */
  foreignKeyType?: string;
  /** 子表字段配置（不含外键列与系统字段） */
  fields: CodegenFieldConfig[];
}

/** 一个资源的完整生成配置 */
export interface CodegenSchema {
  tableName: string;
  tableComment: string;
  /** 模块标识：同时作为权限前缀与前端页面目录，如 system */
  moduleName: string;
  /** 资源标识（短横线命名），如 product-type */
  resourceName: string;
  /** 实体类名（大驼峰），如 ProductType */
  entityName: string;
  /** 中文业务名，用于菜单、文案 */
  businessName: string;
  /** 英文业务名，用于英文菜单与文案 */
  businessNameEn: string;
  /** 接口路径前缀，如 business/products */
  apiPath: string;
  /** 前端路由地址，如 /business/product */
  routePath: string;
  /** 上级菜单 path，空串表示顶级菜单 */
  parentMenuPath: string;
  /** 上级菜单名称：当上级菜单不在 seed.ts 中时用于自动补建目录种子 */
  parentMenuName?: string;
  menuIcon: string;
  menuSort: number;
  fields: CodegenFieldConfig[];
  /** 是否生成 Excel 导出、模板下载与导入能力 */
  excel?: boolean;
  /** 树形表配置；未开启时为 null 或未定义 */
  tree?: CodegenTreeConfig | null;
  /** 主子表的子表配置列表 */
  children?: CodegenChildConfig[];
}

/** 生成文件的变更状态 */
export type CodegenFileStatus = 'create' | 'update' | 'unchanged' | 'conflict';

/** 单个生成文件（含合并后的完整内容与差异） */
export interface CodegenFileResult {
  /** 相对仓库根目录的 POSIX 路径 */
  path: string;
  status: CodegenFileStatus;
  /** 应用后写入文件的完整内容 */
  content: string;
  /** 应用前文件原有内容，文件不存在时为 null */
  originalContent: string | null;
  /** 统一差异格式文本，未变化时为空串 */
  diff: string;
}

/** 预览结果 */
export interface CodegenPreviewResult {
  files: CodegenFileResult[];
  warnings: string[];
}

/** 数据库表清单项 */
export interface CodegenTableItem {
  name: string;
  comment: string;
  engine: string;
  columns: number;
  tableRows: number;
  createdAt: string | null;
}

/** 写入记录中的文件条目 */
export interface CodegenApplyFile {
  path: string;
  action: 'create' | 'update';
  /** 写入完成后的内容哈希，用于撤销前校验文件是否被其他任务修改 */
  hash?: string;
}

/** 写入记录 */
export interface CodegenApplyRecord {
  id: string;
  createdAt: string;
  schema: CodegenSchema;
  files: CodegenApplyFile[];
  rolledBackAt?: string | null;
  /** 生成时使用的模板版本 */
  generatorVersion?: string;
  /** 生成时 Schema 的内容摘要 */
  schemaHash?: string;
}

/** 写入结果 */
export interface CodegenApplyResult {
  record: CodegenApplyRecord;
}

/** 可绑定的字典选项 */
export interface CodegenDictOption {
  code: string;
  name: string;
}

/** 关联/子表配置时的数据表列信息 */
export interface CodegenRelationColumn {
  name: string;
  label: string;
  dataType: string;
}

/** 关联/子表配置时的数据表候选项 */
export interface CodegenRelationTable {
  name: string;
  comment: string;
  columns: CodegenRelationColumn[];
}

/** 生成器运行环境信息 */
export interface CodegenMeta {
  /** 当前环境是否允许直接写入项目源码（仅开发环境为 true） */
  canApply: boolean;
  /** 可绑定的启用字典列表 */
  dicts?: CodegenDictOption[];
  /** 关联字段、主子表可选择的数据表及列 */
  relationTables?: CodegenRelationTable[];
}

/** 上级菜单可选项节点 */
export interface CodegenMenuNode {
  path: string;
  name: string;
  children?: CodegenMenuNode[];
}
