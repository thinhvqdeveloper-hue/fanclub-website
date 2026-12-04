// Trang quản trị: Tổng quan / Hạng mục / Lượt nhập / Thành viên / Quà tặng / Cài đặt
import { api, getToken, onAuthExpired } from './core/api.js';
import { signIn, signOut } from './core/auth.js';
import { $, $$, esc, fmt, fmtPct, fmtDateTime, dayLabel, icon, LOGO, GOOGLE_G, toast, modal, confirmDialog, busy, initials } from './core/ui.js';
import * as theme from './core/theme.js';

const CFG = window.APP_CONFIG || {};
const SECTIONS = [
  { id: 'tong-quan', label: 'Tổng quan', icon: 'chart' },
  { id: 'hang-muc', label: 'Hạng mục', icon: 'star' },
  { id: 'luot-nhap', label: 'Lượt nhập', icon: 'list' },
  { id: 'thanh-vien', label: 'Thành viên', icon: 'users' },
  { id: 'qua-tang', label: 'Quà tặng', icon: 'gift' },
  { id: 'cai-dat', label: 'Cài đặt', icon: 'settings' }
];
const ROLE = { fan: 'Fan', core: 'Core (nội bộ)', admin: 'Admin' };
const state = { sec: 'tong-quan', me: null, cats: [], settings: null, ef: { ma: '', day: '', q: '', status: 'live', page: 1 }, uq: '', suspicious: 0 };
const root = () => $('#root');
const sec = () => $('#sec');

function head(title, sub, right = '') { return `<div class="a-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="toolbar" style="margin:0">${right}</div></div>`; }
function bar(pct, over) {
  const w = Math.max(0, Math.min(100, pct));
  return `<div class="meter ${over ? 'over' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(w)}"><div class="meter-fill" style="width:${w}%"></div></div>`;
}
const catName = (ma) => (state.cats.find(c => c.ma === ma) || {}).tenNgan || ma;
function fail(r) { toast(r.message || 'Có lỗi xảy ra.', 'error'); }

// ==================================================================== khung + cổng đăng nhập
function chrome() {
  $('#logoSlot').innerHTML = LOGO;
  $('#btnTheme').innerHTML = icon('palette'); $('#btnTheme').onclick = theme.openThemePicker;
  $('#btnSite').innerHTML = icon('arrowLeft') + '<span>Về trang fan</span>'; $('#btnSite').setAttribute('aria-label', 'Về trang fan');
  const box = $('#acct');
  if (state.me) {
    box.innerHTML = `<button class="acct-btn" id="btnOut" type="button" title="Đăng xuất"><span class="avatar sm">${esc(initials(state.me.name || state.me.email))}</span><span class="nm">${esc(state.me.name || state.me.email)}</span>${icon('logout')}</button>`;
    $('#btnOut').onclick = async () => { if (await confirmDialog({ title: 'Đăng xuất?', message: 'Bạn sẽ thoát khỏi trang quản trị.', okText: 'Đăng xuất' })) { signOut(); location.reload(); } };
  } else box.innerHTML = '';
}

function gate(kind) {
  const msg = kind === 'login'
    ? { t: 'Đăng nhập quản trị', d: 'Chỉ tài khoản được cấp quyền admin mới vào được trang này.', b: `<button class="btn primary lg" id="gLogin" type="button">${GOOGLE_G}Đăng nhập bằng Google</button>` }
    : { t: 'Bạn không có quyền quản trị', d: `Tài khoản <b>${esc(state.me?.email)}</b> không phải admin. Hãy đăng nhập bằng tài khoản khác.`, b: `<button class="btn primary" id="gSwitch" type="button">Đổi tài khoản</button> <a class="btn ghost" href="index.html">Về trang fan</a>` };
  root().innerHTML = `<div class="card gate">${icon('shield')}<h1 class="card-title" style="font-size:1.3rem">${msg.t}</h1><p class="muted">${msg.d}</p><div class="actions center">${msg.b}</div>
    ${CFG.API_MODE !== 'http' ? '<p class="muted" style="font-size:.82rem;margin-top:16px">Bản demo: chọn tài khoản "Ban Quản Trị" trong bộ chọn tài khoản.</p>' : ''}</div>`;
  const login = () => signIn(() => boot());
  $('#gLogin') && ($('#gLogin').onclick = login);
  $('#gSwitch') && ($('#gSwitch').onclick = () => { signOut(); state.me = null; login(); });
}

