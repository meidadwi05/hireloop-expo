import {AxiosError, InternalAxiosRequestConfig, create} from 'axios';

import {tokenStorage} from '../../api/tokenStorage';
import {requireApiUrl} from '../config/env';
import {shouldAttemptTokenRefresh} from './http-refresh-policy';

type RetryableRequest = InternalAxiosRequestConfig & {_retry?: boolean};
type UnauthorizedListener = (replaced: boolean) => void;

let refreshPromise: Promise<string> | null = null;
const unauthorizedListeners = new Set<UnauthorizedListener>();
const baseURL = requireApiUrl();

export const httpClient = create({
  baseURL,
  timeout: 15_000,
  headers: {
    Accept: 'application/json',
  },
});

const refreshClient = create({
  baseURL,
  timeout: 15_000,
  headers: {Accept: 'application/json'},
});

async function invalidate(token: string, replaced: boolean) {
  if (await tokenStorage.get() !== token) return;
  await tokenStorage.remove();
  unauthorizedListeners.forEach(listener => listener(replaced));
}

async function refreshAccessToken(currentToken: string): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await refreshClient.post<{token: string}>(
        '/auth/refresh',
        undefined,
        {headers: {Authorization: `Bearer ${currentToken}`}},
      );

      if (await tokenStorage.get() !== currentToken) throw new Error('Session changed');
      await tokenStorage.replace(response.data.token);
      return response.data.token;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

httpClient.interceptors.request.use(async config => {
  const token = await tokenStorage.get();

  // Never force a content type for FormData. Axios/the platform must generate
  // multipart/form-data together with its boundary, especially in browsers.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }

  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

httpClient.interceptors.response.use(
  response => response,
  async (error: AxiosError<{code?: string}>) => {
    const request = error.config as RetryableRequest | undefined;
    if (!request || error.response?.status !== 401) throw error;
    const currentToken = await tokenStorage.get();
    if (!currentToken || request.headers.Authorization !== `Bearer ${currentToken}`) throw error;
    const replaced = error.response.data?.code === 'SESSION_REPLACED';
    if (replaced || request._retry || request.url === '/auth/me' || request.url === '/auth/refresh') {
      await invalidate(currentToken, replaced);
      throw error;
    }

    if (
      !shouldAttemptTokenRefresh({
        hasRequest: Boolean(request),
        retried: Boolean(request?._retry),
        status: error.response?.status,
        url: request?.url,
      })
    ) {
      return Promise.reject(error);
    }

    request._retry = true;

    try {
      const token = await refreshAccessToken(currentToken);
      request.headers.Authorization = `Bearer ${token}`;
      return httpClient.request(request);
    } catch (refreshError) {
      if (refreshError instanceof AxiosError && refreshError.response?.status === 401) {
        await invalidate(currentToken, refreshError.response.data?.code === 'SESSION_REPLACED');
      }
      return Promise.reject(refreshError);
    }
  },
);

export function subscribeUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}
