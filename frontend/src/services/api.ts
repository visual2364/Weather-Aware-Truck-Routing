import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import {
  AnalyzeRoutesPayload,
  AnalyzeRoutesResponse,
  AuthResponse,
  DashboardStats,
  HealthStatus,
  LocationSuggestion,
  PaginatedResponse,
  RouteHistoryDetail,
  RouteHistorySummary,
  SavedRouteDetail,
  SavedRouteSummary,
  UserProfile,
} from '../types/routing';

function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '');
  if (!configured) {
    return '/api';
  }
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    try {
      const target = new URL(configured);
      const isLocalTarget =
        target.hostname === 'localhost' || target.hostname === '127.0.0.1';
      const isLocalBrowser =
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (isLocalTarget && isLocalBrowser && target.hostname !== window.location.hostname) {
        return '/api';
      }
    } catch {
      // Keep relative path as configured
    }
  }
  return configured;
}

const API_BASE_URL = resolveApiBaseUrl();

// In-memory short-lived access token (never stored in localStorage/sessionStorage)
let inMemoryAccessToken: string | null = null;
let sessionExpiredHandler: (() => void) | null = null;
let refreshPromise: Promise<string | null> | null = null;
let bootstrapPromise: Promise<{ access: string; user: UserProfile } | null> | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function resetBootstrapSessionCache(): void {
  bootstrapPromise = null;
}

export function registerSessionExpiredHandler(handler: () => void): void {
  sessionExpiredHandler = handler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 35000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

const AUTH_EXEMPT_PATHS = ['/auth/login/', '/auth/register/', '/auth/refresh/', '/auth/logout/'];

export async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = apiClient
      .post<{ access: string }>('/auth/refresh/')
      .then((res) => {
        const nextToken = res.data.access;
        setAccessToken(nextToken);
        return nextToken;
      })
      .catch(() => {
        setAccessToken(null);
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/**
 * Single-flight session bootstrap for initial app mount.
 * Shares the same promise across React StrictMode mount/unmount/remount cycles
 * so rotated refresh tokens are never rotated twice on page refresh.
 */
export async function bootstrapAuthSession(): Promise<{
  access: string;
  user: UserProfile;
} | null> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const access = await refreshAccessToken();
      if (!access) {
        return null;
      }
      try {
        const user = await fetchProfile();
        return { access, user };
      } catch {
        setAccessToken(null);
        return null;
      }
    })().finally(() => {
      // Retain the settled promise briefly so React StrictMode double-mounts share one refresh
      window.setTimeout(() => {
        bootstrapPromise = null;
      }, 250);
    });
  }
  return bootstrapPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;
    const url = originalRequest?.url || '';
    const isAuthExempt = AUTH_EXEMPT_PATHS.some((path) => url.includes(path));

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthExempt
    ) {
      originalRequest._retry = true;
      const newAccess = await refreshAccessToken();
      if (newAccess) {
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return apiClient(originalRequest);
      }
      sessionExpiredHandler?.();
    }

    return Promise.reject(error);
  }
);

export interface ApiErrorInfo {
  message: string;
  code?: string;
  details?: Record<string, string[] | string>;
}

export function extractApiError(error: unknown): ApiErrorInfo {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{
      error?: string;
      detail?: string;
      code?: string;
      details?: Record<string, string[] | string>;
    }>;
    if (axiosErr.code === 'ECONNABORTED') {
      return {
        message: 'The request timed out while waiting for routing or weather services.',
        code: 'TIMEOUT',
      };
    }
    if (!axiosErr.response) {
      return {
        message:
          'Unable to connect to the WeatherRoute backend API. Verify the Django server is running.',
        code: 'NETWORK_ERROR',
      };
    }
    const data = axiosErr.response.data;
    if (data?.details) {
      const firstKey = Object.keys(data.details)[0];
      const firstVal = data.details[firstKey];
      const detailText = Array.isArray(firstVal) ? firstVal[0] : String(firstVal);
      return {
        message: detailText || data.error || 'Validation error occurred.',
        code: data.code,
        details: data.details,
      };
    }
    if (data?.error) {
      return { message: data.error, code: data.code };
    }
    if (data?.detail) {
      return { message: data.detail, code: data.code };
    }
  }
  return {
    message: error instanceof Error ? error.message : 'An unexpected error occurred.',
  };
}

