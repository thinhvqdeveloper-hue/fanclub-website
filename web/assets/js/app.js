// Trang fan: Đăng nhập Google -> đăng ký tên Zalo -> chờ duyệt -> Bình chọn & Báo cáo / Bảng Vinh Danh.
import { api, getToken, onAuthExpired } from './core/api.js';
import { signIn, signOut, demoLoginFromUrl, currentClaims } from './core/auth.js';
import { $, $$, esc, fmt, fmtTime, icon, toast, modal, confirmDialog, busy, copyText, LOGO, GOOGLE_G } from './core/ui.js';
import { setSiteDefault, openThemePicker, apply as applyTheme } from './core/theme.js';

const CFG = window.APP_CONFIG || {};
const A = CFG.ARTIST || {};
const DRAFT_KEY = 'gst_drafts_v2';
const isDemo = CFG.API_MODE !== 'http' && !CFG.GOOGLE_CLIENT_ID;

const state = {
  view: 'boot',        // boot | login | register | pending | app
  me: null,            // payload của action 'me'
  pub: null,           // cấu hình + số liệu công khai (màn đăng nhập)
  tab: 'work',         // work | lb
  lb: null, period: 'day',
  drafts: loadDrafts(),
  guideShown: false
};
let timer = 0, poll = 0, lastAct = Date.now();

function loadDrafts() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch (e) { return {}; } }
function saveDrafts() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state.drafts)); } catch (e) { /* bỏ qua */ } }

// ------------------------------------------------------------------ khung trang
const root = $('#app');
root.innerHTML = `
  <div class="app page-narrow">
    <header class="banner hero" id="banner">
      <div class="banner-row">
        <div class="hero-avatar" aria-hidden="true">${esc(A.monogram || 'VQT')}<img src="assets/img/artist.webp" alt="" width="1490" height="1500" decoding="async" onerror="this.remove()"></div>
        <div class="banner-txt">
          <p class="hero-kicker">${esc(A.fandom || '')}</p>
          <h1 id="siteTitle">${esc(CFG.SITE_TITLE || 'Góp Sao Thắp Sáng')}</h1>
        </div>
      </div>
      <div class="banner-bar">
        <div class="banner-actions" id="bannerActions" hidden>
          <button class="chip-btn" type="button" data-act="guide">${icon('help')}<span>Hướng dẫn</span></button>
          <button class="chip-btn" type="button" data-act="refresh">${icon('refresh')}<span>Làm mới</span></button>
          <button class="chip-btn" type="button" data-act="theme">${icon('palette')}<span>Màu</span></button>
          <button class="chip-btn" type="button" data-act="logout">${icon('logout')}<span>Thoát</span></button>
        </div>
        ${isDemo ? `<span class="demo-badge" title="Dữ liệu demo lưu trong trình duyệt của bạn">${icon('sparkles')}Demo</span>` : ''}
      </div>
    </header>
    <main id="main" class="stack"></main>
    <footer class="footer">© ${new Date().getFullYear()} · ${esc(A.fandom || '')}
      ${isDemo ? '<span class="demo-note">Bản demo: dữ liệu chỉ lưu trên trình duyệt này.</span>' : ''}</footer>
  </div>`;
const main = $('#main');
document.body.classList.add('fan');

document.addEventListener('click', onClick);
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));

// ------------------------------------------------------------------ dữ liệu
async function loadPublic() {
  const r = await api('config');
  if (r.ok) { state.pub = r; applyConfig(r.config); }
}
function applyConfig(c) {
  if (!c) return;
  $('#siteTitle').textContent = c.siteTitle; document.title = c.siteTitle;
  try { localStorage.setItem('gst_site_theme', c.theme); } catch (e) { /* bỏ qua */ }
  setSiteDefault(c.theme);
}
async function loadMe(quiet) {
  if (!getToken()) { state.me = null; return show('login'); }
  const r = await api('me');
  if (!r.ok) { if (!quiet) toast(r.message, 'error'); if (r.error === 'AUTH') show('login'); return; }
  state.me = r; applyConfig(r.config);
  if (!r.registered) return show('register');
  if (r.user.status !== 'approved') return show('pending');
  pruneDrafts();
  show('app');
}
async function loadBoard() {
  const r = await api('leaderboard');
  if (r.ok) { state.lb = r; if (state.view === 'app' && state.tab === 'lb') renderBoard(); }
  else toast(r.message, 'error');
}
// Bản nháp chỉ giữ cho các phiên còn mở và chỉ giữ thay đổi khác với server
function pruneDrafts() {
  const open = new Map((state.me.sessions || []).filter(s => s.status === 'open').map(s => [s.id, s]));
  for (const id of Object.keys(state.drafts)) {
    const s = open.get(id); if (!s) { delete state.drafts[id]; continue; }
    for (const it of s.items) if (state.drafts[id][it.catId] === it.report) delete state.drafts[id][it.catId];
    if (!Object.keys(state.drafts[id]).length) delete state.drafts[id];
  }
  saveDrafts();
}

