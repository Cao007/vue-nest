import { ApiResponse, BusinessCode } from '@admin/shared';
import { RAW_RESPONSE_KEY } from '@/common/constants/metadata';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

/**
 * 统一响应拦截器：把 controller 返回值包装成 { code, message, data, timestamp }。
 * 若返回值本身就是统一结构（例如健康检查），则不重复包装；
 * 标注 @RawResponse() 的接口（如文件流下载）直接放行，由控制器自行写出响应。
 */
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T | null> | T> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T | null> | T> {
    const rawResponse = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (rawResponse) return next.handle();

    return next.handle().pipe(
      map((data) => {
        const candidate = data as unknown as Partial<ApiResponse<unknown>> | null;
        if (candidate && typeof candidate === 'object' && 'code' in candidate && 'timestamp' in candidate) {
          return candidate as ApiResponse<T>;
        }
        return {
          code: BusinessCode.SUCCESS,
          message: 'ok',
          data: data ?? null,
          timestamp: Date.now()
        };
      })
    );
  }
}
