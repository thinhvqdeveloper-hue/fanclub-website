// Giao diện theo mùa: admin đặt giao diện mặc định cho cả trang (settings.theme),
// fan có thể tự chọn giao diện khác. Lựa chọn của fan lưu ở localStorage ('auto' = theo admin).
import { modal, esc, $$, icon } from './ui.js';

export const THEMES = [
  { id: 'default', name: 'Biển sao', desc: 'Xanh biển, tông mặc định', sw: ['#04003e', '#0074b8', '#00b6dc', '#c2f2f6'], fx: { kind: 'motes', colors: ['#0099cc', '#00b6dc', '#76e0ef'], n: 34 } },
  { id: 'noel', name: 'Giáng sinh', desc: 'Rừng thông, tuyết rơi', sw: ['#0b2a21', '#1f6f4a', '#b3202a', '#f5c04a'], fx: { kind: 'snow', colors: ['#ffffff'], n: 70 } },
  { id: 'tet', name: 'Tết', desc: 'Đỏ son, hoa mai vàng', sw: ['#8c0b1f', '#c8102e', '#e8a317', '#fff3df'], fx: { kind: 'petals', colors: ['#f5b400', '#ffcf33', '#f7a1b5'], n: 26 } },
  { id: 'warm', name: 'Ấm áp', desc: 'Hoàng hôn cam đào', sw: ['#7a2e12', '#b4461b', '#f08a4b', '#ffe3cc'], fx: { kind: 'bokeh', colors: ['#ffb27a', '#ffd3a8', '#ff8f6b'], n: 18 } },
  { id: 'cold', name: 'Se lạnh', desc: 'Xanh băng, sương giá', sw: ['#1c2c4f', '#33568f', '#6f9fd8', '#e6eef9'], fx: { kind: 'frost', colors: ['#8fb3e0', '#b9d2f0', '#6f9fd8'], n: 40 } },
  { id: 'night', name: 'Đêm sao', desc: 'Nền tối, sao lấp lánh', sw: ['#04003e', '#02005e', '#00b6dc', '#ffc83d'], fx: { kind: 'stars', colors: ['#ffffff', '#c2f2f6', '#ffe08a'], n: 90 } }
];
const PREF_KEY = 'gst_theme', FX_KEY = 'gst_fx';
let siteDefault = 'default';
let fxAllowed = true;
export const siteDefaultId = () => siteDefault;
// Một phong cách có thể tắt hẳn hiệu ứng nền nếu không hợp (ví dụ phong cách tạp chí)
export function allowFx(v) { fxAllowed = !!v; apply(); }
const listeners = new Set();

export const getPref = () => { try { return localStorage.getItem(PREF_KEY) || 'auto'; } catch (e) { return 'auto'; } };
export const fxEnabled = () => { try { return localStorage.getItem(FX_KEY) !== 'off'; } catch (e) { return true; } };
export const activeTheme = () => { const p = getPref(); return THEMES.find(t => t.id === (p === 'auto' ? siteDefault : p)) || THEMES[0]; };
export function onThemeChange(fn) { listeners.add(fn); }

export function setSiteDefault(id) { if (THEMES.some(t => t.id === id)) siteDefault = id; apply(); }
export function setPref(id) { try { localStorage.setItem(PREF_KEY, id); } catch (e) { /* bỏ qua */ } apply(); }
export function setFx(on) { try { localStorage.setItem(FX_KEY, on ? 'on' : 'off'); } catch (e) { /* bỏ qua */ } apply(); }

export function apply() {
  const t = activeTheme();
  document.documentElement.dataset.theme = t.id;
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = t.sw[0];
  fx.start(fxAllowed && fxEnabled() ? t.fx : null);
  listeners.forEach(fn => fn(t));
}

export function openThemePicker() {
  const pref = getPref();
  const card = (id, name, desc, sw) => `<button type="button" class="theme-opt" role="radio" aria-checked="${pref === id}" data-id="${id}">
      <span class="theme-sw" aria-hidden="true">${sw.map(c => `<i style="background:${c}"></i>`).join('')}</span>
      <span class="theme-txt"><b>${esc(name)}</b><small>${esc(desc)}</small></span>${icon('check', 'theme-check')}</button>`;
  const def = THEMES.find(t => t.id === siteDefault) || THEMES[0];
  modal({
    title: 'Giao diện',
    body: `<div class="theme-grid" role="radiogroup" aria-label="Chọn giao diện">
        ${card('auto', 'Theo ban quản trị', 'Hiện đang là: ' + def.name, def.sw)}
        ${THEMES.map(t => card(t.id, t.name, t.desc, t.sw)).join('')}</div>
      <label class="switch-row"><input type="checkbox" id="fxToggle" ${fxEnabled() ? 'checked' : ''}><span class="switch" aria-hidden="true"></span><span>Hiệu ứng nền (sao, tuyết, hoa rơi)</span></label>`,
    onMount: (m) => {
      $$('.theme-opt', m).forEach(b => b.onclick = () => {
        setPref(b.dataset.id);
        $$('.theme-opt', m).forEach(x => x.setAttribute('aria-checked', String(x === b)));
      });
      m.querySelector('#fxToggle').onchange = (e) => setFx(e.target.checked);
    }
  });
}