// ------------------------------------------------------------------ hiển thị
function show(view) {
  state.view = view;
  $('#bannerActions').hidden = view !== 'app';
  clearInterval(timer);
  if (view === 'login') renderLogin();
  else if (view === 'register') renderRegister();
  else if (view === 'pending') renderPending();
  else if (view === 'app') { renderApp(); maybeGuide(); }
}

function renderLogin() {
  const p = state.pub, c = p?.config, t = p?.today;
  main.innerHTML = `
    <section class="card center-box">
      <div class="logo-lg">${LOGO}</div>
      <h2 class="center-title">Cùng thắp sáng cho ${esc(A.name || '')}</h2>
      <p class="muted">Đăng nhập bằng Gmail để tham gia đội bình chọn của fanclub.</p>
      <button class="btn lg google-btn" type="button" data-act="login">${GOOGLE_G}<span>Đăng nhập bằng Google</span></button>
      ${c?.announcement ? `<p class="note">${icon('megaphone')}<span>${esc(c.announcement)}</span></p>` : ''}
      ${t ? `<div class="pub-stats"><div><b>${fmt(t.users)}</b><span>fan đã bình chọn hôm nay</span></div><div><b>${fmt(t.ok)}</b><span>lượt bình chọn thành công</span></div></div>` : ''}
    </section>
    <section class="card how">
      <h3 class="card-title">${icon('book')} Tham gia thế nào?</h3>
      <ol class="how-list">
        <li><b>Đăng nhập Gmail</b> rồi nhập đúng <b>tên Zalo</b> bạn dùng trong nhóm fan.</li>
        <li><b>Chờ ban quản trị duyệt</b>, thường trong ngày.</li>
        <li>Mỗi phiên: <b>tự bình chọn bằng tài khoản của bạn</b> trên trang chính thức, rồi đánh dấu từng hạng mục và lưu báo cáo.</li>
        <li>Giữ <b>chuỗi ngày liên tiếp</b> và lên <b>Bảng Vinh Danh</b>.</li>
      </ol>
    </section>`;
}

function renderRegister() {
  main.innerHTML = `
    <section class="card center-box">
      <div class="icon-circle">${icon('userPlus')}</div>
      <h2 class="center-title">Thành viên mới</h2>
      <p class="muted">Nhập đúng <b>tên Zalo</b> bạn dùng trong nhóm fan để ban quản trị nhận ra bạn. Sau khi gửi, tên này bị khóa, muốn đổi phải nhờ ban quản trị.</p>
      <div class="sub-info">${icon('mail')}<b>${esc(state.me.email)}</b></div>
      <form id="regForm" class="reg-form" novalidate>
        <label class="sr-only" for="zalo">Tên Zalo</label>
        <input id="zalo" class="input" maxlength="40" autocomplete="nickname" placeholder="Tên Zalo của bạn" required>
        <p class="field-err" id="regErr" role="alert"></p>
        <button class="btn primary lg block" type="submit">${icon('send')}Gửi đăng ký</button>
      </form>
      <button class="btn ghost sm" type="button" data-act="logout">${icon('refresh')}Đổi tài khoản Google</button>
    </section>`;
  const f = $('#regForm');
  setTimeout(() => $('#zalo').focus(), 50);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const zalo = $('#zalo').value.trim();
    if (zalo.length < 2) { $('#regErr').textContent = 'Tên Zalo cần ít nhất 2 ký tự.'; return; }
    await busy(f.querySelector('[type=submit]'), async () => {
      const r = await api('register', { zalo });
      if (!r.ok) { $('#regErr').textContent = r.message; return; }
      toast(r.user?.status === 'approved' ? 'Đăng ký thành công!' : 'Đã gửi đăng ký, bạn chờ duyệt nhé.', 'ok');
      state.me = r; show(r.user.status === 'approved' ? 'app' : 'pending');
    });
  };
}

