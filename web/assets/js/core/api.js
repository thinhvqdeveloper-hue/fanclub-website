// Lớp gọi API duy nhất của frontend. Giao diện chỉ gọi api(action, payload) và không cần biết phía sau là gì.
//  - API_MODE 'mock': gọi backend giả lập trong trình duyệt (Phase 1).
//  - API_MODE 'http': POST tới Worker thật (Phase 2), cùng hợp đồng { action, ...payload } -> { ok, ... }.
import { handle } from './mock-server.js';

const CFG = window.APP_CONFIG || {};
const TOKEN_KEY = 'gst_token';
const listeners = new Set();

export function decodeJwt(t) {
  try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); }
  catch (e) { return null; }
}
export function getToken() {
  try {
    const t = localStorage.getItem(TOKEN_KEY); if (!t) return null;
    const p = decodeJwt(t);
    if (!p || (p.exp && p.exp * 1000 < Date.now() + 30000)) { localStorage.removeItem(TOKEN_KEY); return null; }
    return t;
  } catch (e) { return null; }
}
export function setToken(t) {
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) { /* chế độ ẩn danh */ }
}
// Thông báo khi phiên hết hạn (server trả AUTH)
export function onAuthExpired(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export async function api(action, payload = {}) {
  const body = { action, ...payload };
  const token = getToken();
  let res;
  if (CFG.API_MODE === 'http') {
    // Phase 2: Worker xác thực token Google 1 lần ở action 'login' rồi cấp cookie phiên (HttpOnly).
    // Tạm thời vẫn gửi Bearer token để tương thích cả hai cách.
    const r = await fetch(CFG.API_URL, {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body)
    });
    res = await r.json().catch(() => ({ ok: false, error: 'MANG', message: 'Máy chủ trả về dữ liệu không hợp lệ.' }));
  } else {
    res = await handle(body, token, CFG);
  }
  if (!res.ok && res.error === 'AUTH' && token) { setToken(null); listeners.forEach(fn => fn()); }
  return res;
}
