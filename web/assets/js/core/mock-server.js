// =====================================================================================
// BACKEND GIẢ LẬP cho bản demo Phase 1 (chạy trong trình duyệt, dữ liệu ở localStorage).
// Đây cũng là ĐẶC TẢ NGHIỆP VỤ cho Worker Phase 2: mỗi action ở đây sẽ có handler cùng tên,
// cùng dữ liệu vào/ra trong Worker (D1). Xem README, mục "Hợp đồng API".
//
// Mô hình: fan tự bình chọn bằng TÀI KHOẢN CỦA CHÍNH MÌNH trên trang chính thức.
// Mỗi "phiên" là một lượt đi bình chọn qua tất cả hạng mục đang mở; fan đánh dấu từng hạng mục
// Thành công / Lỗi rồi lưu báo cáo. Có hạn mức phiên/ngày và giãn cách giữa 2 phiên.
// =====================================================================================

const KEY = 'gst_db_v2';
const VN_OFFSET = 7 * 3600 * 1000;
export const vnDay = (t = Date.now()) => new Date(t + VN_OFFSET).toISOString().slice(0, 10);
const addDays = (day, n) => { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const weekStart = (day) => { const d = new Date(day + 'T00:00:00Z'); return addDays(day, -((d.getUTCDay() + 6) % 7)); };
const vnHour = (t) => new Date(t + VN_OFFSET).getUTCHours();

class ApiError extends Error { constructor(code, message) { super(message); this.code = code; } }
const fail = (code, message) => { throw new ApiError(code, message); };

export const STATUS = { PENDING: 'pending', APPROVED: 'approved', LOCKED: 'locked' };
export const REPORT = { NONE: 'none', OK: 'ok', ERR: 'err' };

export const DEFAULT_SETTINGS = {
  siteTitle: 'Góp Sao Thắp Sáng',
  theme: 'default',
  announcement: 'Vòng bình chọn đang diễn ra. Mỗi ngày vote đủ lượt để giữ ánh sáng cho Thịnh nhé!',
  voteUrl: 'https://giaimaivang.com.vn/de-cu-giai-mai-vang.htm',
  sessionsPerDay: 6,     // số phiên tối đa mỗi người mỗi ngày
  cooldownMin: 30,       // phút giãn cách giữa 2 lần bắt đầu phiên
  topSize: 10,
  requireApproval: true  // false: đăng ký xong được duyệt luôn
};

// ----------------------------------------------------------------------------- dữ liệu mẫu
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 10);
const FAN_NAMES = ['Thịnh Ơi', 'Mây Lang Thang', 'Sao Mai', 'Bé Cam', 'Hạ Vy', 'Anh Thư', 'Tiểu Long', 'Mít Ướt', 'Khánh Linh', 'Gấu Trúc',
  'Nhím Con', 'Phương Nam', 'Bông Gòn', 'Trà Sữa', 'Minh Châu', 'Hoa Sữa', 'Cún Bông', 'Đông Nghi', 'Lam Thủy', 'Kẹo Dẻo',
  'Ngân Hà', 'Thỏ Bảy Màu', 'Gió Bấc', 'Bảo Ngọc', 'Hướng Dương', 'Mèo Mập', 'Diệp Anh', 'Trăng Khuyết', 'Lúa Non', 'Tuyết Mai'];

function newSessionId(db, day) {
  db.seq = (db.seq || 100) + 1;
  return 'P' + day.slice(2).replace(/-/g, '') + '-' + db.seq;
}

