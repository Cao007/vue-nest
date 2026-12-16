import { SetMetadata } from '@nestjs/common';
import { IS_PUBLIC_KEY, OPERATION_LOG_KEY, PERMS_KEY } from '../constants/metadata';

/**
 * 认证 / 鉴权 / 操作日志相关的控制器与处理器装饰器。
 * 注意：新增接口默认受 JwtAuthGuard 保护，公开接口必须显式加 @Public()。
 */

/** 标记接口无需登录即可访问 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** 声明接口所需权限码，命中任意一个即可访问（超管直接放行） */
export const Perms = (...perms: string[]) => SetMetadata(PERMS_KEY, perms);

export interface OperationLogMeta {
  module: string;
  action: string;
}

/** 声明需要记录操作日志的接口，标注业务模块与动作 */
export const Log = (module: string, action: string): MethodDecorator =>
  SetMetadata(OPERATION_LOG_KEY, { module, action } satisfies OperationLogMeta);
