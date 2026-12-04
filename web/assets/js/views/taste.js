// =====================================================================================
// PHONG CÁCH "TASTE" (Sân khấu): ảnh nghệ sĩ trong khung sân khấu, chữ lớn, mỗi hạng mục là
// một tiết mục; tiến độ hiện bằng hàng lightstick sáng dần thay cho thanh năng lượng.
// Chỉ lo hiển thị. Dữ liệu và thao tác lấy từ ctx (xem core/fan.js). CSS: assets/css/styles/taste.css
// =====================================================================================
import { boot } from '../core/fan.js';

let ctx, state, S, logged, CFG, TABS, TIER_NAME;
let $, $$, esc, fmt, fmtPct, fmtTime, fmtDateTime, dayLabel, icon, GOOGLE_G, initials;

const ARROW = '<svg class="t-arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h8.5"/><path d="M6 2.5 9.5 6 6 9.5"/></svg>';
const EXT = '<svg class="t-arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9l6-6"/><path d="M4 3h5v5"/></svg>';
const lampMemo = new Map();   // hàng đèn nào đã sáng bao nhiêu ngọn (để chỉ thắp thêm các ngọn mới)
let acctSig = '', lampTimer = 0;
const pad2 = (n) => String(n).padStart(2, '0');
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const view = {
  id: 'taste',
  fx: false, // nền phẳng, ảnh thật dẫn dắt: không dùng hạt bay
  mount(c, root) {
    ctx = c; state = c.state; S = c.S; logged = c.logged; CFG = c.CFG; TABS = c.TABS; TIER_NAME = c.TIER_NAME;
    ({ $, $$, esc, fmt, fmtPct, fmtTime, fmtDateTime, dayLabel, icon, GOOGLE_G, initials } = c.ui);
    const demo = CFG.API_MODE !== 'http';
    const a = CFG.ARTIST || {};
    root.innerHTML = `
<a class="t-skip" href="#t-main">Bỏ qua tới nội dung chính</a>
<div class="app t-app">
  <header class="t-nav">
    <div class="t-wrap t-nav-bar">
      <a class="t-logo" href="#gop" data-tab="gop"><span class="t-mark" aria-hidden="true"></span><span class="t-logo-txt" id="tSiteTitle">${esc(CFG.SITE_TITLE)}</span></a>
      ${demo ? `<span class="t-demo" title="Dữ liệu demo lưu trong trình duyệt của bạn">Demo</span>` : ''}
      <nav class="t-words" aria-label="Điều hướng chính">${TABS.map(t => `<a class="t-word" href="#${t.id}" data-tab="${t.id}">${esc(t.label)}</a>`).join('')}</nav>
      <div class="t-tools">
        <button class="t-iconbtn" id="tBtnLook" type="button" aria-label="Đổi giao diện" title="Đổi giao diện">${icon('palette')}</button>
        <button class="t-iconbtn" id="tBtnMusic" type="button" aria-label="Bật/tắt nhạc" title="Bật/tắt nhạc" hidden></button>
        <button class="t-iconbtn" id="tBtnHelp" type="button" aria-label="Hướng dẫn góp sao" title="Hướng dẫn">${icon('help')}</button>
        <div class="t-acct-slot" id="tAcct"></div>
      </div>
    </div>
  </header>
  <main id="t-main" tabindex="-1">
    <div class="t-page" id="t-page-gop">
      <section class="t-hero" aria-labelledby="tHeroH">
        <div class="t-wrap">
          <div class="t-stage">
            <div class="t-stage-panel" id="tHeroPanel"></div>
            <div class="t-stage-photo"><img id="tHeroImg" src="assets/img/artist.webp" width="1490" height="1500" fetchpriority="high" decoding="async"
              alt="${esc(a.name || 'Nghệ sĩ')} đứng nhìn về phía Nhà thờ Đá Nha Trang dưới trời nắng"></div>
          </div>
        </div>
      </section>
      <div id="tActs"></div>
    </div>
    <div class="t-page" id="t-page-bang">
      <section class="t-sec t-board" aria-labelledby="tBoardH">
        <div class="t-wrap">
          <header class="t-head">
            <h1 class="t-h1 t-h1--page" id="tBoardH">Bảng sáng</h1>
            <p class="t-lead">Cả fandom đã thắp được bao nhiêu phần mục tiêu, và ai đang dẫn đầu.</p>
          </header>
          <div id="tBoardTabs"></div>
          <div class="t-board-grid">
            <div class="t-frame">
              <img class="t-frame-img" src="assets/img/taste/stage-lights.webp" srcset="assets/img/taste/stage-lights-500.webp 500w, assets/img/taste/stage-lights.webp 1280w"
                sizes="(max-width: 899px) 100vw, 58vw" width="1280" height="853" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <div class="t-frame-box" id="tBoardBox"></div>
            </div>
            <div class="t-top" id="tBoardTop"></div>
          </div>
          <p class="t-updated" id="tBoardUpd"></p>
        </div>
      </section>
    </div>
    <div class="t-page" id="t-page-toi"></div>
  </main>
  <footer class="t-foot">
    <div class="t-wrap">
      <div class="t-close">
        <p class="t-close-line">Mỗi lượt vote là một ngọn đèn. <span>Thắp đủ mỗi ngày để cả fandom cùng sáng.</span></p>
        <div id="tCloseAct"></div>
      </div>
      <div class="t-foot-grid">
        <div class="t-foot-brand">
          <a class="t-logo" href="#gop" data-tab="gop"><span class="t-mark" aria-hidden="true"></span><span class="t-logo-txt">${esc(CFG.SITE_TITLE)}</span></a>
          <p>Trang do fan lập ra, không phải trang chính thức của ban tổ chức giải thưởng.</p>
        </div>
        <nav class="t-foot-col" aria-label="Các trang">
          <h2 class="t-foot-h">Các trang</h2>
          <ul>${TABS.map(t => `<li><a class="t-flink" href="#${t.id}" data-tab="${t.id}">${esc(t.label)}</a></li>`).join('')}</ul>
        </nav>
        <div class="t-foot-col">
          <h2 class="t-foot-h">Hỗ trợ</h2>
          <ul><li><button class="t-flink" type="button" data-foot="guide">Hướng dẫn góp sao</button></li>
            <li><button class="t-flink" type="button" data-foot="look">Giao diện và bảng màu</button></li></ul>
        </div>
      </div>
      <div class="t-legal">
        <span>© 2026 ${esc(a.fandom || '')}</span>
        ${demo ? '<span class="t-demo-note">Bản demo: dữ liệu là giả lập và chỉ lưu trong trình duyệt của bạn.</span>' : ''}
        <details class="t-credits"><summary>Nguồn ảnh</summary>
          <p>Ảnh sân khấu: Marc-Antoine Dépelteau, CC0, qua Wikimedia Commons.</p></details>
      </div>
    </div>
  </footer>
  <nav class="t-tabbar" aria-label="Điều hướng chính">${TABS.map(t => `<a class="t-tab" href="#${t.id}" data-tab="${t.id}">${icon(t.icon)}<span>${esc(t.label)}</span></a>`).join('')}</nav>
</div>`;

    // điều hướng: link thật (#gop...), bấm thì để core đổi thẻ
    root.addEventListener('click', (e) => {
      const t = e.target.closest('a[data-tab]');
      if (t) { e.preventDefault(); ctx.go(t.dataset.tab); return; }
      const f = e.target.closest('[data-foot]');
      if (f) { f.dataset.foot === 'guide' ? ctx.openGuide() : ctx.openAppearance(); }
    });
    $('#tBtnLook').onclick = ctx.openAppearance;
    $('#tBtnHelp').onclick = ctx.openGuide;
    $('#tBtnMusic').onclick = () => ctx.music.toggle();
    $('#tCloseAct').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) ctx.go(b.dataset.go); });

    // ảnh hiện lên như bản in trong khay tráng (một lần mỗi phiên)
    try {
      if (!sessionStorage.getItem('gst_taste_dev')) { $('#tHeroImg').classList.add('t-develop'); sessionStorage.setItem('gst_taste_dev', '1'); }
    } catch (e) { /* bỏ qua */ }
    $('.t-hero').classList.add('t-enter');
    setTimeout(() => $('.t-hero') && $('.t-hero').classList.remove('t-enter'), 1600);

    // hộp thoại đóng lại thì thắp các ngọn đèn mới (ví dụ ngay sau khi gửi sao)
    new MutationObserver(() => { if (!document.querySelector('.overlay')) scheduleLamps(); }).observe(document.body, { childList: true });

    bindGop(); bindBoard(); bindMine();
  },

  render() {
    const tab = state.tab;
    $('#tSiteTitle').textContent = S().siteTitle || CFG.SITE_TITLE;
    $$('[data-tab]').forEach(b => {
      if (b.closest('.t-foot') || b.classList.contains('t-logo')) return;
      if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $$('.t-page').forEach(p => p.classList.toggle('on', p.id === 't-page-' + tab));
    const mb = $('#tBtnMusic');
    if (ctx.music.available) { mb.hidden = false; mb.innerHTML = icon(ctx.music.playing ? 'music' : 'musicOff'); mb.setAttribute('aria-pressed', String(ctx.music.playing)); }
    renderAccount();
    renderClose(tab);
    const fk = focusKey();
    if (tab === 'gop') renderGop();
    if (tab === 'bang') renderBoard();
    if (tab === 'toi') renderMine();
    restoreFocus(fk);
    scheduleLamps();
  }
};

// ==================================================================== giữ focus khi vẽ lại
function focusKey() {
  const a = document.activeElement;
  if (!a || a === document.body) return null;
  return a.dataset && a.dataset.fkey ? '[data-fkey="' + a.dataset.fkey + '"]' : null;
}
function restoreFocus(sel) {
  if (!sel) return;
  const a = document.activeElement;
  if (a && a !== document.body && a.isConnected) return;
  const el = $(sel); if (el) el.focus({ preventScroll: true });
}

// ==================================================================== header: tài khoản
function renderAccount() {
  const box = $('#tAcct');
  const sig = !ctx.hasToken() ? 'guest' : !state.me ? 'loading' : 'me|' + (state.me.name || '') + '|' + state.me.email;
  if (sig === acctSig) return;
  acctSig = sig;
  if (sig === 'guest') {
    box.innerHTML = `<button class="btn primary sm t-login" type="button">${GOOGLE_G}<span>Đăng nhập</span></button>`;
    $('.t-login', box).onclick = ctx.login;
    return;
  }
  if (sig === 'loading') { box.innerHTML = '<span class="t-avatar is-wait" aria-label="Đang tải tài khoản"></span>'; return; }
  const nm = state.me.name || 'Chưa đặt tên';
  box.innerHTML = `<button class="t-acct" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Tài khoản: ${esc(nm)}">
    <span class="t-avatar" aria-hidden="true">${esc(initials(state.me.name || state.me.email))}</span><span class="t-acct-nm">${esc(nm)}</span>${icon('chevronDown')}</button>`;
  $('.t-acct', box).onclick = (e) => ctx.openAccountMenu(e.currentTarget);
}

function renderClose(tab) {
  const box = $('#tCloseAct');
  const want = tab === 'gop' ? 'bang' : 'gop';
  if (box.dataset.go === want) return;
  box.dataset.go = want;
  box.innerHTML = want === 'bang'
    ? `<button class="btn primary" type="button" data-go="bang">Xem bảng sáng${ARROW}</button>`
    : `<button class="btn primary" type="button" data-go="gop">Góp sao hôm nay${ARROW}</button>`;
}

// ==================================================================== hàng lightstick
// n ngọn đèn; ngọn đang sáng dở hiện mờ theo phần lẻ. Ngọn mới sáng được thắp lần lượt (scheduleLamps).
function lamps(key, pct, n, over, label) {
  const v = Math.max(0, Math.min(100, Number(pct) || 0));
  const exact = v / 100 * n, lit = Math.min(n, Math.floor(exact + 1e-9)), part = exact - lit;
  let s = '';
  for (let i = 0; i < n; i++) {
    const on = i < lit, partial = !on && i === lit && part > 0.04;
    s += `<i class="${on ? 'on' : ''}${partial ? 'part' : ''}"${partial ? ` style="--p:${(0.25 + part * 0.6).toFixed(2)}"` : ''}></i>`;
  }
  const a11y = label == null ? 'aria-hidden="true"' : `role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(v)}" aria-label="${esc(label)}"`;
  return `<div class="t-lamps${over ? ' over' : ''}" data-lkey="${esc(key)}" data-lit="${lit}" ${a11y}>${s}</div>`;
}
function scheduleLamps() {
  clearTimeout(lampTimer);
  lampTimer = setTimeout(() => {
    const blocked = !!document.querySelector('.overlay');
    $$('.t-lamps[data-lkey]').forEach(row => {
      const key = row.dataset.lkey, lit = Number(row.dataset.lit);
      if (!lampMemo.has(key)) { lampMemo.set(key, lit); return; }
      const prev = lampMemo.get(key);
      if (blocked || row.offsetParent === null) return; // đợi người dùng thấy rồi mới thắp
      lampMemo.set(key, lit);
      if (lit <= prev || reduceMotion()) return;
      const cells = row.children;
      for (let i = prev; i < lit; i++) { cells[i].style.setProperty('--d', ((i - prev) * 55) + 'ms'); cells[i].classList.add('fresh'); }
    });
  }, 60);
}

// ==================================================================== thẻ 1: Góp sao
function heroPanelHTML() {
  const a = CFG.ARTIST || {}, cats = state.pub?.categories || [];
  const ann = S().announcement;
  const h1 = `<h1 class="t-h1" id="tHeroH">Góp sao thắp sáng cho <span class="t-name">${esc(a.name || '')}</span></h1>`;
  const fans = state.pub ? `<span class="t-dot" aria-hidden="true"></span><span>${fmt(ctx.fansToday())} fan đã góp sao hôm nay</span>` : '<span>Đang tải số liệu hôm nay…</span>';
  if (!ctx.hasToken()) {
    return `<p class="t-notice">${fans}</p>
      <div class="t-stage-foot">${h1}
        <p class="t-lead">${esc(ann || 'Ghi lại lượt vote mỗi ngày, xem cả fandom tiến tới mục tiêu và nhận ảnh quà tri ân.')}</p>
        <div class="t-btn-row"><button class="btn primary" type="button" data-act="login" data-fkey="hero-login">${GOOGLE_G}<span>Đăng nhập để góp sao</span>${ARROW}</button>
          <button class="btn ghost" type="button" data-act="board" data-fkey="hero-board">Xem bảng sáng${ARROW}</button></div></div>`;
  }
  if (!state.me) {
    return `<p class="t-notice"><span>Đang tải dữ liệu của bạn…</span></p>
      <div class="t-stage-foot">${h1}<div class="t-setlist is-wait" aria-hidden="true">${'<span></span>'.repeat(Math.max(1, cats.length || 3))}</div></div>`;
  }
  const me = state.me, q = S().fullQuota || 60;
  const notice = me.hasName
    ? `<p class="t-notice"><span class="t-dot" aria-hidden="true"></span><span>Chào ${esc(me.name)}${me.streak ? `, chuỗi <b>${fmt(me.streak)}</b> ngày liên tiếp` : ', hôm nay mở chuỗi mới nhé'}</span></p>`
    : `<div class="t-callout"><p>Bạn chưa đặt tên hiển thị. Tên này hiện trên Bảng sáng.</p><button class="btn primary sm" type="button" data-act="name" data-fkey="hero-name">Đặt tên ngay</button></div>`;
  const rows = cats.map((c, i) => {
    const it = ctx.item(c.ma);
    return `<li><a class="t-sl" href="#t-act-${esc(c.ma)}" data-jump="${esc(c.ma)}" data-fkey="sl-${esc(c.ma)}" aria-label="${esc(c.tenNgan)}: hôm nay ${fmt(it.today)} trên ${fmt(q)} sao. Tới phần góp sao">
      <span class="t-sl-no">${pad2(i + 1)}</span><span class="t-sl-name">${esc(c.tenNgan)}</span>
      <span class="t-sl-val"><b>${fmt(it.today)}</b> / ${fmt(q)}</span>${ARROW}
      ${lamps('s-' + c.ma, it.today / q * 100, 12, it.today > q, null)}</a></li>`;
  }).join('');
  return `${notice}
    <div class="t-stage-foot">${h1}
      ${ann ? `<p class="t-lead t-lead--sm">${esc(ann)}</p>` : ''}
      ${cats.length ? `<p class="t-label t-sl-head">Hôm nay của bạn, theo hạng mục</p><ol class="t-setlist">${rows}</ol>` : ''}</div>`;
}

function actsSkeleton() {
  return [1, 2].map(i => `<section class="t-act is-wait" aria-hidden="true"><div class="t-wrap t-act-grid">
    <div class="t-act-info"><span class="t-sk t-sk--label"></span><span class="t-sk t-sk--h2"></span><span class="t-sk t-sk--line"></span><span class="t-sk t-sk--fig"></span></div>
    <div class="t-console"><span class="t-sk t-sk--block"></span></div></div></section>`).join('');
}

function actShell(c) {
  const ma = esc(c.ma);
  return `<section class="t-act" id="t-act-${ma}" data-ma="${ma}" aria-labelledby="t-act-h-${ma}">
    <div class="t-wrap t-act-grid">
      <div class="t-act-info" data-part="info"></div>
      <div class="t-console">
        <div data-part="vote"></div>
        <div data-part="entry"></div>
        <div data-part="today"></div>
      </div>
    </div></section>`;
}

function infoHTML(c, i, n) {
  const full = state.pub.full;
  const meta = full
    ? `<span><b>${fmt(c.tong)}</b> / ${fmt(c.mucTieu)} sao</span><span>Hôm nay <b>+${fmt(c.homNay)}</b></span>`
    : '<span>Mục tiêu được giữ kín, chỉ hiện phần trăm.</span>';
  return `<div class="t-act-title"><p class="t-label">Hạng mục ${pad2(i + 1)} / ${pad2(n)}</p>
    <h2 class="t-h2" id="t-act-h-${esc(c.ma)}" tabindex="-1">${esc(c.tenNgan)}</h2>
    <p class="t-sub">${esc(c.ten)}</p></div>
    <div class="t-fandom">
      <p class="t-label">Cả fandom đã thắp</p>
      <p class="t-figure">${fmtPct(c.pct)}<span>${c.vuot ? '' : ' mục tiêu'}</span>${c.vuot ? `<span class="t-over">${icon('flame')}Vượt mục tiêu</span>` : ''}</p>
      ${lamps('f-' + c.ma, c.pct, 20, c.vuot, `Cả fandom đã thắp ${fmtPct(c.pct)} mục tiêu hạng mục ${c.tenNgan}`)}
      <p class="t-meta">${meta}<span>${fmt(c.nguoiHomNay)} fan góp hôm nay</span></p>
    </div>`;
}

function voteHTML(c) {
  const s = S(), ma = esc(c.ma), v = c.vote || {}, open = ctx.isVoteOpen(c.ma);
  const row = (label, val) => val ? `<div class="t-copyrow"><dt>${esc(label)}</dt><dd><span class="t-val">${esc(val)}</span>
      <button type="button" class="t-copy" data-act="copy" data-txt="${esc(val)}" data-fkey="cp-${ma}-${esc(label)}" aria-label="Chép ${esc(label)}">${icon('copy')}<span>Chép</span></button></dd></div>` : '';
  return `<div class="t-step">
    <button type="button" class="t-step-head t-step-toggle" data-act="toggle-vote" aria-expanded="${open}" aria-controls="t-vote-${ma}" data-fkey="tv-${ma}">
      <span class="t-step-no">1</span><span class="t-step-title">Bình chọn trên trang chính thức</span>${icon('chevronDown')}</button>
    <div class="t-step-body" id="t-vote-${ma}" ${open ? '' : 'hidden'}>
      <ol class="t-howto">${(s.voteSteps || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <dl class="t-copyrows">${row('Hạng mục đề cử', v.hangMuc)}${row('Tên nghệ sĩ / tác phẩm', v.ten)}${row('Với (ca khúc / MV / chương trình)', v.voi)}</dl>
      <a class="btn ghost t-ext" href="${esc(s.voteUrl)}" target="_blank" rel="noopener" data-fkey="ext-${ma}">Mở trang bình chọn${EXT}</a>
    </div></div>`;
}

function entryMode() { return !ctx.hasToken() ? 'guest' : !state.me ? 'loading' : 'form'; }
function entryHTML(c, mode) {
  const ma = esc(c.ma), s = S();
  const head = `<p class="t-step-head is-static"><span class="t-step-no">2</span><span class="t-step-title">Ghi lại số sao vừa góp</span></p>`;
  if (mode === 'guest') return `<div class="t-step">${head}<p class="t-note">Đăng nhập để ghi lại số sao bạn đã góp và nhận quà tri ân.</p>
      <button class="btn primary t-full" type="button" data-act="login" data-fkey="lg-${ma}">${GOOGLE_G}<span>Đăng nhập bằng Google</span>${ARROW}</button></div>`;
  if (mode === 'loading') return `<div class="t-step">${head}<p class="t-note">Đang tải…</p></div>`;
  return `<div class="t-step">
    <p class="t-step-head is-static"><span class="t-step-no">2</span><label class="t-step-title" for="t-amt-${ma}">Số lượt bạn vừa vote</label><span class="t-step-aside">1 vote = 1 sao</span></p>
    <div class="t-amount">
      <button type="button" class="t-pm" data-act="minus" data-fkey="mi-${ma}" aria-label="Bớt 1 sao">${icon('minus')}</button>
      <input class="t-amt" id="t-amt-${ma}" type="number" inputmode="numeric" min="1" step="1" max="${esc(s.maxPerEntry || '')}" placeholder="0" autocomplete="off" data-ma="${ma}">
      <button type="button" class="t-pm" data-act="plus" data-fkey="pl-${ma}" aria-label="Thêm 1 sao">${icon('plus')}</button>
    </div>
    <div class="t-chips" role="group" aria-label="Cộng nhanh">
      ${[1, 5, 10, 20].map(n => `<button type="button" class="t-chip" data-act="quick" data-n="${n}" data-fkey="q${n}-${ma}">+${n}</button>`).join('')}
      <button type="button" class="t-chip t-chip--fill" data-act="fill" data-fkey="fill-${ma}"></button>
    </div>
    <button class="btn primary t-full t-send" type="button" data-act="send" data-fkey="send-${ma}"><span></span>${ARROW}</button>
  </div>`;
}
// đồng bộ ô nhập mà không dựng lại (giữ bàn phím trên điện thoại)
function syncEntry(sec, ma) {
  const inp = $('.t-amt', sec); if (!inp) return;
  const draft = state.draft[ma] ?? '';
  if (document.activeElement !== inp && inp.value !== String(draft)) inp.value = draft;
  const remain = ctx.remainToQuota(ma);
  const fill = $('.t-chip--fill', sec);
  fill.hidden = remain <= 0; fill.dataset.n = remain; fill.textContent = `Đủ lượt hôm nay (+${fmt(remain)})`;
  syncSend(sec, ma);
}
function syncSend(sec, ma) {
  const n = Number(state.draft[ma]) || 0, b = $('.t-send', sec); if (!b) return;
  if (!b.classList.contains('is-busy')) b.disabled = n < 1;
  $('span', b).textContent = n > 0 ? `Gửi ${fmt(n)} sao` : 'Nhập số sao để gửi';
}

function todayHTML(c) {
  if (!logged()) return '';
  const s = S(), ma = c.ma, it = ctx.item(ma), q = s.fullQuota || 60, last = it.last, hint = ctx.giftHint(ma);
  return `<div class="t-today">
    <div class="t-today-row"><span class="t-label">Hôm nay của bạn</span><span class="t-today-val"><b>${fmt(it.today)}</b> / ${fmt(q)} sao</span></div>
    ${lamps('q-' + ma, it.today / q * 100, 12, it.today > q, `Hôm nay bạn đã góp ${fmt(it.today)} trên ${fmt(q)} sao`)}
    ${hint ? `<p class="t-gift">${icon('gift')}<span>${hint}</span></p>` : (it.today > q ? `<p class="t-gift">${icon('gift')}<span>Bạn đã mở quà Siêu sao hôm nay. Cảm ơn bạn!</span></p>` : '')}
    <dl class="t-pair"><div><dt>Tổng bạn đã góp</dt><dd>${fmt(it.total)}</dd></div><div><dt>Lượt còn lại hôm nay</dt><dd>${fmt(ctx.remainToQuota(ma))}</dd></div></dl>
    ${last ? `<div class="t-last"><p>Lần nhập gần nhất: <b>${fmt(last.amount)} sao</b> lúc ${fmtTime(last.at)}${last.edited ? ' (đã sửa)' : ''}${!last.canDelete ? '. Đã qua ngày nên không sửa được.' : it.editedToday ? '. Hôm nay đã dùng lượt sửa.' : ''}</p>
      ${last.canEdit || last.canDelete ? `<div class="t-last-acts">${last.canEdit ? `<button type="button" class="t-textbtn" data-act="edit" data-fkey="ed-${esc(ma)}">${icon('edit')}Sửa</button>` : ''}
      ${last.canDelete ? `<button type="button" class="t-textbtn is-danger" data-act="del" data-fkey="dl-${esc(ma)}">${icon('trash')}Xóa</button>` : ''}</div>` : ''}</div>` : ''}
  </div>`;
}

function renderGop() {
  $('#tHeroPanel').innerHTML = heroPanelHTML();
  const acts = $('#tActs');
  if (!state.pub) { if (!acts.querySelector('.is-wait')) acts.innerHTML = actsSkeleton(); return; }
  const cats = state.pub.categories;
  if (!cats.length) { acts.innerHTML = `<section class="t-act"><div class="t-wrap"><p class="t-empty">${icon('star')}Chưa có hạng mục nào đang mở. Bạn quay lại sau nhé.</p></div></section>`; return; }
  const sig = cats.map(c => c.ma).join('|');
  if (acts.dataset.sig !== sig) { acts.innerHTML = cats.map(actShell).join(''); acts.dataset.sig = sig; }
  const mode = entryMode();
  cats.forEach((c, i) => {
    const sec = $('#t-act-' + CSS.escape(c.ma));
    $('[data-part="info"]', sec).innerHTML = infoHTML(c, i, cats.length);
    const vote = $('[data-part="vote"]', sec);
    if (!vote.contains(document.activeElement) || vote.dataset.done !== '1') { vote.innerHTML = voteHTML(c); vote.dataset.done = '1'; }
    const entry = $('[data-part="entry"]', sec);
    if (entry.dataset.mode !== mode) { entry.innerHTML = entryHTML(c, mode); entry.dataset.mode = mode; }
    if (mode === 'form') syncEntry(sec, c.ma);
    $('[data-part="today"]', sec).innerHTML = todayHTML(c);
  });
}

function bindGop() {
  const page = $('#t-page-gop');
  page.addEventListener('click', (e) => {
    const j = e.target.closest('[data-jump]');
    if (j) {
      e.preventDefault();
      const sec = $('#t-act-' + CSS.escape(j.dataset.jump)); if (!sec) return;
      sec.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
      const h = $('h2', sec); h && h.focus({ preventScroll: true });
      return;
    }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, sec = b.closest('.t-act'), ma = sec && sec.dataset.ma;
    if (act === 'login') return ctx.login();
    if (act === 'board') return ctx.go('bang');
    if (act === 'name') return ctx.openName();
    if (act === 'copy') return ctx.copy(b.dataset.txt || '');
    if (act === 'toggle-vote') {
      const open = ctx.toggleVote(ma, b.getAttribute('aria-expanded') !== 'true');
      b.setAttribute('aria-expanded', String(open)); $('#t-vote-' + CSS.escape(ma)).hidden = !open; return;
    }
    if (act === 'minus' || act === 'plus' || act === 'quick' || act === 'fill') {
      const cur = Number(state.draft[ma]) || 0;
      const n = act === 'minus' ? Math.max(0, cur - 1) : act === 'plus' ? cur + 1 : act === 'fill' ? Number(b.dataset.n) : cur + Number(b.dataset.n);
      ctx.setDraft(ma, n || '');
      const inp = $('.t-amt', sec); if (inp) inp.value = state.draft[ma];
      syncSend(sec, ma); return;
    }
    if (act === 'send') return ctx.submit(ma, b);
    if (act === 'edit') return ctx.edit(ma);
    if (act === 'del') return ctx.del(ma);
  });
  page.addEventListener('input', (e) => {
    if (!e.target.matches('.t-amt')) return;
    const sec = e.target.closest('.t-act'), ma = sec.dataset.ma;
    ctx.setDraft(ma, e.target.value);
    if (e.target.value !== state.draft[ma]) e.target.value = state.draft[ma];
    syncSend(sec, ma);
  });
  page.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches('.t-amt')) return;
    const sec = e.target.closest('.t-act');
    ctx.submit(sec.dataset.ma, $('.t-send', sec));
  });
}

