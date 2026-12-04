// =====================================================================================
// BACKEND GIẢ LẬP cho bản demo Phase 1.
// Chạy hoàn toàn trong trình duyệt, dữ liệu lưu ở localStorage.
// Đây cũng là ĐẶC TẢ NGHIỆP VỤ cho Worker Phase 2: mỗi action ở đây sẽ có một handler
// tương ứng trong Worker (D1 + R2), cùng tên action, cùng dữ liệu vào/ra (xem docs/03-api-va-phase-2.md).
// =====================================================================================
import { genGiftSVG } from './gift-art.js';

const KEY = 'gst_db_v1';
const VN_OFFSET = 7 * 3600 * 1000;

export const vnDay = (t = Date.now()) => new Date(t + VN_OFFSET).toISOString().slice(0, 10);
const addDays = (day, n) => { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const weekStart = (day) => { const d = new Date(day + 'T00:00:00Z'); return addDays(day, -((d.getUTCDay() + 6) % 7)); };
// mốc 0h giờ VN của một ngày, tính bằng ms UTC
const dayStartTs = (day) => Date.parse(day + 'T00:00:00Z') - VN_OFFSET;

class ApiError extends Error { constructor(code, message) { super(message); this.code = code; } }
const fail = (code, message) => { throw new ApiError(code, message); };

// ----------------------------------------------------------------------------- dữ liệu mẫu
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const FAN_NAMES = ['Thịnh Ơi', 'Mây Lang Thang', 'Sao Mai', 'Bé Cam', 'Hạ Vy', 'Anh Thư', 'Tiểu Long', 'Mít Ướt', 'Khánh Linh', 'Gấu Trúc',
  'Nhím Con', 'Phương Nam', 'Bông Gòn', 'Trà Sữa', 'Minh Châu', 'Hoa Sữa', 'Cún Bông', 'Đông Nghi', 'Lam Thủy', 'Kẹo Dẻo',
  'Ngân Hà', 'Thỏ Bảy Màu', 'Gió Bấc', 'Bảo Ngọc', 'Hướng Dương', 'Mèo Mập', 'Diệp Anh', 'Trăng Khuyết', 'Lúa Non', 'Tuyết Mai',
  'Cỏ May', 'Mưa Ngâu', 'An Nhiên', 'Vân Khánh', 'Bánh Bao', 'Hải Đăng'];

export const DEFAULT_SETTINGS = {
  siteTitle: 'Góp Sao Thắp Sáng',
  theme: 'default',
  voteUrl: 'https://giaimaivang.com.vn/de-cu-giai-mai-vang.htm',
  voteSteps: [
    'Mở trang bình chọn chính thức, đăng nhập và kiểm tra bạn còn lượt vote.',
    'Chọn hạng mục, bấm "Sao chép" ở từng ô bên dưới rồi dán vào ô tương ứng trong form.',
    'Gửi bình chọn xong thì quay lại đây ghi số sao để cả fandom cùng thấy.'
  ],
  guide: [
    'Đăng nhập bằng Google rồi đặt một tên hiển thị. Tên này hiện trên bảng xếp hạng, Gmail của bạn luôn được giữ kín.',
    'Ở thẻ "Góp sao": bình chọn trên trang chính thức trước, sau đó nhập số lượt vừa vote (1 vote = 1 sao) rồi bấm Gửi.',
    'Nhập nhầm? Bạn được sửa (1 lần/ngày) hoặc xóa lần nhập gần nhất của mỗi hạng mục trong ngày.',
    'Thẻ "Bảng sáng" cho thấy cả fandom đã thắp sáng được bao nhiêu và Top fan hôm nay / tuần này.',
    'Góp đủ sao mỗi ngày để nhận ảnh quà tri ân. Mỗi mức quà một bộ ảnh khác nhau.'
  ],
  announcement: 'Vòng bình chọn đang diễn ra. Mỗi ngày vote đủ lượt để giữ ánh sáng cho Thịnh nhé!',
  publicNumbers: 'percent',   // 'percent': khách và fan thường chỉ thấy %; 'full': ai cũng thấy số tuyệt đối
  showTop: true,
  topSize: 10,
  maxPerEntry: 500,
  maxPerDay: 0,               // 0 = không giới hạn
  tier1Min: 6,                // tổng hôm nay >= mốc này: quà mức 1
  fullQuota: 60               // đúng mốc này: quà mức 2; vượt mốc: quà mức 3
};

function seed() {
  const r = rng(20261204);
  const now = Date.now(), today = vnDay(now);
  const db = {
    v: 1,
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    categories: [
      { ma: 'NCS', ten: 'Nam ca sĩ được yêu thích nhất', tenNgan: 'Nam ca sĩ', mucTieu: 0, active: true,
        vote: { hangMuc: 'Nam ca sĩ được yêu thích nhất', ten: 'Vương Quốc Thịnh', voi: 'Tên ca khúc đề cử' } },
      { ma: 'MV', ten: 'MV được yêu thích nhất', tenNgan: 'MV', mucTieu: 0, active: true,
        vote: { hangMuc: 'MV được yêu thích nhất', ten: 'Vương Quốc Thịnh', voi: 'Tên MV đề cử' } },
      { ma: 'CK', ten: 'Ca khúc được yêu thích nhất', tenNgan: 'Ca khúc', mucTieu: 0, active: true,
        vote: { hangMuc: 'Ca khúc được yêu thích nhất', ten: 'Vương Quốc Thịnh', voi: 'Tên ca khúc đề cử' } }
    ],
    users: [],
    entries: [],
    edits: {},
    gifts: []
  };
  // kho quà mẫu: ảnh vẽ bằng SVG (Phase 2: ảnh thật trên R2)
  [[1, 6], [2, 3], [3, 5]].forEach(([tier, n]) => { for (let i = 0; i < n; i++) db.gifts.push({ id: `g${tier}_${i}`, tier, src: `gen:${tier}:${i}` }); });

  const mkUser = (email, name, role, createdDaysAgo) => {
    const u = { id: uid('u'), sub: 'demo-' + email, email, name, role, banned: false, createdAt: now - createdDaysAgo * 864e5 };
    db.users.push(u); return u;
  };
  const fans = FAN_NAMES.map((n, i) => mkUser(`fan${i + 1}@gmail.com`, n, i === 0 ? 'core' : 'fan', 30));
  const saoBang = mkUser('saobang.demo@gmail.com', 'Sao Băng', 'fan', 20);
  mkUser('admin.demo@gmail.com', 'Ban Quản Trị', 'admin', 40);

  const pickAmount = (q) => { const x = r(); if (x < 0.42) return q; if (x < 0.72) return 10 + Math.floor(r() * (q - 10)); if (x < 0.9) return q + 1 + Math.floor(r() * 120); return 1 + Math.floor(r() * 9); };
  const people = fans.map((u, i) => ({ u, zeal: i < 8 ? 0.9 : i < 20 ? 0.65 : 0.35 })).concat([{ u: saoBang, zeal: 0.95 }]);
  for (let d = 13; d >= 0; d--) {
    const day = addDays(today, -d), start = dayStartTs(day);
    const end = d === 0 ? now : start + 864e5;
    for (const { u, zeal } of people) {
      if (r() > zeal) continue;
      for (const c of db.categories) {
        if (r() > (c.ma === 'NCS' ? 0.9 : c.ma === 'MV' ? 0.7 : 0.55)) continue;
        const at = start + Math.floor(r() * (end - start));
        if (at > now) continue;
        db.entries.push({ id: uid('e'), userId: u.id, ma: c.ma, amount: pickAmount(60), day, at, editedAt: null, deleted: false });
      }
    }
  }
  // một lượt bất thường để trang admin có cái mà soi
  db.entries.push({ id: uid('e'), userId: fans[27].id, ma: 'NCS', amount: 480, day: today, at: now - 3600e3, editedAt: null, deleted: false });
  // đặt mục tiêu để thanh năng lượng có đủ trạng thái: đang lên, còn xa, đã vượt
  const ratio = { NCS: 0.74, MV: 0.46, CK: 1.07 };
  for (const c of db.categories) {
    const sum = db.entries.filter(e => e.ma === c.ma).reduce((s, e) => s + e.amount, 0);
    c.mucTieu = Math.max(1000, Math.round(sum / ratio[c.ma] / 500) * 500);
  }
  db.entries.sort((a, b) => a.at - b.at);
  return db;
}

// ----------------------------------------------------------------------------- lưu trữ
function load() {
  try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); if (d && d.v === 1) return d; } } catch (e) { /* hỏng thì tạo lại */ }
  const d = seed(); save(d); return d;
}
function save(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); }
  catch (e) { fail('DAY_BO_NHO', 'Bộ nhớ trình duyệt đã đầy (bản demo). Hãy xóa bớt ảnh quà hoặc đặt lại dữ liệu demo.'); }
}
export function resetDemo() { localStorage.removeItem(KEY); }

