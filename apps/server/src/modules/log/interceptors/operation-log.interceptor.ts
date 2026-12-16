/** 操作日志拦截器：读取 @Log() 元数据，围绕目标接口记录成功/失败与耗时，参数脱敏后异步落库。 */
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

  /** 仅拦截标注 @Log() 的处理器；无元数据直接放行，不产生任何日志 */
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
        // path 去掉查询串，避免 query 中的敏感信息进入路径字段
        path: request.originalUrl?.split('?')[0] ?? request.url,
        ip: getClientIp(request),
        userAgent: getUserAgent(request),
        // 脱敏 query/body/params 后序列化（password、token 等字段替换为 ******），并限制长度
        params: maskSensitive({ query: request.query, body: request.body, params: request.params }),
        status,
        errorMsg: errorMsg.slice(0, 1000),
        duration: Date.now() - startedAt
      });
    };

    return next.handle().pipe(
      // 成功/失败都记录：失败记录后原样抛出，交给全局异常过滤器继续处理响应
      tap(() => write(1, '')),
      catchError((error: Error) => {
        write(0, error?.message ?? '未知错误');
        return throwError(() => error);
      })
    );
  }
}
