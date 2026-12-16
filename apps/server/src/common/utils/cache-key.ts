/**
 * Redis key 统一收口，避免各处硬编码字符串。
 * 带 version 的 key 用于“整组失效”：修改字典/权限时自增版本号即可让旧缓存自然过期。
 */
export const CacheKey = {
  /** 登录会话：userId -> sessionId，用于单点登录/踢人下线 */
  session: (userId: number) => `auth:session:${userId}`,
  /** 图形验证码 */
  captcha: (captchaId: string) => `auth:captcha:${captchaId}`,
  /** 权限缓存版本号 */
  permVersion: 'perm:version',
  /** 用户权限快照 */
  userAccess: (userId: number, version: number | string) => `perm:user:${userId}:v${version}`,
  /** 字典缓存版本号 */
  dictVersion: 'dict:version',
  /** 字典数据 */
  dictData: (code: string, version: number | string) => `dict:data:${code}:v${version}`,
  /** 系统参数值 */
  configValue: (key: string) => `config:value:${key}`
} as const;
