import axios from 'axios';

const API_BASE = process.env.REACT_APP_API || 'http://localhost:8000/api';

const ACCESS  = 'tendertrack_access';
const REFRESH = 'tendertrack_refresh';
const USER    = 'tendertrack_user';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(cfg => {
  const t = localStorage.getItem(ACCESS);
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(
  r => r,
  async err => {
    const orig = err.config;
    if (err.response?.status === 401 && !orig._retry) {
      orig._retry = true;
      const refresh = localStorage.getItem(REFRESH);
      if (refresh) {
        try {
          const { data } = await axios.post(`${API_BASE}/auth/refresh/`, { refresh });
          localStorage.setItem(ACCESS, data.access);
          orig.headers.Authorization = `Bearer ${data.access}`;
          return axios(orig);
        } catch {
          localStorage.removeItem(ACCESS);
          localStorage.removeItem(REFRESH);
          localStorage.removeItem(USER);
          window.location.reload();
        }
      }
    }
    throw err;
  }
);

export const STORAGE = { ACCESS, REFRESH, USER };
export default api;

/* ── Auth ─────────────────────────────────────────────── */
export const authAPI = {
  async login(username, password) {
    const { data } = await api.post('/auth/login/', { username, password });
    localStorage.setItem(ACCESS, data.access);
    localStorage.setItem(REFRESH, data.refresh);
    localStorage.setItem(USER, JSON.stringify(data.user));
    return data.user;
  },
  logout() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
    localStorage.removeItem(USER);
  },
  async me() {
    const { data } = await api.get('/auth/users/me/');
    localStorage.setItem(USER, JSON.stringify(data));
    return data;
  },
  cachedUser() {
    try { return JSON.parse(localStorage.getItem(USER)); } catch { return null; }
  },
  isLoggedIn() {
    return !!localStorage.getItem(ACCESS);
  },
};

/* ── Vendors ───────────────────────────────────────────── */
export const vendorsAPI = {
  list:    (params) => api.get('/vendors/',          { params }).then(r => r.data),
  detail:  (id)     => api.get(`/vendors/${id}/`).then(r => r.data),
  register:(data)   => api.post('/vendors/register/', data).then(r => r.data),
};

/* ── Contracts ─────────────────────────────────────────── */
export const contractsAPI = {
  list:   (params) => api.get('/contracts/',     { params }).then(r => r.data),
  detail: (id)     => api.get(`/contracts/${id}/`).then(r => r.data),
};

/* ── Procurement (so'rovlar + javoblar + alertlar) ─────── */
export const procurementAPI = {
  myRequests:    (params) => api.get('/procurement/requests/', { params }).then(r => r.data),
  createRequest: (data)   => api.post('/procurement/requests/', data).then(r => r.data),
  requestDetail: (id)     => api.get(`/procurement/requests/${id}/`).then(r => r.data),
  award:         (id, response_id) =>
                  api.post(`/procurement/requests/${id}/award/`, { response_id }).then(r => r.data),

  responses:     (params) => api.get('/procurement/responses/', { params }).then(r => r.data),
  acceptResponse:(id, payload = {}) =>
                  api.post(`/procurement/responses/${id}/accept/`, payload).then(r => r.data),
  declineResponse:(id, message = '') =>
                  api.post(`/procurement/responses/${id}/decline/`, { message }).then(r => r.data),

  alerts: (params) => api.get('/procurement/alerts/', { params }).then(r => r.data),
  resolveAlert: (id, note = '') =>
                  api.post(`/procurement/alerts/${id}/resolve/`, { note }).then(r => r.data),
  reopenAlert:  (id) => api.post(`/procurement/alerts/${id}/reopen/`).then(r => r.data),
};

/* ── AI ────────────────────────────────────────────────── */
export const aiAPI = {
  health:        ()      => api.get('/ai/health/').then(r => r.data),
  matchVendors:  (data)  => api.post('/ai/match-vendors/',  data).then(r => r.data),
  analyzePrice:  (values)=> api.post('/ai/analyze-price/',  { values }).then(r => r.data),
  analyzeTerms:  (terms) => api.post('/ai/analyze-terms/',  { terms }).then(r => r.data),
  checkConflict: (b, v, c='') => api.post('/ai/check-conflict/',
                  { buyer_director: b, vendor_director: v, context: c }).then(r => r.data),
};

/* ── Helpers ───────────────────────────────────────────── */
export const ROLES = {
  ADMIN:     'admin',
  BUYER:     'buyer',
  SELLER:    'seller',
  INSPECTOR: 'inspector',
};

export const ROLE_LABELS = {
  admin:     'Administrator',
  buyer:     'Buyurtmachi',
  seller:    'Sotuvchi',
  inspector: 'Nazorat organi',
};
