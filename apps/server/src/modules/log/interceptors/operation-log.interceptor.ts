import { OPERATION_LOG_KEY } from '@/common/constants/metadata';
import type { OperationLogMeta } from '@/common/decorators/auth.decorators';
import { getClientIp, getUserAgent, maskSensitive } from '@/common/utils/request.util';
import type { AuthUser } from '@/common/types/auth-user.type';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { catchError, Observable, tap, throwError } from 'rxjs';
import { LogService } from '../log.service';

/**
 * 操作日志拦截器：仅对 @Log() 标注的接口生效。
 * 请求结束后异步落库，成功/失败都记录，参数已脱敏。
 */
@Injectable()
export class OperationLogInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly logService: LogService
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.getAllAndOverride<OperationLogMeta | undefined>(OPERATION_LOG_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    if (!meta) return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<Request & { user?: AuthUser }>();
    const startedAt = Date.now();

    const write = (status: number, errorMsg: string): void => {
      this.logService.recordOperation({
        userId: request.user?.userId ?? 0,
        username: request.user?.username ?? '',
        module: meta.module,
        action: meta.action,
        method: request.method,
        path: request.originalUrl?.split('?')[0] ?? request.url,
        ip: getClientIp(request),
        userAgent: getUserAgent(request),
        params: maskSensitive({ query: request.query, body: request.body, params: request.params }),
        status,
        errorMsg: errorMsg.slice(0, 1000),
        duration: Date.now() - startedAt
      });
    };

    return next.handle().pipe(
      tap(() => write(1, '')),
      catchError((error: Error) => {
        write(0, error?.message ?? '未知错误');
        return throwError(() => error);
      })
    );
  }
}