function seed() {
  const r = rng(20261205);
  const now = Date.now(), today = vnDay(now);
  const db = {
    v: 2, seq: 100,
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    categories: [
      { id: 'NCS', name: 'Nam ca sĩ được yêu thích nhất', active: true, fields: [['Hạng mục', 'Nam ca sĩ được yêu thích nhất'], ['Đề cử', 'Vương Quốc Thịnh']] },
      { id: 'CK', name: 'Ca khúc được yêu thích nhất', active: true, fields: [['Hạng mục', 'Ca khúc được yêu thích nhất'], ['Đề cử', 'Vương Quốc Thịnh'], ['Tác phẩm', 'Tên ca khúc đề cử']] },
      { id: 'MV', name: 'MV được yêu thích nhất', active: true, fields: [['Hạng mục', 'MV được yêu thích nhất'], ['Đề cử', 'Vương Quốc Thịnh'], ['Tác phẩm', 'Tên MV đề cử']] }
    ],
    users: [],
    sessions: []
  };
  const mkUser = (email, zalo, status, role = 'fan', daysAgo = 20) => {
    const u = { id: uid('u'), email, zalo, status, role, createdAt: now - daysAgo * 864e5, approvedAt: status === STATUS.APPROVED ? now - (daysAgo - 1) * 864e5 : null };
    db.users.push(u); return u;
  };
  // Phiên trong quá khứ: đã báo cáo xong; tỉ lệ lỗi nhỏ
  const pastSession = (u, day, hour, errRate) => {
    const t = Date.parse(day + 'T00:00:00Z') - VN_OFFSET + hour * 3600e3 + Math.floor(r() * 50) * 60e3;
    const items = db.categories.map(c => ({ catId: c.id, report: r() < errRate ? REPORT.ERR : REPORT.OK }));
    db.sessions.push({ id: newSessionId(db, day), userId: u.id, day, createdAt: t, doneAt: t + 8 * 60e3, items });
  };

  mkUser('admin.demo@gmail.com', 'Ban Quản Trị', STATUS.APPROVED, 'admin', 30);
  const star = mkUser('saobang.demo@gmail.com', 'Sao Băng', STATUS.APPROVED, 'fan', 21);
  mkUser('cho.duyet@gmail.com', 'Hoa Hướng Dương', STATUS.PENDING, 'fan', 0);
  mkUser('bi.khoa@gmail.com', 'Gió Lạ', STATUS.LOCKED, 'fan', 9);

  // Sao Băng: 14 ngày liên tiếp, hôm nay đã làm 2 phiên
  for (let d = 14; d >= 1; d--) { const n = 3 + Math.floor(r() * 4); for (let k = 0; k < n; k++) pastSession(star, addDays(today, -d), 6 + k * 2, 0.06); }
  const h = vnHour(now);
  if (h >= 2) { pastSession(star, today, Math.max(0, h - 2), 0.05); }

  FAN_NAMES.forEach((name, i) => {
    const u = mkUser(`fan${i + 1}@gmail.com`, name, i < 26 ? STATUS.APPROVED : STATUS.PENDING, 'fan', 3 + Math.floor(r() * 20));
    if (u.status !== STATUS.APPROVED) return;
    const keen = 0.35 + r() * 0.6;
    for (let d = 20; d >= 0; d--) {
      if (r() > keen) continue;
      const day = addDays(today, -d);
      let n = 1 + Math.floor(r() * 6);
      if (d === 0) n = Math.min(n, Math.max(0, Math.floor(h / 3)));
      for (let k = 0; k < n; k++) pastSession(u, day, Math.min(23, 6 + k * 3), 0.04 + r() * 0.12);
    }
  });
  // Vài fan đang có phiên mở dở hôm nay
  db.users.filter(u => u.role === 'fan' && u.status === STATUS.APPROVED).slice(4, 7).forEach(u => {
    db.sessions.push({ id: newSessionId(db, today), userId: u.id, day: today, createdAt: now - 12 * 60e3, doneAt: null,
      items: db.categories.map((c, i) => ({ catId: c.id, report: i === 0 ? REPORT.OK : REPORT.NONE })) });
  });
  return db;
}

let cache = null;
function load() {
  if (cache) return cache;
  try { const raw = localStorage.getItem(KEY); if (raw) { cache = JSON.parse(raw); if (cache.v === 2) return cache; } } catch (e) { /* hỏng thì tạo lại */ }
  cache = seed(); save(); return cache;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { /* đầy bộ nhớ */ } }
export function resetDemo() { cache = seed(); save(); }

// ----------------------------------------------------------------------------- nghiệp vụ
const counts = (s) => {
  const ok = s.items.filter(i => i.report === REPORT.OK).length, err = s.items.filter(i => i.report === REPORT.ERR).length;
  return { ok, err, pending: s.items.length - ok - err };
};
// Phiên của ngày cũ chưa báo cáo xong thì hết hạn lúc 0h
const sessionStatus = (s, today) => s.doneAt ? 'done' : (s.day < today ? 'expired' : 'open');