// --- Public Routing & Weather APIs ---

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await apiClient.get<HealthStatus>('/health/');
  return res.data;
}

export async function geocodeSearch(
  query: string,
  demoMode: boolean
): Promise<LocationSuggestion[]> {
  const res = await apiClient.get<{ results: LocationSuggestion[] }>('/geocode/', {
    params: { q: query, demo: demoMode ? 'true' : 'false' },
  });
  return res.data.results || [];
}

export async function analyzeRoutes(
  payload: AnalyzeRoutesPayload
): Promise<AnalyzeRoutesResponse> {
  const res = await apiClient.post<AnalyzeRoutesResponse>('/routes/analyze/', payload);
  return res.data;
}

// --- Authentication & Profile APIs ---

export async function registerUser(payload: {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
}): Promise<AuthResponse> {
  const res = await apiClient.post<AuthResponse>('/auth/register/', payload);
  setAccessToken(res.data.access);
  resetBootstrapSessionCache();
  return res.data;
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await apiClient.post<AuthResponse>('/auth/login/', payload);
  setAccessToken(res.data.access);
  resetBootstrapSessionCache();
  return res.data;
}

export async function logoutUser(): Promise<void> {
  try {
    await apiClient.post('/auth/logout/');
  } finally {
    setAccessToken(null);
    resetBootstrapSessionCache();
  }
}

export async function fetchProfile(): Promise<UserProfile> {
  const res = await apiClient.get<UserProfile>('/auth/profile/');
  return res.data;
}

export async function updateProfile(
  payload: Partial<
    Pick<
      UserProfile,
      'full_name' | 'preferred_load_weight' | 'preferred_checkpoint_interval' | 'theme_preference'
    >
  >
): Promise<UserProfile> {
  const res = await apiClient.patch<UserProfile>('/auth/profile/', payload);
  return res.data;
}

export async function changePassword(payload: {
  current_password: string;
  new_password: string;
  confirm_new_password: string;
}): Promise<{ detail: string }> {
  const res = await apiClient.post<{ detail: string }>('/auth/change-password/', payload);
  return res.data;
}

// --- Saved Routes, History & Personalized Stats APIs ---

export async function fetchSavedRoutes(params?: {
  search?: string;
  risk?: string;
  mode?: string;
  page?: number;
  page_size?: number;
}): Promise<PaginatedResponse<SavedRouteSummary>> {
  const res = await apiClient.get<PaginatedResponse<SavedRouteSummary>>('/saved-routes/', {
    params,
  });
  return res.data;
}

export async function createSavedRoute(payload: {
  analysis_id: number;
  title?: string;
}): Promise<{ created: boolean; saved_route: SavedRouteSummary }> {
  const res = await apiClient.post<{ created: boolean; saved_route: SavedRouteSummary }>(
    '/saved-routes/',
    payload
  );
  return res.data;
}

export async function fetchSavedRouteDetail(id: number): Promise<SavedRouteDetail> {
  const res = await apiClient.get<SavedRouteDetail>(`/saved-routes/${id}/`);
  return res.data;
}

export async function deleteSavedRoute(id: number): Promise<void> {
  await apiClient.delete(`/saved-routes/${id}/`);
}

export async function fetchRouteHistory(params?: {
  search?: string;
  mode?: string;
  risk?: string;
  safe?: string;
  sort?: string;
  page?: number;
  page_size?: number;
}): Promise<PaginatedResponse<RouteHistorySummary>> {
  const res = await apiClient.get<PaginatedResponse<RouteHistorySummary>>('/history/', {
    params,
  });
  return res.data;
}

export async function fetchHistoryDetail(id: number): Promise<RouteHistoryDetail> {
  const res = await apiClient.get<RouteHistoryDetail>(`/history/${id}/`);
  return res.data;
}

export async function deleteHistoryItem(id: number): Promise<void> {
  await apiClient.delete(`/history/${id}/`);
}

export async function clearRouteHistory(): Promise<{ deleted_count: number }> {
  const res = await apiClient.delete<{ deleted_count: number }>('/history/');
  return res.data;
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const res = await apiClient.get<DashboardStats>('/dashboard/stats/');
  return res.data;
}
