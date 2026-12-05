// Đăng nhập Google.
//  - Có GOOGLE_CLIENT_ID: dùng Google Identity Services thật (nút Google, One Tap).
//  - Không có (bản demo): mở bộ chọn tài khoản giả lập giống màn chọn tài khoản của Google.
import { setToken, getToken, decodeJwt } from './api.js';
import { modal, esc, $, $$, GOOGLE_G, initials } from './ui.js';

const CFG = window.APP_CONFIG || {};
let gisReady = null;

function loadGis() {
  if (!CFG.GOOGLE_CLIENT_ID) return Promise.resolve(false);
  if (gisReady) return gisReady;
  gisReady = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => resolve(true); s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
  return gisReady;
}

const b64url = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function demoToken(acc) {
  const now = Math.floor(Date.now() / 1000);
  return [b64url({ alg: 'none', typ: 'JWT' }), b64url({ sub: 'demo-' + acc.email, email: acc.email, name: acc.name, iat: now, exp: now + 30 * 86400, demo: true }), 'demo'].join('.');
}

const DEMO_ACCOUNTS = [
  { name: 'Bạn Fan Mới', email: 'fan.moi@gmail.com', hint: 'Lần đầu vào: đăng ký tên Zalo, rồi chờ duyệt' },
  { name: 'Sao Băng', email: 'saobang.demo@gmail.com', hint: 'Fan đã được duyệt, có chuỗi 14 ngày' },
  { name: 'Hoa Hướng Dương', email: 'cho.duyet@gmail.com', hint: 'Đã đăng ký, đang chờ duyệt' },
  { name: 'Gió Lạ', email: 'bi.khoa@gmail.com', hint: 'Tài khoản bị khóa' },
  { name: 'Ban Quản Trị', email: 'admin.demo@gmail.com', hint: 'Admin: duyệt thành viên, cài đặt' }
];

export function currentClaims() { const t = getToken(); return t ? decodeJwt(t) : null; }

// Mở hộp đăng nhập. onDone(token) được gọi khi đăng nhập xong.
export async function signIn(onDone) {
  const real = await loadGis();
  if (real && window.google?.accounts?.id) {
    modal({
      title: 'Đăng nhập',
      className: 'modal-sm',
      body: `<p class="muted">Đăng nhập bằng tài khoản Google. Gmail của bạn không bao giờ hiện công khai.</p><div id="gsiBtn" class="gsi-holder"></div>`,
      onMount: (m, close) => {
        google.accounts.id.initialize({
          client_id: CFG.GOOGLE_CLIENT_ID, auto_select: true,
          callback: (resp) => { setToken(resp.credential); close(); onDone && onDone(resp.credential); }
        });
        google.accounts.id.renderButton($('#gsiBtn', m), { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'vi', width: 280 });
      }
    });
    return;
  }
  // Bản demo: bộ chọn tài khoản giả lập
  modal({
    className: 'modal-sm google-chooser',
    body: `<div class="gc-head">${GOOGLE_G}<div><div class="gc-title">Chọn tài khoản</div><div class="gc-sub">để tiếp tục tới <b>${esc(CFG.SITE_TITLE)}</b></div></div></div>
      <ul class="gc-list">${DEMO_ACCOUNTS.map((a, i) => `<li><button type="button" class="gc-item" data-i="${i}">
        <span class="avatar sm" aria-hidden="true">${esc(initials(a.name))}</span>
        <span class="gc-who"><b>${esc(a.name)}</b><span>${esc(a.email)}</span><small>${esc(a.hint)}</small></span></button></li>`).join('')}</ul>
      <p class="gc-note">Bản demo: đây là tài khoản giả lập. Bản chính thức dùng nút đăng nhập Google thật.</p>`,
    onMount: (m, close) => {
      $$('.gc-item', m).forEach(b => b.onclick = () => {
        const t = demoToken(DEMO_ACCOUNTS[+b.dataset.i]);
        setToken(t); close(); onDone && onDone(t);
      });
    }
  });
}

export function signOut() {
  setToken(null);
  try { window.google?.accounts?.id?.disableAutoSelect(); } catch (e) { /* bỏ qua */ }
}

// Chỉ bản demo (không có Google Client ID): ?as=<email demo> trên URL đăng nhập luôn bằng tài khoản đó, ?as=out để đăng xuất.
// Dùng khi chụp ảnh tự động để kiểm tra giao diện. Bản thật bỏ qua tham số này.
export function demoLoginFromUrl() {
  if (CFG.GOOGLE_CLIENT_ID || CFG.API_MODE === 'http') return;
  let as = null; try { as = new URLSearchParams(location.search).get('as'); } catch (e) { return; }
  if (!as) return;
  if (as === 'out') { setToken(null); return; }
  const acc = DEMO_ACCOUNTS.find(a => a.email === as || a.email.split('@')[0] === as || a.email.split(/[.@]/)[0] === as);
  if (acc) setToken(demoToken(acc));
}
