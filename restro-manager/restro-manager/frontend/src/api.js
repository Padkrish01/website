const BASE = '/api';

export function getToken() { return localStorage.getItem('rm_token'); }
export function setToken(t) { localStorage.setItem('rm_token', t); }
export function clearToken() { localStorage.removeItem('rm_token'); localStorage.removeItem('rm_user'); }
export function getUser() { return JSON.parse(localStorage.getItem('rm_user') || 'null'); }
export function setUser(u) { localStorage.setItem('rm_user', JSON.stringify(u)); }

async function request(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  login: (email, password) => request('POST', '/auth/login', { email, password }),
  register: (name, email, password) => request('POST', '/auth/register', { name, email, password }),

  locations: () => request('GET', '/locations'),
  addLocation: (body) => request('POST', '/locations', body),

  inventory: (params = {}) => request('GET', '/inventory' + toQuery(params)),
  addInventory: (body) => request('POST', '/inventory', body),
  updateInventory: (id, body) => request('PUT', `/inventory/${id}`, body),
  deleteInventory: (id) => request('DELETE', `/inventory/${id}`),

  staff: (params = {}) => request('GET', '/staff' + toQuery(params)),
  addStaff: (body) => request('POST', '/staff', body),
  updateStaff: (id, body) => request('PUT', `/staff/${id}`, body),
  deleteStaff: (id) => request('DELETE', `/staff/${id}`),

  attendance: (params = {}) => request('GET', '/attendance' + toQuery(params)),
  markAttendance: (body) => request('POST', '/attendance', body),
  bulkAttendance: (records) => request('POST', '/attendance/bulk', { records }),

  purchases: (params = {}) => request('GET', '/purchases' + toQuery(params)),
  addPurchase: (body) => request('POST', '/purchases', body),
  updatePurchaseStatus: (id, status) => request('PUT', `/purchases/${id}`, { status }),

  summary: () => request('GET', '/analytics/summary'),
  stockByLocation: () => request('GET', '/analytics/stock-by-location'),
};

function toQuery(params) {
  const q = Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${v}`).join('&');
  return q ? '?' + q : '';
}
