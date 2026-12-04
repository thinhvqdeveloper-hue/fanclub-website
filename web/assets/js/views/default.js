// =====================================================================================
// PHONG CÁCH "DEFAULT" (Biển sao): bản thiết kế đầu tiên.
// Chỉ lo hiển thị. Dữ liệu và thao tác lấy từ ctx (xem core/fan.js).
// =====================================================================================
import { boot } from '../core/fan.js';

let ctx, state, S, logged, CFG, STAR, TABS;
const seenMeter = new Set(); // thanh nào đã chạy hiệu ứng thì lần sau vẽ thẳng
let $, $$, esc, fmt, fmtPct, fmtTime, fmtDateTime, dayLabel, icon, LOGO, GOOGLE_G, initials;

const view = {
  id: 'default',
  mount(c, root) {
    ctx = c; state = c.state; S = c.S; logged = c.logged; CFG = c.CFG; STAR = c.STAR; TABS = c.TABS;
    ({ $, $$, esc, fmt, fmtPct, fmtTime, fmtDateTime, dayLabel, icon, LOGO, GOOGLE_G, initials } = c.ui);
    root.innerHTML = `
<a class="sr-only" href="#main">Bỏ qua tới nội dung chính</a>
<div class="app">
  <header class="header">
    <div class="header-in">
      <a class="brand" href="#gop" aria-label="Trang chủ">${LOGO}
        <span class="brand-txt"><b id="siteTitle">${esc(CFG.SITE_TITLE)}</b><span>${esc(CFG.ARTIST?.fandom || '')}</span></span></a>
      ${CFG.API_MODE !== 'http' ? `<span class="demo-badge" title="Dữ liệu demo lưu trong trình duyệt của bạn">${icon('sparkles')}Demo</span>` : ''}
      <nav class="nav nav-desktop" aria-label="Điều hướng chính">${navItems('top')}</nav>
      <div class="head-tools">
        <button class="icon-btn" id="btnTheme" type="button" aria-label="Đổi giao diện" title="Đổi giao diện">${icon('palette')}</button>
        <button class="icon-btn" id="btnMusic" type="button" aria-label="Bật/tắt nhạc" title="Bật/tắt nhạc" hidden></button>
        <button class="icon-btn" id="btnHelp" type="button" aria-label="Hướng dẫn" title="Hướng dẫn">${icon('help')}</button>
        <div id="acct"></div>
      </div>
    </div>
  </header>
  <main class="container" id="main" tabindex="-1">
    <section class="page" id="page-gop" aria-label="Góp sao"></section>
    <section class="page" id="page-bang" aria-label="Bảng sáng"></section>
    <section class="page" id="page-toi" aria-label="Của tôi"></section>
    <footer class="footer">© 2026 ${esc(CFG.ARTIST?.fandom || '')}. Trang do fan lập ra, không phải trang chính thức của ban tổ chức giải thưởng.
      ${CFG.API_MODE !== 'http' ? '<span class="demo-note">Bản demo: dữ liệu là giả lập và chỉ lưu trong trình duyệt của bạn.</span>' : ''}</footer>
  </main>
  <nav class="bottom-nav" aria-label="Điều hướng chính">${navItems('bottom')}</nav>
</div>`;
    $$('[data-tab]', root).forEach(b => b.onclick = () => ctx.go(b.dataset.tab));
    $('#btnTheme').onclick = ctx.openAppearance;
    $('#btnHelp').onclick = ctx.openGuide;
    $('#btnMusic').onclick = () => ctx.music.toggle();
    bindGop(); bindBoard(); bindMine();
  },
  render() {
    const tab = state.tab;
    $('#siteTitle').textContent = S().siteTitle || CFG.SITE_TITLE;
    $$('[data-tab]').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $$('.page').forEach(p => p.classList.toggle('on', p.id === 'page-' + tab));
    const mb = $('#btnMusic');
    if (ctx.music.available) { mb.hidden = false; mb.innerHTML = icon(ctx.music.playing ? 'music' : 'musicOff'); mb.setAttribute('aria-pressed', String(ctx.music.playing)); }
    renderAccount();
    if (tab === 'gop') renderGop();
    if (tab === 'bang') renderBoard();
    if (tab === 'toi') renderMine();
  }
};