function layout() {
  root().innerHTML = `<div class="admin-layout"><nav class="side" aria-label="Mục quản trị">${SECTIONS.map(s => `<button type="button" class="side-btn" data-sec="${s.id}">${icon(s.icon)}<span>${s.label}</span>${s.id === 'luot-nhap' && state.suspicious ? `<span class="badge" title="Lượt nhập bất thường">${state.suspicious}</span>` : ''}</button>`).join('')}</nav><main id="sec" tabindex="-1"></main></div>`;
  $$('[data-sec]').forEach(b => b.onclick = () => go(b.dataset.sec));
}

function go(id, push = true) {
  if (!SECTIONS.some(s => s.id === id)) id = 'tong-quan';
  state.sec = id;
  $$('[data-sec]').forEach(b => b.dataset.sec === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const cur = $(`[data-sec="${id}"]`); if (cur && cur.parentElement.scrollWidth > cur.parentElement.clientWidth) cur.parentElement.scrollTo({ left: cur.offsetLeft - 16, behavior: 'smooth' });
  if (push) history.replaceState(null, '', '#' + id);
  sec().innerHTML = `<div class="card empty">${icon('refresh')}Đang tải…</div>`;
  ({ 'tong-quan': renderOverview, 'hang-muc': renderCats, 'luot-nhap': renderEntries, 'thanh-vien': renderUsers, 'qua-tang': renderGifts, 'cai-dat': renderSettings })[id]();
}

// ==================================================================== tổng quan
async function renderOverview() {
  const r = await api('admin.overview'); if (!r.ok) return fail(r);
  state.suspicious = r.suspicious.length;
  const max = Math.max(1, ...r.series.map(d => r.categories.reduce((s, c) => s + (d[c.ma] || 0), 0)));
  sec().innerHTML = head('Tổng quan', 'Số liệu thời gian thực của chiến dịch (đã loại lượt nhập bị xóa và tài khoản bị khóa).', `<button class="btn ghost sm" id="reload" type="button">${icon('refresh')}Làm mới</button>`) + `
    <div class="kpis">
      <div class="kpi"><span>${icon('users')}Fan đã đăng ký</span><b>${fmt(r.fans)}</b></div>
      <div class="kpi"><span>${icon('flame')}Fan góp hôm nay</span><b>${fmt(r.activeToday)}</b></div>
      <div class="kpi"><span>${icon('star')}Sao hôm nay</span><b>${fmt(r.starsToday)}</b></div>
      <div class="kpi"><span>${icon('list')}Lượt nhập hôm nay</span><b>${fmt(r.entriesToday)}</b></div>
    </div>
    <div class="a-grid two">
      <div class="stack">
        <div class="card"><h2 class="card-title">Sao theo ngày (14 ngày)</h2>
          <div class="legend">${r.categories.map((c, i) => `<span><i class="c${i % 5 + 1}"></i>${esc(c.tenNgan)}</span>`).join('')}</div>
          <div class="sbars">${r.series.map((d, k) => {
            const tot = r.categories.reduce((s, c) => s + (d[c.ma] || 0), 0);
            return `<div class="sbar" tabindex="0" aria-label="${dayLabel(d.day)}: ${tot} sao"><span class="tip">${dayLabel(d.day)}: ${fmt(tot)} sao<br>${r.categories.map(c => `${esc(c.tenNgan)} ${fmt(d[c.ma] || 0)}`).join('<br>')}</span>
              <div class="stack" style="height:${Math.max(1, tot / max * 100)}%">${r.categories.map((c, i) => `<i class="c${i % 5 + 1}" style="height:${tot ? (d[c.ma] || 0) / tot * 100 : 0}%"></i>`).join('')}</div>
              <small>${k === r.series.length - 1 ? 'Nay' : dayLabel(d.day)}</small></div>`;
          }).join('')}</div></div>
        <div class="card"><h2 class="card-title">Tiến độ hạng mục</h2>
          ${r.categories.map(c => `<div class="prog-row"><div class="prog-top"><span><b>${esc(c.tenNgan)}</b> ${c.active ? '' : '<span class="pill">Đã đóng</span>'}</span><span><b>${fmt(c.tong)}</b> / ${fmt(c.mucTieu)} (${fmtPct(c.pct)})</span></div>${bar(c.pct, c.pct > 100)}<small class="muted">Hôm nay +${fmt(c.homNay)} sao</small></div>`).join('')}
        </div>
      </div>
      <div class="stack">
        <div class="card"><h2 class="card-title" style="display:flex;gap:8px;align-items:center">${icon('alert')}Lượt nhập bất thường</h2>
          <p class="card-sub" style="margin-bottom:8px">Lượt lớn hơn 3 lần số lượt tối đa mỗi ngày (${fmt((state.settings?.fullQuota || 60) * 3)} sao). Nên kiểm tra lại với fan.</p>
          ${r.suspicious.length ? `<ul class="hist">${r.suspicious.map(e => `<li><span class="when">${fmtDateTime(e.at)}</span><span class="what">${esc(e.ten)}<span class="sub muted" style="display:block;font-size:.8rem">${esc(catName(e.ma))}</span></span><span class="amt">${fmt(e.amount)}</span></li>`).join('')}</ul>
            <button class="btn soft block" id="seeFlag" type="button" style="margin-top:10px">Xem trong Lượt nhập</button>` : `<div class="empty">${icon('check')}Không có lượt nào bất thường.</div>`}</div>
        <div class="card"><h2 class="card-title">Top 5 fan từ đầu chiến dịch</h2>
          <ol class="rank-list">${r.topAllTime.map(x => `<li><span class="rank ${x.hang <= 3 ? 'r' + x.hang : ''}">${x.hang}</span><span class="rank-name">${esc(x.ten)}</span><span class="rank-val">${fmt(x.so)}</span></li>`).join('')}</ol></div>
      </div>
    </div>`;
  $('#reload').onclick = renderOverview;
  $('#seeFlag') && ($('#seeFlag').onclick = () => { state.ef = { ma: '', day: '', q: '', status: 'live', page: 1 }; go('luot-nhap'); });
  const b = $('[data-sec="luot-nhap"]'); if (b && state.suspicious && !$('.badge', b)) b.insertAdjacentHTML('beforeend', `<span class="badge">${state.suspicious}</span>`);
}

// ==================================================================== hạng mục
async function loadCats() { const r = await api('admin.categories'); if (r.ok) state.cats = r.rows; return r; }
async function renderCats() {
  const r = await loadCats(); if (!r.ok) return fail(r);
  sec().innerHTML = head('Hạng mục', 'Các hạng mục bình chọn fan góp sao. Thứ tự ở đây là thứ tự hiển thị trên trang fan.', `<button class="btn primary" id="addCat" type="button">${icon('plus')}Thêm hạng mục</button>`) +
    `<div class="cat-admin">${state.cats.map((c, i) => `<div class="card cat-row">
      <div class="info"><b>${esc(c.tenNgan)} <span class="pill ${c.active ? 'ok' : ''}" style="margin-left:6px">${c.active ? 'Đang mở' : 'Đã đóng'}</span></b>
        <small>${esc(c.ten)}</small><small style="display:block">Mã ${esc(c.ma)}, mục tiêu ${fmt(c.mucTieu)} sao, ${fmt(c.count)} lượt nhập</small></div>
      <div style="display:flex;gap:4px">
        <button class="icon-btn" data-mv="-1" data-ma="${esc(c.ma)}" aria-label="Đưa lên" ${i === 0 ? 'disabled' : ''}>${icon('arrowUp')}</button>
        <button class="icon-btn" data-mv="1" data-ma="${esc(c.ma)}" aria-label="Đưa xuống" ${i === state.cats.length - 1 ? 'disabled' : ''}>${icon('arrowDown')}</button>
        <button class="btn ghost sm" data-edit="${esc(c.ma)}" type="button">${icon('edit')}Sửa</button>
        <button class="btn danger-ghost sm" data-del="${esc(c.ma)}" type="button">${icon('trash')}Xóa</button></div></div>`).join('') || `<div class="card empty">${icon('star')}Chưa có hạng mục nào.</div>`}</div>`;
  $('#addCat').onclick = () => catForm(null);
  $$('[data-edit]').forEach(b => b.onclick = () => catForm(state.cats.find(c => c.ma === b.dataset.edit)));
  $$('[data-mv]').forEach(b => b.onclick = async () => { const r2 = await api('admin.category.move', { ma: b.dataset.ma, dir: +b.dataset.mv }); r2.ok ? renderCats() : fail(r2); });
  $$('[data-del]').forEach(b => b.onclick = async () => {
    if (!await confirmDialog({ title: 'Xóa hạng mục?', message: `Xóa hạng mục <b>${esc(b.dataset.del)}</b>. Chỉ xóa được khi chưa có lượt nhập nào.`, okText: 'Xóa', danger: true })) return;
    const r2 = await api('admin.category.delete', { ma: b.dataset.del }); r2.ok ? (toast('Đã xóa hạng mục.', 'ok'), renderCats()) : fail(r2);
  });
}
function catForm(c) {
  const isNew = !c; c = c || { ma: '', ten: '', tenNgan: '', mucTieu: 10000, active: true, vote: { hangMuc: '', ten: CFG.ARTIST?.name || '', voi: '' } };
  const f = (id, label, val, extra = '') => `<div class="field"><label class="field-label" for="${id}">${label}</label><input class="input" id="${id}" value="${esc(val)}" ${extra}></div>`;
  modal({
    title: isNew ? 'Thêm hạng mục' : 'Sửa hạng mục',
    body: `<div class="form-grid cols-2">
      ${f('cMa', 'Mã (2–8 ký tự, ví dụ NCS)', c.ma, isNew ? 'maxlength="8" autocapitalize="characters"' : 'disabled')}
      ${f('cShort', 'Tên ngắn (hiện trên nút)', c.tenNgan, 'maxlength="20"')}
      <div class="full">${f('cName', 'Tên đầy đủ', c.ten)}</div>
      ${f('cGoal', 'Mục tiêu (số sao)', c.mucTieu, 'type="number" min="1" inputmode="numeric"')}
      <label class="switch-row" style="margin-top:22px"><input type="checkbox" id="cActive" ${c.active ? 'checked' : ''}><span class="switch" aria-hidden="true"></span><span>Đang mở cho fan góp sao</span></label></div>
      <fieldset class="fieldset"><legend>Nội dung để fan sao chép vào form bình chọn</legend>
        ${f('vHm', 'Hạng mục đề cử', c.vote?.hangMuc)}${f('vTen', 'Tên nghệ sĩ / tác phẩm', c.vote?.ten)}${f('vVoi', 'Với (ca khúc / MV / chương trình)', c.vote?.voi)}</fieldset>
      <p class="field-err" id="cErr" role="alert"></p>
      <div class="actions"><button class="btn ghost" data-x type="button">Hủy</button><button class="btn primary" data-ok type="button">${isNew ? 'Thêm' : 'Lưu'}</button></div>`,
    onMount: (m, close) => {
      $('[data-x]', m).onclick = close;
      $('[data-ok]', m).onclick = async (e) => {
        const cat = { ma: $('#cMa', m).value, tenNgan: $('#cShort', m).value, ten: $('#cName', m).value, mucTieu: Number($('#cGoal', m).value), active: $('#cActive', m).checked,
          vote: { hangMuc: $('#vHm', m).value, ten: $('#vTen', m).value, voi: $('#vVoi', m).value } };
        const r = await busy(e.currentTarget, () => api('admin.category.save', { cat, isNew }));
        if (!r.ok) { $('#cErr', m).textContent = r.message; return; }
        close(); toast(isNew ? 'Đã thêm hạng mục.' : 'Đã lưu hạng mục.', 'ok'); renderCats();
      };
    }
  });
}

// ==================================================================== lượt nhập
async function renderEntries() {
  if (!state.cats.length) await loadCats();
  const f = state.ef;
  const r = await api('admin.entries', f); if (!r.ok) return fail(r);
  const pages = Math.max(1, Math.ceil(r.total / r.size));
  sec().innerHTML = head('Lượt nhập', 'Mọi lượt fan đã ghi. Dòng tô vàng là lượt lớn bất thường.', `<button class="btn ghost sm" id="csv" type="button">${icon('download')}Xuất CSV</button>`) + `
    <div class="card">
      <div class="toolbar" role="search">
        <input class="input" id="fQ" type="search" placeholder="Tìm theo tên hoặc email" value="${esc(f.q)}" aria-label="Tìm theo tên hoặc email">
        <select class="select" id="fMa" aria-label="Hạng mục"><option value="">Mọi hạng mục</option>${state.cats.map(c => `<option value="${esc(c.ma)}" ${f.ma === c.ma ? 'selected' : ''}>${esc(c.tenNgan)}</option>`).join('')}</select>
        <input class="input" id="fDay" type="date" value="${esc(f.day)}" aria-label="Ngày">
        <select class="select" id="fSt" aria-label="Trạng thái"><option value="live" ${f.status === 'live' ? 'selected' : ''}>Đang tính</option><option value="deleted" ${f.status === 'deleted' ? 'selected' : ''}>Đã xóa</option><option value="all" ${f.status === 'all' ? 'selected' : ''}>Tất cả</option></select>
      </div>
      <div class="table-wrap"><table class="table stackable"><thead><tr><th>Thời gian</th><th>Fan</th><th>Hạng mục</th><th class="num">Số sao</th><th></th></tr></thead><tbody>
        ${r.rows.map(e => `<tr class="${e.flag ? 'flag' : ''} ${e.deleted ? 'del' : ''}">
          <td>${fmtDateTime(e.at)}${e.edited ? ' <span class="pill warn" style="height:20px">đã sửa</span>' : ''}</td>
          <td><b>${esc(e.ten)}</b>${e.banned ? ' <span class="pill bad" style="height:20px">bị khóa</span>' : ''}<span class="sub">${esc(e.email)}</span></td>
          <td>${esc(catName(e.ma))}</td><td class="num">${fmt(e.amount)}</td>
          <td class="act">${e.deleted ? `<button class="btn ghost sm" data-restore="${e.id}" type="button">${icon('undo')}Khôi phục</button>`
            : `<button class="icon-btn" data-eedit="${e.id}" data-amt="${e.amount}" aria-label="Sửa">${icon('edit')}</button><button class="icon-btn" data-edel="${e.id}" aria-label="Xóa" style="color:var(--danger)">${icon('trash')}</button>`}</td></tr>`).join('')}
      </tbody></table>${r.rows.length ? '' : `<div class="empty">${icon('list')}Không có lượt nhập nào khớp bộ lọc.</div>`}</div>
      <div class="pager"><span>${fmt(r.total)} lượt, trang ${r.page}/${pages}</span><span style="display:flex;gap:6px">
        <button class="btn ghost sm" id="pPrev" ${r.page <= 1 ? 'disabled' : ''}>Trước</button><button class="btn ghost sm" id="pNext" ${r.page >= pages ? 'disabled' : ''}>Sau</button></span></div>
    </div>`;
  let t;
  $('#fQ').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { f.q = e.target.value; f.page = 1; renderEntries().then(() => { const q = $('#fQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 300); };
  $('#fMa').onchange = (e) => { f.ma = e.target.value; f.page = 1; renderEntries(); };
  $('#fDay').onchange = (e) => { f.day = e.target.value; f.page = 1; renderEntries(); };
  $('#fSt').onchange = (e) => { f.status = e.target.value; f.page = 1; renderEntries(); };
  $('#pPrev').onclick = () => { f.page--; renderEntries(); };
  $('#pNext').onclick = () => { f.page++; renderEntries(); };
  $('#csv').onclick = exportCsv;
  $$('[data-edel]').forEach(b => b.onclick = async () => {
    if (!await confirmDialog({ title: 'Xóa lượt nhập?', message: 'Lượt này sẽ không còn được tính vào tổng. Bạn có thể khôi phục lại sau.', okText: 'Xóa', danger: true })) return;
    const x = await api('admin.entry.delete', { id: b.dataset.edel }); x.ok ? (toast('Đã xóa lượt nhập.', 'ok'), renderEntries()) : fail(x);
  });
  $$('[data-restore]').forEach(b => b.onclick = async () => { const x = await api('admin.entry.delete', { id: b.dataset.restore, restore: true }); x.ok ? (toast('Đã khôi phục.', 'ok'), renderEntries()) : fail(x); });
  $$('[data-eedit]').forEach(b => b.onclick = () => modal({
    title: 'Sửa số sao', className: 'modal-sm',
    body: `<div class="field"><label class="field-label" for="eAmt">Số sao</label><input class="input" id="eAmt" type="number" min="1" inputmode="numeric" value="${b.dataset.amt}" autofocus><p class="field-err" id="eErr" role="alert"></p></div>
      <div class="actions"><button class="btn ghost" data-x type="button">Hủy</button><button class="btn primary" data-ok type="button">Lưu</button></div>`,
    onMount: (m, close) => {
      $('[data-x]', m).onclick = close;
      $('[data-ok]', m).onclick = async (e) => {
        const x = await busy(e.currentTarget, () => api('admin.entry.update', { id: b.dataset.eedit, amount: Number($('#eAmt', m).value) }));
        if (!x.ok) { $('#eErr', m).textContent = x.message; return; }
        close(); toast('Đã sửa lượt nhập.', 'ok'); renderEntries();
      };
    }
  }));
}
async function exportCsv() {
  const r = await api('admin.export'); if (!r.ok) return fail(r);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `luot-nhap-${new Date().toISOString().slice(0, 10)}.csv`; document.body.appendChild(a); a.click(); a.remove();
  toast('Đã xuất file CSV.', 'ok');
}

// ==================================================================== thành viên
async function renderUsers() {
  const r = await api('admin.users', { q: state.uq }); if (!r.ok) return fail(r);
  sec().innerHTML = head('Thành viên', 'Phân quyền, đổi tên không phù hợp, tạm khóa tài khoản gian lận. Lượt góp của tài khoản bị khóa không được tính vào tổng.') + `
    <div class="card"><div class="toolbar" role="search"><input class="input" id="uQ" type="search" placeholder="Tìm theo tên hoặc email" value="${esc(state.uq)}" aria-label="Tìm thành viên"></div>
    <div class="table-wrap"><table class="table stackable"><thead><tr><th>Thành viên</th><th>Vai trò</th><th class="num">Tổng sao</th><th>Hoạt động gần nhất</th><th></th></tr></thead><tbody>
      ${r.rows.map(u => `<tr><td><b>${esc(u.name || '(chưa đặt tên)')}</b>${u.banned ? ' <span class="pill bad" style="height:20px">bị khóa</span>' : ''}<span class="sub">${esc(u.email)}</span></td>
        <td><select class="select" data-role="${u.id}" aria-label="Vai trò của ${esc(u.name || u.email)}" style="min-height:40px;padding:6px 10px">${Object.entries(ROLE).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
        <td class="num">${fmt(u.total)}<span class="sub">${fmt(u.entries)} lượt</span></td>
        <td>${u.lastAt ? fmtDateTime(u.lastAt) : '<span class="muted">Chưa góp</span>'}</td>
        <td class="act"><button class="icon-btn" data-rename="${u.id}" data-name="${esc(u.name)}" aria-label="Đổi tên">${icon('edit')}</button>
          <button class="btn ${u.banned ? 'ghost' : 'danger-ghost'} sm" data-ban="${u.id}" data-b="${u.banned ? 0 : 1}" type="button">${icon(u.banned ? 'unlock' : 'lock')}${u.banned ? 'Mở khóa' : 'Khóa'}</button></td></tr>`).join('')}
    </tbody></table></div></div>`;
  let t;
  $('#uQ').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { state.uq = e.target.value; renderUsers().then(() => { const q = $('#uQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 300); };
  $$('[data-role]').forEach(s => s.onchange = async () => { const x = await api('admin.user.update', { id: s.dataset.role, role: s.value }); x.ok ? toast('Đã đổi vai trò.', 'ok') : (fail(x), renderUsers()); });
  $$('[data-ban]').forEach(b => b.onclick = async () => {
    const ban = b.dataset.b === '1';
    if (ban && !await confirmDialog({ title: 'Khóa tài khoản?', message: 'Fan này sẽ không góp sao được nữa và toàn bộ lượt góp của họ bị loại khỏi tổng cho tới khi mở khóa.', okText: 'Khóa', danger: true })) return;
    const x = await api('admin.user.update', { id: b.dataset.ban, banned: ban }); x.ok ? (toast(ban ? 'Đã khóa tài khoản.' : 'Đã mở khóa.', 'ok'), renderUsers()) : fail(x);
  });
  $$('[data-rename]').forEach(b => b.onclick = () => modal({
    title: 'Đổi tên hiển thị', className: 'modal-sm',
    body: `<div class="field"><label class="field-label" for="rn">Tên mới (để trống để buộc fan đặt lại)</label><input class="input" id="rn" maxlength="24" value="${b.dataset.name}" autofocus><p class="field-err" id="rnErr" role="alert"></p></div>
      <div class="actions"><button class="btn ghost" data-x type="button">Hủy</button><button class="btn primary" data-ok type="button">Lưu</button></div>`,
    onMount: (m, close) => {
      $('[data-x]', m).onclick = close;
      $('[data-ok]', m).onclick = async (e) => {
        const x = await busy(e.currentTarget, () => api('admin.user.update', { id: b.dataset.rename, name: $('#rn', m).value }));
        if (!x.ok) { $('#rnErr', m).textContent = x.message; return; }
        close(); toast('Đã đổi tên.', 'ok'); renderUsers();
      };
    }
  }));
}

// ==================================================================== quà tặng
async function renderGifts() {
  const [r, s] = await Promise.all([api('admin.gifts'), api('admin.settings')]);
  if (!r.ok) return fail(r);
  state.settings = s.settings;
  const st = s.settings;
  const tiers = [
    { t: 1, name: 'Mức 1: Ngôi sao chăm chỉ', d: `Hôm nay góp từ ${st.tier1Min} đến ${st.fullQuota - 1} sao` },
    { t: 2, name: 'Mức 2: Đủ lượt hôm nay', d: `Hôm nay góp đúng ${st.fullQuota} sao` },
    { t: 3, name: 'Mức 3: Siêu sao bùng nổ', d: `Hôm nay góp trên ${st.fullQuota} sao` }
  ];
  sec().innerHTML = head('Quà tặng', 'Sau mỗi lần góp, fan nhận ngẫu nhiên một ảnh của mức quà tương ứng. Đổi các mốc trong Cài đặt.') +
    `<div class="gift-tiers">${tiers.map(x => {
      const list = r.rows.filter(g => g.tier === x.t);
      return `<div class="card"><h2 class="card-title">${x.name} <span class="pill" style="margin-left:6px">${list.length} ảnh</span></h2><p class="card-sub" style="margin-bottom:12px">${x.d}</p>
        <div class="gift-grid">${list.map(g => `<div class="gift-item"><img src="${g.src}" alt="Ảnh quà" loading="lazy">${g.sample ? '<span class="tag">Ảnh mẫu</span>' : ''}<button class="icon-btn" data-gdel="${g.id}" aria-label="Xóa ảnh">${icon('trash')}</button></div>`).join('')}
          <label class="upload-tile">${icon('upload')}<span>Thêm ảnh</span><input type="file" accept="image/*" multiple data-tier="${x.t}"></label></div></div>`;
    }).join('')}</div>
    ${CFG.API_MODE !== 'http' ? '<p class="muted" style="font-size:.85rem">Bản demo: ảnh được thu nhỏ và lưu trong trình duyệt. Bản chính thức lưu trên Cloudflare R2.</p>' : ''}`;
  $$('[data-gdel]').forEach(b => b.onclick = async () => {
    if (!await confirmDialog({ title: 'Xóa ảnh quà?', message: 'Ảnh này sẽ không còn được tặng cho fan nữa.', okText: 'Xóa', danger: true })) return;
    const x = await api('admin.gift.delete', { id: b.dataset.gdel }); x.ok ? renderGifts() : fail(x);
  });
  $$('input[type=file][data-tier]').forEach(inp => inp.onchange = async () => {
    const files = [...inp.files]; if (!files.length) return;
    toast(`Đang thêm ${files.length} ảnh…`);
    for (const file of files) {
      try { const src = await shrink(file, 720); const x = await api('admin.gift.add', { tier: +inp.dataset.tier, src }); if (!x.ok) { fail(x); break; } }
      catch (e) { toast('Không đọc được ảnh ' + file.name, 'error'); }
    }
    toast('Đã thêm ảnh quà.', 'ok'); renderGifts();
  });
}
// Thu nhỏ ảnh trước khi lưu (bản demo lưu trong localStorage nên cần nhẹ). Phase 2: tải ảnh gốc lên R2.
function shrink(file, max) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject; img.src = url;
  });
}

// ==================================================================== cài đặt
async function renderSettings() {
  const r = await api('admin.settings'); if (!r.ok) return fail(r);
  const s = state.settings = r.settings;
  const num = (id, label, val, hint = '') => `<div class="field"><label class="field-label" for="${id}">${label}</label><input class="input" id="${id}" type="number" min="0" inputmode="numeric" value="${val}">${hint ? `<p class="field-hint">${hint}</p>` : ''}</div>`;
  sec().innerHTML = head('Cài đặt', 'Áp dụng ngay cho mọi fan sau khi lưu.') + `
    <form id="setForm" class="stack" novalidate>
      <div class="card"><h2 class="card-title">Giao diện mặc định của trang</h2><p class="card-sub" style="margin-bottom:12px">Fan vẫn có thể tự chọn giao diện khác trên máy của họ.</p>
        <div class="theme-pick" role="radiogroup" aria-label="Giao diện mặc định">${theme.THEMES.map(t => `<button type="button" class="theme-opt" role="radio" data-theme-id="${t.id}" aria-checked="${s.theme === t.id}">
          <span class="theme-sw" aria-hidden="true">${t.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span><span class="theme-txt"><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></span>${icon('check', 'theme-check')}</button>`).join('')}</div></div>
      <div class="card"><h2 class="card-title">Nội dung</h2>
        <div class="form-grid cols-2" style="margin-top:12px">
          <div class="field"><label class="field-label" for="sTitle">Tên trang</label><input class="input" id="sTitle" value="${esc(s.siteTitle)}"></div>
          <div class="field"><label class="field-label" for="sVote">Link trang bình chọn chính thức</label><input class="input" id="sVote" type="url" value="${esc(s.voteUrl)}"></div>
          <div class="field full"><label class="field-label" for="sAnn">Thông báo trên đầu trang (để trống để ẩn)</label><input class="input" id="sAnn" value="${esc(s.announcement)}"></div>
          <div class="field full"><label class="field-label" for="sSteps">Các bước bình chọn (mỗi dòng một bước)</label><textarea class="textarea" id="sSteps">${esc((s.voteSteps || []).join('\n'))}</textarea></div>
          <div class="field full"><label class="field-label" for="sGuide">Hướng dẫn sử dụng (mỗi dòng một bước)</label><textarea class="textarea" id="sGuide">${esc((s.guide || []).join('\n'))}</textarea></div>
        </div></div>
      <div class="card"><h2 class="card-title">Quy tắc</h2>
        <div class="form-grid cols-2" style="margin-top:12px">
          ${num('sMaxE', 'Số sao tối đa mỗi lần nhập', s.maxPerEntry)}
          ${num('sMaxD', 'Số sao tối đa mỗi ngày, mỗi hạng mục', s.maxPerDay, 'Để 0 nếu không giới hạn.')}
          ${num('sT1', 'Mốc quà mức 1 (sao trong ngày)', s.tier1Min)}
          ${num('sQ', 'Số lượt vote tối đa mỗi ngày (mốc quà mức 2)', s.fullQuota, 'Góp đúng mốc này: quà mức 2. Vượt mốc: quà mức 3.')}
          <div class="field"><label class="field-label" for="sPub">Ai thấy số sao tuyệt đối trên Bảng sáng?</label><select class="select" id="sPub">
            <option value="percent" ${s.publicNumbers === 'percent' ? 'selected' : ''}>Chỉ Core và Admin (người khác thấy %)</option>
            <option value="full" ${s.publicNumbers === 'full' ? 'selected' : ''}>Tất cả mọi người</option></select></div>
          ${num('sTop', 'Số người trong Top (3–20)', s.topSize)}
          <label class="switch-row full"><input type="checkbox" id="sShowTop" ${s.showTop ? 'checked' : ''}><span class="switch" aria-hidden="true"></span><span>Hiện bảng Top fan hôm nay / tuần này</span></label>
        </div></div>
      <p class="field-err" id="sErr" role="alert"></p>
      <div class="actions" style="justify-content:flex-start"><button class="btn primary lg" type="submit" id="sSave">${icon('check')}Lưu cài đặt</button></div>
      ${CFG.API_MODE !== 'http' ? `<div class="card" style="border-color:color-mix(in srgb,var(--danger) 35%,transparent)"><h2 class="card-title">Dữ liệu demo</h2>
        <p class="card-sub" style="margin-bottom:12px">Xóa mọi thay đổi và tạo lại dữ liệu mẫu ban đầu (chỉ có ở bản demo).</p>
        <button class="btn danger-ghost" type="button" id="reset">${icon('refresh')}Đặt lại dữ liệu demo</button></div>` : ''}
    </form>`;
  let pick = s.theme;
  $$('[data-theme-id]').forEach(b => b.onclick = () => { pick = b.dataset.themeId; $$('[data-theme-id]').forEach(x => x.setAttribute('aria-checked', String(x === b))); });
  const lines = (v) => v.split('\n').map(x => x.trim()).filter(Boolean);
  $('#setForm').onsubmit = async (e) => {
    e.preventDefault();
    const settings = {
      theme: pick, siteTitle: $('#sTitle').value.trim(), voteUrl: $('#sVote').value.trim(), announcement: $('#sAnn').value.trim(),
      voteSteps: lines($('#sSteps').value), guide: lines($('#sGuide').value),
      maxPerEntry: +$('#sMaxE').value, maxPerDay: +$('#sMaxD').value, tier1Min: +$('#sT1').value, fullQuota: +$('#sQ').value,
      publicNumbers: $('#sPub').value, topSize: +$('#sTop').value, showTop: $('#sShowTop').checked
    };
    const x = await busy($('#sSave'), () => api('admin.settings.save', { settings }));
    if (!x.ok) { $('#sErr').textContent = x.message; return; }
    $('#sErr').textContent = '';
    state.settings = x.settings;
    try { localStorage.setItem('gst_site_theme', x.settings.theme); } catch (er) { /* bỏ qua */ }
    theme.setSiteDefault(x.settings.theme);
    $('#siteName').textContent = x.settings.siteTitle;
    toast('Đã lưu cài đặt.', 'ok');
  };
  $('#reset') && ($('#reset').onclick = async () => {
    if (!await confirmDialog({ title: 'Đặt lại dữ liệu demo?', message: 'Mọi lượt nhập, thành viên, hạng mục và cài đặt bạn đã thay đổi trong bản demo sẽ bị xóa và tạo lại dữ liệu mẫu.', okText: 'Đặt lại', danger: true })) return;
    await api('admin.reset'); toast('Đã đặt lại dữ liệu demo.', 'ok'); setTimeout(() => location.reload(), 600);
  });
}

// ==================================================================== khởi động
async function boot() {
  chrome();
  if (!getToken()) { gate('login'); return; }
  root().innerHTML = `<div class="card gate">${icon('refresh')}Đang tải…</div>`;
  const r = await api('me');
  if (!r.ok) { gate('login'); return; }
  state.me = r.me; chrome();
  if (r.me.role !== 'admin') { gate('forbidden'); return; }
  const [pub, set] = await Promise.all([api('public'), api('admin.settings'), loadCats()]);
  if (pub.ok) { $('#siteName').textContent = pub.data.settings.siteTitle; }
  if (set.ok) state.settings = set.settings;
  layout();
  go((location.hash || '').slice(1) || 'tong-quan', false);
}
try { theme.setSiteDefault(localStorage.getItem('gst_site_theme') || 'default'); } catch (e) { theme.apply(); }
onAuthExpired(() => { toast('Phiên đăng nhập đã hết hạn.', 'error'); state.me = null; boot(); });
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (state.me && id !== state.sec) go(id, false); });
boot();