function renderPending() {
  const u = state.me.user, locked = u.status === 'locked';
  main.innerHTML = `
    <section class="card center-box">
      <div class="icon-circle ${locked ? 'danger' : ''}">${icon(locked ? 'lock' : 'hourglass')}</div>
      <h2 class="center-title">${locked ? 'Tài khoản đang bị khóa' : 'Đang chờ duyệt'}</h2>
      <p class="muted">${locked
        ? `Tài khoản <b>${esc(u.zalo)}</b> đang bị khóa. Bạn liên hệ ban quản trị trong nhóm Zalo nhé.`
        : `Bạn đã đăng ký với tên Zalo <b>${esc(u.zalo)}</b>. Khi ban quản trị duyệt xong, bấm <b>Kiểm tra lại</b> để vào.`}</p>
      <div class="actions center">
        ${locked ? '' : `<button class="btn primary" type="button" data-act="recheck">${icon('refresh')}Kiểm tra lại</button>`}
        <button class="btn ghost" type="button" data-act="logout">${icon('logout')}Đăng xuất</button>
      </div>
    </section>`;
}

function renderApp() {
  const m = state.me, u = m.user;
  main.innerHTML = `
    <section class="card user-card">
      <span class="avatar lg" aria-hidden="true">${esc((u.zalo || '?').trim().charAt(0).toUpperCase())}</span>
      <div class="user-info">
        <b class="user-name">${esc(u.zalo)}</b>
        <div class="badges">${m.badges.map(b => `<span class="badge b-${b.id}">${icon(b.icon)}${esc(b.text)}</span>`).join('') || '<span class="muted small">Làm phiên đầu tiên để nhận huy hiệu</span>'}</div>
      </div>
      <div class="streak ${u.streak ? '' : 'off'}" title="Kỷ lục: ${u.bestStreak} ngày">${icon('flame')}<div><b>${u.streak}</b><span>ngày liên tiếp</span></div></div>
    </section>
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" data-tab="work" aria-selected="${state.tab === 'work'}">${icon('package')}Bình chọn & Báo cáo</button>
      <button class="tab" role="tab" data-tab="lb" aria-selected="${state.tab === 'lb'}">${icon('trophy')}Bảng Vinh Danh</button>
    </div>
    <div id="panel"></div>`;
  state.tab === 'lb' ? renderBoard() : renderWork();
}

function renderWork() {
  const panel = $('#panel'); if (!panel) return;
  const { today: q, sessions, config: c } = state.me;
  const pct = q.limit ? Math.min(100, Math.round(q.used * 100 / q.limit)) : 0;
  const n = c.categories.length;
  const alertIcon = { WAIT: 'timer', OPEN: 'clipboard', LIMIT: 'checkCircle', CLOSED: 'alert' }[q.code] || 'alert';
  panel.innerHTML = `
    ${c.announcement ? `<p class="note card-note">${icon('megaphone')}<span>${esc(c.announcement)}</span></p>` : ''}
    <section class="card">
      <div class="quota-head"><b>${icon('gauge')}Hạn mức hôm nay</b><span><b>${q.used}</b> / ${q.limit} phiên · còn ${q.remaining}</span></div>
      <div class="meter"><div class="meter-fill ${q.remaining === 0 ? 'full' : ''}" style="width:${pct}%"></div></div>
      <button class="btn primary lg block start-btn" type="button" data-act="start" ${q.canStart ? '' : 'disabled'}>${icon('play')}Bắt đầu phiên bình chọn</button>
      ${q.canStart ? '' : `<div class="alert a-${q.code.toLowerCase()}">${icon(alertIcon)}<span>${esc(q.reason)}</span>${q.code === 'WAIT' ? '<b class="mono" id="cd"></b>' : ''}</div>`}
    </section>
    <div id="sessionBox">${sessionHtml(sessions)}</div>`;
  if (q.code === 'WAIT' && q.waitSeconds > 0) {
    const end = Date.now() + q.waitSeconds * 1000, el = $('#cd');
    const tick = () => {
      const s = Math.ceil((end - Date.now()) / 1000);
      if (s <= 0) { clearInterval(timer); loadMe(true); return; }
      el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    };
    tick(); timer = setInterval(tick, 1000);
  }
}