function navItems(kind) {
  return TABS.map(t => `<button type="button" class="nav-btn" data-tab="${t.id}">${kind === 'bottom' ? '<span class="pip"></span>' : ''}${icon(t.icon)}<span>${t.label}</span></button>`).join('');
}

function renderAccount() {
  const box = $('#acct');
  if (!ctx.hasToken()) {
    box.innerHTML = `<button class="btn primary sm" id="btnLogin" type="button">${icon('user')}<span>Đăng nhập</span></button>`;
    $('#btnLogin').onclick = ctx.login;
    return;
  }
  if (!state.me) { box.innerHTML = '<span class="avatar" aria-label="Đang tải">…</span>'; return; }
  box.innerHTML = `<button class="acct-btn" id="btnAcct" type="button" aria-haspopup="menu" aria-expanded="false">
    <span class="avatar sm">${esc(initials(state.me.name || state.me.email))}</span><span class="nm">${esc(state.me.name || 'Chưa đặt tên')}</span>${icon('chevronDown')}</button>`;
  $('#btnAcct').onclick = (e) => ctx.openAccountMenu(e.currentTarget);
}

// ==================================================================== thanh năng lượng
function meter(key, pct, over, cls = '') {
  const w = Math.max(0, Math.min(100, pct));
  const seen = seenMeter.has(key);
  seenMeter.add(key);
  return `<div class="meter ${cls} ${over ? 'over' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(w)}" aria-label="Tiến độ ${fmtPct(pct)}">
    <div class="meter-ticks">${[25, 50, 75].map(t => `<i style="left:${t}%"></i>`).join('')}</div>
    <div class="meter-fill" ${seen ? `style="width:${w}%"` : `data-w="${w}"`}></div>
    <span class="meter-tip" ${seen ? `style="left:${w}%"` : `data-w="${w}" style="left:0%"`}>${STAR}</span></div>`;
}
function animateMeters(root) {
  void root.offsetHeight;
  setTimeout(() => {
    $$('[data-w]', root).forEach(el => { const w = el.dataset.w + '%'; if (el.classList.contains('meter-fill')) el.style.width = w; else el.style.left = w; el.removeAttribute('data-w'); });
  }, 40);
}

// ==================================================================== thẻ 1: Góp sao
function heroHTML() {
  const a = CFG.ARTIST || {}, cats = state.pub?.categories || [];
  const fansToday = cats.reduce((m, c) => Math.max(m, c.nguoiHomNay || 0), 0);
  const ann = S().announcement;
  let actions = '';
  if (!ctx.hasToken()) {
    actions = `<div class="hero-actions"><button class="btn lg on-hero" data-act="login" type="button">${GOOGLE_G}Đăng nhập bằng Google để góp sao</button>
      <button class="btn lg on-hero-ghost" data-act="board" type="button">${icon('trophy')}Xem bảng sáng</button></div>`;
  }
  const greet = logged() && state.me.name
    ? `Chào ${esc(state.me.name)}, cùng thắp sáng cho ${esc(a.name)} nhé!`
    : `Cùng thắp sáng cho ${esc(a.name)}`;
  return `<div class="hero">
    <div class="hero-row">
      <div class="hero-avatar" aria-hidden="true">${esc(a.monogram || initials(a.name))}<img src="assets/img/artist.webp" alt="" width="1490" height="1500" decoding="async" onerror="this.remove()"></div>
      <div><p class="hero-kicker">${esc(a.fandom || '')}</p><h1>${greet}</h1></div>
    </div>
    ${ann ? `<p class="hero-note">${icon('megaphone')}<span>${esc(ann)}</span></p>` : ''}
    <div class="hero-stats">
      <span><b>${fmt(fansToday)}</b> fan đã góp sao hôm nay</span>
      ${logged() && state.me.streak ? `<span>${icon('flame')} Chuỗi của bạn: <b>${state.me.streak}</b> ngày liên tiếp</span>` : ''}
    </div>
    ${actions}
  </div>`;
}

