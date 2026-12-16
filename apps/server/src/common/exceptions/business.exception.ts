import { BusinessCode } from '@admin/shared';
import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * 业务异常：携带业务码 + HTTP 状态码，由全局异常过滤器统一输出。
 * 业务代码中抛出该异常即可，避免在 controller 里手工拼响应。
 */
export class BusinessException extends HttpException {
  constructor(
    public readonly code: BusinessCode,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST
  ) {
    super({ code, message }, status);
  }

  static badRequest(message = '请求参数有误'): BusinessException {
    return new BusinessException(BusinessCode.BAD_REQUEST, message, HttpStatus.BAD_REQUEST);
  }

  static unauthorized(message = '未登录或登录已过期'): BusinessException {
    return new BusinessException(BusinessCode.UNAUTHORIZED, message, HttpStatus.UNAUTHORIZED);
  }

  static forbidden(message = '没有操作权限'): BusinessException {
    return new BusinessException(BusinessCode.FORBIDDEN, message, HttpStatus.FORBIDDEN);
  }

  static notFound(message = '数据不存在'): BusinessException {
    return new BusinessException(BusinessCode.NOT_FOUND, message, HttpStatus.NOT_FOUND);
  }

  static conflict(message = '数据已存在'): BusinessException {
    return new BusinessException(BusinessCode.CONFLICT, message, HttpStatus.CONFLICT);
  }

  static business(message = '操作失败'): BusinessException {
    return new BusinessException(BusinessCode.BUSINESS_ERROR, message, HttpStatus.BAD_REQUEST);
  }
}