// ---------------------------------------------------------------- hiệu ứng nền (canvas nhẹ, tự tắt khi giảm chuyển động)
const fx = (() => {
  let cv, ctx, parts = [], conf = null, raf = 0, w = 0, h = 0, dpr = 1, last = 0;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const rand = (a, b) => a + Math.random() * (b - a);
  function resize() { if (!cv) return; dpr = Math.min(2, window.devicePixelRatio || 1); w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function make(init) {
    const k = conf.kind, c = conf.colors[Math.floor(Math.random() * conf.colors.length)];
    const p = { x: rand(0, w), y: init ? rand(0, h) : -20, c, rot: rand(0, 6.28), vr: rand(-0.02, 0.02), t: rand(0, 6.28) };
    if (k === 'snow') Object.assign(p, { r: rand(1.2, 3.6), vy: rand(0.35, 1.1), vx: rand(-0.3, 0.3), a: rand(0.5, 0.95) });
    if (k === 'petals') Object.assign(p, { r: rand(5, 9), vy: rand(0.5, 1.2), vx: rand(-0.4, 0.6), a: rand(0.7, 1) });
    if (k === 'bokeh') Object.assign(p, { r: rand(10, 34), vy: -rand(0.1, 0.35), vx: rand(-0.15, 0.15), a: rand(0.12, 0.3), y: init ? rand(0, h) : h + 40 });
    if (k === 'motes') Object.assign(p, { r: rand(1.5, 4), vy: -rand(0.1, 0.4), vx: rand(-0.15, 0.15), a: rand(0.25, 0.6), y: init ? rand(0, h) : h + 10 });
    if (k === 'frost') Object.assign(p, { r: rand(3, 7), vy: rand(0.15, 0.45), vx: rand(-0.2, 0.2), a: rand(0.35, 0.75) });
    if (k === 'stars') Object.assign(p, { r: rand(0.6, 1.9), vy: 0, vx: 0, a: rand(0.3, 1), y: rand(0, h) });
    return p;
  }
  function petal(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.globalAlpha = p.a;
    for (let i = 0; i < 5; i++) { ctx.rotate(1.2566); ctx.beginPath(); ctx.ellipse(0, -p.r * 0.55, p.r * 0.38, p.r * 0.6, 0, 0, 6.28); ctx.fill(); }
    ctx.fillStyle = '#c2410c'; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.18, 0, 6.28); ctx.fill(); ctx.restore();
  }
  function flake(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.strokeStyle = p.c; ctx.globalAlpha = p.a; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < 3; i++) { ctx.rotate(1.0472); ctx.moveTo(-p.r, 0); ctx.lineTo(p.r, 0); }
    ctx.stroke(); ctx.restore();
  }
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(3, (ts - last) / 16.7 || 1); last = ts;
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.t += 0.02 * dt; p.rot += p.vr * dt;
      p.x += (p.vx + Math.sin(p.t) * (conf.kind === 'petals' ? 0.6 : 0.2)) * dt; p.y += p.vy * dt;
      if (p.y > h + 30 || p.y < -60 || p.x < -40 || p.x > w + 40) Object.assign(p, make(false));
      if (conf.kind === 'petals') { petal(p); continue; }
      if (conf.kind === 'frost') { flake(p); continue; }
      let a = p.a;
      if (conf.kind === 'stars') a = p.a * (0.55 + 0.45 * Math.sin(p.t * 2));
      ctx.globalAlpha = a; ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; if (ctx) ctx.clearRect(0, 0, w, h); }
  function start(c) {
    conf = c;
    if (!cv) {
      cv = document.createElement('canvas'); cv.className = 'fx-layer'; cv.setAttribute('aria-hidden', 'true');
      document.body.prepend(cv); ctx = cv.getContext('2d');
      addEventListener('resize', resize); resize();
      reduce.addEventListener?.('change', () => start(conf));
    }
    stop();
    if (!conf || reduce.matches) return;
    const n = Math.round(conf.n * Math.min(1, (w * h) / (1280 * 800)) + conf.n * 0.3);
    parts = Array.from({ length: n }, () => make(true));
    raf = requestAnimationFrame(frame);
  }
  return { start };
})();
