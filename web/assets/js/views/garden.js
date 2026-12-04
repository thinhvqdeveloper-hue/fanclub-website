// =====================================================================================
// PHONG CÁCH "GARDEN" (Tạp chí): trang fan dàn trang như một tờ báo / tạp chí in.
// Măng-sét (masthead) chữ có chân, trang nhất với ảnh dẫn, mỗi hạng mục là một "bài báo",
// bảng xếp hạng là bảng in, biểu đồ theo tinh thần dữ liệu tối giản (Tufte).
// Chỉ lo hiển thị. Dữ liệu và thao tác lấy từ ctx (xem core/fan.js).
// =====================================================================================
import { boot } from '../core/fan.js';

let ctx, state, S, logged, CFG, TABS, TIER_NAME;
let $, $$, esc, fmt, fmtPct, fmtTime, dayLabel, icon, GOOGLE_G, initials;
const TZ = 'Asia/Ho_Chi_Minh';
const PHOTO = 'assets/img/artist.webp';
const ROMAN = ['I', 'II'];

const view = {
  id: 'garden',
  fx: false, // giấy in không có hạt bay: tắt nền canvas
  mount(c, root) {
    ctx = c; state = c.state; S = c.S; logged = c.logged; CFG = c.CFG; TABS = c.TABS; TIER_NAME = c.TIER_NAME;
    ({ $, $$, esc, fmt, fmtPct, fmtTime, dayLabel, icon, GOOGLE_G, initials } = c.ui);
    const a = CFG.ARTIST || {};
    const demo = CFG.API_MODE !== 'http';
    root.innerHTML = `
<a class="g-skip" href="#main">Bỏ qua tới nội dung chính</a>
<div class="app g-app">
  <header class="g-head">
    <div class="g-util">
      <div class="g-util-in">
        ${demo ? `<span class="g-demo" title="Dữ liệu demo lưu trong trình duyệt của bạn">Bản demo</span>` : '<span></span>'}
        <div class="g-tools">
          <button class="g-ib" id="btnTheme" type="button" aria-label="Đổi giao diện" title="Đổi giao diện">${icon('palette')}</button>
          <button class="g-ib" id="btnMusic" type="button" aria-label="Bật/tắt nhạc" title="Bật/tắt nhạc" hidden></button>
          <button class="g-ib" id="btnHelp" type="button" aria-label="Hướng dẫn" title="Hướng dẫn">${icon('help')}</button>
          <div id="acct" class="g-acct-slot"></div>
        </div>
      </div>
    </div>
    <div class="g-mast">
      <p class="g-mast-kicker">${esc(a.fandom || '')}</p>
      <a class="g-mast-title" href="#gop" data-tab="gop" id="siteTitle">${esc(CFG.SITE_TITLE)}</a>
      <p class="g-dateline"><span id="gDate"></span><span class="g-dl-mid">Vì ${esc(a.name || '')}</span><span id="gUpd"></span></p>
    </div>
  </header>
  <nav class="g-nav" aria-label="Điều hướng chính"><div class="g-nav-in">
    ${TABS.map(t => `<button type="button" class="g-tab" data-tab="${t.id}">${t.label}</button>`).join('')}
  </div></nav>
  <main class="g-main" id="main" tabindex="-1">
    <section class="g-page" id="page-gop" aria-label="Góp sao"></section>
    <section class="g-page" id="page-bang" aria-label="Bảng sáng"></section>
    <section class="g-page" id="page-toi" aria-label="Của tôi"></section>
  </main>
  <footer class="g-foot"><div class="g-foot-in">
    <p class="g-foot-mark">${esc(CFG.SITE_TITLE)}</p>
    <p>© 2026 ${esc(a.fandom || '')}. Trang do fan lập ra, không phải trang chính thức của ban tổ chức giải thưởng.</p>
    ${demo ? '<p class="g-foot-demo">Bản demo: dữ liệu là giả lập và chỉ lưu trong trình duyệt của bạn.</p>' : ''}
  </div></footer>
</div>`;
    $$('[data-tab]', root).forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); ctx.go(b.dataset.tab); }));
    $('#btnTheme').onclick = ctx.openAppearance;
    $('#btnHelp').onclick = ctx.openGuide;
    $('#btnMusic').onclick = () => ctx.music.toggle();
    $('#gDate').textContent = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
    bindGop(); bindBoard(); bindMine();
  },
  render() {
    const tab = state.tab;
    $('#siteTitle').textContent = S().siteTitle || CFG.SITE_TITLE;
    $('#gUpd').textContent = state.pub ? 'Cập nhật ' + fmtTime(state.pub.updatedAt) : 'Đang tải số liệu…';
    $$('.g-tab').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $$('.g-page').forEach(p => p.classList.toggle('on', p.id === 'page-' + tab));
    const mb = $('#btnMusic');
    if (ctx.music.available) { mb.hidden = false; mb.innerHTML = icon(ctx.music.playing ? 'music' : 'musicOff'); mb.setAttribute('aria-pressed', String(ctx.music.playing)); }
    renderAccount();
    if (tab === 'gop') renderGop();
    if (tab === 'bang') renderBoard();
    if (tab === 'toi') renderMine();
  }
};

