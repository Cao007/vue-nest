/** JWT 载荷 */
export interface JwtPayload {
  /** 用户 ID */
  sub: number;
  username: string;
  /** 会话 ID：与 Redis 中的会话比对，实现踢人下线 */
  sid: string;
  type: 'access' | 'refresh';
}

/** 挂载到 request.user 上的登录用户信息 */
export interface AuthUser {
  userId: number;
  username: string;
  sessionId: string;
}
