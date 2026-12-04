// =====================================================================================
// PHONG CÁCH "PRO" (Bảng điều khiển): bố cục kiểu ứng dụng / phòng điều khiển.
// Hướng thiết kế lấy từ skill ui-ux-pro-max: mẫu "App Shell" (thanh bên + dải KPI + bảng dữ liệu + bảng chi tiết),
// phong cách Bento Grid + Data-Dense Dashboard pha chất "Vibrant & Block-based" cho fan trẻ,
// biểu đồ: vòng gauge cho 1 chỉ số, bullet chart cho nhiều hạng mục, ô lưới (waffle) cho lượt hôm nay.
// Chỉ lo hiển thị. Dữ liệu và thao tác lấy từ ctx (xem core/fan.js).
// =====================================================================================
import { boot } from '../core/fan.js';

let ctx, state, S, logged, CFG, TABS, TIER_NAME;
let $, $$, esc, fmt, fmtPct, fmtTime, fmtDateTime, dayLabel, icon, LOGO, GOOGLE_G, initials;
const seen = new Set();   // biểu đồ nào đã chạy hiệu ứng thì lần sau vẽ thẳng
let gopCat = null;        // hạng mục đang mở ở bảng điều khiển "Góp sao"
const PHOTO = 'assets/img/artist.webp';

const view = {
  id: 'pro',
  fx: false, // bảng điều khiển cần nền phẳng, gọn: tắt lớp hạt bay
  mount(c, root) {
    ctx = c; state = c.state; S = c.S; logged = c.logged; CFG = c.CFG; TABS = c.TABS; TIER_NAME = c.TIER_NAME;
    ({ $, $$, esc, fmt, fmtPct, fmtTime, fmtDateTime, dayLabel, icon, LOGO, GOOGLE_G, initials } = c.ui);
    const demo = CFG.API_MODE !== 'http';
    root.innerHTML = `
<a class="sr-only" href="#pMain">Bỏ qua tới nội dung chính</a>
<div class="app p-shell">
  <aside class="p-side">
    <a class="p-brand" href="#gop" aria-label="Trang chủ">${LOGO}
      <span class="p-brand-txt"><b id="siteTitle">${esc(CFG.SITE_TITLE)}</b><small>${esc(CFG.ARTIST?.fandom || '')}</small></span></a>
    <nav class="p-nav" aria-label="Điều hướng chính">${navItems()}</nav>
    <div class="p-side-live" id="pSideLive" aria-live="off"></div>
    <div class="p-side-foot">
      ${demo ? `<span class="p-demo" title="Dữ liệu demo lưu trong trình duyệt của bạn">${icon('sparkles')}Bản demo</span>` : ''}
      <span class="p-side-ver">Bảng điều khiển</span>
    </div>
  </aside>
  <div class="p-main">
    <header class="p-top">
      <a class="p-top-logo" href="#gop" aria-label="Trang chủ">${LOGO.replace('id="lg"', 'id="lgTop"').replace('url(#lg)', 'url(#lgTop)')}</a>
      <div class="p-top-title"><span class="p-crumb">Bảng điều khiển</span><h1 id="pTitle">Góp sao</h1></div>
      <div class="p-live" id="pLive"></div>
      <div class="p-tools">
        <button class="p-ibtn" id="btnTheme" type="button" aria-label="Đổi giao diện" title="Đổi giao diện">${icon('palette')}</button>
        <button class="p-ibtn" id="btnMusic" type="button" aria-label="Bật/tắt nhạc" title="Bật/tắt nhạc" hidden></button>
        <button class="p-ibtn" id="btnHelp" type="button" aria-label="Hướng dẫn" title="Hướng dẫn">${icon('help')}</button>
        <div id="pAcct" class="p-acct-slot"></div>
      </div>
    </header>
    <main class="p-content" id="pMain" tabindex="-1">
      <section class="p-page" id="page-gop" aria-labelledby="pTitle">
        <div class="p-hero" id="gHero">
          <div class="p-hero-txt" id="gHeroTxt"></div>
          <figure class="p-hero-img"><img src="${PHOTO}" alt="${esc(CFG.ARTIST?.name || 'Nghệ sĩ')} trước Nhà thờ Núi Nha Trang" width="1490" height="1500" decoding="async" fetchpriority="high"></figure>
        </div>
        <div class="p-kpis" id="gKpi"></div>
        <div id="gNote"></div>
        <div class="p-split">
          <section class="p-panel p-cats" aria-labelledby="gCatsT">
            <header class="p-ph"><h2 class="p-ph-t" id="gCatsT">${icon('list')}Hạng mục</h2><span class="p-ph-s">Tiến độ cả fandom</span></header>
            <div class="p-cat-list" id="gCats" role="group" aria-label="Chọn hạng mục để góp sao"></div>
            <div class="p-cats-foot"><button class="btn ghost block" data-act="board" type="button">${icon('trophy')}Bảng sáng và Top fan</button></div>
          </section>
          <section class="p-panel p-console" id="gCon" aria-label="Góp sao cho hạng mục đang chọn"></section>
        </div>
      </section>
      <section class="p-page" id="page-bang" aria-labelledby="pTitle"></section>
      <section class="p-page" id="page-toi" aria-labelledby="pTitle"></section>
      <footer class="p-foot">© 2026 ${esc(CFG.ARTIST?.fandom || '')}. Trang do fan lập ra, không phải trang chính thức của ban tổ chức giải thưởng.
        ${demo ? '<span class="p-foot-demo">Bản demo: dữ liệu là giả lập và chỉ lưu trong trình duyệt của bạn.</span>' : ''}</footer>
    </main>
  </div>
  <nav class="p-tabbar" aria-label="Điều hướng chính">${navItems(true)}</nav>
</div>`;
    root.addEventListener('click', onClick);
    $('#btnTheme').onclick = ctx.openAppearance;
    $('#btnHelp').onclick = ctx.openGuide;
    $('#btnMusic').onclick = () => ctx.music.toggle();
    const gop = $('#page-gop');
    gop.addEventListener('input', (e) => {
      if (!e.target.matches('.p-amt input')) return;
      const ma = e.target.dataset.ma;
      ctx.setDraft(ma, e.target.value);
      syncSend(ma);
    });
    gop.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('.p-amt input')) ctx.submit(e.target.dataset.ma, $('#gCon [data-act=send]'));
    });
  },
  render() {
    const tab = state.tab;
    $('#siteTitle').textContent = S().siteTitle || CFG.SITE_TITLE;
    $('#pTitle').textContent = (TABS.find(t => t.id === tab) || TABS[0]).label;
    $$('[data-tab]').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $$('.p-page').forEach(p => p.classList.toggle('on', p.id === 'page-' + tab));
    const mb = $('#btnMusic');
    if (ctx.music.available) { mb.hidden = false; mb.innerHTML = icon(ctx.music.playing ? 'music' : 'musicOff'); mb.setAttribute('aria-pressed', String(ctx.music.playing)); }
    renderAccount();
    renderLive();
    if (tab === 'gop') renderGop();
    if (tab === 'bang') renderBoard();
    if (tab === 'toi') renderMine();
  }
};

