import axios from 'axios';

// ─── Axios instance ───────────────────────────────────────────────────────────

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// ─── Request interceptor: attach JWT ─────────────────────────────────────────

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('ez_bevs_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response interceptor: handle auth errors ────────────────────────────────

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - clear local storage and redirect
      localStorage.removeItem('ez_bevs_token');
      localStorage.removeItem('ez_bevs_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login?session=expired';
      }
    }
    return Promise.reject(error);
  }
);

// ─── Auth API ─────────────────────────────────────────────────────────────────

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  verifyAge: (data) => api.post('/auth/verify-age', data),
};

// ─── User API ─────────────────────────────────────────────────────────────────

export const userAPI = {
  getMe: () => api.get('/users/me'),
  updateMe: (data) => api.patch('/users/me', data),
  getMySubscription: () => api.get('/users/me/subscription'),
};

// ─── Venues API ───────────────────────────────────────────────────────────────

export const venuesAPI = {
  list: () => api.get('/venues'),
  get: (id) => api.get(`/venues/${id}`),
  create: (data) => api.post('/venues', data),
  update: (id, data) => api.patch(`/venues/${id}`, data),
};

// ─── Deals API ────────────────────────────────────────────────────────────────

export const dealsAPI = {
  list: (params) => api.get('/deals', { params }),
  get: (id) => api.get(`/deals/${id}`),
  create: (data) => api.post('/deals', data),
  update: (id, data) => api.patch(`/deals/${id}`, data),
};

// ─── Subscriptions API ────────────────────────────────────────────────────────

export const subscriptionsAPI = {
  getPlans: () => api.get('/subscriptions/plans'),
  createCheckout: (plan) => api.post('/subscriptions/create-checkout', { plan }),
  cancel: () => api.post('/subscriptions/cancel'),
};

// ─── Redemptions API ──────────────────────────────────────────────────────────

export const redemptionsAPI = {
  generate: (dealId) => api.post('/redemptions/generate', { deal_id: dealId }),
  redeem: (qrToken, toastOrderId) =>
    api.post('/redemptions/redeem', { qr_token: qrToken, toast_order_id: toastOrderId }),
  history: (params) => api.get('/redemptions/history', { params }),
  validate: (token) => api.get(`/redemptions/validate/${token}`),
};

// ─── Toast API (venue staff) ──────────────────────────────────────────────────

export const toastAPI = {
  getOpenChecks: (venueId, tableGuid) =>
    api.get(`/toast/venues/${venueId}/checks`, { params: { table_guid: tableGuid } }),
  applyDiscount: (venueId, data) =>
    api.post(`/toast/venues/${venueId}/apply-discount`, data),
};

export default api;