// ==================================================================== tiện ích hiển thị
function renderAccount() {
  const box = $('#acct');
  if (!ctx.hasToken()) {
    if (!$('#btnLogin', box)) {
      box.innerHTML = `<button class="g-btn g-btn-ink g-btn-sm" id="btnLogin" type="button">Đăng nhập</button>`;
      $('#btnLogin').onclick = ctx.login;
    }
    return;
  }
  if (!state.me) { box.innerHTML = '<span class="g-avatar" aria-label="Đang tải">…</span>'; return; }
  const nm = state.me.name || 'Chưa đặt tên';
  const sig = initials(state.me.name || state.me.email) + '|' + nm;
  if (box.dataset.sig === sig && $('#btnAcct', box)) return; // giữ nguyên nút (và aria-expanded) khi không đổi
  box.dataset.sig = sig;
  box.innerHTML = `<button class="g-acct" id="btnAcct" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Tài khoản: ${esc(nm)}">
    <span class="g-avatar" aria-hidden="true">${esc(initials(state.me.name || state.me.email))}</span><span class="g-acct-nm">${esc(nm)}</span>${icon('chevronDown')}</button>`;
  $('#btnAcct').onclick = (e) => ctx.openAccountMenu(e.currentTarget);
}

const pctHTML = (x) => { const p = fmtPct(x); return `${p.slice(0, -1)}<small>%</small>`; };

// thanh tiến độ mảnh kiểu "dữ liệu-mực": vạch nền + đoạn tô; vượt mục tiêu thì có vạch đánh dấu 100%
function progress(pct, label, big) {
  const v = Math.max(0, Number(pct) || 0), max = Math.max(100, v), w = v / max * 100;
  return `<div class="g-prog ${big ? 'g-prog-big' : ''} ${v > 100 ? 'is-over' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.min(100, v))}" aria-valuetext="${fmtPct(v)} mục tiêu" aria-label="${esc(label)}">
    <i style="width:${w}%"></i>${v > 100 ? `<span class="g-goal" style="left:${100 / max * 100}%"><em>Mục tiêu</em></span>` : ''}</div>`;
}

function skeleton(lines = 6) {
  const ws = [92, 70, 84, 55, 78, 64, 88, 48];
  return `<div class="g-skel" aria-busy="true" aria-label="Đang tải">${Array.from({ length: lines }, (_, i) => `<span style="width:${ws[i % ws.length]}%"></span>`).join('')}</div>`;
}

function keepFocus(page, fn) {
  const active = document.activeElement, focusId = active && page.contains(active) ? active.id : null;
  fn();
  if (focusId && $('#' + focusId)) {
    const el = $('#' + focusId); el.focus({ preventScroll: true });
    if (el.setSelectionRange) { const l = el.value.length; try { el.setSelectionRange(l, l); } catch (e) { /* ô số */ } }
  }
}