// ==================================================================== khung chung
function navItems(bottom) {
  return TABS.map((t, i) => `<button type="button" class="p-nav-btn" data-tab="${t.id}">${icon(t.icon)}<span class="p-nav-l">${t.label}</span>${bottom ? '' : `<kbd class="p-nav-k" aria-hidden="true">0${i + 1}</kbd>`}</button>`).join('');
}

function renderAccount() {
  const box = $('#pAcct');
  if (!ctx.hasToken()) {
    box.innerHTML = `<button class="btn primary p-login" id="btnLogin" type="button">${GOOGLE_G}<span>Đăng nhập</span></button>`;
    $('#btnLogin').onclick = ctx.login;
    return;
  }
  if (!state.me) { box.innerHTML = '<span class="p-acct-sk" role="status" aria-label="Đang tải tài khoản"></span>'; return; }
  const open = !!$('.menu');
  box.innerHTML = `<button class="p-acct" id="btnAcct" type="button" aria-haspopup="menu" aria-expanded="${open}">
    <span class="avatar sm">${esc(initials(state.me.name || state.me.email))}</span><span class="p-acct-nm">${esc(state.me.name || 'Chưa đặt tên')}</span>${icon('chevronDown')}</button>`;
  $('#btnAcct').onclick = (e) => ctx.openAccountMenu(e.currentTarget);
}

function renderLive() {
  const live = $('#pLive'), side = $('#pSideLive');
  if (!state.pub) {
    live.innerHTML = '<span class="p-led off" aria-hidden="true"></span><span>Đang kết nối…</span>';
    side.innerHTML = '<div class="p-sk" style="height:132px"></div>';
    return;
  }
  live.innerHTML = `<span class="p-led" aria-hidden="true"></span><span>Trực tiếp · <b>${fmtTime(state.pub.updatedAt)}</b></span>`;
  const cats = state.pub.categories;
  side.innerHTML = `<p class="p-side-h">Hôm nay</p>
    <div class="p-side-big"><b class="p-num">${fmt(ctx.fansToday())}</b><span>fan đã góp sao</span></div>
    ${logged() && state.me.streak ? `<div class="p-side-row">${icon('flame')}<span>Chuỗi của bạn <b>${state.me.streak}</b> ngày</span></div>` : ''}
    <ul class="p-side-cats">${cats.map(c => `<li><span class="p-side-cat"><span>${esc(c.tenNgan)}</span><b>${fmtPct(c.pct)}</b></span>${bullet('s-' + c.ma, c.pct, c.vuot, 'thin')}</li>`).join('')}</ul>`;
}

// ==================================================================== biểu đồ nhỏ
const clamp = (x) => Math.max(0, Math.min(100, Number(x) || 0));
function firstTime(key) { const f = !seen.has(key); seen.add(key); return f; }

// thanh bullet: phần đã đạt so với mục tiêu (vạch 25/50/75)
function bullet(key, pct, over, cls = '') {
  return `<span class="p-bullet ${over ? 'over' : ''} ${cls}" aria-hidden="true"><i class="${firstTime(key) ? 'anim' : ''}" style="width:${clamp(pct)}%"></i>${[25, 50, 75].map(t => `<s style="left:${t}%"></s>`).join('')}</span>`;
}