function sessionHtml(sessions) {
  if (!sessions.length) return `<section class="card empty">${icon('package')}<p>Hôm nay bạn chưa làm phiên nào.<br>Bấm <b>Bắt đầu phiên bình chọn</b> ở trên nhé!</p></section>`;
  const s = sessions[0], done = sessions.slice(1).filter(x => x.status === 'done').length;
  const draft = state.drafts[s.id] || {}, open = s.status === 'open';
  const cur = (it) => draft[it.catId] ?? it.report;
  const ok = s.items.filter(it => cur(it) === 'ok').length, err = s.items.filter(it => cur(it) === 'err').length;
  const changed = Object.keys(draft).length, pct = Math.round((ok + err) * 100 / s.items.length);
  const voteUrl = state.me.config.voteUrl;
  const tag = { open: ['loader', 'Đang mở', 'st-open'], done: ['checkCircle', 'Hoàn tất', 'st-done'], expired: ['moon', 'Hết hạn', 'st-exp'] }[s.status];
  return `
    ${done ? `<p class="prev-note">${icon('checkCircle')}Hôm nay bạn đã hoàn tất ${done} phiên trước đó.</p>` : ''}
    <section class="card session ${s.status}">
      <div class="session-head">
        <div><b class="session-id">${icon('package')}Phiên ${esc(s.id)}</b><span class="muted small">${icon('clock')}${fmtTime(s.createdAt)}</span></div>
        <span class="status-tag ${tag[2]}">${icon(tag[0] === 'loader' ? 'hourglass' : tag[0])}${tag[1]}</span>
      </div>
      <div class="quota-head small"><span>Đã báo cáo <b>${ok + err}/${s.items.length}</b></span>
        <span class="counts"><span class="c-ok">${icon('check')}${ok}</span><span class="c-err">${icon('x')}${err}</span><span class="c-pend">${icon('hourglass')}${s.items.length - ok - err}</span></span></div>
      <div class="meter sm"><div class="meter-fill" style="width:${pct}%"></div></div>
      ${open ? `<div class="session-tools">
          <a class="btn soft sm" href="${esc(voteUrl)}" target="_blank" rel="noopener">${icon('external')}Mở trang bình chọn</a>
          <button class="btn ghost sm" type="button" data-act="all-ok" data-sid="${esc(s.id)}">${icon('checkAll')}Tất cả thành công</button>
        </div>
        <p class="hint">Đăng nhập trang bình chọn bằng <b>tài khoản của chính bạn</b>, vote từng hạng mục (bấm Sao chép để lấy nội dung), rồi đánh dấu kết quả bên dưới.</p>` : ''}
      <ol class="vote-list">${s.items.map((it, i) => {
        const v = cur(it);
        return `<li class="vote-row ${v === 'ok' ? 'is-ok' : v === 'err' ? 'is-err' : ''}">
          <span class="vote-idx">${i + 1}</span>
          <div class="vote-main">
            <b class="vote-name">${esc(it.name)}</b>
            ${open ? `<div class="vote-fields">${it.fields.map(f => `<div class="vf"><span class="vf-l">${esc(f[0])}</span><span class="vf-v">${esc(f[1])}</span><button class="copy-mini" type="button" data-act="copy" data-copy="${esc(f[1])}" aria-label="Sao chép ${esc(f[0])}">${icon('copy')}<span>Sao chép</span></button></div>`).join('')}</div>` : ''}
          </div>
          <div class="st-btns">
            <button class="st-btn ok ${v === 'ok' ? 'on' : ''}" type="button" ${open ? '' : 'disabled'} data-act="mark" data-sid="${esc(s.id)}" data-cat="${esc(it.catId)}" data-st="ok" aria-pressed="${v === 'ok'}" aria-label="${esc(it.name)}: bình chọn thành công">${icon('check')}</button>
            <button class="st-btn err ${v === 'err' ? 'on' : ''}" type="button" ${open ? '' : 'disabled'} data-act="mark" data-sid="${esc(s.id)}" data-cat="${esc(it.catId)}" data-st="err" aria-pressed="${v === 'err'}" aria-label="${esc(it.name)}: bị lỗi">${icon('x')}</button>
          </div>
        </li>`;
      }).join('')}</ol>
      ${changed ? `<div class="save-bar"><span>${icon('edit')}${changed} thay đổi chưa lưu</span>
        <div class="save-btns"><button class="btn ghost sm" type="button" data-act="undo" data-sid="${esc(s.id)}">${icon('undo')}Hủy</button>
        <button class="btn primary sm" type="button" data-act="save" data-sid="${esc(s.id)}">${icon('save')}Lưu báo cáo</button></div></div>` : ''}
      ${s.status === 'expired' ? '<p class="hint">Phiên này chưa báo cáo xong trước 0h nên đã hết hạn.</p>' : ''}
    </section>`;
}
function rerenderSession() { const box = $('#sessionBox'); if (box) box.innerHTML = sessionHtml(state.me.sessions); }