// ----------------------------------------------------------------------------- tiện ích nghiệp vụ
function parseToken(token) {
  if (!token) return null;
  try {
    const p = JSON.parse(decodeURIComponent(escape(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))));
    if (!p.sub || !p.email || (p.exp && p.exp * 1000 < Date.now())) return null;
    return p;
  } catch (e) { return null; }
}
function currentUser(db, token, adminEmails) {
  const p = parseToken(token);
  if (!p) return null;
  let u = db.users.find(x => x.sub === p.sub) || db.users.find(x => x.email === p.email);
  if (!u) {
    u = { id: uid('u'), sub: p.sub, email: p.email, name: '', role: adminEmails.includes(p.email) ? 'admin' : 'fan', banned: false, createdAt: Date.now() };
    db.users.push(u);
  }
  return u;
}
const isPrivileged = (u) => !!u && (u.role === 'admin' || u.role === 'core');
const liveEntries = (db) => { const banned = new Set(db.users.filter(u => u.banned).map(u => u.id)); return db.entries.filter(e => !e.deleted && !banned.has(e.userId)); };
const sum = (arr) => arr.reduce((s, e) => s + e.amount, 0);
const activeCats = (db) => db.categories.filter(c => c.active);
const userName = (db, id) => (db.users.find(u => u.id === id) || {}).name || 'Ẩn danh';
const round1 = (x) => Math.round(x * 10) / 10;