function catCardHTML(c) {
  const s = S(), ma = c.ma, it = state.items[ma] || { today: 0, total: 0, last: null };
  const v = c.vote || {}, open = ctx.isVoteOpen(ma);
  const draft = state.draft[ma] ?? '';
  const q = s.fullQuota || 60, remain = Math.max(0, q - it.today);
  const voteRow = (label, val) => val ? `<div class="vfield"><label>${esc(label)}</label><div class="vrow"><div class="vval">${esc(val)}</div>
      <button type="button" class="btn soft sm" data-act="copy" data-txt="${esc(val)}" aria-label="Sao chép ${esc(label)}">${icon('copy')}Chép</button></div></div>` : '';

  let step2;
  if (!ctx.hasToken()) {
    step2 = `<p class="muted" style="margin:0 0 12px">Đăng nhập để ghi lại số sao bạn đã góp và nhận quà tri ân.</p>
      <button class="btn primary block" data-act="login" type="button">${GOOGLE_G}Đăng nhập bằng Google</button>`;
  } else if (!state.me) {
    step2 = '<p class="muted">Đang tải…</p>';
  } else {
    let gift = '';
    if (it.today < s.tier1Min) gift = `Góp thêm <b>${s.tier1Min - it.today}</b> sao hôm nay để mở quà tri ân.`;
    else if (it.today < q) gift = `Còn <b>${remain}</b> sao nữa là đủ lượt hôm nay, có quà đặc biệt.`;
    else if (it.today === q) gift = 'Bạn đã đủ lượt hôm nay. Góp thêm để mở quà Siêu sao!';
    const last = it.last;
    step2 = `<label class="field-label" for="amt-${ma}">Số lượt bạn vừa vote (1 vote = 1 sao)</label>
      <div class="amount">
        <button type="button" class="icon-btn" data-act="minus" aria-label="Bớt 1">${icon('minus')}</button>
        <input id="amt-${ma}" type="number" inputmode="numeric" min="1" step="1" max="${s.maxPerEntry}" placeholder="0" value="${esc(draft)}" data-ma="${ma}">
        <button type="button" class="icon-btn" data-act="plus" aria-label="Thêm 1">${icon('plus')}</button>
      </div>
      <div class="quick" role="group" aria-label="Cộng nhanh">
        ${[1, 5, 10, 20].map(n => `<button type="button" class="chip" data-act="quick" data-n="${n}">+${n}</button>`).join('')}
        ${remain > 0 ? `<button type="button" class="chip fill" data-act="fill" data-n="${remain}">Đủ lượt hôm nay (${remain})</button>` : ''}
      </div>
      <button class="btn primary lg block" data-act="send" type="button" ${Number(draft) > 0 ? '' : 'disabled'}>${icon('star')}<span>${Number(draft) > 0 ? `Gửi ${fmt(draft)} sao` : 'Nhập số sao để gửi'}</span></button>
      <div class="my-stats">
        <div class="stat"><b>${fmt(it.today)}</b><span>Sao hôm nay của bạn</span></div>
        <div class="stat"><b>${fmt(it.total)}</b><span>Tổng sao bạn đã góp</span></div>
      </div>
      <div class="quota"><div class="quota-row"><span>Lượt hôm nay</span><b>${fmt(it.today)} / ${fmt(q)}</b></div>
        ${meter('q-' + ma, it.today / q * 100, it.today > q)}</div>
      ${gift ? `<p class="gift-hint">${icon('gift')}<span>${gift}</span></p>` : ''}
      ${last ? `<div class="last-entry"><span class="grow">Lần nhập gần nhất: <b>${fmt(last.amount)} sao</b> lúc ${fmtTime(last.at)}${last.edited ? ' (đã sửa)' : ''}${!last.canDelete ? ', đã qua ngày nên không sửa được' : it.editedToday ? ', hôm nay đã dùng lượt sửa' : ''}</span>
        ${last.canEdit ? `<button type="button" class="btn ghost sm" data-act="edit">${icon('edit')}Sửa</button>` : ''}
        ${last.canDelete ? `<button type="button" class="btn danger-ghost sm" data-act="del">${icon('trash')}Xóa</button>` : ''}</div>` : ''}`;
  }

  return `<article class="card cat-card" data-ma="${esc(ma)}">
    <header class="cat-head">
      <div class="cat-head-row"><span class="pill">${icon('star')}${esc(c.tenNgan)}</span><span class="muted" style="font-size:.85rem;font-weight:700">${fmtPct(c.pct)}</span></div>
      <h2 class="card-title">${esc(c.ten)}</h2>
      ${meter('c-' + ma, c.pct, c.vuot)}
    </header>
    <div class="cat-body">
      <div class="step"><span class="step-num">1</span><div>
        <button type="button" class="step-toggle" data-act="toggle-vote" aria-expanded="${open}" aria-controls="vote-${ma}">Bình chọn trên trang chính thức ${icon('chevronDown')}</button>
        <div id="vote-${ma}" ${open ? '' : 'hidden'}>
          <ol class="muted" style="margin:4px 0 12px;padding-left:18px;font-size:.88rem;display:grid;gap:4px">${(s.voteSteps || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
          <div class="vote-fields">${voteRow('Hạng mục đề cử', v.hangMuc)}${voteRow('Tên nghệ sĩ / tác phẩm', v.ten)}${voteRow('Với (ca khúc / MV / chương trình)', v.voi)}</div>
          <div class="vote-open"><a class="btn ghost block" href="${esc(s.voteUrl)}" target="_blank" rel="noopener">${icon('external')}Mở trang bình chọn</a></div>
        </div>
      </div></div>
      <div class="step"><span class="step-num">2</span><div><h4>Ghi lại số sao vừa góp</h4>${step2}</div></div>
    </div>
  </article>`;
}

