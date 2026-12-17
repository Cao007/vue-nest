import { SetMetadata } from '@nestjs/common';
import { RAW_RESPONSE_KEY } from '../constants/metadata';

/**
 * 标记接口直接操作原生响应（如文件流下载），统一响应拦截器会跳过 { code, message, data } 包装。
 * 使用方需通过 @Res() 自行写出响应；在此之前抛出的异常仍由全局异常过滤器返回标准 JSON 错误。
 */
export const RawResponse = () => SetMetadata(RAW_RESPONSE_KEY, true);