function publicSession(db, s, today) {
  const cats = Object.fromEntries(db.categories.map(c => [c.id, c]));
  return {
    id: s.id, day: s.day, createdAt: s.createdAt, doneAt: s.doneAt, status: sessionStatus(s, today), ...counts(s),
    items: s.items.map(it => ({ catId: it.catId, name: cats[it.catId]?.name || it.catId, fields: cats[it.catId]?.fields || [], report: it.report }))
  };
}

function quota(db, user, now) {
  const st = db.settings, today = vnDay(now);
  const mine = db.sessions.filter(s => s.userId === user.id && s.day === today).sort((a, b) => b.createdAt - a.createdAt);
  const used = mine.length, limit = st.sessionsPerDay, remaining = Math.max(0, limit - used);
  const open = mine.find(s => !s.doneAt);
  const last = mine[0];
  const waitMs = last ? last.createdAt + st.cooldownMin * 60e3 - now : 0;
  let code = 'OK', reason = '';
  if (!db.categories.some(c => c.active)) { code = 'CLOSED'; reason = 'Hiện chưa có hạng mục nào mở bình chọn.'; }
  else if (open) { code = 'OPEN'; reason = 'Báo cáo xong phiên đang mở rồi mới bắt đầu phiên mới nhé.'; }
  else if (remaining === 0) { code = 'LIMIT'; reason = `Bạn đã làm đủ ${limit} phiên hôm nay. Cảm ơn bạn, hẹn gặp lại sau 0h!`; }
  else if (waitMs > 0) { code = 'WAIT'; reason = `Giãn cách ${st.cooldownMin} phút giữa 2 phiên. Phiên tiếp theo mở sau`; }
  return { used, limit, remaining, canStart: code === 'OK', code, reason, waitSeconds: code === 'WAIT' ? Math.ceil(waitMs / 1000) : 0 };
}

// Chuỗi ngày: ngày có ít nhất 1 phiên báo cáo xong. Hôm nay chưa làm thì chuỗi vẫn giữ từ hôm qua.
function streakOf(db, userId, today) {
  const days = new Set(db.sessions.filter(s => s.userId === userId && s.doneAt).map(s => s.day));
  let cur = 0, d = days.has(today) ? today : addDays(today, -1);
  while (days.has(d)) { cur++; d = addDays(d, -1); }
  const sorted = [...days].sort(); let best = 0, run = 0, prev = null;
  for (const x of sorted) { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; }
  return { streak: cur, best: Math.max(best, cur) };
}

function badgesOf(db, userId, today) {
  const b = [];
  const { streak, best } = streakOf(db, userId, today);
  if (best >= 30) b.push({ id: 'd30', icon: 'trophy', text: '30 ngày bền bỉ' });
  else if (best >= 7) b.push({ id: 'd7', icon: 'flame', text: 'Chuỗi 7 ngày' });
  else if (streak >= 3) b.push({ id: 'd3', icon: 'flame', text: 'Chuỗi 3 ngày' });
  const done = db.sessions.filter(s => s.userId === userId && s.doneAt);
  const tot = done.reduce((a, s) => { const c = counts(s); a.ok += c.ok; a.all += c.ok + c.err; return a; }, { ok: 0, all: 0 });
  if (done.length >= 5 && tot.ok / Math.max(1, tot.all) >= 0.95) b.push({ id: 'acc', icon: 'target', text: 'Chính xác' });
  if (done.some(s => vnHour(s.createdAt) < 7)) b.push({ id: 'early', icon: 'sunrise', text: 'Dậy sớm' });
  const wk = rankings(db, today, 'week').top.slice(0, 3);
  if (wk.some(x => x.userId === userId)) b.push({ id: 'top', icon: 'star', text: 'Top 3 tuần' });
  return b;
}