// ==================================================================== thẻ 2: Bảng sáng
function renderBoard() {
  const tabs = $('#tBoardTabs'), box = $('#tBoardBox'), top = $('#tBoardTop'), upd = $('#tBoardUpd');
  if (!state.pub) {
    box.innerHTML = '<p class="t-label">Đang tải…</p><span class="t-sk t-sk--fig"></span>';
    top.innerHTML = '<span class="t-sk t-sk--block"></span>'; tabs.innerHTML = ''; upd.textContent = ''; return;
  }
  const cats = state.pub.categories, full = state.pub.full, s = S();
  if (!cats.length) { tabs.innerHTML = ''; box.innerHTML = `<p class="t-empty">${icon('trophy')}Chưa có hạng mục nào.</p>`; top.innerHTML = ''; upd.textContent = ''; return; }
  const c = cats.find(x => x.ma === state.boardCat) || cats[0];
  tabs.innerHTML = `<div class="t-tabs" role="tablist" aria-label="Chọn hạng mục">${cats.map(x => `<button type="button" role="tab" class="t-tabbtn" data-cat="${esc(x.ma)}" data-fkey="cat-${esc(x.ma)}" aria-selected="${x.ma === c.ma}" tabindex="${x.ma === c.ma ? 0 : -1}" aria-controls="tBoardBox">${esc(x.tenNgan)}</button>`).join('')}</div>`;
  const meta = full
    ? `<span>Đã thắp <b>${fmt(c.tong)}</b> / ${fmt(c.mucTieu)} sao</span><span>Hôm nay <b>+${fmt(c.homNay)}</b></span>`
    : '<span>Mục tiêu được giữ kín, chỉ hiện phần trăm.</span>';
  box.innerHTML = `<p class="t-label">${esc(c.ten)}</p>
    <p class="t-figure t-figure--xl">${fmtPct(c.pct)}</p>
    <p class="t-figure-sub">${c.vuot ? `<span class="t-over">${icon('flame')}Vượt mục tiêu</span>` : 'của mục tiêu'}</p>
    ${lamps('b-' + c.ma, c.pct, 20, c.vuot, `Cả fandom đã thắp ${fmtPct(c.pct)} mục tiêu`)}
    <p class="t-meta">${meta}</p>
    <p class="t-meta">${icon('users')}<span><b>${fmt(c.nguoiHomNay)}</b> fan đã góp sao cho hạng mục này hôm nay</span></p>`;
  if (s.showTop) {
    const list = state.period === 'day' ? c.topNgay : c.topTuan;
    top.innerHTML = `<div class="t-top-head"><h2 class="t-h3">Top ${fmt(s.topSize || 10)} fan</h2>
      <div class="t-seg" role="group" aria-label="Khoảng thời gian">
        <button type="button" data-period="day" data-fkey="pd-day" aria-pressed="${state.period === 'day'}">Hôm nay</button>
        <button type="button" data-period="week" data-fkey="pd-week" aria-pressed="${state.period === 'week'}">Tuần này</button></div></div>
      ${list.length ? `<ol class="t-rank">${list.map(x => `<li class="${x.me ? 'is-me' : ''}"><span class="t-rank-no ${x.hang <= 3 ? 'r' + x.hang : ''}">${x.hang}</span>
          <span class="t-rank-name">${esc(x.ten)}${x.me ? '<small>Bạn</small>' : ''}</span>${x.so != null ? `<span class="t-rank-val">${fmt(x.so)}<small> sao</small></span>` : ''}</li>`).join('')}</ol>`
        : `<p class="t-empty">${icon('star')}Chưa có ai góp sao ${state.period === 'day' ? 'hôm nay' : 'tuần này'}. Bạn là người đầu tiên nhé!</p>`}`;
  } else top.innerHTML = `<p class="t-empty">${icon('trophy')}Ban quản trị đang tạm ẩn bảng Top fan.</p>`;
  upd.innerHTML = `<span>Cập nhật lúc ${fmtTime(state.pub.updatedAt)}, tự làm mới mỗi ${fmt(CFG.REFRESH_SECONDS || 60)} giây</span>
    <button class="t-iconbtn" type="button" data-act="refresh" data-fkey="refresh" aria-label="Làm mới ngay">${icon('refresh')}</button>`;
}
function bindBoard() {
  $('#t-page-bang').addEventListener('click', async (e) => {
    const cat = e.target.closest('[data-cat]'); if (cat) { ctx.setBoardCat(cat.dataset.cat); return; }
    const p = e.target.closest('[data-period]'); if (p) { ctx.setPeriod(p.dataset.period); return; }
    const r = e.target.closest('[data-act=refresh]'); if (r) { r.disabled = true; await ctx.refresh(); r.disabled = false; }
  });
  // phím mũi tên trong hàng hạng mục
  $('#t-page-bang').addEventListener('keydown', (e) => {
    const t = e.target.closest('[role=tab]'); if (!t || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const all = $$('[role=tab]', t.parentElement), i = all.indexOf(t), nx = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
    e.preventDefault(); ctx.setBoardCat(nx.dataset.cat);
    const f = $('[data-fkey="cat-' + nx.dataset.cat + '"]'); f && f.focus();
  });
}

// ==================================================================== thẻ 3: Của tôi
const vnDay = (ts) => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
function giftCounts(entries) {
  const s = S(), t1 = s.tier1Min || 6, q = s.fullQuota || 60, by = new Map();
  entries.forEach(e => { const k = vnDay(e.at) + '|' + e.ma; by.set(k, (by.get(k) || 0) + e.amount); });
  const n = { 1: 0, 2: 0, 3: 0 };
  by.forEach(v => { const t = v < t1 ? 0 : v < q ? 1 : v === q ? 2 : 3; if (t) n[t]++; });
  return n;
}
function renderMine() {
  const page = $('#t-page-toi');
  if (!ctx.hasToken()) {
    page.innerHTML = `<section class="t-sec t-mine-guest" aria-labelledby="tMineH"><div class="t-wrap">
      <header class="t-head"><h1 class="t-h1 t-h1--page" id="tMineH">Hành trình góp sao của bạn</h1>
      <p class="t-lead">Đăng nhập để xem tổng số sao, chuỗi ngày góp liên tiếp, lịch sử từng lần nhập và các mức quà bạn đã mở.</p></header>
      <div class="t-btn-row"><button class="btn primary" type="button" data-act="login" data-fkey="mine-login">${GOOGLE_G}<span>Đăng nhập bằng Google</span>${ARROW}</button>
      <button class="btn ghost" type="button" data-act="board" data-fkey="mine-board">Xem bảng sáng${ARROW}</button></div></div></section>`;
    return;
  }
  const h = state.history;
  if (!h) {
    if (!page.querySelector('.is-wait')) page.innerHTML = `<section class="t-sec is-wait" aria-busy="true"><div class="t-wrap"><span class="t-sk t-sk--h1"></span>
      <div class="t-statrow">${'<div><span class="t-sk t-sk--fig"></span></div>'.repeat(3)}</div><span class="t-sk t-sk--block"></span></div></section>`;
    return;
  }
  const total = h.totals.reduce((a, x) => a + x.total, 0);
  const max = Math.max(1, ...h.daily.map(d => d.amount));
  const gc = giftCounts(h.entries);
  const giftTotal = gc[1] + gc[2] + gc[3];
  const last = h.daily.length - 1;
  page.innerHTML = `<section class="t-sec t-mine" aria-labelledby="tMineH"><div class="t-wrap">
    <header class="t-head"><h1 class="t-h1 t-h1--page" id="tMineH">Hành trình của ${esc(state.me?.name || 'bạn')}</h1>
      <p class="t-lead">Mọi lượt bạn đã góp, theo ngày và theo hạng mục.</p></header>
    <dl class="t-statrow">
      <div><dt>Tổng sao đã góp</dt><dd>${fmt(total)}</dd></div>
      <div><dt>Ngày liên tiếp</dt><dd>${fmt(h.streak)}</dd></div>
      <div><dt>Ngày đã góp</dt><dd>${fmt(h.activeDays)}</dd></div>
    </dl>
    <div class="t-mine-grid">
      <div class="t-mine-main">
        <div class="t-block">
          <h2 class="t-h3">14 ngày gần nhất</h2>
          <p class="t-note">Tổng số sao bạn góp mỗi ngày, mọi hạng mục cộng lại.</p>
          <div class="t-chart">${h.daily.map((d, i) => `<div class="t-col${d.amount ? '' : ' is-zero'}${i === last ? ' is-today' : ''}" tabindex="0" role="img" aria-label="${dayLabel(d.day)}: ${fmt(d.amount)} sao">
            <span class="t-tip">${fmt(d.amount)} sao</span><i style="height:${Math.max(2, d.amount / max * 100)}%"></i><small>${i === last ? 'Nay' : dayLabel(d.day)}</small></div>`).join('')}</div>
        </div>
        <div class="t-block">
          <h2 class="t-h3">Lịch sử góp sao</h2>
          ${h.entries.length ? `<ul class="t-rows t-hist">${h.entries.slice(0, state.histLimit).map(e => `<li><span class="t-when">${fmtDateTime(e.at)}</span>
              <span class="t-what">${esc(e.tenNgan)}${e.edited ? ' <span class="t-tag">đã sửa</span>' : ''}</span><span class="t-amt-v">+${fmt(e.amount)}</span></li>`).join('')}</ul>
            ${h.entries.length > state.histLimit ? `<button class="btn ghost" type="button" data-act="more" data-fkey="more">Xem thêm${ARROW}</button>` : ''}`
            : `<p class="t-empty">${icon('star')}Bạn chưa góp sao lần nào.</p><button class="btn primary" type="button" data-act="gop" data-fkey="mine-gop">Góp sao ngay${ARROW}</button>`}
        </div>
      </div>
      <aside class="t-mine-side">
        <div class="t-block">
          <h2 class="t-h3">Theo hạng mục</h2>
          <ul class="t-rows">${h.totals.map(x => `<li><span>${esc(x.tenNgan)}</span><b>${fmt(x.total)}<small> sao</small></b></li>`).join('')}</ul>
        </div>
        <div class="t-block">
          <h2 class="t-h3">Quà tri ân đã mở</h2>
          <p class="t-note">Mức cao nhất bạn đạt mỗi ngày ở từng hạng mục.</p>
          ${giftTotal ? `<ul class="t-rows t-gifts">${[3, 2, 1].map(t => `<li><span class="t-gift-ic t${t}" aria-hidden="true">${icon('gift')}</span><span>${esc(TIER_NAME[t])}</span><b>${fmt(gc[t])}<small> lần</small></b></li>`).join('')}</ul>`
            : `<p class="t-empty">${icon('gift')}Góp đủ ${fmt(S().tier1Min || 6)} sao trong một ngày ở một hạng mục để mở món quà đầu tiên.</p>`}
        </div>
      </aside>
    </div></div></section>`;
}
function bindMine() {
  $('#t-page-toi').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'login') ctx.login();
    if (a === 'board') ctx.go('bang');
    if (a === 'gop') ctx.go('gop');
    if (a === 'more') ctx.moreHistory();
  });
}

boot(view);
