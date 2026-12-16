/**
 * 把 "7d" / "2h" / "30m" / "45s" / "3600" 这类 JWT 过期时间转换成秒，
 * 用于 Redis 中会话与 token 的 TTL 对齐。
 * 无法解析时返回 fallback（默认 7 天），避免 TTL 出现非法值。
 */
export function parseDurationToSeconds(value: string, fallback = 604800): number {
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);

  const match = /^(\d+)\s*(s|m|h|d)$/i.exec(trimmed);
  if (!match) return fallback;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const unitSeconds: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return amount * unitSeconds[unit];
}
