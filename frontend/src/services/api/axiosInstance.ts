import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

// Render free instances can need up to about a minute to wake after inactivity.
// Keep requests alive long enough for a cold start; override with VITE_API_TIMEOUT_MS if needed.
export const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS || 65000);

export const ACCESS_TOKEN_KEY = 'aegisgrid_access_token';
export const REFRESH_TOKEN_KEY = 'aegisgrid_refresh_token';

export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return null;
  try {
    const res = await axios.post(
      `${API_BASE_URL}/api/v1/auth/refresh`,
      { refresh_token: refreshToken },
      { timeout: API_TIMEOUT_MS }
    );
    const nextAccess = res.data?.access_token as string | undefined;
    const nextRefresh = res.data?.refresh_token as string | undefined;
    if (nextAccess) {
      localStorage.setItem(ACCESS_TOKEN_KEY, nextAccess);
      if (nextRefresh) localStorage.setItem(REFRESH_TOKEN_KEY, nextRefresh);
      return nextAccess;
    }
    return null;
  } catch {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    return null;
  }
}

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = original?.url || '';
    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh');

    if (error.response?.status === 401 && original && !original._retry && !isAuthRoute) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = attemptTokenRefresh().finally(() => {
          refreshPromise = null;
        });
      }
      const newAccess = await refreshPromise;
      if (newAccess) {
        original.headers.Authorization = `Bearer ${newAccess}`;
        return axiosInstance(original);
      }
      window.dispatchEvent(new CustomEvent('aegisgrid:session-expired'));
    }
    return Promise.reject(error);
  }
);

export interface NormalizedApiError {
  status: number | null;
  message: string;
  isNetworkError: boolean;
  isServiceUnavailable: boolean;
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ detail?: string | Array<{ msg?: string }>; message?: string }>;
    const status = axiosErr.response?.status ?? null;
    const rawDetail = axiosErr.response?.data?.detail;
    let detail: string;
    if (Array.isArray(rawDetail)) {
      detail = rawDetail.map((d) => d.msg).filter(Boolean).join('; ') || 'Validation error';
    } else if (typeof rawDetail === 'string') {
      detail = rawDetail;
    } else {
      detail =
        axiosErr.response?.data?.message ||
        (axiosErr.code === 'ERR_NETWORK'
          ? `Cannot reach FastAPI backend at ${API_BASE_URL}. Ensure the backend server is running.`
          : axiosErr.message) ||
        'Unexpected API communication failure';
    }

    return {
      status,
      message: detail,
      isNetworkError: !axiosErr.response,
      isServiceUnavailable: status === 503 || !axiosErr.response,
    };
  }

  return {
    status: null,
    message: error instanceof Error ? error.message : 'Unknown error',
    isNetworkError: false,
    isServiceUnavailable: false,
  };
}