function renderBoard() {
  const panel = $('#panel'); if (!panel) return;
  if (!state.lb) { panel.innerHTML = `<section class="card empty">${icon('trophy')}<p>Đang tải bảng vinh danh…</p></section>`; loadBoard(); return; }
  const { today: t, periods } = state.lb, d = periods[state.period] || { top: [], total: 0, me: null };
  const top = d.top, pod = (x) => !x ? '<div></div>' : `
    <div class="pod r${x.rank} ${x.me ? 'me' : ''}">
      ${x.rank === 1 ? `<span class="crown">${icon('crown')}</span>` : ''}
      <span class="medal m${x.rank}">${x.rank}</span>
      <b class="pod-name">${esc(x.zalo)}${x.me ? ' (bạn)' : ''}</b>
      <span class="pod-score">${icon('checkCircle')}${fmt(x.ok)}</span>
      <small>${fmt(x.got)} lượt đã làm</small>
    </div>`;
  panel.innerHTML = `
    <div class="kpi-row">
      <div class="kpi-mini">${icon('users')}<div><b>${fmt(t.users)}</b><span>Fan bình chọn hôm nay</span></div></div>
      <div class="kpi-mini">${icon('layers')}<div><b>${fmt(t.votes)}</b><span>Lượt đã nhận làm</span></div></div>
      <div class="kpi-mini">${icon('checkCircle')}<div><b>${t.reportedPct}%</b><span>Đã báo cáo</span></div></div>
    </div>
    <section class="card">
      <div class="lb-head"><h3 class="card-title">${icon('trophy')}Top ${top.length || ''}</h3>
        <div class="toggle" role="group" aria-label="Khoảng thời gian">${[['day', 'Hôm nay'], ['week', 'Tuần này'], ['all', 'Tổng']].map(([k, l]) => `<button type="button" data-act="period" data-p="${k}" aria-pressed="${state.period === k}">${l}</button>`).join('')}</div></div>
      ${top.length ? `<div class="podium">${pod(top[1])}${pod(top[0])}${pod(top[2])}</div>
        ${top.length > 3 ? `<div class="rank-legend"><span>${icon('checkCircle')}Thành công</span><span>${icon('layers')}Đã làm</span></div>
        <ol class="rank-list" start="4">${top.slice(3).map(x => `<li class="${x.me ? 'me' : ''}"><span class="rank">${x.rank}</span><span class="rank-name">${esc(x.zalo)}${x.me ? '<small>bạn</small>' : ''}</span><span class="rank-ok">${icon('checkCircle')}${fmt(x.ok)}</span><span class="rank-got">${icon('layers')}${fmt(x.got)}</span></li>`).join('')}</ol>` : ''}`
        : `<div class="empty">${icon('trophy')}<p>Chưa có ai trong bảng này.</p></div>`}
      ${d.me ? `<p class="my-rank">${icon('medal')}Hạng của bạn: <b>#${d.me.rank}</b> / ${d.total} người · ${fmt(d.me.ok)} thành công · ${fmt(d.me.got)} lượt đã làm</p>` : ''}
    </section>`;
}

// ------------------------------------------------------------------ hướng dẫn
const guideKey = () => 'gst_hide_guide_' + (state.me?.user?.email || '');
function openGuide() {
  const c = state.me?.config || state.pub?.config || {};
  const steps = [
    ['mail', 'Đăng nhập bằng Gmail', 'Bấm <b>Đăng nhập bằng Google</b> và chọn Gmail của bạn.'],
    ['userPlus', 'Nhập tên Zalo', 'Lần đầu vào, nhập <b>đúng tên Zalo</b> bạn dùng trong nhóm fan. Tên này bị khóa sau khi gửi.'],
    ['shield', 'Chờ duyệt', 'Ban quản trị duyệt tài khoản của bạn. Sau đó bấm <b>Kiểm tra lại</b> để vào.'],
    ['play', 'Bắt đầu phiên', `Bấm <b>Bắt đầu phiên bình chọn</b>. Mỗi phiên gồm ${(c.categories || []).length || 'các'} hạng mục đang mở.`],
    ['external', 'Tự bình chọn', 'Bấm <b>Mở trang bình chọn</b>, đăng nhập bằng <b>tài khoản của bạn</b>, bấm Sao chép để lấy nội dung từng hạng mục và gửi bình chọn.'],
    ['clipboard', 'Báo cáo', `Hạng mục vote được thì bấm <span class="c-ok">${icon('check')}</span>, bị lỗi thì bấm <span class="c-err">${icon('x')}</span>, rồi bấm <b>Lưu báo cáo</b>.`],
    ['refresh', 'Phiên tiếp theo', `Báo cáo xong phiên hiện tại và chờ <b>${c.cooldownMin ?? 30} phút</b> giãn cách là làm được phiên mới.`]
  ];
  modal({
    title: `${icon('book')} Hướng dẫn sử dụng`,
    body: `<p class="muted">7 bước để bình chọn và báo cáo mỗi ngày</p>
      <ol class="guide">${steps.map(s => `<li><span class="g-ic">${icon(s[0])}</span><div><b>${s[1]}</b><p>${s[2]}</p></div></li>`).join('')}</ol>
      <div class="rules">
        <p>${icon('gauge')}<span>Mỗi ngày làm tối đa <b>${c.sessionsPerDay ?? 6} phiên</b>.</span></p>
        <p>${icon('moon')}<span>Đúng <b>0h</b>, phiên chưa báo cáo xong của ngày cũ sẽ hết hạn. Nhớ báo cáo trong ngày.</span></p>
        <p>${icon('flame')}<span>Mỗi ngày hoàn tất ít nhất 1 phiên để giữ <b>chuỗi ngày liên tiếp</b> và lên Bảng Vinh Danh.</span></p>
      </div>
      ${state.me?.user ? `<label class="check-row"><input type="checkbox" id="hideGuide" ${localStorage.getItem(guideKey()) === '1' ? 'checked' : ''}>Không tự hiện lại</label>` : ''}
      <div class="actions"><button class="btn primary" type="button" data-x>${icon('check')}Đã hiểu</button></div>`,
    onMount: (m, close) => { $('[data-x]', m).onclick = close; },
    onClose: () => { const cb = $('#hideGuide'); if (cb) try { cb.checked ? localStorage.setItem(guideKey(), '1') : localStorage.removeItem(guideKey()); } catch (e) { /* bỏ qua */ } }
  });
}
function maybeGuide() {
  if (state.guideShown) return; state.guideShown = true;
  let hidden = false; try { hidden = localStorage.getItem(guideKey()) === '1'; } catch (e) { /* bỏ qua */ }
  if (!hidden && !$('.overlay')) openGuide();
}

// ------------------------------------------------------------------ sự kiện
async function onClick(e) {
  const el = e.target.closest('[data-act], [data-tab]'); if (!el || el.disabled) return;
  if (el.dataset.tab) {
    state.tab = el.dataset.tab;
    $$('.tab').forEach(t => t.setAttribute('aria-selected', String(t === el)));
    clearInterval(timer);
    state.tab === 'lb' ? renderBoard() : renderWork();
    return;
  }
  const { act, sid, cat, st } = el.dataset;
  switch (act) {
    case 'login': return signIn(() => loadMe());
    case 'logout': signOut(); state.me = null; state.lb = null; state.guideShown = false; toast('Đã đăng xuất'); return show('login');
    case 'recheck': return busy(el, () => loadMe());
    case 'guide': return openGuide();
    case 'theme': return openThemePicker();
    case 'refresh': return busy(el, async () => { await loadMe(true); state.lb = null; if (state.tab === 'lb') await loadBoard(); toast('Đã làm mới dữ liệu', 'ok'); });
    case 'copy': return copyText(el.dataset.copy);
    case 'period': state.period = el.dataset.p; return renderBoard();
    case 'start': {
      const n = state.me.config.categories.length;
      const ok = await confirmDialog({ title: 'Bắt đầu phiên mới', message: `Phiên này gồm <b>${n} hạng mục</b>. Bạn bình chọn bằng tài khoản của mình rồi quay lại báo cáo, xong mới bắt đầu được phiên tiếp theo.`, okText: 'Bắt đầu' });
      if (!ok) return;
      return busy(el, async () => {
        const r = await api('start');
        if (!r.ok) { toast(r.message, 'error'); return loadMe(true); }
        state.me = r; state.lb = null; renderWork(); toast('Đã mở phiên mới!', 'ok');
      });
    }
    case 'mark': {
      const s = state.me.sessions.find(x => x.id === sid); if (!s) return;
      const it = s.items.find(x => x.catId === cat); const d = state.drafts[sid] = state.drafts[sid] || {};
      const now = d[cat] ?? it.report, next = now === st ? 'none' : st;
      if (next === it.report) delete d[cat]; else d[cat] = next;
      if (!Object.keys(d).length) delete state.drafts[sid];
      saveDrafts(); return rerenderSession();
    }
    case 'all-ok': {
      const s = state.me.sessions.find(x => x.id === sid); if (!s) return;
      const d = state.drafts[sid] = state.drafts[sid] || {};
      s.items.forEach(it => { if ((d[it.catId] ?? it.report) === 'none') d[it.catId] = 'ok'; });
      for (const it of s.items) if (d[it.catId] === it.report) delete d[it.catId];
      if (!Object.keys(d).length) delete state.drafts[sid];
      saveDrafts(); return rerenderSession();
    }
    case 'undo': delete state.drafts[sid]; saveDrafts(); return rerenderSession();
    case 'save': {
      const d = state.drafts[sid] || {}; const items = Object.entries(d).map(([catId, report]) => ({ catId, report }));
      if (!items.length) return;
      return busy(el, async () => {
        const r = await api('report', { sessionId: sid, items });
        if (!r.ok) { toast(r.message, 'error'); return; }
        delete state.drafts[sid]; saveDrafts();
        const doneNow = r.sessions.find(x => x.id === sid)?.status === 'done';
        state.me = r; state.lb = null; renderApp();
        toast(doneNow ? 'Đã lưu báo cáo. Cảm ơn bạn đã thắp sáng cho ' + (A.name || 'thần tượng') + '!' : 'Đã lưu báo cáo.', 'ok');
      });
    }
  }
}

// ------------------------------------------------------------------ khởi chạy
onAuthExpired(() => { toast('Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.', 'error'); state.me = null; show('login'); });
function startPolling() {
  clearInterval(poll);
  const every = (CFG.REFRESH_SECONDS || 60) * 1000, idle = (CFG.IDLE_MINUTES || 10) * 60000;
  poll = setInterval(() => {
    if (document.hidden || $('.overlay') || Date.now() - lastAct > idle || state.view !== 'app') return;
    if (Object.keys(state.drafts).length) return; // đang đánh dấu dở thì không vẽ lại
    loadMe(true).then(() => { if (state.tab === 'lb') { state.lb = null; loadBoard(); } });
  }, every);
}

(async function boot() {
  demoLoginFromUrl();
  applyTheme();
  main.innerHTML = '<p class="boot-msg">Đang tải…</p>';
  await loadPublic();
  if (getToken() && currentClaims()) await loadMe(); else show('login');
  startPolling();
})();
