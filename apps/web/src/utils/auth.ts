/**
 * token 读写封装：存储 key 复用 @admin/shared 中的常量，保证与后端/其他工具约定一致。
 * 现使用 localStorage，后续若改为 Cookie 或 sessionStorage 只需改这里，调用方无感知。
 */
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '@admin/shared';

/** token 统一读写，便于后续改成 Cookie / sessionStorage */
export function getAccessToken(): string {
  return localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';
}

export function getRefreshToken(): string {
  return localStorage.getItem(REFRESH_TOKEN_KEY) ?? '';
}

export function setTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}
