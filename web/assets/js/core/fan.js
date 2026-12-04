// =====================================================================================
// LÕI CHUNG CỦA TRANG FAN. Mọi phong cách (views/*.js) đều dùng chung file này.
// Lõi giữ: dữ liệu, điều hướng, đăng nhập, góp/sửa/xóa sao, các hộp thoại dùng chung, nhạc, tự làm mới.
// Phong cách chỉ lo HIỂN THỊ: nhận `ctx` qua mount(ctx) và render(ctx), gọi ctx.xxx() khi người dùng thao tác.
// =====================================================================================
import { api, getToken, onAuthExpired } from './api.js';
import { signIn, signOut, demoLoginFromUrl } from './auth.js';
import * as ui from './ui.js';
import * as theme from './theme.js';
import { STYLES, currentStyle, setStyle } from './styles.js';

const { $, $$, esc, fmt, icon, toast, modal, confirmDialog, busy, copyText, initials } = ui;
const CFG = window.APP_CONFIG || {};
export const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.5 2.6a.6.6 0 0 1 1 0l2.6 5.5 6 .8a.6.6 0 0 1 .3 1l-4.4 4.2 1.1 6a.6.6 0 0 1-.8.6L12 17.8l-5.3 2.9a.6.6 0 0 1-.8-.6l1-6L2.6 9.9a.6.6 0 0 1 .3-1l6-.8z"/></svg>';
export const TABS = [
  { id: 'gop', label: 'Góp sao', icon: 'star' },
  { id: 'bang', label: 'Bảng sáng', icon: 'trophy' },
  { id: 'toi', label: 'Của tôi', icon: 'user' }
];
export const TIER_NAME = { 1: 'Quà Ngôi sao chăm chỉ', 2: 'Quà Đủ lượt hôm nay', 3: 'Quà Siêu sao bùng nổ' };

const state = {
  tab: 'gop',          // 'gop' | 'bang' | 'toi'
  pub: null,           // kết quả action 'public': { settings, full, updatedAt, categories[] }
  me: null,            // { email, name, hasName, role, streak }
  items: {},           // { [ma]: { today, total, last:{id,amount,at,edited,canEdit,canDelete}, editedToday } }
  gifts: null,
  history: null,       // kết quả action 'history'
  histLimit: 20,
  boardCat: null,      // hạng mục đang xem ở Bảng sáng
  period: 'day',       // 'day' | 'week'
  draft: {},           // { [ma]: chuỗi số đang nhập }
  voteOpen: {},        // { [ma]: true/false } khối "Bình chọn" đang mở?
  booted: false
};
let view = null;

// ---------------------------------------------------------------- tiện ích suy ra từ dữ liệu
const S = () => (state.pub && state.pub.settings) || {};
const hasToken = () => !!getToken();
const logged = () => !!(getToken() && state.me);
const item = (ma) => state.items[ma] || { today: 0, total: 0, last: null, editedToday: false };
const category = (ma) => (state.pub?.categories || []).find(c => c.ma === ma);
const fansToday = () => (state.pub?.categories || []).reduce((m, c) => Math.max(m, c.nguoiHomNay || 0), 0);
// Câu gợi ý quà cho hạng mục (chuỗi HTML, có thể rỗng)
function giftHint(ma) {
  const s = S(), it = item(ma), q = s.fullQuota || 60;
  if (it.today < s.tier1Min) return `Góp thêm <b>${s.tier1Min - it.today}</b> sao hôm nay để mở quà tri ân.`;
  if (it.today < q) return `Còn <b>${q - it.today}</b> sao nữa là đủ lượt hôm nay, có quà đặc biệt.`;
  if (it.today === q) return 'Bạn đã đủ lượt hôm nay. Góp thêm để mở quà Siêu sao!';
  return '';
}
const remainToQuota = (ma) => Math.max(0, (S().fullQuota || 60) - item(ma).today);

// ---------------------------------------------------------------- vẽ lại
function render() {
  if (!view || !state.booted) return;
  // Tab "Của tôi" cần lịch sử: tự tải khi chưa có (ví dụ ngay sau khi góp/sửa/xóa)
  if (state.tab === 'toi' && logged() && !state.history && !histLoading) loadHistory();
  view.render(ctx);
}