// ==================================================================== 1. GÓP SAO (trang nhất)
function leadHTML() {
  const a = CFG.ARTIST || {}, ann = S().announcement, cats = state.pub?.categories || [];
  const name = `<em>${esc(a.name || '')}</em>`;
  const greet = logged() && state.me.name ? `Chào ${esc(state.me.name)}, cùng thắp sáng cho ${name}` : `Cùng thắp sáng cho ${name}`;
  const fact = (v, l) => `<div><dt>${l}</dt><dd>${v}</dd></div>`;
  const facts = [fact(fmt(ctx.fansToday()), 'Fan đã góp sao hôm nay')];
  if (logged()) {
    const todayAll = cats.reduce((s, c) => s + ctx.item(c.ma).today, 0);
    const done = cats.filter(c => ctx.remainToQuota(c.ma) === 0).length;
    facts.push(fact(fmt(todayAll), 'Sao bạn góp hôm nay'), fact(`${done}<small>/${cats.length}</small>`, 'Hạng mục bạn đủ lượt'));
    if (state.me.streak) facts.push(fact(fmt(state.me.streak), 'Ngày liên tiếp của bạn'));
  }
  const cta = !ctx.hasToken() ? `<div class="g-cta">
      <button class="g-btn g-btn-solid g-btn-lg" data-act="login" type="button">${GOOGLE_G}Đăng nhập bằng Google để góp sao</button>
      <button class="g-btn g-btn-lg" data-act="board" type="button">Xem bảng sáng</button></div>` : '';
  return `<article class="g-lead">
    <div class="g-lead-text">
      <p class="g-kicker">Trang nhất</p>
      <h1 class="g-h1">${greet}</h1>
      ${ann ? `<p class="g-dek">${esc(ann)}</p>` : ''}
      <dl class="g-facts">${facts.join('')}</dl>
      ${cta}
    </div>
    <figure class="g-photo">
      <div class="g-photo-frame"><img src="${PHOTO}" alt="${esc(a.name || 'Nghệ sĩ')} đứng quay lưng trước Nhà thờ Núi Nha Trang" width="1490" height="1500" decoding="async"></div>
      <figcaption>${esc(a.name || '')} trước Nhà thờ Núi, Nha Trang.</figcaption>
    </figure>
  </article>`;
}

function clipRow(label, val) {
  if (!val) return '';
  return `<div class="g-clip"><dt>${esc(label)}</dt><dd><span class="g-clip-val">${esc(val)}</span>
    <button type="button" class="g-btn g-btn-sm g-copy" data-act="copy" data-txt="${esc(val)}" aria-label="Sao chép ${esc(label)}">${icon('copy')}Chép</button></dd></div>`;
}

function quotaHTML(it) {
  const s = S(), q = s.fullQuota || 60, t1 = s.tier1Min || 6, today = it.today;
  const w = Math.min(100, today / q * 100), over = today - q;
  return `<div class="g-quota">
    <div class="g-quota-top"><span>Lượt hôm nay</span><b>${fmt(today)} / ${fmt(q)}${over > 0 ? ` <em>vượt ${fmt(over)}</em>` : ''}</b></div>
    <div class="g-ruler ${over >= 0 ? 'is-full' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${q}" aria-valuenow="${Math.min(today, q)}" aria-label="Lượt hôm nay của bạn">
      <i style="width:${w}%"></i>
      <span class="g-tick" style="left:${t1 / q * 100}%"></span><span class="g-tick" style="left:100%"></span>
    </div>
    <div class="g-ruler-lbl"><span style="left:${t1 / q * 100}%">Quà tri ân · ${fmt(t1)}</span><span class="end">Đủ lượt · ${fmt(q)}</span></div>
  </div>`;
}