function asideHTML() {
  const cats = state.pub?.categories || [];
  return `<div class="card">
    <h2 class="card-title" style="display:flex;align-items:center;gap:8px">${icon('sparkles')}Cả fandom đang thắp sáng</h2>
    <p class="card-sub" style="margin-bottom:6px">Tiến độ so với mục tiêu của từng hạng mục.</p>
    ${cats.map(c => `<div class="mini-cat"><div class="mini-cat-top">${esc(c.tenNgan)}<span>${fmtPct(c.pct)}</span></div>${meter('m-' + c.ma, c.pct, c.vuot)}</div>`).join('')}
    <button class="btn soft block" style="margin-top:14px" data-act="board" type="button">${icon('trophy')}Xem bảng sáng và Top fan</button>
  </div>`;
}

function renderGop() {
  const page = $('#page-gop');
  if (!state.pub) { page.innerHTML = skeleton(); return; }
  const active = document.activeElement, focusId = active && active.id;
  const cats = state.pub.categories;
  let notice = '';
  if (logged() && !state.me.hasName) notice = `<div class="card" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:16px">${icon('user')}<span style="flex:1">Bạn chưa đặt tên hiển thị. Tên này sẽ hiện trên bảng xếp hạng.</span><button class="btn primary sm" data-act="name" type="button">Đặt tên ngay</button></div>`;
  page.innerHTML = `<div class="grid-2">
    <div>${heroHTML()}${notice}
      <h2 class="section-title">${icon('star')}Góp sao theo hạng mục</h2>
      <div class="stack">${cats.length ? cats.map(catCardHTML).join('') : `<div class="card empty">${icon('star')}Chưa có hạng mục nào đang mở.</div>`}</div>
    </div>
    <aside class="sticky-col">${asideHTML()}</aside>
  </div>`;
  animateMeters(page);
  if (focusId && $('#' + focusId)) { const el = $('#' + focusId); el.focus({ preventScroll: true }); if (el.setSelectionRange) { const l = el.value.length; try { el.setSelectionRange(l, l); } catch (e) { /* number input */ } } }
}

function skeleton() { return `<div class="card empty">${icon('refresh')}Đang tải…</div>`; }

// sự kiện trong thẻ Góp sao (gắn 1 lần)
function bindGop() {
  const page = $('#page-gop');
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, card = b.closest('.cat-card'), ma = card && card.dataset.ma;
    if (act === 'login') return ctx.login();
    if (act === 'board') return ctx.go('bang');
    if (act === 'name') return ctx.openName();
    if (act === 'copy') return ctx.copy(b.dataset.txt || '');
    if (act === 'toggle-vote') { const open = ctx.toggleVote(ma, b.getAttribute('aria-expanded') !== 'true'); b.setAttribute('aria-expanded', String(open)); $('#vote-' + ma).hidden = !open; return; }
    if (act === 'minus' || act === 'plus' || act === 'quick' || act === 'fill') {
      const cur = Number(state.draft[ma]) || 0;
      const n = act === 'minus' ? Math.max(0, cur - 1) : act === 'plus' ? cur + 1 : act === 'fill' ? Number(b.dataset.n) : cur + Number(b.dataset.n);
      setDraft(card, ma, n || ''); return;
    }
    if (act === 'send') return ctx.submit(ma, b);
    if (act === 'edit') return ctx.edit(ma);
    if (act === 'del') return ctx.del(ma);
  });
  page.addEventListener('input', (e) => {
    if (!e.target.matches('.amount input')) return;
    const card = e.target.closest('.cat-card');
    ctx.setDraft(card.dataset.ma, e.target.value);
    syncSend(card, card.dataset.ma);
  });
  page.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('.amount input')) { const card = e.target.closest('.cat-card'); ctx.submit(card.dataset.ma, $('[data-act=send]', card)); }
  });
}
function setDraft(card, ma, n) { state.draft[ma] = String(n); const inp = $('.amount input', card); if (inp) inp.value = n; syncSend(card, ma); }
function syncSend(card, ma) {
  const n = Number(state.draft[ma]) || 0, b = $('[data-act=send]', card);
  if (!b) return;
  b.disabled = n < 1;
  $('span', b).textContent = n > 0 ? `Gửi ${fmt(n)} sao` : 'Nhập số sao để gửi';
}