// ---------------------------------------------------------------- điều hướng
function go(tab, push = true) {
  if (!TABS.some(t => t.id === tab)) tab = 'gop';
  state.tab = tab;
  if (push && location.hash !== '#' + tab) history.replaceState(null, '', location.pathname + location.search + '#' + tab);
  window.scrollTo({ top: 0 });
  if (tab === 'bang') loadPublic();
  render();
}

// ---------------------------------------------------------------- dữ liệu
async function loadPublic() {
  const r = await api('public');
  if (!r.ok) { if (!state.pub) toast(r.message || 'Không tải được dữ liệu.', 'error'); return; }
  state.pub = r.data;
  try { localStorage.setItem('gst_site_theme', r.data.settings.theme); } catch (e) { /* bỏ qua */ }
  theme.setSiteDefault(r.data.settings.theme);
  if (!state.boardCat || !r.data.categories.some(c => c.ma === state.boardCat)) state.boardCat = r.data.categories[0]?.ma;
  document.title = S().siteTitle || CFG.SITE_TITLE;
  render();
}
let askedName = false;
async function loadMe(first) {
  if (!getToken()) return;
  const r = await api('me');
  if (!r.ok) { if (r.error !== 'AUTH') toast(r.message || 'Không tải được dữ liệu của bạn.', 'error'); render(); return; }
  state.me = r.me; state.items = r.items; state.gifts = r.gifts;
  render();
  // Chưa có tên hiển thị thì hỏi ngay (một lần mỗi lần mở trang), kể cả khi vào lại trang lúc vẫn còn đăng nhập
  if (!r.me.hasName) { if (!askedName) { askedName = true; openName(true); } } else maybeGuide();
}
let histLoading = false;
async function loadHistory() {
  histLoading = true;
  const r = await api('history');
  histLoading = false;
  if (r.ok) { state.history = r; render(); }
}

// ---------------------------------------------------------------- thao tác góp sao
function setDraft(ma, v) {
  const s = String(v ?? '').replace(/[^\d]/g, '');
  state.draft[ma] = s; return Number(s) || 0;
}
async function submit(ma, btn) {
  if (!logged()) return login();
  if (!state.me.hasName) return openName();
  const n = Number(state.draft[ma]);
  if (!Number.isInteger(n) || n < 1) { toast('Nhập số sao là số nguyên từ 1 trở lên nhé.', 'error'); return; }
  const r = await busy(btn, () => api('submit', { ma, amount: n }));
  if (!r.ok) { toast(r.message || 'Gửi không thành công.', 'error'); return; }
  state.items[ma] = r.item; state.draft[ma] = ''; state.voteOpen[ma] = false;
  state.me.streak = r.streak; state.history = null;
  render();
  showThanks(n, r);
  loadPublic();
}
function edit(ma) {
  const it = item(ma); if (!it.last) return;
  const c = category(ma);
  modal({
    title: 'Sửa lần nhập gần nhất', className: 'modal-sm',
    body: `<p class="muted">${esc(c.ten)}. Mỗi hạng mục chỉ được sửa 1 lần mỗi ngày.</p>
      <div class="field"><label class="field-label" for="edAmt">Số sao đúng</label><input class="input" id="edAmt" type="number" inputmode="numeric" min="1" step="1" value="${it.last.amount}" autofocus><p class="field-err" id="edErr" role="alert"></p></div>
      <div class="actions"><button class="btn ghost" data-x type="button">Hủy</button><button class="btn primary" data-ok type="button">Lưu</button></div>`,
    onMount: (m, close) => {
      const inp = $('#edAmt', m); inp.select();
      $('[data-x]', m).onclick = close;
      const save = async () => {
        const r = await busy($('[data-ok]', m), () => api('edit', { ma, id: it.last.id, amount: Number(inp.value) }));
        if (!r.ok) { $('#edErr', m).textContent = r.message; if (['QUA_NGAY', 'KHONG_PHAI_CUOI', 'DA_SUA'].includes(r.error)) loadMe(); return; }
        state.items[ma] = r.item; state.history = null; close(); render(); loadPublic(); toast('Đã sửa lần nhập.', 'ok');
      };
      $('[data-ok]', m).onclick = save;
      inp.onkeydown = (e) => { if (e.key === 'Enter') save(); };
    }
  });
}
async function del(ma) {
  const it = item(ma); if (!it.last) return;
  const c = category(ma);
  const ok = await confirmDialog({ title: 'Xóa lần nhập?', message: `Xóa lần nhập <b>${fmt(it.last.amount)} sao</b> của hạng mục "${esc(c.tenNgan)}"? Bạn có thể nhập lại sau.`, okText: 'Xóa', danger: true });
  if (!ok) return;
  const r = await api('delete', { ma, id: it.last.id });
  if (!r.ok) { toast(r.message || 'Không xóa được.', 'error'); loadMe(); return; }
  state.items[ma] = r.item; state.history = null; render(); loadPublic(); toast('Đã xóa lần nhập.', 'ok');
}