function storyHTML(c, i) {
  const s = S(), ma = c.ma, it = ctx.item(ma), v = c.vote || {}, open = ctx.isVoteOpen(ma), pub = state.pub;
  const draft = state.draft[ma] ?? '', n = Number(draft) || 0;
  const meta = pub.full
    ? `<b>${fmt(c.tong)}</b> / ${fmt(c.mucTieu)} sao · hôm nay +${fmt(c.homNay)} · ${fmt(c.nguoiHomNay)} fan`
    : `${fmt(c.nguoiHomNay)} fan đã góp hôm nay`;

  let form;
  if (!ctx.hasToken()) {
    form = `<div class="g-guest"><p>Đăng nhập để ghi lại số sao bạn đã góp, theo dõi lượt mỗi ngày và nhận quà tri ân.</p>
      <button class="g-btn g-btn-solid" data-act="login" type="button">${GOOGLE_G}Đăng nhập bằng Google</button></div>`;
  } else if (!state.me) {
    form = skeleton(5);
  } else {
    const remain = ctx.remainToQuota(ma), hint = ctx.giftHint(ma), last = it.last;
    form = `<div class="g-form">
      <div class="g-entry">
        <label class="g-label" for="amt-${esc(ma)}">Số lượt bạn vừa vote <span>(1 vote = 1 sao)</span></label>
        <div class="g-amount">
          <button type="button" class="g-step-btn" data-act="minus" aria-label="Bớt 1">${icon('minus')}</button>
          <input id="amt-${esc(ma)}" type="number" inputmode="numeric" min="1" step="1" max="${s.maxPerEntry || ''}" placeholder="0" value="${esc(draft)}" autocomplete="off">
          <button type="button" class="g-step-btn" data-act="plus" aria-label="Thêm 1">${icon('plus')}</button>
        </div>
        <div class="g-quick" role="group" aria-label="Cộng nhanh">
          ${[1, 5, 10, 20].map(k => `<button type="button" class="g-chip" data-act="quick" data-n="${k}">+${k}</button>`).join('')}
          ${remain > 0 ? `<button type="button" class="g-chip g-chip-fill" data-act="fill" data-n="${remain}">Đủ lượt hôm nay (${fmt(remain)})</button>` : ''}
        </div>
        <button class="g-btn g-btn-solid g-btn-lg g-send" data-act="send" type="button" ${n > 0 ? '' : 'disabled'}>${icon('star')}<span>${n > 0 ? `Gửi ${fmt(n)} sao` : 'Nhập số sao để gửi'}</span></button>
      </div>
      <div class="g-ledger">
        <div class="g-figs"><div><b>${fmt(it.today)}</b><span>Sao hôm nay của bạn</span></div><div><b>${fmt(it.total)}</b><span>Tổng sao bạn đã góp</span></div></div>
        ${quotaHTML(it)}
        ${hint ? `<p class="g-gift">${icon('gift')}<span>${hint}</span></p>` : ''}
        ${last ? `<div class="g-last"><p><span class="g-last-k">Lần nhập gần nhất</span> <b>${fmt(last.amount)} sao</b> lúc ${fmtTime(last.at)}${last.edited ? ' (đã sửa)' : ''}${!last.canDelete ? '. Đã qua ngày nên không sửa được.' : it.editedToday ? '. Hôm nay đã dùng lượt sửa.' : ''}</p>
          ${last.canEdit || last.canDelete ? `<div class="g-last-act">${last.canEdit ? `<button type="button" class="g-btn g-btn-sm" data-act="edit">${icon('edit')}Sửa</button>` : ''}
          ${last.canDelete ? `<button type="button" class="g-btn g-btn-sm g-btn-danger" data-act="del">${icon('trash')}Xóa</button>` : ''}</div>` : ''}</div>` : ''}
      </div>
    </div>`;
  }

  return `<article class="g-story" data-ma="${esc(ma)}" id="story-${esc(ma)}">
    <header class="g-story-head">
      <p class="g-kicker"><span class="g-num">${String(i + 1).padStart(2, '0')}</span>${esc(c.tenNgan)}</p>
      <h3 class="g-h3">${esc(c.ten)}</h3>
      <div class="g-fandom">
        <span class="g-fandom-k">Cả fandom</span>
        ${progress(c.pct, 'Tiến độ cả fandom, ' + c.tenNgan)}
        <b class="g-fandom-v">${fmtPct(c.pct)}</b>
      </div>
      <p class="g-fandom-meta">${meta}${c.vuot ? ' · <em>đã vượt mục tiêu</em>' : ''}</p>
    </header>
    <section class="g-part g-part-vote">
      <h4 class="g-h4"><button type="button" class="g-disclose" data-act="toggle-vote" aria-expanded="${open}" aria-controls="vote-${esc(ma)}">
        <span class="g-roman">${ROMAN[0]}.</span><span class="g-disc-t">Bình chọn trên trang chính thức</span><span class="g-pm" aria-hidden="true"></span></button></h4>
      <div class="g-vote" id="vote-${esc(ma)}" ${open ? '' : 'hidden'}>
        <ol class="g-steps">${(s.voteSteps || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
        <div class="g-vote-r">
          <dl class="g-clips">${clipRow('Hạng mục đề cử', v.hangMuc)}${clipRow('Tên nghệ sĩ / tác phẩm', v.ten)}${clipRow('Với (ca khúc / MV / chương trình)', v.voi)}</dl>
          ${s.voteUrl ? `<a class="g-btn g-btn-ink g-open" href="${esc(s.voteUrl)}" target="_blank" rel="noopener">Mở trang bình chọn${icon('external')}</a>` : ''}
        </div>
      </div>
    </section>
    <section class="g-part">
      <h4 class="g-h4 g-h4-static"><span class="g-roman">${ROMAN[1]}.</span>Ghi lại số sao vừa góp</h4>
      ${form}
    </section>
  </article>`;
}

