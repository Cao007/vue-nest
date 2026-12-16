import { ApiResponse, BusinessCode } from '@admin/shared';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

/**
 * 统一响应拦截器：把 controller 返回值包装成 { code, message, data, timestamp }。
 * 若返回值本身就是统一结构（例如健康检查），则不重复包装。
 */
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T | null>> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T | null>> {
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