function rankings(db, today, period) {
  const from = period === 'day' ? today : period === 'week' ? weekStart(today) : '0000';
  const map = new Map();
  for (const s of db.sessions) {
    if (s.day < from || s.day > today) continue;
    const c = counts(s);
    const row = map.get(s.userId) || { userId: s.userId, ok: 0, got: 0, sessions: 0 };
    row.ok += c.ok; row.got += s.items.length; row.sessions++;
    map.set(s.userId, row);
  }
  const users = Object.fromEntries(db.users.map(u => [u.id, u]));
  const rows = [...map.values()].filter(x => users[x.userId] && users[x.userId].status !== STATUS.LOCKED && users[x.userId].role !== 'admin')
    .sort((a, b) => b.ok - a.ok || b.got - a.got || a.userId.localeCompare(b.userId));
  rows.forEach((x, i) => { x.rank = i + 1; x.zalo = users[x.userId].zalo; });
  return { top: rows, total: rows.length };
}

function todayStats(db, today) {
  const ss = db.sessions.filter(s => s.day === today);
  const votes = ss.reduce((a, s) => a + s.items.length, 0);
  const reported = ss.reduce((a, s) => { const c = counts(s); return a + c.ok + c.err; }, 0);
  const ok = ss.reduce((a, s) => a + counts(s).ok, 0);
  return { users: new Set(ss.map(s => s.userId)).size, sessions: ss.length, votes, ok, reportedPct: votes ? Math.round(reported * 100 / votes) : 0 };
}

