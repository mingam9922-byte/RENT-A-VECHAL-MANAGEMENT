import axios from 'axios';
import { AUTH_STORAGE_KEYS } from '../utils/constants';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

let unauthorizedHandler = null;

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export function getStoredAuthToken() {
  return (
    localStorage.getItem(AUTH_STORAGE_KEYS.TOKEN) ||
    sessionStorage.getItem(AUTH_STORAGE_KEYS.TOKEN) ||
    null
  );
}

export function storeAuthToken(token, { rememberMe = true } = {}) {
  clearStoredAuth();
  if (!token) return;
  const targetStorage = rememberMe ? localStorage : sessionStorage;
  targetStorage.setItem(AUTH_STORAGE_KEYS.TOKEN, token);
}

export function storeRoleHint(role, { rememberMe = true } = {}) {
  localStorage.removeItem(AUTH_STORAGE_KEYS.ROLE_HINT);
  sessionStorage.removeItem(AUTH_STORAGE_KEYS.ROLE_HINT);
  if (!role) return;
  const targetStorage = rememberMe ? localStorage : sessionStorage;
  targetStorage.setItem(AUTH_STORAGE_KEYS.ROLE_HINT, role);
}

export function getStoredRoleHint() {
  return (
    localStorage.getItem(AUTH_STORAGE_KEYS.ROLE_HINT) ||
    sessionStorage.getItem(AUTH_STORAGE_KEYS.ROLE_HINT) ||
    null
  );
}

export function isSessionPersistent() {
  return Boolean(localStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
}

export function clearStoredAuth() {
  localStorage.removeItem(AUTH_STORAGE_KEYS.TOKEN);
  localStorage.removeItem(AUTH_STORAGE_KEYS.ROLE_HINT);
  sessionStorage.removeItem(AUTH_STORAGE_KEYS.TOKEN);
  sessionStorage.removeItem(AUTH_STORAGE_KEYS.ROLE_HINT);
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status ?? null;
    const isNetworkFailure =
      !error?.response && (error?.code === 'ERR_NETWORK' || error?.message === 'Network Error');
    const backendMessage = isNetworkFailure
      ? `Unable to reach the backend server at ${API_BASE_URL}. Please ensure the backend service is running.`
      : error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        'An unexpected network error occurred.';

    const hadAuthHeader = Boolean(error?.config?.headers?.Authorization);
    const skipAuthRedirect = Boolean(error?.config?._skipAuthHandling);

    if (status === 401 && hadAuthHeader && !skipAuthRedirect) {
      clearStoredAuth();
      if (unauthorizedHandler) {
        unauthorizedHandler({
          message: 'Your session has expired or is no longer valid. Please sign in again.',
        });
      }
    }

    return Promise.reject({
      status,
      message: backendMessage,
      data: error?.response?.data ?? null,
      originalError: error,
    });
  }
);

export default api;
export { API_BASE_URL };