// vòng gauge cho 1 chỉ số so với mục tiêu
function ring(key, pct, over, label, cls = '') {
  return `<div class="p-ring ${over ? 'over' : ''} ${cls}" role="img" aria-label="Đạt ${fmtPct(pct)} mục tiêu">
    <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="trk" cx="60" cy="60" r="50" pathLength="100"/>
      <circle class="val ${firstTime(key) ? 'anim' : ''}" cx="60" cy="60" r="50" pathLength="100" style="stroke-dasharray:${clamp(pct)} 100"/></svg>
    <span class="p-ring-c"><b class="p-num">${fmtPct(pct)}</b><small>${label}</small></span></div>`;
}

// lưới ô (waffle 1 hàng) cho lượt hôm nay, có vạch mốc quà
function quotaCells(today, q, t1) {
  const N = 12, per = q / N;
  const cells = Array.from({ length: N }, (_, i) => {
    const lo = per * i, hi = per * (i + 1);
    if (today >= hi - 1e-9) return '<i class="on"></i>';
    if (today > lo) return `<i class="part" style="--f:${Math.round((today - lo) / per * 100)}%"></i>`;
    return '<i></i>';
  }).join('');
  const over = today > q;
  return `<div class="p-quota ${over ? 'over' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${q}" aria-valuenow="${Math.min(today, q)}" aria-label="Lượt hôm nay: ${fmt(today)} trên ${fmt(q)} sao">
    <div class="p-cells">${cells}<span class="p-mk" style="left:${clamp(t1 / q * 100)}%" title="Mốc quà tri ân"></span></div>
    <div class="p-quota-scale"><span><i class="p-mk-sw" aria-hidden="true"></i>Mốc quà tri ân: ${fmt(t1)}</span><span>Đủ lượt: ${fmt(q)}${over ? ` (+${fmt(today - q)})` : ''}</span></div></div>`;
}

