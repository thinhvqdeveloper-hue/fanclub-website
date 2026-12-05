// Trang quản trị: Tổng quan / Thành viên / Cài đặt (hạng mục, hạn mức, giãn cách, thông báo, màu)
import { api, onAuthExpired } from './core/api.js';
import { signIn, signOut, currentClaims, demoLoginFromUrl } from './core/auth.js';
import { $, $$, esc, fmt, fmtDateTime, dayLabel, icon, LOGO, GOOGLE_G, toast, modal, confirmDialog, busy, initials } from './core/ui.js';
import * as theme from './core/theme.js';

const CFG = window.APP_CONFIG || {};
const SECTIONS = [
  { id: 'tong-quan', label: 'Tổng quan', icon: 'chart' },
  { id: 'thanh-vien', label: 'Thành viên', icon: 'users' },
  { id: 'cai-dat', label: 'Cài đặt', icon: 'settings' }
];
const ST = { pending: ['Chờ duyệt', 'warn'], approved: ['Đã duyệt', 'ok'], locked: ['Bị khóa', 'bad'] };
const state = { sec: 'tong-quan', pending: 0, uf: { q: '', status: 'all' }, users: null };
const root = () => $('#root');
const sec = () => $('#sec');
const fail = (r) => { toast(r.message || 'Có lỗi xảy ra.', 'error'); if (r.error === 'AUTH' || r.error === 'FORBIDDEN') boot(); };
const head = (title, sub, right = '') => `<div class="a-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="toolbar" style="margin:0">${right}</div></div>`;

// ==================================================================== khung + cổng đăng nhập
function chrome(me) {
  $('#logoSlot').innerHTML = LOGO;
  $('#btnTheme').innerHTML = icon('palette'); $('#btnTheme').onclick = theme.openThemePicker;
  $('#btnSite').innerHTML = icon('arrowLeft') + '<span>Về trang fan</span>'; $('#btnSite').setAttribute('aria-label', 'Về trang fan');
  const box = $('#acct');
  if (!me) { box.innerHTML = ''; return; }
  box.innerHTML = `<button class="acct-btn" id="btnOut" type="button" title="Đăng xuất"><span class="avatar sm">${esc(initials(me.zalo || me.email))}</span><span class="nm">${esc(me.zalo || me.email)}</span>${icon('logout')}</button>`;
  $('#btnOut').onclick = async () => { if (await confirmDialog({ title: 'Đăng xuất?', message: 'Bạn sẽ thoát khỏi trang quản trị.', okText: 'Đăng xuất' })) { signOut(); location.reload(); } };
}

function gate(kind, email) {
  const msg = kind === 'login'
    ? { t: 'Đăng nhập quản trị', d: 'Chỉ tài khoản được cấp quyền admin mới vào được trang này.', b: `<button class="btn primary lg" id="gLogin" type="button">${GOOGLE_G}Đăng nhập bằng Google</button>` }
    : { t: 'Bạn không có quyền quản trị', d: `Tài khoản <b>${esc(email)}</b> không phải admin. Hãy đăng nhập bằng tài khoản khác.`, b: `<button class="btn primary" id="gSwitch" type="button">Đổi tài khoản</button> <a class="btn ghost" href="index.html">Về trang fan</a>` };
  root().innerHTML = `<div class="card gate">${icon('shield')}<h1 class="card-title" style="font-size:1.3rem">${msg.t}</h1><p class="muted">${msg.d}</p><div class="actions center">${msg.b}</div>
    ${CFG.API_MODE !== 'http' ? '<p class="muted" style="font-size:.82rem;margin-top:16px">Bản demo: chọn tài khoản "Ban Quản Trị" trong bộ chọn tài khoản.</p>' : ''}</div>`;
  const login = () => signIn(() => boot());
  $('#gLogin') && ($('#gLogin').onclick = login);
  $('#gSwitch') && ($('#gSwitch').onclick = () => { signOut(); login(); });
}

