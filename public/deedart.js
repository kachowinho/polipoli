// Tapu kartlarının piksel-art manzaraları: her satın alınabilir karenin adına uygun küçük bir sahne.
// 80x40 birimlik SVG; çoğu şekil dikdörtgen (piksel görünüm). Hareketler style.css içindeki .da-* sınıflarıyla.
const W = 80, H = 40, GY = 32; // GY: zemin çizgisi

// tohumlu rastgele: aynı kare her zaman aynı görünür
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (c) => { c = c.replace('#', ''); if (c.length === 3) c = [...c].map((x) => x + x).join(''); return [0, 2, 4].map((k) => parseInt(c.slice(k, k + 2), 16)); };
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, k) => Math.round(v + (B[k] - v) * t).toString(16).padStart(2, '0')).join(''); };

const R = (x, y, w, h, c, cls = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${cls ? ` class="${cls}"` : ''}/>`;
// piksel daire (dolu)
function disc(cx, cy, r, c, cls = '') {
  let s = '';
  for (let dy = -r; dy <= r; dy++) { const hw = Math.round(Math.sqrt(r * r - dy * dy)); if (hw > 0) s += R(cx - hw, cy + dy, hw * 2, 1, c); }
  return cls ? `<g class="${cls}">${s}</g>` : s;
}
// piksel halka
function ring(cx, cy, r, c) {
  let s = '';
  for (let a = 0; a < 360; a += 360 / (r * 7)) { const x = Math.round(cx + Math.cos(a * Math.PI / 180) * r), y = Math.round(cy + Math.sin(a * Math.PI / 180) * r); s += R(x, y, 1, 1, c); }
  return s;
}

// gökyüzü: 5 bantlı retro geçiş
const SKIES = {
  day: ['#5fb4ff', '#78c3ff', '#93d0ff', '#afddff', '#cbe9ff'],
  dusk: ['#3b2a6e', '#7a3f8f', '#c4587a', '#f08a5d', '#ffc36b'],
  night: ['#0d0b2a', '#16123d', '#211a52', '#2c2266', '#3a2c78'],
  sunset: ['#ff7a59', '#ff9461', '#ffad66', '#ffc670', '#ffe08a'],
};
function sky(mood, rnd) {
  const b = SKIES[mood];
  let s = b.map((c, k) => R(0, k * 7, W, k === 4 ? GY - 28 + 1 : 7, c)).join('');
  if (mood === 'night' || mood === 'dusk') {
    const n = mood === 'night' ? 16 : 7;
    for (let k = 0; k < n; k++) s += R(Math.floor(rnd() * W), Math.floor(rnd() * 18), 1, 1, '#fff', `da-tw d${k % 4}`);
  }
  if (mood === 'night') s += disc(66, 7, 4, '#fff6c8') + disc(68, 6, 3, b[0]); // hilal
  else if (mood === 'day') { s += disc(68, 7, 4, '#ffe14d'); s += cloud(8, 6, rnd) + cloud(38, 10, rnd); }
  else if (mood === 'sunset') s += disc(40, GY - 2, 9, '#fff1a8');
  else s += disc(14, 20, 5, '#ffb347');
  return s;
}
const cloud = (x, y) => `<g class="da-drift">${R(x, y, 10, 2, '#fff')}${R(x + 2, y - 2, 5, 2, '#fff')}${R(x + 1, y + 2, 8, 1, '#e3f2ff')}</g>`;

// arka plandaki şehir silueti (pencereli)
function skyline(rnd, base, night, from = 0, to = W, maxH = 16) {
  let s = '', x = from;
  const body = mix(base, night ? '#0b0820' : '#33264d', night ? 0.75 : 0.55), lit = night ? '#ffd86b' : mix(base, '#ffffff', 0.55);
  while (x < to) {
    const w = 5 + Math.floor(rnd() * 6), h = 6 + Math.floor(rnd() * maxH);
    s += R(x, GY - h, w, h, body);
    for (let yy = GY - h + 2; yy < GY - 2; yy += 3) for (let xx = x + 1; xx < x + w - 1; xx += 2) if (rnd() < (night ? 0.45 : 0.3)) s += R(xx, yy, 1, 1, lit, night && rnd() < 0.25 ? `da-tw d${Math.floor(rnd() * 4)}` : '');
    x += w + (rnd() < 0.3 ? 1 : 0);
  }
  return s;
}
const ground = (c, top = GY) => R(0, top, W, H - top, c) + R(0, top, W, 1, mix(c, '#ffffff', 0.25));
const street = () => ground('#4a4458') + [4, 20, 36, 52, 68].map((x) => R(x, 36, 7, 1, '#d9cfa8')).join('');
const grass = () => ground('#3f9b4f') + [3, 15, 29, 47, 61, 74].map((x) => R(x, 34, 1, 1, '#2f7a3c')).join('');
const sea = (top = GY) => R(0, top, W, H - top, '#2a6fd6') + `<g class="da-wave">${[2, 14, 26, 38, 50, 62, 74].map((x, k) => R(x, top + 2 + (k % 3) * 2, 4, 1, '#8fc8ff')).join('')}</g>`;

// ---- sahne parçaları ----
const lamp = (x, lit = true) => R(x, GY - 11, 1, 11, '#222') + R(x - 1, GY - 12, 3, 1, '#222') + R(x - 1, GY - 11, 3, 2, lit ? '#ffe28a' : '#665', lit ? 'da-glow' : '');
const tree = (x, c = '#2f8a46', h = 8) => R(x + 2, GY - 4, 2, 4, '#6b4423') + disc(x + 3, GY - h, 4, c) + R(x + 1, GY - h - 2, 2, 1, mix(c, '#fff', 0.35));
const palm = (x) => R(x + 3, GY - 12, 2, 12, '#8a5a2b') + R(x - 2, GY - 13, 6, 1, '#2f9e4f') + R(x + 4, GY - 13, 6, 1, '#2f9e4f') + R(x - 3, GY - 12, 2, 2, '#2f9e4f') + R(x + 9, GY - 12, 2, 2, '#2f9e4f') + R(x + 1, GY - 15, 6, 2, '#3fbf6f');
function house(x, w, wall, roof, rnd) {
  let s = R(x, GY - 9, w, 9, wall);
  for (let k = 0; k <= Math.ceil(w / 2); k++) s += R(x - 1 + k, GY - 10 - k, w + 2 - k * 2, 1, roof);
  s += R(x + Math.floor(w / 2) - 1, GY - 4, 3, 4, '#5a3a22');
  s += R(x + 1, GY - 7, 2, 2, '#ffe28a') + R(x + w - 3, GY - 7, 2, 2, '#ffe28a');
  return s;
}
function awning(x, c, rnd) {
  let s = R(x, GY - 8, 12, 8, '#d9c7a0') + R(x + 1, GY - 5, 10, 1, '#7a5a3a');
  for (let k = 0; k < 6; k++) s += R(x + k * 2, GY - 11, 2, 3, k % 2 ? '#fff' : c);
  for (let k = 0; k < 4; k++) s += R(x + 2 + k * 2, GY - 7, 1, 1, ['#ff5555', '#ffd44d', '#55dd66', '#f08a24'][Math.floor(rnd() * 4)]);
  return s;
}
function train(x, c) {
  let s = R(0, GY + 1, W, 1, '#8a8a8a') + R(0, GY + 3, W, 1, '#6a6a6a');
  for (let k = 0; k < W; k += 4) s += R(k, GY + 2, 2, 1, '#5a3a22');
  s += R(x, GY - 9, 26, 8, c) + R(x + 18, GY - 13, 8, 4, mix(c, '#000', 0.25)) + R(x + 2, GY - 7, 4, 3, '#cfe9ff') + R(x + 8, GY - 7, 4, 3, '#cfe9ff') + R(x + 14, GY - 7, 4, 3, '#cfe9ff');
  s += R(x + 3, GY - 12, 3, 3, '#333') + `<g class="da-puff">${R(x + 2, GY - 16, 4, 2, '#ddd')}${R(x + 5, GY - 19, 3, 2, '#eee')}</g>`;
  s += R(x + 24, GY - 4, 3, 3, '#ffe14d') + disc(x + 5, GY - 1, 2, '#222') + disc(x + 13, GY - 1, 2, '#222') + disc(x + 21, GY - 1, 2, '#222');
  return s;
}
function billboard(x, y, w, h, c, inner) { return R(x + 4, y + h, 1, GY - y - h, '#333') + R(x + w - 5, y + h, 1, GY - y - h, '#333') + R(x - 1, y - 1, w + 2, h + 2, '#222') + R(x, y, w, h, c) + inner; }
const cassette = (x, y) => R(x, y, 22, 12, '#2a2a2a') + R(x + 2, y + 1, 18, 4, '#ff7ac8') + R(x + 4, y + 6, 14, 4, '#111') + `<g class="da-spin">${disc(x + 7, y + 8, 2, '#eee')}${R(x + 7, y + 6, 1, 4, '#555')}</g><g class="da-spin">${disc(x + 15, y + 8, 2, '#eee')}${R(x + 15, y + 6, 1, 4, '#555')}</g>`;
const vinyl = (cx, cy, r, c) => `<g class="da-spin">${disc(cx, cy, r, '#151515')}${ring(cx, cy, r - 2, '#333')}${disc(cx, cy, Math.max(1, Math.floor(r / 3)), c)}${R(cx - 1, cy - r + 1, 1, 2, '#555')}</g>`;
function road() { let s = R(0, GY, W, H - GY, '#3d6b3d'); for (let y = GY; y < H; y++) { const t = (y - GY) / (H - GY); const w = 10 + t * 50; s += R(Math.round(40 - w / 2), y, Math.round(w), 1, '#4a4458'); } s += R(39, GY + 1, 2, 1, '#ffe14d') + R(39, GY + 4, 2, 2, '#ffe14d'); return s; }
function neonSign(x, y, w, h, c, cls = 'da-flick') { return `<g class="${cls}">${R(x, y, w, 1, c)}${R(x, y + h - 1, w, 1, c)}${R(x, y, 1, h, c)}${R(x + w - 1, y, 1, h, c)}</g>`; }
function pylon(x) {
  let s = '';
  for (let y = 4; y < GY; y++) { const half = Math.round(1 + (y - 4) * 0.28); s += R(x - half, y, 1, 1, '#555') + R(x + half, y, 1, 1, '#555'); if (y % 4 === 0) s += R(x - half, y, half * 2 + 1, 1, '#666'); }
  s += R(x - 8, 8, 17, 1, '#555') + R(x - 6, 13, 13, 1, '#555');
  s += R(0, 9, x - 8, 1, '#333') + R(x + 9, 9, W - x - 9, 1, '#333');
  return s;
}
const bolt = (x, y) => `<g class="da-flick">${R(x + 3, y, 3, 2, '#ffe14d')}${R(x + 2, y + 2, 3, 2, '#ffe14d')}${R(x + 1, y + 4, 5, 1, '#ffe14d')}${R(x + 3, y + 5, 2, 2, '#ffe14d')}${R(x + 2, y + 7, 2, 2, '#ffe14d')}</g>`;
function cabinet(x, c) {
  return R(x, GY - 22, 14, 22, c) + R(x + 1, GY - 21, 12, 3, '#ffe14d') + R(x + 2, GY - 17, 10, 8, '#111') + `<g class="da-flick">${R(x + 3, GY - 16, 8, 6, '#2fd06b')}${R(x + 5, GY - 14, 2, 2, '#fff')}${R(x + 8, GY - 12, 1, 1, '#ff5555')}</g>` + R(x - 1, GY - 8, 16, 2, mix(c, '#000', 0.3)) + R(x + 3, GY - 11, 1, 3, '#222') + disc(x + 3, GY - 12, 1, '#ff3d3d') + R(x + 8, GY - 10, 2, 1, '#55aaff') + R(x + 11, GY - 10, 2, 1, '#ff5555');
}
function disco(cx, cy) {
  let s = R(cx, 0, 1, cy - 5, '#999');
  const cols = ['#ff7ac8', '#55aaff', '#ffe14d', '#55dd66'];
  s += `<g class="da-rays">${[[-14, 18], [12, 20], [-22, 10], [22, 12]].map(([dx, dy], k) => { let r = ''; for (let t = 1; t < 6; t++) r += R(Math.round(cx + dx * t / 5), Math.round(cy + dy * t / 5), 2, 1, cols[k]); return r; }).join('')}</g>`;
  s += `<g class="da-spin">${disc(cx, cy, 5, '#c9c9d9')}`;
  for (let y = -4; y <= 4; y += 2) for (let x = -4; x <= 4; x += 2) if (x * x + y * y <= 20 && (x + y) % 4 === 0) s += R(cx + x, cy + y, 1, 1, '#fff');
  return s + '</g>';
}
function checker(top, a, b) { let s = ''; for (let y = top; y < H; y += 2) for (let x = 0; x < W; x += 4) s += R(x + ((y - top) % 4 ? 2 : 0), y, 2, 2, a) + R(x + ((y - top) % 4 ? 0 : 2), y, 2, 2, b); return s; }
function pier(x, sunset) {
  let s = sea(GY - 2);
  s += R(x, GY - 4, 30, 2, '#8a5a2b'); for (let k = 0; k < 30; k += 5) s += R(x + k, GY - 2, 1, 6, '#5a3a22');
  s += `<g class="da-bob">${R(52, GY - 6, 18, 3, '#d7263d')}${R(54, GY - 3, 14, 1, '#7a1020')}${R(57, GY - 10, 8, 4, '#fff')}${R(58, GY - 9, 2, 2, '#55aaff')}${R(61, GY - 9, 2, 2, '#55aaff')}${R(60, GY - 15, 1, 5, '#333')}${R(61, GY - 15, 4, 2, sunset ? '#ffe14d' : '#ff5555')}</g>`;
  return s;
}
function tram(x, c) {
  let s = R(0, 8, W, 1, '#333') + R(0, GY + 1, W, 1, '#8a8a8a');
  s += R(x + 8, 9, 1, 4, '#333') + R(x + 6, 13, 6, 1, '#333');
  s += R(x, GY - 13, 28, 12, c) + R(x, GY - 13, 28, 2, mix(c, '#fff', 0.3)) + R(x, GY - 4, 28, 2, '#f3e6c8');
  for (let k = 0; k < 5; k++) s += R(x + 2 + k * 5, GY - 10, 4, 4, '#cfe9ff');
  s += disc(x + 6, GY - 1, 1, '#222') + disc(x + 22, GY - 1, 1, '#222');
  s += R(64, GY - 14, 1, 14, '#555') + R(61, GY - 18, 7, 5, '#2b4c9b') + R(63, GY - 17, 3, 3, '#fff');
  return s;
}
function ferris(cx, cy, r) {
  let s = '';
  for (let y = cy; y < GY; y++) { const d = Math.round((y - cy) * 0.45); s += R(cx - d, y, 1, 1, '#ddd') + R(cx + d, y, 1, 1, '#ddd'); }
  let wheel = ring(cx, cy, r, '#fff');
  for (let a = 0; a < 180; a += 30) for (let t = -r; t <= r; t += 1) wheel += R(Math.round(cx + Math.cos(a * Math.PI / 180) * t), Math.round(cy + Math.sin(a * Math.PI / 180) * t), 1, 1, '#bbb');
  const cols = ['#ff5555', '#ffd44d', '#55aaff', '#55dd66', '#ff7ac8', '#f08a24'];
  for (let k = 0; k < 6; k++) { const a = k * 60 * Math.PI / 180; wheel += R(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 3, 3, cols[k]); }
  return s + `<g class="da-wheel">${wheel}</g>` + disc(cx, cy, 1, '#ffe14d');
}
function marquee(x) {
  let s = R(x, GY - 22, 40, 22, '#7a1830') + R(x - 2, GY - 24, 44, 3, '#3a0a16');
  s += R(x + 2, GY - 19, 36, 7, '#111');
  s += `<text x="${x + 20}" y="${GY - 13.6}" text-anchor="middle" font-family="'Press Start 2P', monospace" font-size="4.2" fill="#ffe14d">CINEMA</text>`;
  for (let k = 0; k < 18; k++) s += R(x + 2 + k * 2, GY - 20, 1, 1, '#fff6c8', `da-blink d${k % 2}`) + R(x + 2 + k * 2, GY - 12, 1, 1, '#fff6c8', `da-blink d${(k + 1) % 2}`);
  s += R(x + 4, GY - 10, 8, 10, '#ffd44d') + R(x + 5, GY - 9, 6, 6, '#d7263d') + R(x + 28, GY - 10, 8, 10, '#55aaff') + R(x + 29, GY - 9, 6, 6, '#2b4c9b');
  s += R(x + 15, GY - 8, 10, 8, '#2a0a10') + R(x + 19, GY - 8, 1, 8, '#7a1830');
  return s;
}
function beach() {
  let s = sea(GY - 6) + R(0, GY, W, H - GY, '#f2d27a') + R(0, GY, W, 1, '#fff1b8');
  s += R(46, GY - 8, 1, 9, '#eee'); for (let k = 0; k < 6; k++) s += R(40 + k * 2, GY - 10 + Math.abs(k - 2.5) * 0.6 | 0, 2, 2, k % 2 ? '#fff' : '#ff5555');
  s += R(52, GY + 3, 8, 2, '#55aaff') + R(14, GY + 4, 3, 2, '#ff7ac8');
  return s + palm(8) + palm(66);
}
function waterTower(x) {
  let s = R(x + 2, GY - 12, 1, 12, '#666') + R(x + 13, GY - 12, 1, 12, '#666') + R(x + 7, GY - 12, 1, 12, '#666') + R(x + 2, GY - 6, 12, 1, '#666');
  s += R(x, GY - 22, 16, 10, '#9fb8c8') + R(x - 1, GY - 23, 18, 2, '#5a7080') + R(x + 1, GY - 21, 3, 8, '#c8dbe6') + R(x, GY - 14, 16, 2, '#7a909f');
  s += `<g class="da-drop">${R(x + 24, GY - 18, 2, 3, '#55aaff')}${R(x + 23, GY - 15, 4, 2, '#55aaff')}</g>`;
  return s;
}
function casino(c) {
  let s = '';
  for (let y = GY - 10; y < GY; y++) { const w = Math.round(30 + (y - GY + 10) * 5); s += R(40 - w / 2 | 0, y, w, 1, '#2f7a3c'); }
  s += R(26, GY - 22, 28, 12, '#5a1a6a') + R(24, GY - 24, 32, 3, '#ffd44d');
  for (let k = 0; k < 14; k++) s += R(25 + k * 2, GY - 23, 1, 1, '#d7263d', `da-blink d${k % 2}`);
  s += R(36, GY - 16, 8, 6, '#1a0a20') + R(28, GY - 19, 5, 4, '#ffe28a') + R(47, GY - 19, 5, 4, '#ffe28a');
  s += `<g class="da-bob">${R(8, GY - 16, 9, 9, '#fff')}${R(9, GY - 15, 2, 2, '#d7263d')}${R(14, GY - 10, 2, 2, '#d7263d')}${R(11, GY - 13, 2, 2, '#d7263d')}</g>`;
  s += `<g class="da-bob d2">${R(63, GY - 14, 8, 8, '#fff')}${R(64, GY - 13, 2, 2, '#111')}${R(68, GY - 9, 2, 2, '#111')}</g>`;
  return s;
}
function fountain(x) { return R(x, GY - 3, 14, 3, '#9aa8b8') + R(x + 6, GY - 8, 2, 5, '#9aa8b8') + `<g class="da-spray">${R(x + 5, GY - 11, 4, 2, '#8fd0ff')}${R(x + 3, GY - 9, 2, 3, '#8fd0ff')}${R(x + 9, GY - 9, 2, 3, '#8fd0ff')}</g>` + R(x + 1, GY - 3, 12, 1, '#5fb4ff'); }
function pavilion(x, c) {
  let s = R(x, GY - 10, 24, 10, '#f3e6c8') + R(x + 2, GY - 9, 2, 9, '#c9b48a') + R(x + 20, GY - 9, 2, 9, '#c9b48a') + R(x + 9, GY - 7, 6, 7, '#5a3a22');
  for (let k = 0; k < 7; k++) s += R(x - 2 + k * 2, GY - 11 - k, 28 - k * 4, 1, c);
  s += R(x + 11, GY - 21, 2, 3, '#ffd44d') + R(x + 5, GY - 7, 3, 3, '#cfe9ff') + R(x + 16, GY - 7, 3, 3, '#cfe9ff');
  return s;
}
function plane() { return `<g class="da-fly">${R(20, 9, 22, 4, '#eee')}${R(40, 10, 4, 2, '#ddd')}${R(18, 6, 4, 4, '#d7263d')}${R(28, 13, 8, 2, '#bbb')}${R(28, 7, 8, 2, '#bbb')}${[24, 28, 32, 36].map((x) => R(x, 10, 2, 1, '#55aaff')).join('')}</g>`; }
function tower(x) { return R(x + 3, GY - 18, 4, 18, '#cfc6e6') + R(x, GY - 22, 10, 5, '#2b4c9b') + R(x + 1, GY - 21, 8, 2, '#8fd0ff') + R(x + 4, GY - 25, 2, 3, '#555') + R(x + 4, GY - 26, 2, 1, '#ff3d3d', 'da-blink d0'); }
function runway() { let s = R(0, GY, W, H - GY, '#555'); for (let k = 2; k < W; k += 10) s += R(k, GY + 3, 6, 1, '#fff'); return s; }
function tall(x, w, h, c, rnd) {
  let s = R(x, GY - h, w, h, c) + R(x, GY - h, 1, h, mix(c, '#fff', 0.25));
  for (let y = GY - h + 2; y < GY - 1; y += 2) for (let xx = x + 1; xx < x + w - 1; xx += 2) s += R(xx, y, 1, 1, rnd() < 0.55 ? '#ffd86b' : mix(c, '#000', 0.3), rnd() < 0.08 ? `da-tw d${Math.floor(rnd() * 4)}` : '');
  return s + R(x + Math.floor(w / 2), GY - h - 4, 1, 4, '#888') + R(x + Math.floor(w / 2), GY - h - 5, 1, 1, '#ff3d3d', 'da-blink d1');
}
function palace(cx) {
  let s = R(cx - 22, GY - 8, 44, 8, '#9fe3ff') + R(cx - 22, GY - 9, 44, 1, '#fff');
  for (let x = cx - 21; x < cx + 22; x += 4) s += R(x, GY - 8, 1, 8, '#5fb4d6');
  for (let dy = 0; dy < 12; dy++) { const hw = Math.round(Math.sqrt(144 - dy * dy) * 1.05); s += R(cx - hw, GY - 9 - dy, hw * 2, 1, dy % 3 ? '#bdf0ff' : '#7fd3f0'); }
  for (let k = -9; k <= 9; k += 3) s += R(cx + k, GY - 20 + Math.abs(k) * 0.6 | 0, 1, 10, 'rgba(255,255,255,.45)');
  s += R(cx, GY - 25, 1, 4, '#ffd44d') + R(cx - 1, GY - 26, 3, 1, '#ffd44d');
  s += `<g class="da-tw d1">${R(cx - 14, GY - 18, 1, 3, '#fff')}${R(cx - 15, GY - 17, 3, 1, '#fff')}</g><g class="da-tw d3">${R(cx + 13, GY - 15, 1, 3, '#fff')}${R(cx + 12, GY - 14, 3, 1, '#fff')}</g>`;
  return s;
}
function bricks(x, w, h, c) { let s = R(x, GY - h, w, h, c); for (let y = GY - h + 1; y < GY; y += 2) for (let xx = x + ((y % 4) ? 0 : 2); xx < x + w; xx += 4) s += R(xx, y, 3, 1, mix(c, '#000', 0.2)); return s; }

// her kareye özel sahne: [gökyüzü, çizim]
const SCENES = {
  1: (c, rnd) => ['dusk', skyline(rnd, c, false, 0, W, 10) + street() + bricks(0, 18, 18, '#7a4a2a') + bricks(62, 18, 16, '#6b3f24') + lamp(24, false) + R(30, GY - 5, 4, 5, '#8b4a2b') + R(30, GY - 4, 4, 1, '#5a2a1a') + R(35, GY - 4, 4, 4, '#a0522d') + R(52, GY - 5, 4, 5, '#7a3a1a') + `<g class="da-flick">${R(25, GY - 11, 1, 2, '#ffe28a')}</g>`],
  3: (c, rnd) => ['day', skyline(rnd, c, false, 0, W, 8) + ground('#b8a888') + awning(4, c, rnd) + awning(18, '#55aaff', rnd) + awning(48, '#ffd44d', rnd) + awning(62, c, rnd) + R(34, GY - 14, 10, 14, '#9aa0a8') + R(35, GY - 13, 8, 2, '#c8ced6') + R(37, GY - 6, 4, 6, '#5a5a62')],
  5: (c, rnd) => ['day', skyline(rnd, '#888', false, 0, W, 10) + ground('#7a7a82') + train(26, '#2b4c9b')],
  6: (c, rnd) => ['day', skyline(rnd, c, false, 0, W, 12) + street() + billboard(28, 4, 26, 16, c, cassette(30, 6)) + lamp(10) + lamp(68)],
  8: (c, rnd) => ['dusk', skyline(rnd, c, false, 0, W, 8) + street() + R(22, GY - 22, 36, 22, '#c9a06b') + R(22, GY - 24, 36, 3, '#8a6a3a') + (() => { let s = ''; for (let dy = 0; dy < 6; dy++) { const hw = Math.round(Math.sqrt(36 - dy * dy)); s += R(40 - hw, GY - 12 - dy, hw * 2, 1, '#2a1a10'); } return s; })() + R(34, GY - 12, 12, 12, '#2a1a10') + R(35, GY - 11, 10, 11, '#ffd86b', 'da-glow') + vinyl(28, GY - 17, 4, c) + vinyl(52, GY - 17, 4, '#ffd44d')],
  9: (c, rnd) => ['day', skyline(rnd, c, false, 0, W, 6) + road() + R(8, GY - 16, 1, 16, '#555') + R(4, GY - 22, 10, 7, c) + `<g class="da-bob">${R(6, GY - 20, 1, 4, '#222')}${R(11, GY - 20, 1, 4, '#222')}${R(6, GY - 21, 6, 1, '#222')}${R(5, GY - 18, 2, 3, '#ff7ac8')}${R(10, GY - 18, 2, 3, '#ff7ac8')}</g>` + tree(60) + tree(70, '#3fbf6f', 9)],
  11: (c, rnd) => ['night', skyline(rnd, c, true, 0, W, 16) + street() + neonSign(6, 8, 18, 8, c) + neonSign(30, 4, 20, 6, '#44e0d0', 'da-flick d2') + neonSign(56, 10, 18, 7, '#ffe14d', 'da-flick d1') + `<text x="15" y="13.6" text-anchor="middle" font-family="'Press Start 2P', monospace" font-size="3.4" fill="${c}" class="da-flick">NEON</text>` + lamp(26) + lamp(52)],
  12: (c, rnd) => ['dusk', skyline(rnd, '#555', false, 0, W, 6) + grass() + pylon(26) + pylon(60) + bolt(40, 10)],
  13: (c, rnd) => ['night', skyline(rnd, c, true, 0, W, 10) + checker(GY, '#2a1e40', '#3a2a5a') + cabinet(10, c) + cabinet(33, '#2b4c9b') + cabinet(56, '#d7263d')],
  14: (c, rnd) => ['night', checker(GY - 2, '#ff7ac8', '#55aaff') + disco(40, 12) + R(8, GY - 10, 2, 8, '#222') + disc(9, GY - 12, 2, c) + R(70, GY - 10, 2, 8, '#222') + disc(71, GY - 12, 2, '#ffe14d')],
  15: (c, rnd) => ['day', skyline(rnd, '#7a8a9a', false, 0, 30, 10) + pier(4, false)],
  16: (c, rnd) => ['dusk', skyline(rnd, c, false, 0, W, 12) + street() + R(26, GY - 14, 28, 14, '#2a2030') + R(26, GY - 15, 28, 2, c) + R(28, GY - 12, 24, 10, '#3a3040') + vinyl(36, GY - 7, 5, c) + R(44, GY - 12, 1, 7, '#ccc') + R(44, GY - 6, 3, 1, '#ccc') + lamp(12) + lamp(66)],
  18: (c, rnd) => ['night', bricks(0, 24, 30, '#5a3040') + bricks(56, 24, 30, '#5a3040') + R(24, 0, 32, GY, '#1a1430') + street() + billboard(28, 6, 24, 14, '#222', R(30, 8, 20, 10, '#111') + R(32, 10, 16, 6, '#333') + R(36, 11, 8, 4, c) + `<text x="40" y="14.4" text-anchor="middle" font-family="'Press Start 2P', monospace" font-size="2.6" fill="#fff">VHS</text>`) + lamp(20) + R(60, GY - 4, 5, 4, '#3a3a3a')],
  19: (c, rnd) => ['day', skyline(rnd, c, false, 0, W, 8) + ground('#b8a888') + awning(2, c, rnd) + awning(16, '#55dd66', rnd) + awning(52, '#ff5555', rnd) + awning(66, c, rnd) + `<g class="da-bob">${disc(40, GY - 12, 6, '#ffd44d')}${disc(40, GY - 12, 4, '#f0b030')}${R(39, GY - 15, 2, 6, '#ffe88a')}</g>`],
  21: (c, rnd) => ['day', skyline(rnd, c, false, 0, W, 12) + street() + tram(8, c)],
  23: (c, rnd) => ['dusk', grass() + ferris(28, 15, 11) + R(50, GY - 12, 22, 12, '#ff7ac8') + (() => { let s = ''; for (let k = 0; k < 6; k++) s += R(49 + k * 4, GY - 15 + (k % 2), 4, 3, k % 2 ? '#fff' : c); return s; })() + R(58, GY - 7, 6, 7, '#3a1a2a') + `<g class="da-bob">${disc(74, 10, 2, '#ff5555')}${R(74, 12, 1, 6, '#ccc')}</g>`],
  24: (c, rnd) => ['night', skyline(rnd, c, true, 0, W, 14) + street() + marquee(20)],
  25: (c, rnd) => ['dusk', skyline(rnd, '#8a6a5a', false, 0, W, 10) + ground('#7a7a82') + train(30, '#d7263d')],
  26: (c, rnd) => ['day', beach()],
  27: (c, rnd) => ['sunset', pier(2, true)],
  28: (c, rnd) => ['day', skyline(rnd, '#7a8a9a', false, 0, W, 8) + grass() + waterTower(18) + R(46, GY - 4, 28, 4, '#5fb4ff') + R(46, GY - 5, 28, 1, '#8fd0ff')],
  29: (c, rnd) => ['night', casino(c)],
  31: (c, rnd) => ['day', grass() + tree(2, '#2e9e5b', 9) + tree(14, '#3fbf6f', 8) + fountain(33) + tree(56, '#2e9e5b', 10) + tree(68, '#3fbf6f', 8) + R(22, GY - 3, 8, 1, '#8a5a2b') + R(22, GY - 2, 1, 2, '#5a3a22') + R(29, GY - 2, 1, 2, '#5a3a22')],
  32: (c, rnd) => ['day', grass() + house(4, 16, '#f3e6c8', '#8b3a2b', rnd) + house(56, 18, '#e8d8b8', c, rnd) + R(36, GY - 6, 3, 6, '#6b4423') + disc(37, GY - 14, 9, '#2e7a46') + disc(33, GY - 16, 5, '#3f9b5b') + disc(42, GY - 17, 5, '#3f9b5b')],
  34: (c, rnd) => ['dusk', street() + tree(2, '#2e9e5b') + tree(66, '#2e9e5b') + pavilion(28, c) + lamp(20) + lamp(58)],
  35: (c, rnd) => ['day', runway() + tower(60) + plane()],
  37: (c, rnd) => ['night', tall(4, 12, 24, '#2b3a6b', rnd) + tall(18, 10, 18, '#3a2b6b', rnd) + tall(30, 14, 28, '#2b4c9b', rnd) + tall(46, 10, 20, '#2b3a6b', rnd) + tall(58, 16, 26, '#33307a', rnd) + ground('#1a1430')],
  39: (c, rnd) => ['night', skyline(rnd, '#2b4c9b', true, 0, W, 8) + ground('#1a2a4a') + palace(40)],
};

// bir karenin sahnesi (SVG metni); scene olmayan kareler için null
export function deedArt(i, groupColor = '#888', { still = false } = {}) {
  const f = SCENES[i];
  if (!f) return null;
  const rnd = rng(i * 7919 + 13);
  const [mood, art] = f(groupColor, rnd);
  return `<svg class="deedart ${still ? 'still' : ''}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">${sky(mood, rng(i * 31 + 7))}${art}</svg>`;
}

// küçük bina simgeleri: kira listesinde kaç ev / otel olduğunu gösterir
export function levelIcons(k) {
  if (k === 0) return `<svg class="lvl" viewBox="0 0 10 7" width="15" height="11" shape-rendering="crispEdges">${R(0, 5, 10, 2, '#8a6a3a')}${R(1, 4, 8, 1, '#a88a5a')}</svg>`;
  if (k === 5) return `<svg class="lvl" viewBox="0 0 10 8" width="17" height="14" shape-rendering="crispEdges">${R(1, 2, 8, 6, '#d7263d')}${R(0, 1, 10, 1, '#8a1020')}${R(2, 3, 2, 1, '#ffe28a')}${R(6, 3, 2, 1, '#ffe28a')}${R(2, 5, 2, 1, '#ffe28a')}${R(6, 5, 2, 1, '#ffe28a')}${R(4, 6, 2, 2, '#5a1a1a')}</svg>`;
  const one = (x) => R(x + 1, 3, 4, 4, '#3fbf6f') + R(x, 2, 6, 1, '#1f7a3c') + R(x + 1, 1, 4, 1, '#1f7a3c') + R(x + 2, 0, 2, 1, '#1f7a3c') + R(x + 2, 5, 2, 2, '#1f5a2c');
  let s = ''; for (let n = 0; n < k; n++) s += one(n * 7);
  return `<svg class="lvl" viewBox="0 0 ${k * 7 - 1} 7" width="${Math.round((k * 7 - 1) * 1.5)}" height="11" shape-rendering="crispEdges">${s}</svg>`;
}

// istasyon satırları için küçük piksel trenler
export function trainIcons(n) {
  const one = (x) => R(x, 1, 6, 4, '#2b4c9b') + R(x + 4, 0, 2, 1, '#2b4c9b') + R(x + 1, 2, 2, 1, '#cfe9ff') + R(x, 5, 6, 1, '#222') + R(x + 1, 6, 1, 1, '#555') + R(x + 4, 6, 1, 1, '#555');
  let s = ''; for (let k = 0; k < n; k++) s += one(k * 7);
  return `<svg class="lvl" viewBox="0 0 ${n * 7 - 1} 7" width="${Math.round((n * 7 - 1) * 1.5)}" height="11" shape-rendering="crispEdges">${s}</svg>`;
}