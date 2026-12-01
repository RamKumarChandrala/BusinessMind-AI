import { appConfig } from '../config/app.config';
const KEY = 'bm_token';
export const tokenStore = { get: () => localStorage.getItem(KEY), set: (t) => localStorage.setItem(KEY, t), clear: () => localStorage.removeItem(KEY) };
async function request(path, { method = 'GET', body } = {}) {
  const token = tokenStore.get();
  let res;
  try {
    res = await fetch(appConfig.apiBaseUrl + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new Error(`Cannot reach the server at ${appConfig.apiBaseUrl}. Is the backend running?`); }
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { tokenStore.clear(); window.dispatchEvent(new Event('bm:unauthorized')); }
  if (!res.ok) { const e = new Error(json.error?.message || `Request failed (${res.status})`); e.status = res.status; e.code = json.error?.code; throw e; }
  return json.data;
}
export const api = { get: (p) => request(p), post: (p, b) => request(p, { method: 'POST', body: b || {} }), patch: (p, b) => request(p, { method: 'PATCH', body: b }), del: (p) => request(p, { method: 'DELETE' }) };