function giftTier(s, today) { return today < s.tier1Min ? 0 : today < s.fullQuota ? 1 : today === s.fullQuota ? 2 : 3; }

function itemFor(db, user, ma) {
  const today = vnDay();
  const mine = db.entries.filter(e => e.userId === user.id && e.ma === ma && !e.deleted);
  const last = mine.reduce((a, e) => (!a || e.at > a.at ? e : a), null);
  const editedToday = !!db.edits[`${user.id}|${ma}|${today}`];
  return {
    today: sum(mine.filter(e => e.day === today)),
    total: sum(mine),
    last: last ? { id: last.id, amount: last.amount, at: last.at, edited: !!last.editedAt,
      canEdit: last.day === today && !editedToday, canDelete: last.day === today } : null,
    editedToday
  };
}
function streakOf(db, user) {
  const days = new Set(db.entries.filter(e => e.userId === user.id && !e.deleted).map(e => e.day));
  let day = vnDay(), n = 0;
  if (!days.has(day)) day = addDays(day, -1);
  while (days.has(day)) { n++; day = addDays(day, -1); }
  return n;
}
function topList(db, entries, size, full, me) {
  const by = new Map();
  for (const e of entries) {
    const o = by.get(e.userId) || { userId: e.userId, so: 0, first: e.at };
    o.so += e.amount; o.first = Math.min(o.first, e.at); by.set(e.userId, o);
  }
  return [...by.values()].sort((a, b) => b.so - a.so || a.first - b.first).slice(0, size)
    .map((o, i) => ({ hang: i + 1, ten: userName(db, o.userId), so: full ? o.so : undefined, me: !!me && o.userId === me.id }));
}
function cleanName(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function validAmount(n, max) {
  if (!Number.isInteger(n) || n < 1) fail('SO_KHONG_HOP_LE', 'Số sao phải là số nguyên từ 1 trở lên.');
  if (max && n > max) fail('SO_KHONG_HOP_LE', `Mỗi lần nhập tối đa ${max.toLocaleString('vi-VN')} sao. Nếu bạn vote nhiều hơn, hãy chia thành nhiều lần.`);
}
function needUser(u) { if (!u) fail('AUTH', 'Bạn cần đăng nhập.'); if (u.banned) fail('KHOA', 'Tài khoản của bạn đang bị tạm khóa. Liên hệ ban quản trị nếu có nhầm lẫn.'); return u; }
function needAdmin(u) { needUser(u); if (u.role !== 'admin') fail('FORBIDDEN', 'Bạn không có quyền quản trị.'); return u; }
function lastEntryOf(db, user, ma) {
  return db.entries.filter(e => e.userId === user.id && e.ma === ma && !e.deleted).reduce((a, e) => (!a || e.at > a.at ? e : a), null);
}
function publicSettings(s) {
  const { siteTitle, theme, voteUrl, voteSteps, guide, announcement, showTop, maxPerEntry, tier1Min, fullQuota } = s;
  return { siteTitle, theme, voteUrl, voteSteps, guide, announcement, showTop, maxPerEntry, tier1Min, fullQuota };
}
function giftSrc(g) { if (g.src.startsWith('gen:')) { const [, t, i] = g.src.split(':'); return genGiftSVG(+t, +i); } return g.src; }
function csvCell(v) { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }

// ----------------------------------------------------------------------------- các action
const A = {};

A.public = (db, me) => {
  const s = db.settings, today = vnDay(), ws = weekStart(today);
  const full = s.publicNumbers === 'full' || isPrivileged(me);
  const live = liveEntries(db);
  return {
    data: {
      settings: publicSettings(s),
      full,
      updatedAt: Date.now(),
      categories: activeCats(db).map(c => {
        const mine = live.filter(e => e.ma === c.ma), tdy = mine.filter(e => e.day === today);
        const tong = sum(mine), pct = c.mucTieu > 0 ? tong / c.mucTieu * 100 : 0;
        return {
          ma: c.ma, ten: c.ten, tenNgan: c.tenNgan, vote: c.vote,
          pct: round1(pct), vuot: pct > 100,
          nguoiHomNay: new Set(tdy.map(e => e.userId)).size,
          tong: full ? tong : undefined, mucTieu: full ? c.mucTieu : undefined, homNay: full ? sum(tdy) : undefined,
          topNgay: s.showTop ? topList(db, tdy, s.topSize, full, me) : [],
          topTuan: s.showTop ? topList(db, mine.filter(e => e.day >= ws), s.topSize, full, me) : []
        };
      })
    }
  };
};

A.me = (db, me) => {
  needUser(me);
  const gifts = { 1: [], 2: [], 3: [] };
  db.gifts.forEach(g => gifts[g.tier] && gifts[g.tier].push(g.id));
  const items = {};
  activeCats(db).forEach(c => { items[c.ma] = itemFor(db, me, c.ma); });
  return { me: { email: me.email, name: me.name, hasName: !!me.name, role: me.role, streak: streakOf(db, me) }, items, gifts };
};

A.setName = (db, me, { name }) => {
  needUser(me);
  const n = cleanName(name);
  if (n.length < 2 || n.length > 24) fail('TEN', 'Tên hiển thị dài từ 2 đến 24 ký tự.');
  if (/[@<>]/.test(n)) fail('TEN', 'Tên không được chứa @, < hoặc >.');
  if (db.users.some(u => u.id !== me.id && u.name.toLowerCase() === n.toLowerCase())) fail('TEN_TRUNG', 'Tên này đã có người dùng, bạn chọn tên khác nhé.');
  me.name = n;
  return { me: A.me(db, me).me, dirty: true };
};

A.submit = (db, me, { ma, amount }) => {
  needUser(me);
  if (!me.name) fail('CHUA_DAT_TEN', 'Bạn cần đặt tên hiển thị trước.');
  const c = activeCats(db).find(x => x.ma === ma); if (!c) fail('HANG_MUC', 'Hạng mục không tồn tại hoặc đã đóng.');
  const s = db.settings, n = Number(amount);
  validAmount(n, s.maxPerEntry);
  const before = itemFor(db, me, ma).today;
  if (s.maxPerDay && before + n > s.maxPerDay) fail('VUOT_TRAN', `Mỗi ngày mỗi hạng mục tối đa ${s.maxPerDay} sao. Hôm nay bạn đã góp ${before}.`);
  const now = Date.now();
  db.entries.push({ id: uid('e'), userId: me.id, ma, amount: n, day: vnDay(now), at: now, editedAt: null, deleted: false });
  const item = itemFor(db, me, ma);
  const tier = giftTier(s, item.today);
  const pool = db.gifts.filter(g => g.tier === tier);
  const gift = tier && pool.length ? { tier, id: pool[Math.floor(Math.random() * pool.length)].id } : (tier ? { tier, id: null } : null);
  return { item, ten: c.ten, tenNgan: c.tenNgan, gift, streak: streakOf(db, me), dirty: true };
};

A.edit = (db, me, { ma, id, amount }) => {
  needUser(me);
  const last = lastEntryOf(db, me, ma), today = vnDay();
  if (!last || last.id !== id) fail('KHONG_PHAI_CUOI', 'Chỉ sửa được lần nhập gần nhất.');
  if (last.day !== today) fail('QUA_NGAY', 'Lần nhập này đã qua ngày, không sửa được nữa.');
  if (db.edits[`${me.id}|${ma}|${today}`]) fail('DA_SUA', 'Hôm nay bạn đã dùng lượt sửa của hạng mục này.');
  const n = Number(amount); validAmount(n, db.settings.maxPerEntry);
  last.amount = n; last.editedAt = Date.now();
  db.edits[`${me.id}|${ma}|${today}`] = true;
  return { item: itemFor(db, me, ma), dirty: true };
};

A.delete = (db, me, { ma, id }) => {
  needUser(me);
  const last = lastEntryOf(db, me, ma);
  if (!last || last.id !== id) fail('KHONG_PHAI_CUOI', 'Chỉ xóa được lần nhập gần nhất.');
  if (last.day !== vnDay()) fail('QUA_NGAY', 'Lần nhập này đã qua ngày, không xóa được nữa.');
  last.deleted = true;
  return { item: itemFor(db, me, ma), dirty: true };
};

A.history = (db, me) => {
  needUser(me);
  const mine = db.entries.filter(e => e.userId === me.id && !e.deleted).sort((a, b) => b.at - a.at);
  const today = vnDay(), cats = db.categories;
  const daily = [];
  for (let i = 13; i >= 0; i--) { const d = addDays(today, -i); daily.push({ day: d, amount: sum(mine.filter(e => e.day === d)) }); }
  return {
    entries: mine.slice(0, 200).map(e => ({ id: e.id, ma: e.ma, tenNgan: (cats.find(c => c.ma === e.ma) || {}).tenNgan || e.ma, amount: e.amount, at: e.at, edited: !!e.editedAt })),
    daily,
    totals: cats.filter(c => c.active).map(c => ({ ma: c.ma, tenNgan: c.tenNgan, total: sum(mine.filter(e => e.ma === c.ma)) })),
    activeDays: new Set(mine.map(e => e.day)).size,
    streak: streakOf(db, me)
  };
};

A.gift = (db, me, { id }) => {
  const g = db.gifts.find(x => x.id === id); if (!g) fail('KHONG_THAY', 'Không tìm thấy ảnh quà.');
  return { id: g.id, tier: g.tier, src: giftSrc(g) };
};

// ---- quản trị
A['admin.overview'] = (db, me) => {
  needAdmin(me);
  const live = liveEntries(db), today = vnDay(), s = db.settings;
  const series = [];
  for (let i = 13; i >= 0; i--) {
    const d = addDays(today, -i), row = { day: d };
    db.categories.forEach(c => { row[c.ma] = sum(live.filter(e => e.day === d && e.ma === c.ma)); });
    series.push(row);
  }
  const suspicious = db.entries.filter(e => !e.deleted && e.amount > s.fullQuota * 3).sort((a, b) => b.at - a.at).slice(0, 8)
    .map(e => ({ id: e.id, ten: userName(db, e.userId), ma: e.ma, amount: e.amount, at: e.at }));
  return {
    categories: db.categories.map(c => {
      const m = live.filter(e => e.ma === c.ma), tong = sum(m);
      return { ma: c.ma, tenNgan: c.tenNgan, active: c.active, tong, mucTieu: c.mucTieu, pct: round1(c.mucTieu ? tong / c.mucTieu * 100 : 0), homNay: sum(m.filter(e => e.day === today)) };
    }),
    fans: db.users.filter(u => u.name).length,
    activeToday: new Set(live.filter(e => e.day === today).map(e => e.userId)).size,
    entriesToday: live.filter(e => e.day === today).length,
    starsToday: sum(live.filter(e => e.day === today)),
    series,
    suspicious,
    topAllTime: topList(db, live, 5, true, null)
  };
};

A['admin.entries'] = (db, me, { ma = '', day = '', q = '', status = 'live', page = 1, size = 30 }) => {
  needAdmin(me);
  const qq = cleanName(q).toLowerCase();
  const users = new Map(db.users.map(u => [u.id, u]));
  let list = db.entries.filter(e =>
    (!ma || e.ma === ma) && (!day || e.day === day) &&
    (status === 'all' || (status === 'deleted' ? e.deleted : !e.deleted)) &&
    (!qq || (users.get(e.userId)?.name || '').toLowerCase().includes(qq) || (users.get(e.userId)?.email || '').toLowerCase().includes(qq)));
  list.sort((a, b) => b.at - a.at);
  const total = list.length;
  list = list.slice((page - 1) * size, page * size);
  return {
    total, page, size,
    rows: list.map(e => { const u = users.get(e.userId) || {}; return { id: e.id, ma: e.ma, amount: e.amount, at: e.at, day: e.day, edited: !!e.editedAt, deleted: e.deleted, ten: u.name || '(chưa đặt tên)', email: u.email, banned: !!u.banned, flag: e.amount > db.settings.fullQuota * 3 }; })
  };
};
A['admin.entry.update'] = (db, me, { id, amount }) => {
  needAdmin(me); const e = db.entries.find(x => x.id === id); if (!e) fail('KHONG_THAY', 'Không tìm thấy lượt nhập.');
  const n = Number(amount); validAmount(n, 0); e.amount = n; e.editedAt = Date.now(); return { dirty: true };
};
A['admin.entry.delete'] = (db, me, { id, restore }) => {
  needAdmin(me); const e = db.entries.find(x => x.id === id); if (!e) fail('KHONG_THAY', 'Không tìm thấy lượt nhập.');
  e.deleted = !restore; return { dirty: true };
};

A['admin.users'] = (db, me, { q = '' }) => {
  needAdmin(me);
  const qq = cleanName(q).toLowerCase();
  return {
    rows: db.users.filter(u => !qq || u.name.toLowerCase().includes(qq) || u.email.toLowerCase().includes(qq)).map(u => {
      const m = db.entries.filter(e => e.userId === u.id && !e.deleted);
      return { id: u.id, name: u.name, email: u.email, role: u.role, banned: u.banned, total: sum(m), entries: m.length, lastAt: m.reduce((a, e) => Math.max(a, e.at), 0) || null, createdAt: u.createdAt };
    }).sort((a, b) => b.total - a.total)
  };
};
A['admin.user.update'] = (db, me, { id, name, role, banned }) => {
  needAdmin(me);
  const u = db.users.find(x => x.id === id); if (!u) fail('KHONG_THAY', 'Không tìm thấy thành viên.');
  if (u.id === me.id && (role && role !== 'admin' || banned)) fail('TU_KHOA', 'Bạn không thể tự hạ quyền hoặc tự khóa chính mình.');
  if (name !== undefined) {
    const n = cleanName(name);
    if (n && (n.length < 2 || n.length > 24)) fail('TEN', 'Tên hiển thị dài từ 2 đến 24 ký tự.');
    if (n && db.users.some(x => x.id !== u.id && x.name.toLowerCase() === n.toLowerCase())) fail('TEN_TRUNG', 'Tên này đã có người dùng.');
    u.name = n;
  }
  if (role) { if (!['fan', 'core', 'admin'].includes(role)) fail('ROLE', 'Vai trò không hợp lệ.'); u.role = role; }
  if (banned !== undefined) u.banned = !!banned;
  return { dirty: true };
};

A['admin.categories'] = (db, me) => { needAdmin(me); return { rows: db.categories.map(c => ({ ...c, count: db.entries.filter(e => e.ma === c.ma && !e.deleted).length })) }; };
A['admin.category.save'] = (db, me, { cat, isNew }) => {
  needAdmin(me);
  const ma = String(cat.ma || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{2,8}$/.test(ma)) fail('MA', 'Mã hạng mục gồm 2–8 chữ cái in hoa hoặc số, ví dụ NCS.');
  const ten = cleanName(cat.ten), tenNgan = cleanName(cat.tenNgan);
  if (!ten || !tenNgan) fail('TEN', 'Cần nhập tên đầy đủ và tên ngắn.');
  const mucTieu = Number(cat.mucTieu); if (!Number.isInteger(mucTieu) || mucTieu < 1) fail('MUC_TIEU', 'Mục tiêu là số nguyên lớn hơn 0.');
  const vote = { hangMuc: cleanName(cat.vote?.hangMuc), ten: cleanName(cat.vote?.ten), voi: cleanName(cat.vote?.voi) };
  const ex = db.categories.find(c => c.ma === ma);
  if (isNew && ex) fail('MA_TRUNG', 'Mã hạng mục đã tồn tại.');
  if (!isNew && !ex) fail('KHONG_THAY', 'Không tìm thấy hạng mục.');
  const data = { ma, ten, tenNgan, mucTieu, active: cat.active !== false, vote };
  if (ex) Object.assign(ex, data); else db.categories.push(data);
  return { dirty: true };
};
A['admin.category.delete'] = (db, me, { ma }) => {
  needAdmin(me);
  if (db.entries.some(e => e.ma === ma)) fail('CO_DU_LIEU', 'Hạng mục đã có lượt nhập, không xóa được. Hãy tắt "Đang mở" để ẩn nó.');
  db.categories = db.categories.filter(c => c.ma !== ma); return { dirty: true };
};
A['admin.category.move'] = (db, me, { ma, dir }) => {
  needAdmin(me);
  const i = db.categories.findIndex(c => c.ma === ma), j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= db.categories.length) return {};
  [db.categories[i], db.categories[j]] = [db.categories[j], db.categories[i]]; return { dirty: true };
};