// ---------------------------------------------------------------- popup cảm ơn + quà
function showThanks(n, r) {
  const s = S(), it = r.item, g = r.gift;
  const rays = Array.from({ length: 10 }, (_, i) => `<span style="--a:${i * 36}deg"></span>`).join('');
  modal({
    className: 'modal-sm thanks',
    body: `<div class="burst" aria-hidden="true">${rays}<div class="core">${STAR}</div></div>
      <h2>Cảm ơn bạn!</h2>
      <p class="sum">Bạn vừa góp <b>${fmt(n)}</b> sao cho "${esc(r.tenNgan)}". Hôm nay bạn đã góp <b>${fmt(it.today)}</b> sao, tổng cộng <b>${fmt(it.total)}</b> sao.</p>
      ${g ? `<div class="gift-label">${icon('gift')}${TIER_NAME[g.tier]}</div><div class="gift-box"><div class="gift-frame"><div class="skeleton"></div></div></div>`
          : `<p class="gift-hint" style="justify-content:center">${icon('gift')}<span>Góp thêm ${s.tier1Min - it.today} sao hôm nay để mở quà tri ân.</span></p>`}
      <div class="actions center">${g ? `<button class="btn ghost" data-dl type="button" disabled>${icon('download')}Tải ảnh</button>` : ''}<button class="btn primary" data-ok type="button" autofocus>Tuyệt vời</button></div>`,
    onMount: async (m, close) => {
      $('[data-ok]', m).onclick = close;
      if (!g) return;
      const frame = $('.gift-frame', m);
      if (!g.id) { frame.innerHTML = `<div class="empty">${icon('gift')}Ban quản trị chưa thêm ảnh quà cho mức này.</div>`; return; }
      const res = await api('gift', { id: g.id });
      if (!res.ok || !frame.isConnected) { frame.innerHTML = `<div class="empty">${icon('alert')}Không tải được ảnh quà.</div>`; return; }
      frame.innerHTML = `<img src="${res.src}" alt="${esc(TIER_NAME[g.tier])}">`;
      const dl = $('[data-dl]', m); dl.disabled = false;
      dl.onclick = () => {
        const head = res.src.slice(0, 30), ext = /svg/.test(head) ? 'svg' : /png/.test(head) ? 'png' : 'jpg';
        const a = document.createElement('a'); a.href = res.src; a.download = `qua-gop-sao-${g.id}.${ext}`; document.body.appendChild(a); a.click(); a.remove();
      };
    }
  });
}

