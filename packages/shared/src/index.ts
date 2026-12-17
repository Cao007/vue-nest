/**
 * 前后端共享的类型与常量。
 * 修改后需重新构建（pnpm shared:build），后端 ts 编译与前端构建都会引用 dist 产物。
 */

/** 统一响应结构：所有接口（除静态资源）都会返回该结构 */
export interface ApiResponse<T = unknown> {
  /** 业务状态码，0 表示成功 */
  code: number;
  message: string;
  data: T;
  timestamp: number;
}

/** 业务状态码：HTTP 状态码负责传输层语义，这里负责业务语义 */
export enum BusinessCode {
  SUCCESS = 0,
  /** 参数校验失败 */
  BAD_REQUEST = 10000,
  VALIDATION_FAILED = 10001,
  /** 未登录 / token 无效 */
  UNAUTHORIZED = 10100,
  /** token 过期，前端可尝试刷新 */
  TOKEN_EXPIRED = 10101,
  /** 验证码错误或已过期 */
  CAPTCHA_INVALID = 10102,
  /** 已登录但无权限 */
  FORBIDDEN = 10300,
  NOT_FOUND = 10400,
  CONFLICT = 10409,
  /** 请求过于频繁（限流） */
  TOO_MANY_REQUESTS = 10429,
  INTERNAL_ERROR = 10500,
  LOGIN_FAILED = 10501,
  ACCOUNT_DISABLED = 10502,
  BUSINESS_ERROR = 10503
}

/** 分页查询基础参数 */
export interface PageQuery {
  page?: number;
  pageSize?: number;
}

/** 分页返回结构 */
export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** 默认分页大小 */
export const DEFAULT_PAGE_SIZE = 10;

/** 单页最大条数，避免恶意拉取全表 */
export const MAX_PAGE_SIZE = 200;

/** 前端本地存储 key */
export const ACCESS_TOKEN_KEY = 'admin_access_token';
export const REFRESH_TOKEN_KEY = 'admin_refresh_token';

/** 超级管理员角色编码：拥有全部权限 */
export const SUPER_ADMIN_ROLE = 'super_admin';

/** Excel 导入校验失败明细：row 为 Excel 行号（从 1 开始，含表头行） */
export interface ExcelImportError {
  /** 业务字段标识（对应后端导入列 key） */
  field: string;
  /** Excel 列标题 */
  column: string;
  /** 错误提示文案 */
  message: string;
  /** Excel 行号（从 1 开始，含表头行） */
  row: number;
}

/** Excel 导入接口统一返回结构：errors 非空时视为校验未通过，业务方不应落库 */
export interface ExcelImportResult {
  /** 解析到的有效数据总行数（不含表头与空行） */
  total: number;
  /** 校验通过并写入的行数；存在错误时为 0 */
  success: number;
  /** 校验失败明细 */
  errors: ExcelImportError[];
}

/** 单次 Excel 导入最大数据行数（前后端共用，模板提示与后端校验保持一致） */
export const MAX_EXCEL_IMPORT_ROWS = 2000;

/** 单次 Excel 导出最大数据行数（超出请缩小筛选范围，后续可替换为异步导出） */
export const MAX_EXCEL_EXPORT_ROWS = 5000;

export * from './codegen';
export * from './screen';
