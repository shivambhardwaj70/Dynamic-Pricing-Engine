/**
 * src/api/client.js
 *
 * Centralized Axios instance for all backend API calls.
 *
 * Security & Session Handling:
 *  - `withCredentials: true`: Tells the browser to automatically include HttpOnly
 *    auth cookies (accessToken & refreshToken) on every API request.
 *  - 401 Silent Refresh Interceptor: If an access token expires (401), automatically
 *    calls POST /api/auth/refresh ONCE (deduplicated across parallel requests) and
 *    retries the original request seamlessly.
 */
import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000, // 15-second timeout — avoids hanging requests
  withCredentials: true, // Required for HttpOnly cookie authentication
  headers: {
    'Content-Type': 'application/json',
  },
});

// Callback registered by AuthContext so failed refreshes cleanly clear React auth state
let onAuthFailure = null;
export const setAuthFailureHandler = (handler) => {
  onAuthFailure = handler;
};

// Shared promise ensures concurrent 401 responses (e.g. Dashboard Promise.all)
// trigger ONLY ONE /auth/refresh request instead of racing and triggering reuse detection.
let refreshPromise = null;

const AUTH_ENDPOINTS_WITHOUT_REFRESH = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/google',
];

const shouldSkipRefresh = (url = '') =>
  AUTH_ENDPOINTS_WITHOUT_REFRESH.some((endpoint) => url.includes(endpoint));

// ─── Response Interceptor ───────────────────────────────────────────────────
apiClient.interceptors.response.use(
  (response) => response, // 2xx responses pass through unchanged
  async (error) => {
    const originalRequest = error.config || {};
    const status = error.response?.status || 0;

    // Attempt silent token refresh once for expired access tokens on protected APIs
    if (status === 401 && !originalRequest._retry && !shouldSkipRefresh(originalRequest.url)) {
      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = apiClient.post('/auth/refresh').finally(() => {
            refreshPromise = null;
          });
        }

        await refreshPromise;
        // Retry the original request now that the browser holds the fresh accessToken cookie
        return apiClient(originalRequest);
      } catch (refreshError) {
        if (typeof onAuthFailure === 'function') {
          onAuthFailure();
        }
        const message =
          refreshError.message ||
          refreshError.response?.data?.message ||
          'Session expired. Please log in again.';
        return Promise.reject({ message, status: 401, originalError: refreshError });
      }
    }

    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred. Please try again.';

    if (import.meta.env.DEV) {
      console.error(`[API Error] ${status}: ${message}`, error);
    }

    return Promise.reject({ message, status, originalError: error });
  }
);

export default apiClient;

// ─── Authentication Endpoints ───────────────────────────────────────────────
export const authApi = {
  register: (data) => apiClient.post('/auth/register', data),
  login: (data) => apiClient.post('/auth/login', data),
  logout: () => apiClient.post('/auth/logout'),
  refresh: () => apiClient.post('/auth/refresh'),
  getMe: () => apiClient.get('/auth/me'),
  googleAuth: (credential) => apiClient.post('/auth/google', { credential }),
};

// ─── Domain Endpoints ───────────────────────────────────────────────────────
export const productsApi = {
  getAll: () => apiClient.get('/products'),
  getById: (id) => apiClient.get(`/products/${id}`),
  create: (data) => apiClient.post('/products', data),
  update: (id, data) => apiClient.put(`/products/${id}`, data),
  delete: (id) => apiClient.delete(`/products/${id}`),
};

export const inventoryApi = {
  getAll: (status) =>
    apiClient.get('/inventory', { params: status ? { status } : {} }),
  create: (data) => apiClient.post('/inventory', data),
  updateStock: (id, data) => apiClient.put(`/inventory/${id}`, data),
};

export const competitorApi = {
  getAll: (productId) =>
    apiClient.get('/competitor-prices', { params: productId ? { productId } : {} }),
  create: (data) => apiClient.post('/competitor-prices', data),
  update: (id, data) => apiClient.put(`/competitor-prices/${id}`, data),
  compare: (productId) => apiClient.get(`/competitor-prices/compare/${productId}`),
};

export const pricingApi = {
  calculate: (data) => apiClient.post('/pricing/calculate-price', data),
  getHistory: (productId) =>
    apiClient.get('/pricing/history', { params: productId ? { productId } : {} }),
};

export const healthApi = {
  check: () => apiClient.get('/health'),
};
