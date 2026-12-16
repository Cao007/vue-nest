import type { Request } from 'express';

/**
 * 请求信息提取工具，用于登录日志与操作日志。
 * 所有值都会截断 / 脱敏后再入库，避免超长字段或敏感信息落库。
 */

/** 解析真实客户端 IP（兼容常见反向代理） */
export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.length > 0) return realIp;

  return (req.ip || req.socket?.remoteAddress || '').replace('::ffff:', '');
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