// ---------------------------------------------------------------- tên hiển thị, hướng dẫn
function openName(isNew) {
  const cur = state.me?.name || '';
  modal({
    title: isNew === true ? 'Chào mừng bạn!' : 'Tên hiển thị', className: 'modal-sm',
    body: `<p class="muted">${isNew === true ? 'Đặt một tên hiển thị để bắt đầu góp sao. ' : ''}Tên này hiện trên bảng xếp hạng. Gmail của bạn luôn được giữ kín.</p>
      <div class="field"><label class="field-label" for="nmInp">Tên hiển thị (2–24 ký tự)</label><input class="input" id="nmInp" maxlength="24" placeholder="Ví dụ: Sao Mai" value="${esc(cur)}" autocomplete="nickname" autofocus><p class="field-err" id="nmErr" role="alert"></p></div>
      <div class="actions"><button class="btn ghost" data-x type="button">Để sau</button><button class="btn primary" data-ok type="button">Lưu tên</button></div>`,
    onMount: (m, close) => {
      const inp = $('#nmInp', m);
      $('[data-x]', m).onclick = close;
      const save = async () => {
        const r = await busy($('[data-ok]', m), () => api('setName', { name: inp.value }));
        if (!r.ok) { $('#nmErr', m).textContent = r.message; inp.focus(); return; }
        const wasNew = !state.me.hasName;
        state.me = r.me; close(); render(); loadPublic(); toast('Đã lưu tên hiển thị!', 'ok');
        if (wasNew) setTimeout(() => maybeGuide(true), 250);
      };
      $('[data-ok]', m).onclick = save;
      inp.onkeydown = (e) => { if (e.key === 'Enter') save(); };
    }
  });
}
const GUIDE_KEY = 'gst_guide_hide';
function openGuide() {
  const steps = S().guide || [];
  let hidden = false; try { hidden = localStorage.getItem(GUIDE_KEY) === '1'; } catch (e) { /* bỏ qua */ }
  modal({
    title: icon('help') + 'Hướng dẫn góp sao',
    body: `<ol>${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <label class="check-row"><input type="checkbox" id="gHide" ${hidden ? 'checked' : ''}><span>Không tự hiện lại lần sau</span></label>
      <div class="actions"><button class="btn primary" data-ok type="button" autofocus>Đã hiểu</button></div>`,
    onMount: (m, close) => {
      $('#gHide', m).onchange = (e) => { try { e.target.checked ? localStorage.setItem(GUIDE_KEY, '1') : localStorage.removeItem(GUIDE_KEY); } catch (er) { /* bỏ qua */ } };
      $('[data-ok]', m).onclick = close;
    }
  });
}
function maybeGuide(force) {
  try {
    if (localStorage.getItem(GUIDE_KEY) === '1' || sessionStorage.getItem('gst_guide_shown')) return;
    if (!force && !(state.me && state.me.hasName)) return;
    if ($('.overlay')) return;
    sessionStorage.setItem('gst_guide_shown', '1');
  } catch (e) { return; }
  openGuide();
}

// ---------------------------------------------------------------- giao diện: phong cách + bảng màu
function openAppearance() {
  const cur = currentStyle().id, pref = theme.getPref();
  const def = theme.THEMES.find(t => t.id === theme.siteDefaultId()) || theme.THEMES[0];
  const tcard = (id, name, desc, sw) => `<button type="button" class="theme-opt" role="radio" aria-checked="${pref === id}" data-theme-id="${id}">
      <span class="theme-sw" aria-hidden="true">${sw.map(c => `<i style="background:${c}"></i>`).join('')}</span>
      <span class="theme-txt"><b>${esc(name)}</b><small>${esc(desc)}</small></span>${icon('check', 'theme-check')}</button>`;
  modal({
    title: icon('palette') + 'Giao diện',
    className: 'appearance',
    body: `<h3 class="ap-h">Phong cách thiết kế</h3>
      <div class="style-grid" role="radiogroup" aria-label="Phong cách thiết kế">${STYLES.map(s => `<button type="button" class="style-opt" role="radio" aria-checked="${s.id === cur}" data-style-id="${s.id}">
        <span class="style-badge">${esc(s.badge)}</span><b>${esc(s.name)}</b><small>${esc(s.desc)}</small>${icon('check', 'theme-check')}</button>`).join('')}</div>
      <h3 class="ap-h">Bảng màu</h3>
      <div class="theme-grid" role="radiogroup" aria-label="Bảng màu">
        ${tcard('auto', 'Theo ban quản trị', 'Hiện đang là: ' + def.name, def.sw)}
        ${theme.THEMES.map(t => tcard(t.id, t.name, t.desc, t.sw)).join('')}</div>
      <label class="switch-row"><input type="checkbox" id="fxToggle" ${theme.fxEnabled() ? 'checked' : ''}><span class="switch" aria-hidden="true"></span><span>Hiệu ứng nền (sao, tuyết, hoa rơi)</span></label>`,
    onMount: (m) => {
      $$('[data-style-id]', m).forEach(b => b.onclick = () => { if (b.dataset.styleId !== cur) setStyle(b.dataset.styleId); });
      $$('[data-theme-id]', m).forEach(b => b.onclick = () => {
        theme.setPref(b.dataset.themeId);
        $$('[data-theme-id]', m).forEach(x => x.setAttribute('aria-checked', String(x === b)));
      });
      $('#fxToggle', m).onchange = (e) => theme.setFx(e.target.checked);
    }
  });
}