function sideHTML() {
  const cats = state.pub.categories;
  return `<aside class="g-side" aria-label="Toàn cảnh fandom">
    <h2 class="g-side-h">Toàn cảnh fandom</h2>
    <p class="g-side-dek">Tiến độ so với mục tiêu của từng hạng mục.</p>
    <ul class="g-index">${cats.map((c, i) => `<li><button type="button" data-act="jump" data-ma="${esc(c.ma)}">
      <span class="g-index-n">${String(i + 1).padStart(2, '0')}</span><span class="g-index-t">${esc(c.tenNgan)}</span><b>${fmtPct(c.pct)}</b>
      ${progress(c.pct, 'Tiến độ ' + c.tenNgan)}</button></li>`).join('')}</ul>
    <p class="g-side-note"><b>${fmt(ctx.fansToday())}</b> fan đã góp sao hôm nay.</p>
    <button class="g-btn g-btn-block" data-act="board" type="button">Xem bảng sáng và Top fan${icon('arrowLeft', 'g-flip')}</button>
  </aside>`;
}

function renderGop() {
  const page = $('#page-gop');
  if (!state.pub) { page.innerHTML = `<div class="g-wrap">${skeleton(8)}</div>`; return; }
  const cats = state.pub.categories;
  const notice = logged() && !state.me.hasName ? `<div class="g-notice" role="note"><p><b>Bạn chưa có bút danh.</b> Đặt một tên hiển thị để góp sao; tên này hiện trên bảng xếp hạng.</p>
    <button class="g-btn g-btn-solid" data-act="name" type="button">Đặt tên ngay</button></div>` : '';
  keepFocus(page, () => {
    page.innerHTML = `<div class="g-wrap">
      ${leadHTML()}
      ${notice}
      <div class="g-cols">
        <div class="g-stories">
          <h2 class="g-sec"><span>Góp sao theo hạng mục</span></h2>
          ${cats.length ? cats.map(storyHTML).join('') : `<p class="g-empty">Chưa có hạng mục nào đang mở.</p>`}
        </div>
        ${cats.length ? sideHTML() : ''}
      </div>
    </div>`;
  });
}

function bindGop() {
  const page = $('#page-gop');
  page.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, card = b.closest('.g-story'), ma = card ? card.dataset.ma : b.dataset.ma;
    if (act === 'login') return ctx.login();
    if (act === 'board') return ctx.go('bang');
    if (act === 'name') return ctx.openName();
    if (act === 'copy') return ctx.copy(b.dataset.txt || '');
    if (act === 'jump') { const el = $('#story-' + ma); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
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
    if (!e.target.matches('.g-amount input')) return;
    const card = e.target.closest('.g-story');
    ctx.setDraft(card.dataset.ma, e.target.value);
    syncSend(card, card.dataset.ma);
  });
  page.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('.g-amount input')) { const card = e.target.closest('.g-story'); ctx.submit(card.dataset.ma, $('[data-act=send]', card)); }
  });
}
function setDraft(card, ma, n) { ctx.setDraft(ma, n); const inp = $('.g-amount input', card); if (inp) inp.value = state.draft[ma]; syncSend(card, ma); }
function syncSend(card, ma) {
  const n = Number(state.draft[ma]) || 0, b = $('[data-act=send]', card);
  if (!b) return;
  b.disabled = n < 1;
  $('span', b).textContent = n > 0 ? `Gửi ${fmt(n)} sao` : 'Nhập số sao để gửi';
}

