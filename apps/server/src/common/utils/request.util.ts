import type { Request } from 'express';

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
