/**
 * 装饰器写入的元数据 key，由守卫 / 拦截器通过 Reflector 读取。
 * 统一收口避免各装饰器与读取方字符串写错。
 */
export const IS_PUBLIC_KEY = 'auth:isPublic';
export const PERMS_KEY = 'auth:perms';
export const OPERATION_LOG_KEY = 'log:operation';
/** 标记接口直接操作原生响应（如文件流下载），统一响应拦截器需跳过包装 */
export const RAW_RESPONSE_KEY = 'http:rawResponse';
