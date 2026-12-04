// Ảnh quà MẪU cho bản demo, vẽ bằng SVG. Phase 2: admin tải ảnh thật lên (R2).
const PALETTES = {
  1: [['#00b6dc', '#0074b8'], ['#76e0ef', '#0099cc'], ['#9fe9f4', '#003a8c'], ['#c2f2f6', '#0074b8'], ['#00b6dc', '#02005e'], ['#76e0ef', '#003a8c']],
  2: [['#ffd76a', '#f08a00'], ['#ffe9a8', '#e0a100'], ['#fff2c4', '#c98200']],
  3: [['#ff9ad5', '#7a2cff'], ['#9ee7ff', '#5b2bd1'], ['#ffd1a1', '#e0336b'], ['#b5ffd9', '#0b8f7a'], ['#c9c4ff', '#3b1fa8']]
};
const LABEL = { 1: 'Ngôi sao chăm chỉ', 2: 'Đủ lượt hôm nay', 3: 'Siêu sao bùng nổ' };

function star(cx, cy, R, r, rot = -90) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (rot + i * 36) * Math.PI / 180, rad = i % 2 ? r : R;
    d += (i ? 'L' : 'M') + (cx + rad * Math.cos(a)).toFixed(1) + ' ' + (cy + rad * Math.sin(a)).toFixed(1);
  }
  return d + 'Z';
}

export function genGiftSVG(tier, i) {
  const pal = PALETTES[tier] || PALETTES[1];
  const [c1, c2] = pal[i % pal.length];
  let seed = tier * 97 + i * 13;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  let sparkles = '';
  for (let k = 0; k < 26; k++) {
    const x = 30 + rnd() * 540, y = 30 + rnd() * 560, s = 3 + rnd() * 9;
    sparkles += `<path d="${star(x, y, s, s * 0.42)}" fill="#fff" opacity="${(0.35 + rnd() * 0.6).toFixed(2)}"/>`;
  }
  const big = star(300, 330, 170, 74, -90 + i * 7);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
<radialGradient id="g" cx=".5" cy=".42" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset="1" stop-color="#ffd24a"/></linearGradient></defs>
<rect width="600" height="800" rx="36" fill="url(#b)"/>
<circle cx="300" cy="330" r="290" fill="url(#g)"/>
${sparkles}
<path d="${big}" fill="url(#s)" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>
<text x="300" y="352" text-anchor="middle" font-family="Be Vietnam Pro, Segoe UI, sans-serif" font-weight="800" font-size="54" fill="${c2}">VQT</text>
<text x="300" y="610" text-anchor="middle" font-family="Be Vietnam Pro, Segoe UI, sans-serif" font-weight="800" font-size="52" fill="#fff">Cảm ơn bạn!</text>
<text x="300" y="662" text-anchor="middle" font-family="Be Vietnam Pro, Segoe UI, sans-serif" font-weight="600" font-size="28" fill="#fff" opacity=".92">${LABEL[tier]} #${i + 1}</text>
<text x="300" y="752" text-anchor="middle" font-family="Be Vietnam Pro, Segoe UI, sans-serif" font-weight="500" font-size="20" fill="#fff" opacity=".75">Fanclub Vương Quốc Thịnh</text>
</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
