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

/** 刷新结果：成功、登录态失效（需要重新登录）或临时网络/服务异常（不应清空登录态） */
type RefreshResult = { status: 'success'; token: string } | { status: 'expired' } | { status: 'transient' };

/** 刷新 token 期间的等待队列，避免并发请求重复刷新 */
let refreshing = false;
let waiters: Array<(result: RefreshResult) => void> = [];

/** 登录态失效处理：清空 token 并整页跳转登录页（整页刷新可同时清掉内存中的路由与 store） */
function redirectToLogin(): void {
  clearTokens();
  if (!window.location.pathname.endsWith('/login')) {
    window.location.href = '/login';
  }
}

async function refreshAccessToken(): Promise<RefreshResult> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return { status: 'expired' };

  try {
    // 使用原生 axios，避免触发拦截器递归；显式设置超时，避免刷新挂起导致并发请求永久卡住
    const { data } = await axios.post<ApiResponse<TokenPairLike>>(
      `${baseURL}/auth/refresh`,
      { refreshToken },
      { timeout: 15000 }
    );
    if (data.code === BusinessCode.SUCCESS && data.data) {
      setTokens(data.data.accessToken, data.data.refreshToken);
      return { status: 'success', token: data.data.accessToken };
    }
    // 业务码明确为未登录/过期时视为登录态失效，其余业务错误按临时异常处理
    if (data.code === BusinessCode.UNAUTHORIZED || data.code === BusinessCode.TOKEN_EXPIRED) {
      return { status: 'expired' };
    }
    return { status: 'transient' };
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response?.status;
    // 刷新接口明确返回 401/403 说明 refreshToken 或会话已失效；网络错误/5xx 不清空登录态
    if (status === 401 || status === 403) return { status: 'expired' };
    return { status: 'transient' };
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

      /** 根据刷新结果决定重放、跳登录或保留登录态返回临时错误 */
      const handleRefreshResult = async (result: RefreshResult, notify: boolean): Promise<unknown> => {
        if (result.status === 'success') {
          config.headers.Authorization = `Bearer ${result.token}`;
          return service.request(config);
        }
        if (result.status === 'expired') {
          if (notify) ElMessage.error(translate('request.sessionExpired'));
          redirectToLogin();
          return Promise.reject(error);
        }
        if (notify) ElMessage.error(translate('request.networkError'));
        return Promise.reject(error);
      };

      // 已有刷新在进行：排队等待结果，避免并发请求重复刷新
      if (refreshing) {
        const result = await new Promise<RefreshResult>((resolve) => waiters.push(resolve));
        return handleRefreshResult(result, false);
      }

      // 第一个遇到 401 的请求负责刷新，完成后统一唤醒队列中的等待者
      refreshing = true;
      let result: RefreshResult = { status: 'transient' };
      try {
        result = await refreshAccessToken();
      } finally {
        refreshing = false;
        const pending = waiters;
        waiters = [];
        pending.forEach((resolve) => resolve(result));
      }
      return handleRefreshResult(result, true);
    }

    // 刷新后重放仍返回 401：说明新 token 也无效或会话已失效，清空登录态并跳回登录页
    if (status === 401 && config?._retry && !isAuthRequest) {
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