// ---------------------------------------------------------------- menu tài khoản (neo vào nút của phong cách)
function openAccountMenu(anchor) {
  const old = $('.menu'); if (old) { old.remove(); return; }
  const me = state.me; if (!me) return;
  const m = document.createElement('div');
  m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = `<div class="menu-head"><span class="avatar">${esc(initials(me.name || me.email))}</span><div><b>${esc(me.name || 'Chưa đặt tên')}</b><small>${esc(me.email)}</small></div></div>
    <button class="menu-item" role="menuitem" data-m="name">${icon('edit')}Đổi tên hiển thị</button>
    <button class="menu-item" role="menuitem" data-m="mine">${icon('chart')}Lịch sử của tôi</button>
    <button class="menu-item" role="menuitem" data-m="look">${icon('palette')}Giao diện</button>
    ${me.role === 'admin' ? `<a class="menu-item" role="menuitem" href="admin.html">${icon('shield')}Trang quản trị</a>` : ''}
    <button class="menu-item danger" role="menuitem" data-m="out">${icon('logout')}Đăng xuất</button>`;
  document.body.appendChild(m);
  if (anchor) {
    const r = anchor.getBoundingClientRect();
    m.style.top = Math.min(innerHeight - m.offsetHeight - 8, r.bottom + 8) + 'px';
    m.style.right = Math.max(8, innerWidth - r.right) + 'px';
    anchor.setAttribute('aria-expanded', 'true');
  }
  const close = () => { m.remove(); anchor && anchor.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', outside, true); document.removeEventListener('keydown', onEsc); };
  const outside = (ev) => { if (!m.contains(ev.target) && ev.target !== anchor && !anchor?.contains(ev.target)) close(); };
  const onEsc = (ev) => { if (ev.key === 'Escape') { close(); anchor && anchor.focus(); } };
  setTimeout(() => { document.addEventListener('click', outside, true); document.addEventListener('keydown', onEsc); });
  m.querySelector('.menu-item').focus();
  m.onclick = (ev) => {
    const b = ev.target.closest('[data-m]'); if (!b) return;
    close();
    ({ name: openName, mine: () => go('toi'), look: openAppearance, out: logout })[b.dataset.m]();
  };
}

// ---------------------------------------------------------------- đăng nhập / đăng xuất
function login() {
  signIn(async () => { state.me = null; render(); await loadMe(true); loadPublic(); });
}
function logout() {
  signOut(); state.me = null; state.items = {}; state.history = null;
  render(); loadPublic(); toast('Bạn đã đăng xuất.');
}

// ---------------------------------------------------------------- nhạc nền (tùy chọn)
const music = { available: !!(CFG.MUSIC_URL || CFG.YOUTUBE_PLAYLIST_ID), playing: false, toggle: () => {} };
function initMusic() {
  if (!music.available) return;
  let audio = null, yt = null, ytReady = false;
  const set = (v) => { music.playing = v; render(); };
  if (CFG.MUSIC_URL) {
    audio = new Audio(CFG.MUSIC_URL); audio.loop = true; audio.preload = 'none';
    audio.onplaying = () => set(true); audio.onpause = () => set(false);
  } else {
    const host = document.createElement('div'); host.id = 'yt';
    host.style.cssText = 'position:fixed;width:1px;height:1px;left:-10px;bottom:0;opacity:0;pointer-events:none';
    document.body.appendChild(host);
    window.onYouTubeIframeAPIReady = () => {
      yt = new YT.Player('yt', { height: '1', width: '1', playerVars: { listType: 'playlist', list: CFG.YOUTUBE_PLAYLIST_ID, playsinline: 1, controls: 0, rel: 0 },
        events: { onReady: () => { ytReady = true; }, onStateChange: (e) => set(e.data === 1 || e.data === 3) } });
    };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }
  music.toggle = () => {
    if (audio) { music.playing ? audio.pause() : audio.play().catch(() => toast('Trình duyệt chặn phát nhạc, bạn thử bấm lại nhé.')); return; }
    if (!ytReady) { toast('Nhạc đang tải, bạn thử lại sau giây lát.'); return; }
    music.playing ? yt.pauseVideo() : (yt.unMute(), yt.playVideo());
  };
}

// ---------------------------------------------------------------- nút đổi phong cách nhanh (chỉ bản demo, để khách so sánh)
function demoSwitcher() {
  if (CFG.API_MODE === 'http') return;
  const cur = currentStyle();
  const el = document.createElement('div');
  el.className = 'demo-switch';
  el.innerHTML = `<label class="sr-only" for="dsSel">Phong cách thiết kế</label><span class="ds-tag">${icon('sparkles')}Demo</span>
    <select id="dsSel">${STYLES.map(s => `<option value="${s.id}" ${s.id === cur.id ? 'selected' : ''}>${esc(s.badge)}: ${esc(s.name)}</option>`).join('')}</select>`;
  document.body.appendChild(el);
  $('#dsSel', el).onchange = (e) => setStyle(e.target.value);
}

// ---------------------------------------------------------------- ctx: mọi thứ phong cách được dùng
export const ctx = {
  state, CFG, ui, STAR, TABS, TIER_NAME, music,
  S, hasToken, logged, item, category, fansToday, giftHint, remainToQuota,
  go, login, logout, submit, setDraft, edit, del,
  copy: copyText,
  refresh: async () => { await loadPublic(); toast('Đã cập nhật.', 'ok'); },
  setBoardCat: (ma) => { state.boardCat = ma; render(); },
  setPeriod: (p) => { state.period = p; render(); },
  toggleVote: (ma, open) => { state.voteOpen[ma] = open ?? !(state.voteOpen[ma] ?? item(ma).today === 0); return state.voteOpen[ma]; },
  isVoteOpen: (ma) => state.voteOpen[ma] ?? (item(ma).today === 0),
  loadHistory,
  moreHistory: () => { state.histLimit += 30; render(); },
  openName, openGuide, openAppearance, openAccountMenu,
  style: () => currentStyle(),
  render
};

// ---------------------------------------------------------------- khởi động
export async function boot(v) {
  view = v;
  demoLoginFromUrl();
  try { theme.setSiteDefault(localStorage.getItem('gst_site_theme') || 'default'); } catch (e) { theme.apply(); }
  if (v.fx === false) theme.allowFx(false);
  const root = document.getElementById('app');
  v.mount(ctx, root);
  state.booted = true;
  demoSwitcher();
  initMusic();
  const h = location.hash.replace('#', '');
  go(TABS.some(t => t.id === h) ? h : 'gop', false);
  onAuthExpired(() => { state.me = null; state.items = {}; render(); toast('Phiên đăng nhập đã hết hạn, bạn đăng nhập lại nhé.', 'error'); });
  await loadPublic();
  if (getToken()) loadMe(false);
  window.addEventListener('hashchange', () => { const t = location.hash.replace('#', ''); if (t !== state.tab && TABS.some(x => x.id === t)) go(t, false); });
  const every = Math.max(15, CFG.REFRESH_SECONDS || 60) * 1000;
  // Tự làm mới khi tab đang hiện. Không ai thao tác quá IDLE_MINUTES phút thì tạm dừng, có thao tác lại thì cập nhật ngay.
  // Mục đích: tab bỏ quên cả đêm không ngốn hạn mức request miễn phí của máy chủ.
  const idleMs = Math.max(1, CFG.IDLE_MINUTES || 10) * 60000;
  let lastAct = Date.now();
  const stale = () => state.pub && Date.now() - state.pub.updatedAt > every;
  const wake = () => { const was = Date.now() - lastAct > idleMs; lastAct = Date.now(); if (was && !document.hidden && stale()) loadPublic(); };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, wake, { passive: true }));
  setInterval(() => { if (!document.hidden && !$('.overlay') && Date.now() - lastAct < idleMs) loadPublic(); }, every);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastAct = Date.now(); if (stale()) loadPublic(); } });
  window.addEventListener('storage', (e) => { if (e.key === 'gst_db_v1') { loadPublic(); if (getToken()) loadMe(false); } });
}