// ==================================================================== 2. BẢNG SÁNG (bảng xếp hạng in)
function renderBoard() {
  const page = $('#page-bang');
  if (!state.pub) { page.innerHTML = `<div class="g-wrap">${skeleton(8)}</div>`; return; }
  const cats = state.pub.categories, full = state.pub.full, s = S();
  const head = `<header class="g-page-head"><p class="g-kicker">Bảng sáng</p><h1 class="g-h1 g-h1-page">Cả fandom đang thắp sáng</h1>
    <p class="g-dek">Tiến độ của từng hạng mục so với mục tiêu, cùng Top 10 fan góp nhiều sao nhất.</p></header>`;
  if (!cats.length) { page.innerHTML = `<div class="g-wrap">${head}<p class="g-empty">Chưa có hạng mục nào.</p></div>`; return; }
  const c = cats.find(x => x.ma === state.boardCat) || cats[0];
  const list = (state.period === 'day' ? c.topNgay : c.topTuan) || [];
  const meta = full
    ? `<p class="g-board-meta"><span>Đã thắp <b>${fmt(c.tong)}</b> / ${fmt(c.mucTieu)} sao</span><span>Hôm nay <b>+${fmt(c.homNay)}</b></span></p>`
    : '<p class="g-board-meta"><span>Mục tiêu được giữ kín, chỉ hiển thị phần trăm.</span></p>';
  const hasVal = list.some(x => x.so != null);
  page.innerHTML = `<div class="g-wrap">${head}
    <div class="g-multiples" role="tablist" aria-label="Chọn hạng mục">${cats.map((x, i) => `<button type="button" role="tab" class="g-mult" data-cat="${esc(x.ma)}" aria-selected="${x.ma === c.ma}">
      <span class="g-mult-k"><span class="g-num">${String(i + 1).padStart(2, '0')}</span>${esc(x.tenNgan)}</span><b>${fmtPct(x.pct)}</b>${progress(x.pct, 'Tiến độ ' + x.tenNgan)}</button>`).join('')}</div>
    <div class="g-board">
      <section class="g-board-fig" aria-label="Tiến độ ${esc(c.tenNgan)}">
        <p class="g-kicker">${esc(c.ten)}</p>
        <p class="g-bignum">${pctHTML(c.pct)}</p>
        <p class="g-bignum-cap">${c.vuot ? '<b>Đã vượt mục tiêu</b>' : 'của mục tiêu'}</p>
        ${progress(c.pct, 'Tiến độ cả fandom, ' + c.tenNgan, true)}
        ${meta}
        <p class="g-board-fans"><b>${fmt(c.nguoiHomNay)}</b> fan đã góp sao cho hạng mục này hôm nay.</p>
      </section>
      ${s.showTop ? `<section class="g-board-rank" aria-label="Top fan">
        <div class="g-rank-head"><h2 class="g-h2">Top fan</h2>
          <div class="g-toggle" role="group" aria-label="Khoảng thời gian">
            <button type="button" data-period="day" aria-pressed="${state.period === 'day'}">Hôm nay</button>
            <button type="button" data-period="week" aria-pressed="${state.period === 'week'}">Tuần này</button></div></div>
        ${list.length ? `<ol class="g-rank">${list.map(x => `<li class="${x.me ? 'is-me' : ''} ${x.hang <= 3 ? 'is-top r' + x.hang : ''}">
            <span class="g-rk">${x.hang}</span><span class="g-rk-name">${esc(x.ten)}${x.me ? '<small>Bạn</small>' : ''}</span>
            ${hasVal ? `<span class="g-rk-lead" aria-hidden="true"></span><span class="g-rk-val">${x.so != null ? fmt(x.so) : ''}</span>` : ''}</li>`).join('')}</ol>
          ${hasVal ? '<p class="g-rank-unit">Đơn vị: sao</p>' : ''}`
          : `<p class="g-empty">Chưa có ai góp sao ${state.period === 'day' ? 'hôm nay' : 'tuần này'}. Bạn là người đầu tiên nhé!</p>`}
      </section>` : ''}
    </div>
    <p class="g-updated">Cập nhật lúc ${fmtTime(state.pub.updatedAt)}, tự làm mới mỗi ${CFG.REFRESH_SECONDS || 60} giây.
      <button class="g-btn g-btn-sm" data-act="refresh" type="button">${icon('refresh')}Làm mới</button></p>
  </div>`;
}
function bindBoard() {
  $('#page-bang').addEventListener('click', async (e) => {
    const cat = e.target.closest('[data-cat]'); if (cat) { ctx.setBoardCat(cat.dataset.cat); $('#page-bang [data-cat][aria-selected="true"]')?.focus({ preventScroll: true }); return; }
    const p = e.target.closest('[data-period]'); if (p) { ctx.setPeriod(p.dataset.period); $(`#page-bang [data-period="${p.dataset.period}"]`)?.focus({ preventScroll: true }); return; }
    const r = e.target.closest('[data-act=refresh]'); if (r) { r.disabled = true; await ctx.refresh(); }
  });
  // phím mũi tên chuyển hạng mục trong nhóm tab
  $('#page-bang').addEventListener('keydown', (e) => {
    const t = e.target.closest('[role=tab]'); if (!t || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const tabs = $$('#page-bang [role=tab]'), i = tabs.indexOf(t), j = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    e.preventDefault(); ctx.setBoardCat(tabs[j].dataset.cat); $$('#page-bang [role=tab]')[j]?.focus();
  });
}

// ==================================================================== 3. CỦA TÔI (hồ sơ)
const dayKey = (ts) => new Date(ts).toLocaleDateString('sv-SE', { timeZone: TZ });
// Ước tính số lần mở quà theo lịch sử: mỗi lần gửi làm tổng trong ngày (của hạng mục đó) đạt mốc thì được 1 ảnh quà.
function giftCounts(h) {
  const s = S(), t1 = s.tier1Min || 6, q = s.fullQuota || 60, run = {}, out = { 1: 0, 2: 0, 3: 0 };
  [...h.entries].sort((a, b) => a.at - b.at).forEach(e => {
    const k = dayKey(e.at) + '|' + e.ma, v = (run[k] || 0) + e.amount; run[k] = v;
    const tier = v < t1 ? 0 : v < q ? 1 : v === q ? 2 : 3;
    if (tier) out[tier]++;
  });
  return out;
}

function renderMine() {
  const page = $('#page-toi');
  if (!ctx.hasToken()) {
    page.innerHTML = `<div class="g-wrap"><div class="g-sub">
      <p class="g-kicker">Của tôi</p><h1 class="g-h1 g-h1-page">Hồ sơ góp sao của riêng bạn</h1>
      <p class="g-dek">Đăng nhập để xem tổng số sao, chuỗi ngày góp liên tiếp, lịch sử từng lần nhập và quà tri ân bạn đã mở.</p>
      <button class="g-btn g-btn-solid g-btn-lg" data-act="login" type="button">${GOOGLE_G}Đăng nhập bằng Google</button></div></div>`;
    return;
  }
  const h = state.history;
  if (!h) { page.innerHTML = `<div class="g-wrap">${skeleton(8)}</div>`; return; }
  const total = h.totals.reduce((s, x) => s + x.total, 0);
  const max = Math.max(1, ...h.daily.map(d => d.amount));
  const peak = h.daily.reduce((m, d) => d.amount > m.amount ? d : m, h.daily[0] || { amount: 0, day: '' });
  const todayAmt = h.daily.length ? h.daily[h.daily.length - 1].amount : 0;
  const avg = h.daily.length ? Math.round(h.daily.reduce((s, d) => s + d.amount, 0) / h.daily.length) : 0;
  const gifts = giftCounts(h), giftTotal = gifts[1] + gifts[2] + gifts[3];
  const nm = state.me?.name;

  page.innerHTML = `<div class="g-wrap">
    <header class="g-page-head"><p class="g-kicker">Của tôi</p><h1 class="g-h1 g-h1-page">Hồ sơ của ${nm ? `<em>${esc(nm)}</em>` : 'bạn'}</h1>
      <p class="g-dek">Mọi lần bạn góp sao, theo ngày và theo hạng mục.</p></header>
    <div class="g-figrow">
      <div><b>${fmt(total)}</b><span>Tổng sao đã góp</span></div>
      <div><b>${fmt(h.streak)}</b><span>Ngày liên tiếp</span></div>
      <div><b>${fmt(h.activeDays)}</b><span>Ngày đã góp</span></div>
    </div>
    <div class="g-cols">
      <div class="g-stories">
        <section class="g-block">
          <h2 class="g-h2">14 ngày gần nhất</h2>
          <p class="g-block-dek">Tổng số sao bạn góp mỗi ngày, mọi hạng mục.</p>
          <figure class="g-chart">
            <div class="g-days" role="list">${h.daily.map((d, i) => { const last = i === h.daily.length - 1; return `<div class="g-day ${d.amount ? '' : 'is-zero'} ${last ? 'is-today' : ''} ${d.day === peak.day && peak.amount ? 'is-peak' : ''}" role="listitem" aria-label="${last ? 'Hôm nay' : dayLabel(d.day)}: ${fmt(d.amount)} sao">
              <span class="g-day-v" aria-hidden="true">${d.amount ? fmt(d.amount) : ''}</span><i style="height:${d.amount ? Math.max(2, d.amount / max * 100) : 0}%"></i><span class="g-day-d" aria-hidden="true">${last ? 'Nay' : dayLabel(d.day)}</span></div>`; }).join('')}</div>
            <figcaption>${peak.amount ? `Cao nhất <b>${fmt(peak.amount)}</b> sao ngày ${dayLabel(peak.day)}. ` : ''}Trung bình <b>${fmt(avg)}</b> sao mỗi ngày. Hôm nay <b>${fmt(todayAmt)}</b> sao.</figcaption>
          </figure>
        </section>
        <section class="g-block">
          <h2 class="g-h2">Sổ góp sao</h2>
          ${h.entries.length ? `<table class="g-table">
            <thead><tr><th scope="col">Thời gian</th><th scope="col">Hạng mục</th><th scope="col" class="num">Sao</th></tr></thead>
            <tbody>${h.entries.slice(0, state.histLimit).map(e => `<tr><td class="when">${dayLabel(dayKey(e.at))} · ${fmtTime(e.at)}</td><td>${esc(e.tenNgan)}${e.edited ? ' <em class="g-edited">đã sửa</em>' : ''}</td><td class="num">+${fmt(e.amount)}</td></tr>`).join('')}</tbody></table>
            ${h.entries.length > state.histLimit ? '<button class="g-btn g-btn-block g-more" data-act="more" type="button">Xem thêm</button>' : ''}`
          : `<div class="g-empty"><p>Bạn chưa góp sao lần nào.</p><button class="g-btn g-btn-solid" data-act="gop" type="button">Góp sao ngay</button></div>`}
        </section>
      </div>
      <aside class="g-side">
        <h2 class="g-side-h">Theo hạng mục</h2>
        <p class="g-side-dek">Tổng số sao bạn đã góp cho từng hạng mục.</p>
        <ul class="g-share">${h.totals.map(x => `<li><span>${esc(x.tenNgan)}</span><b>${fmt(x.total)}</b><i style="width:${total ? x.total / total * 100 : 0}%"></i></li>`).join('')}</ul>
        <h2 class="g-side-h g-side-h2">Quà tri ân đã mở</h2>
        ${giftTotal ? `<ul class="g-gifts">${[1, 2, 3].map(t => `<li><span>${esc(TIER_NAME[t])}</span><b>${fmt(gifts[t])}</b></li>`).join('')}</ul>
          <p class="g-side-note">Tính theo các lần nhập còn trong lịch sử. Ảnh quà hiện ngay khi bạn gửi sao, nhớ bấm “Tải ảnh” để lưu.</p>`
          : `<p class="g-side-note">Chưa mở quà nào. Góp từ ${fmt(S().tier1Min || 6)} sao trong ngày cho một hạng mục để nhận ảnh quà đầu tiên.</p>`}
      </aside>
    </div>
  </div>`;
}
function bindMine() {
  $('#page-toi').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'login') ctx.login();
    if (b.dataset.act === 'gop') ctx.go('gop');
    if (b.dataset.act === 'more') ctx.moreHistory();
  });
}

boot(view);