// ==================================================================== thẻ 2: Bảng sáng
function renderBoard() {
  const page = $('#page-bang');
  if (!state.pub) { page.innerHTML = skeleton(); return; }
  const cats = state.pub.categories, full = state.pub.full, s = S();
  if (!cats.length) { page.innerHTML = `<div class="card empty">${icon('trophy')}Chưa có hạng mục nào.</div>`; return; }
  const c = cats.find(x => x.ma === state.boardCat) || cats[0];
  const list = state.period === 'day' ? c.topNgay : c.topTuan;
  const meta = full
    ? `<span>Đã thắp <b>${fmt(c.tong)}</b> / ${fmt(c.mucTieu)} sao</span><span>Hôm nay <b>+${fmt(c.homNay)}</b></span>`
    : '<span>Mục tiêu được giữ kín, chỉ hiển thị phần trăm.</span>';
  page.innerHTML = `
    <h1 class="section-title" style="font-size:1.3rem">${icon('trophy')}Bảng sáng</h1>
    <div class="seg" role="tablist" aria-label="Chọn hạng mục">${cats.map(x => `<button type="button" role="tab" class="seg-btn" data-cat="${esc(x.ma)}" aria-selected="${x.ma === c.ma}">${esc(x.tenNgan)}</button>`).join('')}</div>
    <div class="board-grid">
      <div class="card">
        <p class="card-sub">${esc(c.ten)}</p>
        <div class="meter-big"><b>${fmtPct(c.pct)}</b><span>${c.vuot ? '' : 'mục tiêu'}</span>${c.vuot ? `<span class="over-tag">${icon('flame')}Vượt mục tiêu</span>` : ''}</div>
        ${meter('b-' + c.ma, c.pct, c.vuot, 'lg')}
        <div class="meter-meta">${meta}</div>
        <hr class="divider">
        <p class="muted" style="margin:0;display:flex;gap:8px;align-items:center">${icon('users')}<span><b style="color:var(--ink)">${fmt(c.nguoiHomNay)}</b> fan đã góp sao cho hạng mục này hôm nay.</span></p>
      </div>
      ${s.showTop ? `<div class="card">
        <div class="top-head"><h2 class="card-title">Top fan</h2>
          <div class="toggle" role="group" aria-label="Khoảng thời gian">
            <button type="button" data-period="day" aria-pressed="${state.period === 'day'}">Hôm nay</button>
            <button type="button" data-period="week" aria-pressed="${state.period === 'week'}">Tuần này</button></div></div>
        ${list.length ? `<ol class="rank-list">${list.map(x => `<li class="${x.me ? 'me' : ''}"><span class="rank ${x.hang <= 3 ? 'r' + x.hang : ''}">${x.hang}</span>
            <span class="rank-name">${esc(x.ten)}${x.me ? '<small>Bạn</small>' : ''}</span>${x.so != null ? `<span class="rank-val">${fmt(x.so)}${icon('star')}</span>` : ''}</li>`).join('')}</ol>`
          : `<div class="empty">${icon('star')}Chưa có ai góp sao ${state.period === 'day' ? 'hôm nay' : 'tuần này'}. Bạn là người đầu tiên nhé!</div>`}
      </div>` : ''}
    </div>
    <p class="updated">Cập nhật lúc ${fmtTime(state.pub.updatedAt)}, tự làm mới mỗi ${CFG.REFRESH_SECONDS || 60} giây
      <button class="icon-btn" data-act="refresh" type="button" aria-label="Làm mới ngay" style="width:36px;height:36px">${icon('refresh')}</button></p>`;
  animateMeters(page);
}
function bindBoard() {
  $('#page-bang').addEventListener('click', async (e) => {
    const cat = e.target.closest('[data-cat]'); if (cat) { ctx.setBoardCat(cat.dataset.cat); return; }
    const p = e.target.closest('[data-period]'); if (p) { ctx.setPeriod(p.dataset.period); return; }
    const r = e.target.closest('[data-act=refresh]'); if (r) { r.disabled = true; await ctx.refresh(); }
  });
}

