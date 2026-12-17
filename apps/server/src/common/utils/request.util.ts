import type { Request } from 'express';

/**
 * 请求信息提取工具，用于登录日志与操作日志。
 * 所有值都会截断 / 脱敏后再入库，避免超长字段或敏感信息落库。
 */

/**
 * 解析真实客户端 IP。
 * 是否信任 X-Forwarded-For 由 main.ts 的 app.set('trust proxy', N) 决定（默认 1 跳），
 * 这里统一取 Express 解析后的 req.ip，避免客户端伪造请求头污染审计日志与绕过限流。
 */
export function getClientIp(req: Request): string {
  return (req.ip || req.socket?.remoteAddress || '').replace('::ffff:', '');
}

/** 获取 User-Agent 并按日志表字段长度截断 */
export function getUserAgent(req: Request): string {
  return String(req.headers['user-agent'] ?? '').slice(0, 500);
}

const SENSITIVE_FIELD = /password|token|secret|credential/i;

/** 递归脱敏：字段名命中敏感词的直接打码；参数配置的 configValue 需结合同级 configKey 判断 */
function sanitize(node: unknown): unknown {
  if (node === null || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map((item) => sanitize(item));
  if (node instanceof Date) return node;

  const record = node as Record<string, unknown>;
  const sensitiveConfig = typeof record.configKey === 'string' && SENSITIVE_FIELD.test(record.configKey);
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (SENSITIVE_FIELD.test(key) || (key === 'configValue' && sensitiveConfig)) {
      result[key] = '******';
    } else {
      result[key] = sanitize(value);
    }
  }
  return result;
}

/** 记录日志前脱敏：密码、token、密钥类参数值等不落库 */
export function maskSensitive(data: unknown): string {
  try {
    return (JSON.stringify(sanitize(data)) ?? '').slice(0, 4000);
  } catch {
    return '';
  }
}