A['admin.gifts'] = (db, me) => { needAdmin(me); return { rows: db.gifts.map(g => ({ id: g.id, tier: g.tier, src: giftSrc(g), sample: g.src.startsWith('gen:') })) }; };
A['admin.gift.add'] = (db, me, { tier, src }) => {
  needAdmin(me);
  if (![1, 2, 3].includes(Number(tier))) fail('TIER', 'Mức quà không hợp lệ.');
  if (!/^data:image\//.test(src || '')) fail('ANH', 'Ảnh không hợp lệ.');
  db.gifts.push({ id: uid('g'), tier: Number(tier), src }); return { dirty: true };
};
A['admin.gift.delete'] = (db, me, { id }) => { needAdmin(me); db.gifts = db.gifts.filter(g => g.id !== id); return { dirty: true }; };

A['admin.settings'] = (db, me) => { needAdmin(me); return { settings: db.settings }; };
A['admin.settings.save'] = (db, me, { settings }) => {
  needAdmin(me);
  const s = { ...db.settings, ...settings };
  ['maxPerEntry', 'maxPerDay', 'tier1Min', 'fullQuota', 'topSize'].forEach(k => { s[k] = Math.max(0, Math.floor(Number(s[k]) || 0)); });
  if (s.tier1Min < 1 || s.fullQuota <= s.tier1Min) fail('MOC_QUA', 'Mốc quà mức 1 phải nhỏ hơn mốc "đủ lượt".');
  if (!s.maxPerEntry) fail('MAX', 'Số sao tối đa mỗi lần phải lớn hơn 0.');
  s.topSize = Math.min(20, Math.max(3, s.topSize));
  s.voteSteps = (s.voteSteps || []).map(cleanName).filter(Boolean);
  s.guide = (s.guide || []).map(cleanName).filter(Boolean);
  db.settings = s; return { settings: s, dirty: true };
};
A['admin.export'] = (db, me) => {
  needAdmin(me);
  const users = new Map(db.users.map(u => [u.id, u]));
  const head = ['id', 'thoi_gian', 'ngay_vn', 'hang_muc', 'so_sao', 'ten_hien_thi', 'email', 'da_sua', 'da_xoa'];
  const rows = db.entries.slice().sort((a, b) => a.at - b.at).map(e => { const u = users.get(e.userId) || {}; return [e.id, new Date(e.at).toISOString(), e.day, e.ma, e.amount, u.name, u.email, e.editedAt ? 1 : 0, e.deleted ? 1 : 0]; });
  return { csv: '﻿' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\n') };
};
A['admin.reset'] = (db, me) => { needAdmin(me); return { reset: true }; };

// ----------------------------------------------------------------------------- cổng vào
export async function handle(body, token, cfg) {
  await new Promise(r => setTimeout(r, 160 + Math.random() * 260));   // giả lập độ trễ mạng
  const db = load();   // đọc lại mỗi lần: nhiều tab (fan + admin) dùng chung một "database"
  try {
    const fn = A[body.action]; if (!fn) fail('ACTION', 'Action không tồn tại: ' + body.action);
    const me = currentUser(db, token, cfg.DEMO_ADMIN_EMAILS || []);
    const out = fn(db, me, body) || {};
    if (out.reset) { resetDemo(); load(); return { ok: true }; }
    if (out.dirty || me) save(db);   // lần đăng nhập đầu cũng tạo user mới
    delete out.dirty;
    return JSON.parse(JSON.stringify({ ok: true, ...out }));
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, error: e.code, message: e.message };
    console.error(e); return { ok: false, error: 'LOI', message: 'Có lỗi xảy ra: ' + e.message };
  }
}