function layout() {
  root().innerHTML = `<div class="admin-layout"><nav class="side" aria-label="Mục quản trị">${SECTIONS.map(s => `<button type="button" class="side-btn" data-sec="${s.id}">${icon(s.icon)}<span>${s.label}</span>${s.id === 'thanh-vien' && state.pending ? `<span class="badge" title="Đang chờ duyệt">${state.pending}</span>` : ''}</button>`).join('')}</nav><main id="sec" tabindex="-1"></main></div>`;
  $$('[data-sec]').forEach(b => b.onclick = () => go(b.dataset.sec));
}

function go(id, push = true) {
  if (!SECTIONS.some(s => s.id === id)) id = 'tong-quan';
  state.sec = id;
  $$('[data-sec]').forEach(b => b.dataset.sec === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (push) history.replaceState(null, '', '#' + id);
  sec().innerHTML = '<p class="muted">Đang tải…</p>';
  ({ 'tong-quan': overview, 'thanh-vien': members, 'cai-dat': settings })[id]();
}

// ==================================================================== tổng quan
async function overview() {
  const r = await api('adminOverview'); if (!r.ok) return fail(r);
  state.pending = r.users.pending; refreshBadge();
  const t = r.today, max = Math.max(1, ...r.days.map(d => d.ok + d.err));
  sec().innerHTML = head('Tổng quan', 'Số liệu hôm nay và 14 ngày gần nhất.', `<button class="btn ghost sm" id="reload" type="button">${icon('refresh')}Làm mới</button>`) + `
    <div class="kpis">
      <div class="kpi"><span>${icon('users')}Fan bình chọn hôm nay</span><b>${fmt(t.users)}</b></div>
      <div class="kpi"><span>${icon('package')}Phiên hôm nay</span><b>${fmt(t.sessions)}</b></div>
      <div class="kpi"><span>${icon('checkCircle')}Lượt thành công</span><b>${fmt(t.ok)}</b></div>
      <div class="kpi"><span>${icon('clipboard')}Đã báo cáo</span><b>${t.reportedPct}%</b></div>
    </div>
    <div class="a-grid two">
      <section class="card">
        <h2 class="card-title">Lượt bình chọn 14 ngày</h2>
        <div class="legend"><span><i class="c-okbg"></i>Thành công</span><span><i class="c-errbg"></i>Lỗi</span></div>
        <div class="dbars">${r.days.map(d => `<div class="dbar" tabindex="0"><span class="tip">${dayLabel(d.day)}: ${fmt(d.ok)} thành công, ${fmt(d.err)} lỗi, ${fmt(d.users)} fan</span>
          <div class="col" style="height:${((d.ok + d.err) / max) * 100}%"><i class="c-okbg" style="flex:${d.ok}"></i><i class="c-errbg" style="flex:${d.err}"></i></div><small>${dayLabel(d.day)}</small></div>`).join('')}</div>
      </section>
      <div class="stack">
        <section class="card">
          <h2 class="card-title">Thành viên</h2>
          <div class="prog-row"><div class="prog-top"><span>Đã duyệt</span><b>${fmt(r.users.approved)}</b></div></div>
          <div class="prog-row"><div class="prog-top"><span>Chờ duyệt</span><b>${fmt(r.users.pending)}</b></div></div>
          <div class="prog-row"><div class="prog-top"><span>Bị khóa</span><b>${fmt(r.users.locked)}</b></div></div>
          ${r.users.pending ? `<button class="btn primary sm block" type="button" id="toPending" style="margin-top:12px">${icon('userPlus')}Duyệt ${r.users.pending} người đang chờ</button>` : ''}
        </section>
        <section class="card">
          <h2 class="card-title">Hạng mục hôm nay</h2>
          ${r.cats.map(c => `<div class="prog-row"><div class="prog-top"><span>${esc(c.name)}${c.active ? '' : ' <span class="pill">Đang tắt</span>'}</span><b>${fmt(c.ok)}</b></div>
            <small class="muted">${fmt(c.err)} lỗi · ${fmt(c.pending)} chưa báo cáo</small></div>`).join('')}
        </section>
        <section class="card">
          <h2 class="card-title">Top hôm nay</h2>
          ${r.top.length ? `<ol class="rank-list">${r.top.map(x => `<li><span class="rank r${x.rank}">${x.rank}</span><span class="rank-name">${esc(x.zalo)}</span><span class="rank-ok">${icon('checkCircle')}${fmt(x.ok)}</span></li>`).join('')}</ol>` : '<p class="muted">Chưa có ai.</p>'}
        </section>
      </div>
    </div>`;
  $('#reload').onclick = () => overview();
  $('#toPending') && ($('#toPending').onclick = () => { state.uf.status = 'pending'; go('thanh-vien'); });
}

// ==================================================================== thành viên
async function members() {
  const r = await api('adminUsers'); if (!r.ok) return fail(r);
  state.users = r.users; state.pending = r.users.filter(u => u.status === 'pending').length; refreshBadge();
  sec().innerHTML = head('Thành viên', 'Duyệt người mới đăng ký, khóa hoặc mở khóa, sửa tên Zalo.') + `
    <section class="card">
      <div class="toolbar">
        <input class="input" id="uq" type="search" placeholder="Tìm tên Zalo hoặc Gmail" value="${esc(state.uf.q)}" aria-label="Tìm thành viên">
        <select class="select" id="ust" aria-label="Lọc trạng thái">${[['all', 'Tất cả'], ['pending', 'Chờ duyệt'], ['approved', 'Đã duyệt'], ['locked', 'Bị khóa']].map(([v, l]) => `<option value="${v}" ${state.uf.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <button class="btn primary sm" id="approveAll" type="button" hidden>${icon('checkAll')}<span>Duyệt tất cả đang lọc</span></button>
      </div>
      <div id="ulist"></div>
    </section>`;
  $('#uq').oninput = (e) => { state.uf.q = e.target.value; drawUsers(); };
  $('#ust').onchange = (e) => { state.uf.status = e.target.value; drawUsers(); };
  $('#approveAll').onclick = async (e) => {
    const ids = filtered().filter(u => u.status === 'pending').map(u => u.id);
    if (!ids.length || !await confirmDialog({ title: 'Duyệt hàng loạt', message: `Duyệt <b>${ids.length}</b> người đang chờ trong danh sách này?`, okText: 'Duyệt' })) return;
    busy(e.currentTarget, async () => { const x = await api('adminSetStatus', { ids, status: 'approved' }); if (!x.ok) return fail(x); toast(`Đã duyệt ${x.changed} người`, 'ok'); members(); });
  };
  drawUsers();
}
function filtered() {
  const q = state.uf.q.trim().toLowerCase();
  return state.users.filter(u => (state.uf.status === 'all' || u.status === state.uf.status) && (!q || u.zalo.toLowerCase().includes(q) || u.email.includes(q)));
}
function drawUsers() {
  const list = filtered();
  $('#approveAll').hidden = !list.some(u => u.status === 'pending');
  $('#ulist').innerHTML = list.length ? `<div class="table-wrap"><table class="table stackable">
    <thead><tr><th>Tên Zalo</th><th>Trạng thái</th><th class="num">Hôm nay</th><th class="num">Tổng</th><th class="num">Chuỗi</th><th></th></tr></thead>
    <tbody>${list.map(u => `<tr class="${u.status === 'pending' ? 'flag' : ''}">
      <td><b>${esc(u.zalo)}</b><span class="sub">${esc(u.email)} · đăng ký ${fmtDateTime(u.createdAt)}</span></td>
      <td><span class="pill ${ST[u.status][1]}">${ST[u.status][0]}</span></td>
      <td class="num" data-l="Hôm nay" title="Lượt thành công hôm nay">${fmt(u.okToday)}</td>
      <td class="num" data-l="Tổng" title="Tổng lượt thành công">${fmt(u.okAll)}</td>
      <td class="num" data-l="Chuỗi">${u.streak ? u.streak + ' ngày' : '0'}</td>
      <td class="act">
        ${u.status !== 'approved' ? `<button class="btn soft sm" type="button" data-set="approved" data-id="${u.id}">${icon('check')}${u.status === 'locked' ? 'Mở khóa' : 'Duyệt'}</button>` : ''}
        ${u.status !== 'locked' ? `<button class="btn danger-ghost sm" type="button" data-set="locked" data-id="${u.id}">${icon('lock')}Khóa</button>` : ''}
        <button class="icon-btn" type="button" data-rename="${u.id}" aria-label="Sửa tên Zalo của ${esc(u.zalo)}" title="Sửa tên Zalo">${icon('edit')}</button>
      </td></tr>`).join('')}</tbody></table></div>
    <p class="muted small" style="margin:10px 0 0">${list.length} / ${state.users.length} thành viên</p>` : `<div class="empty">${icon('users')}<p>Không có ai khớp bộ lọc.</p></div>`;
  $$('[data-set]', $('#ulist')).forEach(b => b.onclick = async () => {
    const u = state.users.find(x => x.id === b.dataset.id), st = b.dataset.set;
    if (st === 'locked' && !await confirmDialog({ title: 'Khóa thành viên?', message: `<b>${esc(u.zalo)}</b> sẽ không làm phiên bình chọn được và bị ẩn khỏi Bảng Vinh Danh.`, okText: 'Khóa', danger: true })) return;
    busy(b, async () => { const x = await api('adminSetStatus', { id: u.id, status: st }); if (!x.ok) return fail(x); u.status = st; toast(st === 'locked' ? 'Đã khóa ' + u.zalo : 'Đã duyệt ' + u.zalo, 'ok'); state.pending = state.users.filter(v => v.status === 'pending').length; refreshBadge(); drawUsers(); });
  });
  $$('[data-rename]', $('#ulist')).forEach(b => b.onclick = () => {
    const u = state.users.find(x => x.id === b.dataset.rename);
    modal({ title: 'Sửa tên Zalo', className: 'modal-sm', body: `<div class="field"><label class="field-label" for="rn">Tên Zalo của ${esc(u.email)}</label><input id="rn" class="input" maxlength="40" value="${esc(u.zalo)}"><p class="field-err" id="rnErr"></p></div>
      <div class="actions"><button class="btn ghost" data-x type="button">Hủy</button><button class="btn primary" data-ok type="button">Lưu</button></div>`,
      onMount: (m, close) => { $('[data-x]', m).onclick = close; $('[data-ok]', m).onclick = (e) => busy(e.currentTarget, async () => {
        const x = await api('adminRename', { id: u.id, zalo: $('#rn', m).value }); if (!x.ok) { $('#rnErr', m).textContent = x.message; return; }
        u.zalo = $('#rn', m).value.trim().replace(/\s+/g, ' '); close(); drawUsers(); toast('Đã đổi tên', 'ok'); }); } });
  });
}
function refreshBadge() {
  const b = $('[data-sec="thanh-vien"]'); if (!b) return;
  let x = $('.badge', b); if (!state.pending) { x && x.remove(); return; }
  if (!x) { x = document.createElement('span'); x.className = 'badge'; x.title = 'Đang chờ duyệt'; b.appendChild(x); }
  x.textContent = state.pending;
}

// ==================================================================== cài đặt
async function settings() {
  const r = await api('adminSettings'); if (!r.ok) return fail(r);
  const s = r.settings; let cats = JSON.parse(JSON.stringify(r.categories));
  sec().innerHTML = head('Cài đặt', 'Thay đổi áp dụng ngay cho mọi fan.', `<button class="btn primary" id="saveAll" type="button">${icon('save')}Lưu cài đặt</button>`) + `
    <div class="a-grid two">
      <section class="card">
        <h2 class="card-title">Hạng mục bình chọn</h2>
        <p class="card-sub" style="margin-bottom:12px">Mỗi phiên gồm tất cả hạng mục đang bật. Các ô nội dung hiện kèm nút Sao chép để fan dán vào form bình chọn.</p>
        <div id="catList" class="cat-admin"></div>
        <button class="btn ghost sm" id="addCat" type="button" style="margin-top:12px">${icon('plus')}Thêm hạng mục</button>
      </section>
      <div class="stack">
        <section class="card">
          <h2 class="card-title">Quy định phiên</h2>
          <div class="form-grid cols-2" style="margin-top:12px">
            <div class="field"><label class="field-label" for="sPer">Số phiên tối đa mỗi ngày</label><input id="sPer" class="input" type="number" min="1" max="50" value="${s.sessionsPerDay}"></div>
            <div class="field"><label class="field-label" for="sCd">Giãn cách giữa 2 phiên (phút)</label><input id="sCd" class="input" type="number" min="0" max="720" value="${s.cooldownMin}"></div>
            <div class="field"><label class="field-label" for="sTop">Số người trên Bảng Vinh Danh</label><input id="sTop" class="input" type="number" min="3" max="50" value="${s.topSize}"></div>
            <div class="field full"><label class="switch-row" style="margin:0"><input type="checkbox" id="sAppr" ${s.requireApproval ? 'checked' : ''}><span class="switch" aria-hidden="true"></span><span>Người mới đăng ký phải chờ duyệt</span></label></div>
          </div>
        </section>
        <section class="card">
          <h2 class="card-title">Trang fan</h2>
          <div class="field" style="margin-top:12px"><label class="field-label" for="sTitle">Tên trang</label><input id="sTitle" class="input" maxlength="60" value="${esc(s.siteTitle)}"></div>
          <div class="field"><label class="field-label" for="sUrl">Đường dẫn trang bình chọn chính thức</label><input id="sUrl" class="input" type="url" value="${esc(s.voteUrl)}"></div>
          <div class="field"><label class="field-label" for="sAnn">Thông báo đầu trang (để trống để ẩn)</label><textarea id="sAnn" class="textarea" maxlength="300" style="min-height:80px">${esc(s.announcement)}</textarea></div>
          <div class="field"><span class="field-label">Bảng màu mặc định cho cả trang</span><div class="theme-pick">${theme.THEMES.map(t => `<button type="button" class="theme-opt" role="radio" aria-checked="${s.theme === t.id}" data-theme-id="${t.id}"><span class="theme-sw" aria-hidden="true">${t.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span><span class="theme-txt"><b>${esc(t.name)}</b></span></button>`).join('')}</div></div>
        </section>
        ${CFG.API_MODE !== 'http' ? `<section class="card"><h2 class="card-title">Dữ liệu demo</h2><p class="card-sub">Xóa mọi thay đổi trên trình duyệt này và tạo lại dữ liệu mẫu.</p><button class="btn danger-ghost sm" id="resetDemo" type="button" style="margin-top:12px">${icon('trash')}Tạo lại dữ liệu demo</button></section>` : ''}
      </div>
    </div>`;
  let pickedTheme = s.theme;
  $$('[data-theme-id]').forEach(b => b.onclick = () => { pickedTheme = b.dataset.themeId; $$('[data-theme-id]').forEach(x => x.setAttribute('aria-checked', String(x === b))); });

  const drawCats = () => {
    $('#catList').innerHTML = cats.map((c, i) => `<div class="cat-edit" data-i="${i}">
      <div class="cat-edit-head">
        <input class="input code" data-k="id" value="${esc(c.id)}" maxlength="10" aria-label="Mã hạng mục" placeholder="Mã">
        <input class="input" data-k="name" value="${esc(c.name)}" maxlength="80" aria-label="Tên hạng mục" placeholder="Tên hạng mục">
        <label class="switch-row" style="margin:0" title="Bật/tắt hạng mục"><input type="checkbox" data-k="active" ${c.active ? 'checked' : ''}><span class="switch" aria-hidden="true"></span><span class="sr-only">Đang bật</span></label>
        <button class="icon-btn" type="button" data-del="${i}" aria-label="Xóa hạng mục ${esc(c.name)}">${icon('trash')}</button>
      </div>
      ${c.fields.map((f, j) => `<div class="f-row"><input class="input" data-f="${j}" data-p="0" value="${esc(f[0])}" placeholder="Nhãn (vd. Đề cử)" aria-label="Nhãn ô ${j + 1}"><input class="input" data-f="${j}" data-p="1" value="${esc(f[1])}" placeholder="Nội dung để sao chép" aria-label="Nội dung ô ${j + 1}"><button class="icon-btn" type="button" data-fdel="${j}" aria-label="Xóa ô ${j + 1}">${icon('x')}</button></div>`).join('')}
      <button class="btn ghost sm" type="button" data-fadd style="justify-self:start">${icon('plus')}Thêm ô sao chép</button>
    </div>`).join('') || '<p class="muted">Chưa có hạng mục nào.</p>';
    $$('.cat-edit').forEach(box => {
      const c = cats[+box.dataset.i];
      $$('[data-k]', box).forEach(inp => inp.oninput = inp.onchange = () => { c[inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : inp.value; });
      $$('[data-f]', box).forEach(inp => inp.oninput = () => { c.fields[+inp.dataset.f][+inp.dataset.p] = inp.value; });
      $$('[data-fdel]', box).forEach(b => b.onclick = () => { c.fields.splice(+b.dataset.fdel, 1); drawCats(); });
      $('[data-fadd]', box).onclick = () => { c.fields.push(['', '']); drawCats(); };
      $('[data-del]', box).onclick = async () => { if (await confirmDialog({ title: 'Xóa hạng mục?', message: `Xóa <b>${esc(c.name)}</b> khỏi các phiên mới? Phiên đã làm không bị ảnh hưởng.`, okText: 'Xóa', danger: true })) { cats.splice(+box.dataset.i, 1); drawCats(); } };
    });
  };
  drawCats();
  $('#addCat').onclick = () => { cats.push({ id: 'HM' + (cats.length + 1), name: 'Hạng mục mới', active: true, fields: [['Hạng mục', ''], ['Đề cử', 'Vương Quốc Thịnh']] }); drawCats(); };
  $('#saveAll').onclick = (e) => busy(e.currentTarget, async () => {
    const x = await api('adminSaveSettings', { categories: cats, settings: {
      sessionsPerDay: $('#sPer').value, cooldownMin: $('#sCd').value, topSize: $('#sTop').value, requireApproval: $('#sAppr').checked,
      siteTitle: $('#sTitle').value, voteUrl: $('#sUrl').value, announcement: $('#sAnn').value, theme: pickedTheme } });
    if (!x.ok) return fail(x);
    theme.setSiteDefault(x.settings.theme); try { localStorage.setItem('gst_site_theme', x.settings.theme); } catch (er) { /* bỏ qua */ }
    $('#siteName').textContent = x.settings.siteTitle;
    toast('Đã lưu cài đặt', 'ok'); settings();
  });
  $('#resetDemo') && ($('#resetDemo').onclick = async () => {
    if (!await confirmDialog({ title: 'Tạo lại dữ liệu demo?', message: 'Mọi thành viên, phiên và cài đặt trên trình duyệt này sẽ trở về dữ liệu mẫu.', okText: 'Tạo lại', danger: true })) return;
    await api('adminResetDemo'); toast('Đã tạo lại dữ liệu demo', 'ok'); go('tong-quan');
  });
}

// ==================================================================== khởi chạy
async function boot() {
  theme.apply();
  const claims = currentClaims();
  if (!claims) { chrome(null); return gate('login'); }
  const r = await api('me');
  if (!r.ok) { chrome(null); return gate('login'); }
  if (r.config) { theme.setSiteDefault(r.config.theme); $('#siteName').textContent = r.config.siteTitle; }
  if (!r.registered || r.user.role !== 'admin') { chrome(r.user || { email: r.email }); return gate('deny', r.email || r.user?.email); }
  chrome(r.user);
  layout();
  go(location.hash.slice(1) || 'tong-quan', false);
}
onAuthExpired(() => { toast('Phiên đăng nhập hết hạn.', 'error'); boot(); });
demoLoginFromUrl();
boot();
