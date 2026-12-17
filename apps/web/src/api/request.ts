import { BusinessCode, type ApiResponse } from '@admin/shared';
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from '@/utils/auth';
import { translate } from '@/utils/i18n';
import axios, { type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import { ElMessage } from 'element-plus';

/**
 * Axios 实例与拦截器：
 * - 自动附加 Access Token，并把统一响应 { code, message, data } 解包为业务 data；
 * - 401 时静默刷新 token 并重放原请求，并发请求共享同一次刷新；
 * - 其余业务/网络错误统一弹 ElMessage 并 reject。
 * 业务代码统一通过 request<T>() 调用，拿到的是已解包的 data。
 */
const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

const service = axios.create({
  baseURL,
  timeout: 20000
});

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

/** 刷新 token 期间的等待队列，避免并发请求重复刷新 */
let refreshing = false;
let waiters: Array<(token: string | null) => void> = [];

/** 登录态失效处理：清空 token 并整页跳转登录页（整页刷新可同时清掉内存中的路由与 store） */
function redirectToLogin(): void {
  clearTokens();
  if (!window.location.pathname.endsWith('/login')) {
    window.location.href = '/login';
  }
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    // 使用原生 axios，避免触发拦截器递归
    const { data } = await axios.post<ApiResponse<TokenPairLike>>(`${baseURL}/auth/refresh`, {
      refreshToken
    });
    if (data.code !== BusinessCode.SUCCESS || !data.data) return null;
    setTokens(data.data.accessToken, data.data.refreshToken);
    return data.data.accessToken;
  } catch {
    return null;
  }
}

interface TokenPairLike {
  accessToken: string;
  refreshToken: string;
}

/** 提取错误响应中的业务提示：blob 下载失败时先把 Blob 读成文本再解析 JSON */
async function extractErrorMessage(
  data: ApiResponse<unknown> | Blob | undefined
): Promise<string | undefined> {
  if (!data) return undefined;
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text()) as Partial<ApiResponse<unknown>>;
      return typeof parsed.message === 'string' && parsed.message ? parsed.message : undefined;
    } catch {
      return undefined;
    }
  }
  return typeof data.message === 'string' && data.message ? data.message : undefined;
}

service.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

service.interceptors.response.use(
  (response) => {
    // 文件流等场景直接返回原始响应
    if (response.config.responseType === 'blob') return response;

    const payload = response.data as ApiResponse<unknown>;
    if (payload.code === BusinessCode.SUCCESS) {
      // 运行时返回业务 data；类型层面仍保持 AxiosResponse，由 request() 统一断言
      return payload.data as unknown as typeof response;
    }

    ElMessage.error(payload.message || translate('request.failed'));
    return Promise.reject(new Error(payload.message));
  },
  async (error) => {
    const response = error.response as { status: number; data?: ApiResponse<unknown> | Blob } | undefined;
    const status = response?.status;
    const config = error.config as RetryConfig | undefined;
    const url = config?.url ?? '';
    // 登录/刷新接口自身返回 401 说明凭证无效，不能再触发刷新，否则会死循环
    const isAuthRequest = url.includes('/auth/login') || url.includes('/auth/refresh');

    // 401：尝试静默刷新 token，成功后重放原请求
    if (status === 401 && config && !config._retry && !isAuthRequest) {
      config._retry = true;

      // 已有刷新在进行：排队等待结果，拿到新 token 后重放请求；刷新失败则各自跳登录
      if (refreshing) {
        const token = await new Promise<string | null>((resolve) => waiters.push(resolve));
        if (!token) {
          redirectToLogin();
          return Promise.reject(error);
        }
        config.headers.Authorization = `Bearer ${token}`;
        return service.request(config);
      }

      // 第一个遇到 401 的请求负责刷新，完成后统一唤醒队列中的等待者
      refreshing = true;
      const token = await refreshAccessToken();
      refreshing = false;
      waiters.forEach((resolve) => resolve(token));
      waiters = [];

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        return service.request(config);
      }

      ElMessage.error(translate('request.sessionExpired'));
      redirectToLogin();
      return Promise.reject(error);
    }

    const message =
      (await extractErrorMessage(response?.data)) ||
      (status ? translate('request.failedWithStatus', { status }) : translate('request.networkError'));
    ElMessage.error(message);
    return Promise.reject(error);
  }
);

/** 统一请求方法：返回值已剥离 { code, message, data } 外壳 */
export function request<T>(config: AxiosRequestConfig): Promise<T> {
  return service.request(config) as unknown as Promise<T>;
}

export default service;
