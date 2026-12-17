import { ApiResponse, BusinessCode } from '@admin/shared';
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { BusinessException } from '../exceptions/business.exception';

/**
 * 全局异常过滤器：所有错误统一输出为业务响应结构，避免泄漏堆栈。
 * 5xx 会打印日志，4xx（参数/权限类）只返回消息。
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: BusinessCode = BusinessCode.INTERNAL_ERROR;
    let message = '服务器内部错误';

    if (exception instanceof BusinessException) {
      status = exception.getStatus();
      const payload = exception.getResponse() as { code: BusinessCode; message: string };
      code = payload.code;
      message = payload.message;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        message = payload;
      } else {
        const body = payload as { message?: string | string[] };
        message = Array.isArray(body.message) ? body.message.join('；') : body.message || exception.message;
      }
      // 文件超出 Multer 限制时 Nest 会先转成 413 PayloadTooLargeException，这里统一收敛为 400
      if (status === HttpStatus.PAYLOAD_TOO_LARGE) {
        status = HttpStatus.BAD_REQUEST;
        code = BusinessCode.BAD_REQUEST;
        message = '文件大小超过限制';
      } else {
        code = this.mapHttpStatusToCode(status);
      }
    } else if (exception instanceof Error && exception.name === 'MulterError') {
      // 上传大小/字段/文件数超出限制统一转 400，避免落入 500
      const multerCode = (exception as Error & { code?: string }).code;
      status = HttpStatus.BAD_REQUEST;
      code = BusinessCode.BAD_REQUEST;
      message = multerCode === 'LIMIT_FILE_SIZE' ? '文件大小超过限制' : '文件上传参数不合法';
    } else if (exception instanceof QueryFailedError) {
      // 唯一键冲突（并发写入兜底）转 409，其余 SQL 细节只写日志，避免泄漏表结构
      const driverError = (
        exception as QueryFailedError & { driverError?: { errno?: number; code?: string } }
      ).driverError;
      const isDuplicate = driverError?.code === 'ER_DUP_ENTRY' || driverError?.errno === 1062;
      if (isDuplicate) {
        status = HttpStatus.CONFLICT;
        code = BusinessCode.CONFLICT;
        message = '数据已存在，请勿重复提交';
      } else {
        this.logger.error(`数据库操作失败：${(exception as Error).message}`);
        message = '数据库操作失败，请稍后重试';
        code = BusinessCode.INTERNAL_ERROR;
      }
    } else {
      this.logger.error(
        `未捕获异常 ${request.method} ${request.url}：${(exception as Error)?.stack ?? String(exception)}`
      );
    }

    if (status >= 500) {
      this.logger.error(`${request.method} ${request.url} -> ${status} ${message}`);
    }

    const body: ApiResponse<null> = {
      code,
      message,
      data: null,
      timestamp: Date.now()
    };
    response.status(status).json(body);
  }

  private mapHttpStatusToCode(status: number): BusinessCode {
    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return BusinessCode.UNAUTHORIZED;
      case HttpStatus.FORBIDDEN:
        return BusinessCode.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return BusinessCode.NOT_FOUND;
      case HttpStatus.CONFLICT:
        return BusinessCode.CONFLICT;
      case HttpStatus.INTERNAL_SERVER_ERROR:
        return BusinessCode.INTERNAL_ERROR;
      default:
        return status >= 500 ? BusinessCode.INTERNAL_ERROR : BusinessCode.BAD_REQUEST;
    }
  }
}