// ==================================================================== thẻ 3: Của tôi
function renderMine() {
  const page = $('#page-toi');
  if (!ctx.hasToken()) {
    page.innerHTML = `<div class="card empty" style="max-width:520px;margin:24px auto">${icon('user')}
      <h2 class="card-title">Đăng nhập để xem hành trình của bạn</h2><p class="muted">Tổng số sao, chuỗi ngày góp liên tiếp và lịch sử từng lần nhập.</p>
      <button class="btn primary lg" data-act="login" type="button">${GOOGLE_G}Đăng nhập bằng Google</button></div>`;
    return;
  }
  const h = state.history;
  if (!h) { page.innerHTML = skeleton(); return; }
  const total = h.totals.reduce((s, x) => s + x.total, 0);
  const max = Math.max(1, ...h.daily.map(d => d.amount));
  page.innerHTML = `
    <h1 class="section-title" style="font-size:1.3rem">${icon('user')}Hành trình của ${esc(state.me?.name || 'bạn')}</h1>
    <div class="stat-tiles">
      <div class="tile"><b>${fmt(total)}</b><span>${icon('star')}Tổng sao</span></div>
      <div class="tile"><b>${h.streak}</b><span>${icon('flame')}Ngày liên tiếp</span></div>
      <div class="tile"><b>${h.activeDays}</b><span>${icon('calendar')}Ngày đã góp</span></div>
    </div>
    <div class="grid-2" style="margin-top:16px">
      <div class="stack">
        <div class="card"><h2 class="card-title">14 ngày gần nhất</h2><p class="card-sub">Tổng số sao bạn góp mỗi ngày, mọi hạng mục.</p>
          <div class="bars">${h.daily.map((d, i) => `<div class="bar ${d.amount ? '' : 'zero'} ${i === h.daily.length - 1 ? 'today' : ''}" tabindex="0" aria-label="${dayLabel(d.day)}: ${d.amount} sao">
            <span class="tip">${fmt(d.amount)} sao</span><i style="height:${Math.max(2, d.amount / max * 100)}%"></i><small>${i === h.daily.length - 1 ? 'Nay' : dayLabel(d.day)}</small></div>`).join('')}</div></div>
        <div class="card"><h2 class="card-title">Lịch sử góp sao</h2>
          ${h.entries.length ? `<ul class="hist">${h.entries.slice(0, state.histLimit).map(e => `<li><span class="when">${fmtDateTime(e.at)}</span><span class="what">${esc(e.tenNgan)}${e.edited ? ' <span class="pill warn" style="height:22px">đã sửa</span>' : ''}</span><span class="amt">+${fmt(e.amount)}</span></li>`).join('')}</ul>
            ${h.entries.length > state.histLimit ? '<button class="btn ghost block" data-act="more" type="button" style="margin-top:12px">Xem thêm</button>' : ''}`
          : `<div class="empty">${icon('star')}Bạn chưa góp sao lần nào. <button class="btn primary sm" data-act="gop" type="button">Góp sao ngay</button></div>`}
        </div>
      </div>
      <aside class="sticky-col"><div class="card"><h2 class="card-title">Theo hạng mục</h2><p class="card-sub" style="margin-bottom:12px">Tổng số sao bạn đã góp cho từng hạng mục.</p>
        <div class="cat-totals">${h.totals.map(x => `<div class="cat-total"><span>${esc(x.tenNgan)}</span><b>${fmt(x.total)}</b></div>`).join('')}</div></div></aside>
    </div>`;
}
function bindMine() {
  $('#page-toi').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'login') ctx.login();
    if (b.dataset.act === 'gop') ctx.go('gop');
    if (b.dataset.act === 'more') { ctx.moreHistory(); }
  });
}

boot(view);
