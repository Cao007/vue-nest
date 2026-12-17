/**
 * Redis key 统一收口，避免各处硬编码字符串。
 * 带 version 的 key 用于“整组失效”：修改字典/权限时自增版本号即可让旧缓存自然过期。
 */
export const CacheKey = {
  /** 登录会话：userId -> sessionId，用于单点登录/踢人下线 */
  session: (userId: number) => `auth:session:${userId}`,
  /** 图形验证码 */
  captcha: (captchaId: string) => `auth:captcha:${captchaId}`,
  /** 单个验证码的校验次数，超过上限即作废 */
  captchaTry: (captchaId: string) => `auth:captcha-try:${captchaId}`,
  /** 验证码接口按 IP 的频率计数 */
  captchaRate: (ip: string) => `auth:rl:captcha:${ip}`,
  /** 登录接口按 IP 的频率计数 */
  loginRate: (ip: string) => `auth:rl:login:${ip}`,
  /** 登录失败计数：IP + 账号维度，连续失败达到上限即临时锁定 */
  loginFail: (ip: string, username: string) => `auth:login-fail:${ip}:${username}`,
  /** 刷新接口按 IP 的频率计数 */
  refreshRate: (ip: string) => `auth:rl:refresh:${ip}`,
  /** 会话起点标记：存在即表示会话未超过绝对最长存活时间 */
  sessionStart: (userId: number) => `auth:session-start:${userId}`,
  /** 权限缓存版本号 */
  permVersion: 'perm:version',
  /** 用户权限快照 */
  userAccess: (userId: number, version: number | string) => `perm:user:${userId}:v${version}`,
  /** 字典缓存版本号 */
  dictVersion: 'dict:version',
  /** 字典数据 */
  dictData: (code: string, version: number | string) => `dict:data:${code}:v${version}`,
  /** 参数缓存版本号 */
  configVersion: 'config:version',
  /** 系统参数值（带版本号：参数任意变更后版本递增，旧缓存自然失效，避免读库回填竞态） */
  configValue: (key: string, version: number | string) => `config:value:${key}:v${version}`
} as const;
