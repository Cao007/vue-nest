import type { Request } from 'express';

/**
 * 请求信息提取工具，用于登录日志与操作日志。
 * 所有值都会截断 / 脱敏后再入库，避免超长字段或敏感信息落库。
 */

/** 使用 Express 按 trust proxy 解析的客户端 IP，避免直接信任可伪造的转发头 */
export function getClientIp(req: Request): string {
  let ip: string | undefined;
  try {
    ip = req.ip;
  } catch {
    ip = req.socket?.remoteAddress;
  }

  return (ip || req.socket?.remoteAddress || '').replace(/^::ffff:/i, '').slice(0, 64);
}

/** 获取 User-Agent 并按日志表字段长度截断 */
export function getUserAgent(req: Request): string {
  return String(req.headers['user-agent'] ?? '').slice(0, 500);
}

/** 记录日志前脱敏：密码、token 等字段不落库 */
export function maskSensitive(data: unknown): string {
  try {
    const json = JSON.stringify(data, (key, value) => {
      if (/password|token|secret|credential/i.test(key)) return '******';
      return value;
    });
    return (json ?? '').slice(0, 4000);
  } catch {
    return '';
  }
}