// ----------------------------------------------------------------------------- xác thực
function decode(token) {
  try { return JSON.parse(decodeURIComponent(escape(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; }
}
function claimsFrom(token) {
  if (!token) return null;
  const c = decode(token);
  if (!c || !c.email || (c.exp && c.exp * 1000 < Date.now())) return null;
  return c;
}
function needUser(db, token, { approved = true, admin = false } = {}) {
  const c = claimsFrom(token); if (!c) fail('AUTH', 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.');
  const u = db.users.find(x => x.email === c.email.toLowerCase());
  if (!u) fail('NOT_REGISTERED', 'Bạn chưa đăng ký tên Zalo.');
  if (admin && u.role !== 'admin') fail('FORBIDDEN', 'Bạn không có quyền quản trị.');
  if (approved && u.status !== STATUS.APPROVED) fail('NOT_APPROVED', u.status === STATUS.LOCKED ? 'Tài khoản đang bị khóa.' : 'Tài khoản đang chờ duyệt.');
  return u;
}
const publicUser = (u) => ({ id: u.id, email: u.email, zalo: u.zalo, status: u.status, role: u.role, createdAt: u.createdAt });

function mePayload(db, token, now) {
  const c = claimsFrom(token); if (!c) fail('AUTH', 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.');
  const email = c.email.toLowerCase();
  const u = db.users.find(x => x.email === email);
  const base = { config: publicConfig(db) };
  if (!u) return { ...base, registered: false, email };
  if (u.status !== STATUS.APPROVED) return { ...base, registered: true, user: publicUser(u) };
  const today = vnDay(now);
  const sessions = db.sessions.filter(s => s.userId === u.id && s.day === today).sort((a, b) => b.createdAt - a.createdAt).map(s => publicSession(db, s, today));
  const { streak, best } = streakOf(db, u.id, today);
  return { ...base, registered: true, user: { ...publicUser(u), streak, bestStreak: best }, today: quota(db, u, now), sessions, badges: badgesOf(db, u.id, today) };
}
const publicConfig = (db) => {
  const s = db.settings;
  return { siteTitle: s.siteTitle, theme: s.theme, announcement: s.announcement, voteUrl: s.voteUrl, sessionsPerDay: s.sessionsPerDay, cooldownMin: s.cooldownMin,
    categories: db.categories.filter(c => c.active).map(c => ({ id: c.id, name: c.name })) };
};

// ----------------------------------------------------------------------------- các action
const ACTIONS = {
  // Công khai: cấu hình + số liệu hôm nay cho màn hình đăng nhập
  config(db) { return { config: publicConfig(db), today: todayStats(db, vnDay()) }; },

  me(db, p, token) { return mePayload(db, token, Date.now()); },

  register(db, p, token) {
    const c = claimsFrom(token); if (!c) fail('AUTH', 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.');
    const email = c.email.toLowerCase();
    if (db.users.some(u => u.email === email)) fail('EXISTS', 'Gmail này đã đăng ký rồi.');
    const zalo = String(p.zalo || '').trim().replace(/\s+/g, ' ');
    if (zalo.length < 2 || zalo.length > 40) fail('INVALID', 'Tên Zalo cần từ 2 đến 40 ký tự.');
    if (db.users.some(u => u.zalo.toLowerCase() === zalo.toLowerCase())) fail('INVALID', 'Tên Zalo này đã có người dùng. Kiểm tra lại giúp mình nhé.');
    const auto = !db.settings.requireApproval;
    db.users.push({ id: uid('u'), email, zalo, status: auto ? STATUS.APPROVED : STATUS.PENDING, role: 'fan', createdAt: Date.now(), approvedAt: auto ? Date.now() : null });
    save();
    return mePayload(db, token, Date.now());
  },

  start(db, p, token) {
    const u = needUser(db, token); const now = Date.now(), today = vnDay(now);
    const q = quota(db, u, now);
    if (!q.canStart) fail(q.code, q.reason + (q.code === 'WAIT' ? ` ${Math.ceil(q.waitSeconds / 60)} phút.` : ''));
    db.sessions.push({ id: newSessionId(db, today), userId: u.id, day: today, createdAt: now, doneAt: null,
      items: db.categories.filter(c => c.active).map(c => ({ catId: c.id, report: REPORT.NONE })) });
    save();
    return mePayload(db, token, now);
  },

  // items: [{ catId, report: 'ok' | 'err' | 'none' }]
  report(db, p, token) {
    const u = needUser(db, token); const now = Date.now(), today = vnDay(now);
    const s = db.sessions.find(x => x.id === p.sessionId && x.userId === u.id);
    if (!s) fail('NOT_FOUND', 'Không tìm thấy phiên này.');
    if (s.day < today) fail('EXPIRED', 'Phiên này đã hết hạn lúc 0h.');
    if (s.doneAt) fail('DONE', 'Phiên này đã báo cáo xong.');
    for (const it of p.items || []) {
      const t = s.items.find(x => x.catId === it.catId);
      if (t && Object.values(REPORT).includes(it.report)) t.report = it.report;
    }
    if (s.items.every(x => x.report !== REPORT.NONE)) s.doneAt = now;
    save();
    return mePayload(db, token, now);
  },

  leaderboard(db, p, token) {
    const today = vnDay();
    const c = claimsFrom(token); const me = c && db.users.find(x => x.email === c.email.toLowerCase());
    const size = db.settings.topSize;
    const periods = {};
    for (const k of ['day', 'week', 'all']) {
      const r = rankings(db, today, k);
      const mine = me && r.top.find(x => x.userId === me.id);
      periods[k] = { top: r.top.slice(0, size).map(({ rank, zalo, ok, got, userId }) => ({ rank, zalo, ok, got, me: !!me && userId === me.id })),
        total: r.total, me: mine ? { rank: mine.rank, ok: mine.ok, got: mine.got } : null };
    }
    return { today: todayStats(db, today), periods };
  },

  // ---------------- quản trị
  adminOverview(db, p, token) {
    needUser(db, token, { admin: true });
    const today = vnDay();
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDays(today, -i);
      const ss = db.sessions.filter(s => s.day === d);
      days.push({ day: d, ok: ss.reduce((a, s) => a + counts(s).ok, 0), err: ss.reduce((a, s) => a + counts(s).err, 0), users: new Set(ss.map(s => s.userId)).size });
    }
    const byStatus = Object.fromEntries(Object.values(STATUS).map(k => [k, db.users.filter(u => u.status === k && u.role !== 'admin').length]));
    const cats = db.categories.map(c => {
      const its = db.sessions.filter(s => s.day === today).flatMap(s => s.items.filter(i => i.catId === c.id));
      return { id: c.id, name: c.name, active: c.active, ok: its.filter(i => i.report === REPORT.OK).length, err: its.filter(i => i.report === REPORT.ERR).length, pending: its.filter(i => i.report === REPORT.NONE).length };
    });
    return { today: todayStats(db, today), days, users: byStatus, cats, top: rankings(db, today, 'day').top.slice(0, 5).map(({ rank, zalo, ok, got }) => ({ rank, zalo, ok, got })) };
  },

  adminUsers(db, p, token) {
    needUser(db, token, { admin: true });
    const today = vnDay();
    const all = rankings(db, today, 'all').top; const map = Object.fromEntries(all.map(x => [x.userId, x]));
    const td = rankings(db, today, 'day').top; const tmap = Object.fromEntries(td.map(x => [x.userId, x]));
    const list = db.users.filter(u => u.role !== 'admin').map(u => ({ ...publicUser(u), okAll: map[u.id]?.ok || 0, okToday: tmap[u.id]?.ok || 0, streak: streakOf(db, u.id, today).streak }))
      .sort((a, b) => (a.status === STATUS.PENDING ? -1 : 0) - (b.status === STATUS.PENDING ? -1 : 0) || b.createdAt - a.createdAt);
    return { users: list };
  },

  adminSetStatus(db, p, token) {
    needUser(db, token, { admin: true });
    const ids = Array.isArray(p.ids) ? p.ids : [p.id];
    if (!Object.values(STATUS).includes(p.status)) fail('INVALID', 'Trạng thái không hợp lệ.');
    let n = 0;
    for (const id of ids) { const u = db.users.find(x => x.id === id && x.role !== 'admin'); if (u) { u.status = p.status; if (p.status === STATUS.APPROVED && !u.approvedAt) u.approvedAt = Date.now(); n++; } }
    save(); return { changed: n };
  },

  adminRename(db, p, token) {
    needUser(db, token, { admin: true });
    const u = db.users.find(x => x.id === p.id); if (!u) fail('NOT_FOUND', 'Không tìm thấy thành viên.');
    const zalo = String(p.zalo || '').trim().replace(/\s+/g, ' ');
    if (zalo.length < 2 || zalo.length > 40) fail('INVALID', 'Tên Zalo cần từ 2 đến 40 ký tự.');
    if (db.users.some(x => x.id !== u.id && x.zalo.toLowerCase() === zalo.toLowerCase())) fail('INVALID', 'Tên Zalo này đã có người dùng.');
    u.zalo = zalo; save(); return { ok: true };
  },

  adminSettings(db, p, token) {
    needUser(db, token, { admin: true });
    return { settings: db.settings, categories: db.categories };
  },

  adminSaveSettings(db, p, token) {
    needUser(db, token, { admin: true });
    const s = p.settings || {}, cur = db.settings;
    const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    Object.assign(cur, {
      siteTitle: String(s.siteTitle ?? cur.siteTitle).slice(0, 60) || DEFAULT_SETTINGS.siteTitle,
      theme: String(s.theme ?? cur.theme),
      announcement: String(s.announcement ?? cur.announcement).slice(0, 300),
      voteUrl: /^https?:\/\//.test(s.voteUrl || '') ? s.voteUrl : cur.voteUrl,
      sessionsPerDay: int(s.sessionsPerDay ?? cur.sessionsPerDay, 1, 50, cur.sessionsPerDay),
      cooldownMin: int(s.cooldownMin ?? cur.cooldownMin, 0, 720, cur.cooldownMin),
      topSize: int(s.topSize ?? cur.topSize, 3, 50, cur.topSize),
      requireApproval: s.requireApproval === undefined ? cur.requireApproval : !!s.requireApproval
    });
    if (Array.isArray(p.categories)) {
      const seen = new Set();
      db.categories = p.categories.map((c, i) => {
        let id = String(c.id || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '') || 'HM' + (i + 1);
        while (seen.has(id)) id += 'X'; seen.add(id);
        const fields = (c.fields || []).map(f => [String(f[0] || '').trim().slice(0, 40), String(f[1] || '').trim().slice(0, 200)]).filter(f => f[0] && f[1]).slice(0, 6);
        return { id, name: String(c.name || '').trim().slice(0, 80) || id, active: c.active !== false, fields };
      }).slice(0, 12);
    }
    save(); return { settings: cur, categories: db.categories };
  },

  adminResetDemo() { resetDemo(); return { ok: true }; }
};

export async function handle(body, token) {
  await new Promise(r => setTimeout(r, 120 + Math.random() * 160)); // giả độ trễ mạng
  const fn = ACTIONS[body.action];
  if (!fn) return { ok: false, error: 'UNKNOWN', message: 'Thao tác không hợp lệ.' };
  try { return { ok: true, ...fn(load(), body, token) }; }
  catch (e) { return e instanceof ApiError ? { ok: false, error: e.code, message: e.message } : (console.error(e), { ok: false, error: 'SERVER', message: 'Có lỗi xảy ra, thử lại sau nhé.' }); }
}
