/**
 * 代码生成跨端类型：前端工作台、后端接口与生成引擎共用同一份 Schema，
 * 字段配置只定义一次，避免前后端结构漂移。
 */

/** 字段可选的表单组件 */
export type CodegenFieldComponent = 'input' | 'textarea' | 'number' | 'switch' | 'datetime';

/** 字段对应的 TypeScript 类型 */
export type CodegenFieldType = 'string' | 'number' | 'boolean' | 'Date';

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
  menuIcon: string;
  menuSort: number;
  fields: CodegenFieldConfig[];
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

/** 写入记录 */
export interface CodegenApplyRecord {
  id: string;
  createdAt: string;
  schema: CodegenSchema;
  files: Array<{ path: string; action: 'create' | 'update' }>;
  rolledBackAt?: string | null;
}

/** 写入结果 */
export interface CodegenApplyResult {
  record: CodegenApplyRecord;
}

/** 生成器运行环境信息 */
export interface CodegenMeta {
  /** 当前环境是否允许直接写入项目源码（仅开发环境为 true） */
  canApply: boolean;
}

/** 上级菜单可选项节点 */
export interface CodegenMenuNode {
  path: string;
  name: string;
  children?: CodegenMenuNode[];
}
