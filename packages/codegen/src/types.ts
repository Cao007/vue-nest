/** 代码生成引擎内部使用的类型：数据库元信息与模板产物。 */

/** 数据库列元信息（由后端从 information_schema 查询后传入） */
export interface TableColumnMeta {
  /** 列名，如 product_name */
  name: string;
  /** MySQL DATA_TYPE（小写），如 varchar / int / datetime */
  dataType: string;
  /** MySQL COLUMN_TYPE 完整类型，如 varchar(64) / int unsigned / decimal(10,2) */
  columnType: string;
  nullable: boolean;
  /** 索引标识：PRI / UNI / MUL，无索引为空串 */
  key: string;
  /** 额外属性，如 auto_increment */
  extra: string;
  defaultValue: string | null;
  comment: string;
  /** 字符类型最大长度，非字符类型为 null */
  maxLength: number | null;
}

/** 表元信息 */
export interface TableMeta {
  name: string;
  comment: string;
}

/** 模板渲染出的原始文件（尚未格式化与合并） */
export interface RenderedFile {
  /** 相对仓库根目录的 POSIX 路径 */
  path: string;
  /** Prettier 解析器 */
  parser: 'typescript' | 'vue';
  content: string;
}
