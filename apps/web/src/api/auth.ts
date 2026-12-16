import type { CaptchaResult, LoginResult, ProfileResult, TokenPair } from './types';
import { request } from './request';

export interface LoginParams {
  username: string;
  password: string;
  captchaId?: string;
  captchaCode?: string;
}

export const getCaptcha = () => request<CaptchaResult>({ url: '/auth/captcha', method: 'get' });

export const login = (data: LoginParams) =>
  request<LoginResult>({ url: '/auth/login', method: 'post', data });

export const refreshToken = (token: string) =>
  request<TokenPair>({ url: '/auth/refresh', method: 'post', data: { refreshToken: token } });

export const logout = () => request<{ success: boolean }>({ url: '/auth/logout', method: 'post' });

export const getProfile = () => request<ProfileResult>({ url: '/auth/profile', method: 'get' });

export const updateProfile = (data: { avatar: string }) =>
  request<{ avatar: string }>({ url: '/auth/profile', method: 'put', data });

export const changePassword = (data: { oldPassword: string; newPassword: string }) =>
  request<{ success: boolean }>({ url: '/auth/password', method: 'put', data });