const kpi = (ic, label, value, sub = '', cls = '') => `<div class="p-kpi ${cls}"><span class="p-kpi-l">${icon(ic)}${label}</span><b class="p-num">${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
const sk = (h, n = 1) => Array.from({ length: n }, () => `<div class="p-sk" style="height:${h}px"></div>`).join('');
const code = (i) => String(i + 1).padStart(2, '0');

// ==================================================================== thẻ 1: Góp sao
function renderGop() {
  const a = CFG.ARTIST || {}, s = S();
  const ann = s.announcement;
  const greet = logged() && state.me.name ? `Chào ${esc(state.me.name)}, cùng thắp sáng cho ${esc(a.name)} nhé!` : `Cùng thắp sáng cho ${esc(a.name)}`;
  $('#gHeroTxt').innerHTML = `
    <p class="p-hero-k"><span class="p-led" aria-hidden="true"></span>${esc(a.fandom || '')}${CFG.API_MODE !== 'http' ? '<span class="p-demo sm">Demo</span>' : ''}</p>
    <h2 class="p-hero-h">${greet}</h2>
    ${ann ? `<p class="p-hero-ann">${icon('megaphone')}<span>${esc(ann)}</span></p>` : ''}
    ${!ctx.hasToken() ? `<div class="p-hero-act"><button class="btn lg p-on-hero" data-act="login" type="button">${GOOGLE_G}Đăng nhập bằng Google để góp sao</button>
      <button class="btn lg p-on-hero-ghost" data-act="board" type="button">${icon('trophy')}Xem bảng sáng</button></div>` : ''}`;

  if (!state.pub) {
    $('#gKpi').innerHTML = sk(96, 4);
    $('#gCats').innerHTML = sk(76, 3);
    $('#gCon').innerHTML = `<div class="p-con-pad">${sk(64)}${sk(180)}</div>`;
    $('#gNote').innerHTML = '';
    return;
  }
  const cats = state.pub.categories;
  // KPI
  if (logged()) {
    const its = cats.map(c => ctx.item(c.ma));
    const td = its.reduce((x, i) => x + i.today, 0), tt = its.reduce((x, i) => x + i.total, 0);
    $('#gKpi').innerHTML = kpi('users', 'Fan hôm nay', fmt(ctx.fansToday()), 'đã góp sao, cả fandom')
      + kpi('star', 'Sao của bạn', fmt(td), `hôm nay, ${cats.length} hạng mục`, 'accent')
      + kpi('chart', 'Tổng sao', fmt(tt), 'bạn đã góp từ trước tới nay')
      + kpi('flame', 'Chuỗi ngày', fmt(state.me.streak || 0), state.me.streak ? 'liên tiếp, giữ lửa nhé' : 'góp hôm nay để bắt đầu');
  } else {
    const avg = cats.length ? cats.reduce((x, c) => x + c.pct, 0) / cats.length : 0;
    $('#gKpi').innerHTML = kpi('users', 'Fan hôm nay', fmt(ctx.fansToday()), 'đã góp sao, cả fandom')
      + kpi('list', 'Hạng mục', fmt(cats.length), 'đang mở bình chọn')
      + kpi('chart', 'Tiến độ TB', fmtPct(avg), 'trung bình so với mục tiêu', 'accent')
      + kpi('trophy', 'Vượt mục tiêu', `${fmt(cats.filter(c => c.vuot).length)}/${fmt(cats.length)}`, 'hạng mục đã vượt');
  }
  $('#gNote').innerHTML = logged() && !state.me.hasName
    ? `<div class="p-note">${icon('user')}<span>Bạn chưa đặt tên hiển thị. Tên này sẽ hiện trên bảng xếp hạng.</span><button class="btn primary sm" data-act="name" type="button">Đặt tên ngay</button></div>` : '';

  if (!cats.length) {
    $('#gCats').innerHTML = `<div class="p-empty">${icon('star')}Chưa có hạng mục nào đang mở.</div>`;
    $('#gCon').innerHTML = `<div class="p-empty">${icon('star')}Khi ban quản trị mở hạng mục, bảng góp sao sẽ hiện ở đây.</div>`;
    return;
  }
  if (!gopCat || !cats.some(c => c.ma === gopCat)) gopCat = cats[0].ma;
  // danh sách hạng mục (bảng dữ liệu)
  $('#gCats').innerHTML = cats.map((c, i) => {
    const it = ctx.item(c.ma), q = s.fullQuota || 60;
    const me = logged() ? `<span class="p-cat-me ${it.today >= q ? 'done' : ''}">${it.today >= q ? icon('check') : ''}Bạn: <b>${fmt(it.today)}/${fmt(q)}</b></span>`
      : `<span class="p-cat-me">${icon('users')}<b>${fmt(c.nguoiHomNay)}</b><span class="sr-only"> fan góp hôm nay</span></span>`;
    return `<button type="button" class="p-cat" data-gcat="${esc(c.ma)}" aria-pressed="${c.ma === gopCat}">
      <span class="p-cat-top"><span class="p-code">${code(i)}</span><b class="p-cat-n">${esc(c.tenNgan)}</b><span class="p-cat-pct p-num">${fmtPct(c.pct)}</span></span>
      ${bullet('g-' + c.ma, c.pct, c.vuot)}
      ${me}</button>`;
  }).join('');
  renderConsole(cats.find(c => c.ma === gopCat), cats.findIndex(c => c.ma === gopCat));
}

function renderConsole(c, idx) {
  const box = $('#gCon');
  const active = document.activeElement, focusId = active && box.contains(active) && active.id;
  const s = S(), ma = c.ma, it = ctx.item(ma), v = c.vote || {}, open = ctx.isVoteOpen(ma);
  const q = s.fullQuota || 60, remain = ctx.remainToQuota(ma);
  const draft = state.draft[ma] ?? '';
  const full = state.pub.full;
  const meta = full && c.tong != null
    ? `<span>Đã thắp <b class="p-num">${fmt(c.tong)}</b> / ${fmt(c.mucTieu)} sao</span><span>Hôm nay <b class="p-num">+${fmt(c.homNay)}</b></span>`
    : '<span>Mục tiêu được giữ kín, chỉ hiển thị phần trăm.</span>';
  const voteRow = (label, val) => val ? `<div class="p-vrow"><span class="p-vlab">${esc(label)}</span><span class="p-vval">${esc(val)}</span>
      <button type="button" class="btn soft sm p-copy" data-act="copy" data-txt="${esc(val)}" aria-label="Sao chép ${esc(label)}">${icon('copy')}<span>Chép</span></button></div>` : '';

  let entry, readout = '';
  if (!ctx.hasToken()) {
    entry = `<p class="p-muted">Đăng nhập để ghi lại số sao bạn đã góp và nhận quà tri ân.</p>
      <button class="btn primary lg block" data-act="login" type="button">${GOOGLE_G}Đăng nhập bằng Google</button>`;
  } else if (!state.me) {
    entry = sk(52) + sk(44);
  } else {
    entry = `<label class="p-flabel" for="amt-${ma}">Số lượt bạn vừa vote (1 vote = 1 sao)</label>
      <div class="p-amt">
        <button type="button" class="p-step-btn" data-act="minus" aria-label="Bớt 1">${icon('minus')}</button>
        <input id="amt-${ma}" type="number" inputmode="numeric" min="1" step="1" max="${s.maxPerEntry}" placeholder="0" value="${esc(draft)}" data-ma="${esc(ma)}" autocomplete="off">
        <button type="button" class="p-step-btn" data-act="plus" aria-label="Thêm 1">${icon('plus')}</button>
      </div>
      <div class="p-quick" role="group" aria-label="Cộng nhanh">
        ${[1, 5, 10, 20].map(n => `<button type="button" class="p-chip" data-act="quick" data-n="${n}">+${n}</button>`).join('')}
        ${remain > 0 ? `<button type="button" class="p-chip fill" data-act="fill" data-n="${remain}">Đủ lượt (${fmt(remain)})</button>` : ''}
      </div>
      <button class="btn primary lg block p-send" data-act="send" type="button" ${Number(draft) > 0 ? '' : 'disabled'}>${icon('star')}<span>${Number(draft) > 0 ? `Gửi ${fmt(draft)} sao` : 'Nhập số sao để gửi'}</span></button>`;
    const hint = ctx.giftHint(ma), last = it.last;
    readout = `<div class="p-readout">
      <div class="p-minis">
        <div class="p-mini"><span>Hôm nay</span><b class="p-num">${fmt(it.today)}</b></div>
        <div class="p-mini"><span>Tổng</span><b class="p-num">${fmt(it.total)}</b></div>
        <div class="p-mini ${remain ? '' : 'ok'}"><span>${remain ? 'Còn thiếu' : 'Trạng thái'}</span><b class="p-num">${remain ? fmt(remain) : 'Đủ lượt'}</b></div>
      </div>
      <div class="p-qhead"><span>Lượt hôm nay</span><b class="p-num">${fmt(it.today)} / ${fmt(q)}</b></div>
      ${quotaCells(it.today, q, s.tier1Min || 1)}
      ${hint ? `<p class="p-hint">${icon('gift')}<span>${hint}</span></p>` : (it.today > q ? `<p class="p-hint ok">${icon('sparkles')}<span>Bạn đang ở mức <b>Siêu sao</b> hôm nay. Cảm ơn bạn!</span></p>` : '')}
      ${last ? `<div class="p-last"><span class="p-last-t">${icon('calendar')}<span>Lần nhập gần nhất: <b>${fmt(last.amount)} sao</b> lúc ${fmtTime(last.at)}${last.edited ? ' (đã sửa)' : ''}${!last.canDelete ? ', đã qua ngày nên không sửa được' : it.editedToday ? ', hôm nay đã dùng lượt sửa' : ''}</span></span>
        ${last.canEdit || last.canDelete ? `<span class="p-last-a">${last.canEdit ? `<button type="button" class="btn ghost sm" data-act="edit">${icon('edit')}Sửa</button>` : ''}
        ${last.canDelete ? `<button type="button" class="btn danger-ghost sm" data-act="del">${icon('trash')}Xóa</button>` : ''}</span>` : ''}</div>` : ''}
    </div>`;
  }

  box.innerHTML = `
    <header class="p-con-h">
      <div class="p-con-ttl"><span class="p-eyebrow">Hạng mục ${code(idx)} · ${esc(c.tenNgan)}</span><h2 class="p-con-name">${esc(c.ten)}</h2>
        <p class="p-con-meta">${meta}<span>${icon('users')}<b class="p-num">${fmt(c.nguoiHomNay)}</b> fan góp hôm nay</span></p></div>
      ${ring('gr-' + ma, c.pct, c.vuot, c.vuot ? 'vượt mục tiêu' : 'mục tiêu', 'md')}
    </header>
    <div class="p-con-body">
      <div class="p-stepbox">
        <button type="button" class="p-step-h" data-act="toggle-vote" aria-expanded="${open}" aria-controls="vote-${esc(ma)}"><span class="p-step-n">1</span><span class="p-step-t">Bình chọn trên trang chính thức</span>${icon('chevronDown')}</button>
        <div class="p-drawer" id="vote-${esc(ma)}" ${open ? '' : 'hidden'}>
          <ol class="p-vsteps">${(s.voteSteps || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
          <div class="p-vtable">${voteRow('Hạng mục đề cử', v.hangMuc)}${voteRow('Tên nghệ sĩ / tác phẩm', v.ten)}${voteRow('Với (ca khúc / MV / chương trình)', v.voi)}</div>
          <a class="btn ghost block" href="${esc(s.voteUrl)}" target="_blank" rel="noopener">${icon('external')}Mở trang bình chọn</a>
        </div>
      </div>
      <div class="p-stepbox p-entry-wrap">
        <div class="p-step-h static"><span class="p-step-n">2</span><span class="p-step-t">Ghi lại số sao vừa góp</span></div>
        <div class="p-entry-grid ${readout ? '' : 'solo'}"><div class="p-entry">${entry}</div>${readout}</div>
      </div>
    </div>`;
  if (focusId && $('#' + focusId)) {
    const el = $('#' + focusId); el.focus({ preventScroll: true });
    if (el.setSelectionRange) { const l = el.value.length; try { el.setSelectionRange(l, l); } catch (e) { /* ô số */ } }
  }
}

function setDraftUI(ma, n) {
  state.draft[ma] = String(n);
  const inp = $('#gCon .p-amt input'); if (inp) inp.value = n;
  syncSend(ma);
}
function syncSend(ma) {
  const n = Number(state.draft[ma]) || 0, b = $('#gCon [data-act=send]');
  if (!b) return;
  b.disabled = n < 1;
  $('span', b).textContent = n > 0 ? `Gửi ${fmt(n)} sao` : 'Nhập số sao để gửi';
}

// ==================================================================== thẻ 2: Bảng sáng
function renderBoard() {
  const page = $('#page-bang');
  if (!state.pub) { page.innerHTML = `<div class="p-board">${sk(56)}<div class="p-bgrid">${sk(320)}${sk(320)}</div></div>`; return; }
  const cats = state.pub.categories, full = state.pub.full, s = S();
  if (!cats.length) { page.innerHTML = `<div class="p-panel p-empty">${icon('trophy')}Chưa có hạng mục nào.</div>`; return; }
  const c = cats.find(x => x.ma === state.boardCat) || cats[0];
  const idx = cats.indexOf(c);
  const list = state.period === 'day' ? c.topNgay : c.topTuan;
  const top = list[0] && list[0].so != null ? list[0].so : 0;
  const hasNum = list.some(x => x.so != null);
  const meta = full && c.tong != null
    ? `<div class="p-gmeta"><div><span>Đã thắp</span><b class="p-num">${fmt(c.tong)}</b></div><div><span>Mục tiêu</span><b class="p-num">${fmt(c.mucTieu)}</b></div><div><span>Hôm nay</span><b class="p-num">+${fmt(c.homNay)}</b></div></div>`
    : '<p class="p-muted p-gnote">Mục tiêu được giữ kín, chỉ hiển thị phần trăm.</p>';
  const period = `<div class="p-toggle" role="group" aria-label="Khoảng thời gian">
      <button type="button" data-period="day" aria-pressed="${state.period === 'day'}">Hôm nay</button>
      <button type="button" data-period="week" aria-pressed="${state.period === 'week'}">Tuần này</button></div>`;
  page.innerHTML = `
    <div class="p-toolbar">
      <div class="p-seg" role="tablist" aria-label="Chọn hạng mục">${cats.map((x, i) => `<button type="button" role="tab" class="p-seg-btn" data-bcat="${esc(x.ma)}" aria-selected="${x.ma === c.ma}"><span class="p-code">${code(i)}</span>${esc(x.tenNgan)}</button>`).join('')}</div>
    </div>
    <div class="p-bgrid ${s.showTop ? '' : 'solo'}">
      <section class="p-panel p-gauge" aria-labelledby="bGT">
        <header class="p-ph"><h2 class="p-ph-t" id="bGT">${icon('sparkles')}Tiến độ hạng mục</h2><span class="p-code">${code(idx)}</span></header>
        <div class="p-gauge-in">
          <p class="p-gauge-name">${esc(c.ten)}</p>
          ${ring('br-' + c.ma, c.pct, c.vuot, c.vuot ? 'vượt mục tiêu' : 'mục tiêu', 'lg')}
          ${c.vuot ? `<p class="p-over-tag">${icon('flame')}Đã vượt mục tiêu</p>` : ''}
          ${meta}
          <p class="p-gfans">${icon('users')}<span><b class="p-num">${fmt(c.nguoiHomNay)}</b> fan đã góp sao cho hạng mục này hôm nay.</span></p>
        </div>
      </section>
      ${s.showTop ? `<section class="p-panel p-top10" aria-labelledby="bTT">
        <header class="p-ph"><h2 class="p-ph-t" id="bTT">${icon('trophy')}Top 10 fan</h2>${period}</header>
        ${list.length ? `<ol class="p-rank ${hasNum ? '' : 'nonum'}">${list.map(x => `<li class="${x.me ? 'me' : ''} ${x.hang <= 3 ? 'podium' : ''}">
            <span class="p-medal ${x.hang <= 3 ? 'r' + x.hang : ''}" aria-label="Hạng ${x.hang}">${x.hang}</span>
            <span class="p-rank-n"><span class="p-rank-name">${esc(x.ten)}</span>${x.me ? '<small>Bạn</small>' : ''}</span>
            ${x.so != null ? `<span class="p-rank-bar" aria-hidden="true"><i style="width:${top ? Math.max(4, x.so / top * 100) : 0}%"></i></span><span class="p-rank-v p-num">${fmt(x.so)}${icon('star')}</span>` : ''}</li>`).join('')}</ol>`
          : `<div class="p-empty">${icon('star')}Chưa có ai góp sao ${state.period === 'day' ? 'hôm nay' : 'tuần này'}. Bạn là người đầu tiên nhé!</div>`}
      </section>` : ''}
      <section class="p-panel p-overview" aria-labelledby="bOT">
        <header class="p-ph"><h2 class="p-ph-t" id="bOT">${icon('chart')}Toàn cảnh các hạng mục</h2><span class="p-ph-s">Bấm để xem chi tiết</span></header>
        <div class="p-ov-list">${cats.map((x, i) => `<button type="button" class="p-ov ${x.ma === c.ma ? 'on' : ''}" data-bcat="${esc(x.ma)}" aria-pressed="${x.ma === c.ma}">
          <span class="p-code">${code(i)}</span><span class="p-ov-n">${esc(x.tenNgan)}</span>${bullet('o-' + x.ma, x.pct, x.vuot)}<b class="p-num">${fmtPct(x.pct)}</b></button>`).join('')}</div>
      </section>
    </div>
    <p class="p-updated"><span class="p-led" aria-hidden="true"></span><span>Cập nhật lúc <b>${fmtTime(state.pub.updatedAt)}</b>, tự làm mới mỗi ${CFG.REFRESH_SECONDS || 60} giây</span>
      <button class="p-ibtn sm" data-act="refresh" type="button" aria-label="Làm mới ngay" title="Làm mới ngay">${icon('refresh')}</button></p>`;
}

// ==================================================================== thẻ 3: Của tôi
// Đếm quà đã nhận từ lịch sử: mỗi lần gửi mà tổng ngày của hạng mục đạt mốc thì nhận 1 ảnh quà của mức đó.
function giftsFromHistory(entries) {
  const s = S(), t1 = s.tier1Min || 6, q = s.fullQuota || 60;
  const dayKey = (ts) => new Date(ts).toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
  const run = new Map(), count = { 1: 0, 2: 0, 3: 0 };
  [...entries].sort((a, b) => a.at - b.at).forEach(e => {
    const k = dayKey(e.at) + '|' + e.ma, tot = (run.get(k) || 0) + e.amount;
    run.set(k, tot);
    const tier = tot < t1 ? 0 : tot < q ? 1 : tot === q ? 2 : 3;
    if (tier) count[tier]++;
  });
  return count;
}

function renderMine() {
  const page = $('#page-toi');
  if (!ctx.hasToken()) {
    page.innerHTML = `<section class="p-panel p-gate">
      <figure class="p-gate-img"><img src="${PHOTO}" alt="" width="1490" height="1500" decoding="async"></figure>
      <div class="p-gate-txt"><span class="p-eyebrow">Của tôi</span><h2>Đăng nhập để xem hành trình của bạn</h2>
        <p class="p-muted">Tổng số sao, chuỗi ngày góp liên tiếp, biểu đồ 14 ngày, quà đã nhận và lịch sử từng lần nhập.</p>
        <button class="btn primary lg" data-act="login" type="button">${GOOGLE_G}Đăng nhập bằng Google</button></div></section>`;
    return;
  }
  const h = state.history;
  if (!h) { page.innerHTML = `<div class="p-kpis">${sk(96, 4)}</div><div class="p-mgrid">${sk(260)}${sk(260)}</div>`; return; }
  const total = h.totals.reduce((x, t) => x + t.total, 0);
  const sum14 = h.daily.reduce((x, d) => x + d.amount, 0);
  const max = Math.max(1, ...h.daily.map(d => d.amount));
  const avg = sum14 / h.daily.length;
  const gifts = giftsFromHistory(h.entries);
  const giftN = gifts[1] + gifts[2] + gifts[3];
  const cats = state.pub?.categories || [];
  const q = S().fullQuota || 60;
  const tMax = Math.max(1, ...h.totals.map(t => t.total));
  page.innerHTML = `
    <div class="p-mine-h"><span class="avatar">${esc(initials(state.me?.name || state.me?.email || '?'))}</span><div><span class="p-eyebrow">Hành trình của</span><h2>${esc(state.me?.name || 'bạn')}</h2></div></div>
    <div class="p-kpis">
      ${kpi('star', 'Tổng sao', fmt(total), 'mọi hạng mục', 'accent')}
      ${kpi('flame', 'Ngày liên tiếp', fmt(h.streak), h.streak ? 'đang giữ chuỗi' : 'góp hôm nay để bắt đầu')}
      ${kpi('calendar', 'Ngày đã góp', fmt(h.activeDays), '')}
      ${kpi('gift', 'Quà đã nhận', fmt(giftN), 'ảnh quà tri ân')}
    </div>
    <div class="p-mgrid">
      <section class="p-panel p-chart-p" aria-labelledby="mCT">
        <header class="p-ph"><h2 class="p-ph-t" id="mCT">${icon('chart')}14 ngày gần nhất</h2><span class="p-ph-s">Tổng <b class="p-num">${fmt(sum14)}</b> sao · TB <b class="p-num">${fmt(Math.round(avg))}</b>/ngày</span></header>
        <div class="p-chart">
          <div class="p-chart-y" aria-hidden="true"><span>${fmt(max)}</span><span>${fmt(Math.round(max / 2))}</span><span>0</span></div>
          <div class="p-chart-plot">
            <div class="p-chart-grid" aria-hidden="true"><i></i><i></i><i></i></div>
            ${avg > 0 ? `<div class="p-avg" style="bottom:${avg / max * 100}%" aria-hidden="true"><span>TB</span></div>` : ''}
            <div class="p-cols">${h.daily.map((d, i) => { const last = i === h.daily.length - 1; return `<div class="p-col ${d.amount ? '' : 'zero'} ${last ? 'today' : ''}" tabindex="0" aria-label="${last ? 'Hôm nay' : dayLabel(d.day)}: ${fmt(d.amount)} sao">
              <span class="p-tip">${fmt(d.amount)} sao</span><i class="${firstTime('col-' + d.day) ? 'anim' : ''}" style="height:${Math.max(1.5, d.amount / max * 100)}%"></i></div>`; }).join('')}</div>
          </div>
          <div class="p-chart-x" aria-hidden="true">${h.daily.map((d, i) => `<span>${i === h.daily.length - 1 ? 'Nay' : dayLabel(d.day)}</span>`).join('')}</div>
        </div>
      </section>
      <section class="p-panel p-totals" aria-labelledby="mTT">
        <header class="p-ph"><h2 class="p-ph-t" id="mTT">${icon('list')}Theo hạng mục</h2><span class="p-ph-s">Tổng sao bạn đã góp</span></header>
        <ul class="p-hbars">${h.totals.map((t, i) => `<li><span class="p-hb-top"><span class="p-code">${code(i)}</span><span class="p-hb-n">${esc(t.tenNgan)}</span><b class="p-num">${fmt(t.total)}</b></span>
          <span class="p-hb"><i style="width:${t.total / tMax * 100}%"></i></span><small>${total ? fmtPct(t.total / total * 100) : '0%'} tổng sao của bạn</small></li>`).join('')}</ul>
      </section>
      <section class="p-panel p-gifts" aria-labelledby="mGT">
        <header class="p-ph"><h2 class="p-ph-t" id="mGT">${icon('gift')}Quà đã nhận</h2><span class="p-ph-s">Theo lịch sử góp sao</span></header>
        <ul class="p-tiers">${[1, 2, 3].map(t => `<li class="t${t} ${gifts[t] ? 'got' : ''}"><span class="p-tier-i">${icon(gifts[t] ? 'gift' : 'lock')}</span><span class="p-tier-n">${esc(TIER_NAME[t])}<small>${t === 1 ? `Góp từ ${fmt(S().tier1Min)} sao/ngày` : t === 2 ? `Đúng ${fmt(q)} sao/ngày` : `Trên ${fmt(q)} sao/ngày`}</small></span><b class="p-num">${fmt(gifts[t])}</b></li>`).join('')}</ul>
        ${cats.length ? `<p class="p-sub-h">Hôm nay</p><ul class="p-today">${cats.map(c => { const it = ctx.item(c.ma); const st = it.today > q ? 'Siêu sao' : it.today === q ? 'Đủ lượt' : it.today >= S().tier1Min ? 'Đã mở quà' : 'Chưa mở quà';
          return `<li><span>${esc(c.tenNgan)}</span><span class="p-pill ${it.today >= S().tier1Min ? 'ok' : ''}">${st}</span><b class="p-num">${fmt(it.today)}/${fmt(q)}</b></li>`; }).join('')}</ul>` : ''}
      </section>
      <section class="p-panel p-logp" aria-labelledby="mLT">
        <header class="p-ph"><h2 class="p-ph-t" id="mLT">${icon('calendar')}Lịch sử góp sao</h2><span class="p-ph-s">${fmt(h.entries.length)} lần nhập</span></header>
        ${h.entries.length ? `<ol class="p-log">${h.entries.slice(0, state.histLimit).map(e => `<li><span class="p-log-t">${fmtDateTime(e.at)}</span><span class="p-log-c">${esc(e.tenNgan)}${e.edited ? ' <span class="p-pill warn">đã sửa</span>' : ''}</span><b class="p-log-a p-num">+${fmt(e.amount)}</b></li>`).join('')}</ol>
          ${h.entries.length > state.histLimit ? '<button class="btn ghost block p-more" data-act="more" type="button">Xem thêm</button>' : ''}`
          : `<div class="p-empty">${icon('star')}Bạn chưa góp sao lần nào.<button class="btn primary sm" data-act="gop" type="button">Góp sao ngay</button></div>`}
      </section>
    </div>`;
}

// ==================================================================== sự kiện (gắn 1 lần cho cả khung)
async function onClick(e) {
  const t = e.target;
  const tab = t.closest('[data-tab]'); if (tab) { ctx.go(tab.dataset.tab); return; }
  const gc = t.closest('[data-gcat]');
  if (gc) {
    if (gc.dataset.gcat === gopCat) return;
    gopCat = gc.dataset.gcat; renderGop();
    if (matchMedia('(max-width: 1023px)').matches) $('#gCon').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    return;
  }
  const bc = t.closest('[data-bcat]'); if (bc) { ctx.setBoardCat(bc.dataset.bcat); return; }
  const p = t.closest('[data-period]'); if (p) { ctx.setPeriod(p.dataset.period); return; }
  const b = t.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, ma = gopCat;
  if (act === 'login') return ctx.login();
  if (act === 'board') return ctx.go('bang');
  if (act === 'gop') return ctx.go('gop');
  if (act === 'name') return ctx.openName();
  if (act === 'more') return ctx.moreHistory();
  if (act === 'refresh') { b.disabled = true; await ctx.refresh(); b.disabled = false; return; }
  if (act === 'copy') return ctx.copy(b.dataset.txt || '');
  if (act === 'toggle-vote') { const open = ctx.toggleVote(ma, b.getAttribute('aria-expanded') !== 'true'); b.setAttribute('aria-expanded', String(open)); $('#vote-' + ma).hidden = !open; return; }
  if (act === 'minus' || act === 'plus' || act === 'quick' || act === 'fill') {
    const cur = Number(state.draft[ma]) || 0;
    const n = act === 'minus' ? Math.max(0, cur - 1) : act === 'plus' ? cur + 1 : act === 'fill' ? Number(b.dataset.n) : cur + Number(b.dataset.n);
    setDraftUI(ma, n || ''); return;
  }
  if (act === 'send') return ctx.submit(ma, b);
  if (act === 'edit') return ctx.edit(ma);
  if (act === 'del') return ctx.del(ma);
}

boot(view);
