// RETROPOLI — 3D tahta, piyonlar, zarlar ve kamera
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { L, U, nm } from './i18n.js';

const S = 96; // kare başına doku pikseli
const INK = '#2a1e17', CREAM = '#f3e6c8';

// --- piksel ikonlar ---
const ICONS = {
  train: ['..XXXXXX..', '.XYYYYYYX.', '.XYYYYYYX.', '.XXXXXXXX.', '.XXRXXRXX.', '.XXXXXXXX.', '..O....O..', 'XXXXXXXXXX'],
  bulb: ['...XXX...', '..XYYYX..', '.XYYYYYX.', '.XYYWYYX.', '.XYYYYYX.', '..XYYYX..', '...XXX...', '...GGG...', '...GGG...'],
  drop: ['....X....', '...XBX...', '...XBX...', '..XBBBX..', '.XBBWBBX.', '.XBBBBBX.', '.XBBBBBX.', '..XBBBX..', '...XXX...'],
  chest: ['.XXXXXXXX.', 'XOOOOOOOOX', 'XOOOOOOOOX', 'XXXXYYXXXX', 'XOOOYYOOOX', 'XOOOOOOOOX', 'XOOOOOOOOX', 'XXXXXXXXXX'],
  arrow: ['...X......', '..XX......', '.XXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXXX', '..XX......', '...X......'],
  siren: ['...RR...', '..RRRR..', '..RWRR..', '..RRRR..', '.XXXXXX.', 'XXXXXXXX'],
  coin: ['..XXXX..', '.XYYYYX.', 'XYYXXYYX', 'XYYXYYYX', 'XYYXYYYX', 'XYYXXYYX', '.XYYYYX.', '..XXXX..'],
};
const PAL = { X: INK, Y: '#f2c14e', R: '#d7263d', O: '#b5651d', W: '#ffffff', G: '#888888', B: '#3a8edb' };

function drawPix(ctx, rows, cx, cy, px) {
  const w = rows[0].length * px, h = rows.length * px;
  const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { ctx.fillStyle = PAL[ch] || ch; ctx.fillRect(x0 + x * px, y0 + y * px, px, px); } }));
}

function wrap(ctx, text, maxW) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function text(ctx, str, x, y, size, color = INK, font = 'VT323') {
  ctx.font = `${size}px "${font}", monospace`;
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapped(ctx, str, x, y, size, maxW, lh) {
  ctx.font = `${size}px "VT323", monospace`;
  const lines = wrap(ctx, str.toLocaleUpperCase('tr-TR'), maxW);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lh, size));
  return lines.length;
}

function tileCanvas(sq, groups, corner) {
  const w = corner ? 2 * S : S, h = 2 * S;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, w, h);
  // retro titreşim deseni
  ctx.fillStyle = 'rgba(120,90,50,0.07)';
  for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < w; x += 4) ctx.fillRect(x, y, 2, 2);
  const price = sq.price ? `₺${sq.price}` : '';
  const cx = w / 2;
  switch (sq.type) {
    case 'property':
      ctx.fillStyle = groups[sq.group].color; ctx.fillRect(0, 0, w, h * 0.22);
      ctx.fillStyle = INK; ctx.fillRect(0, h * 0.22, w, 3);
      wrapped(ctx, nm(sq), cx, h * 0.34, 24, w - 10, 22);
      text(ctx, price, cx, h - 22, 26);
      break;
    case 'station':
      wrapped(ctx, nm(sq), cx, 22, 22, w - 10, 20);
      drawPix(ctx, ICONS.train, cx, h * 0.52, 7);
      text(ctx, price, cx, h - 22, 26);
      break;
    case 'utility':
      wrapped(ctx, nm(sq), cx, 22, 22, w - 10, 20);
      drawPix(ctx, sq.name.startsWith('Su') ? ICONS.drop : ICONS.bulb, cx, h * 0.52, 7);
      text(ctx, price, cx, h - 22, 26);
      break;
    case 'chance':
      text(ctx, L('TALİH', 'CHANCE'), cx, 24, 26, '#b5420e');
      text(ctx, '?', cx, h * 0.55, 96, '#f08a24', 'Press Start 2P');
      text(ctx, '?', cx - 3, h * 0.55 - 3, 96, '#b5420e', 'Press Start 2P');
      break;
    case 'chest':
      text(ctx, L('HAZİNE', 'TREASURE'), cx, 24, 26, '#1f4d8f');
      drawPix(ctx, ICONS.chest, cx, h * 0.55, 8);
      break;
    case 'tax':
      wrapped(ctx, nm(sq), cx, 24, 24, w - 10, 22);
      drawPix(ctx, ICONS.coin, cx, h * 0.52, 7);
      text(ctx, `₺${sq.amount}`, cx, h - 22, 26);
      break;
    case 'go':
      ctx.fillStyle = '#d7263d'; ctx.fillRect(0, 0, w, h);
      text(ctx, L('BAŞLA', 'GO'), cx + 3, h * 0.38 + 3, 30, INK, 'Press Start 2P');
      text(ctx, L('BAŞLA', 'GO'), cx, h * 0.38, 30, '#fff3c4', 'Press Start 2P');
      text(ctx, L('GEÇERKEN MAAŞ AL', 'COLLECT SALARY'), cx, h * 0.58, 22, '#fff3c4');
      drawPix(ctx, ICONS.arrow, cx, h * 0.78, 9);
      break;
    case 'jail':
      ctx.fillStyle = '#f08a24'; ctx.fillRect(w * 0.3, 0, w * 0.7, h * 0.7);
      ctx.fillStyle = INK;
      for (let x = w * 0.3 + 10; x < w; x += 20) ctx.fillRect(x, 0, 6, h * 0.7);
      ctx.fillRect(w * 0.3, h * 0.7, w * 0.7, 5); ctx.fillRect(w * 0.3, 0, 5, h * 0.7);
      text(ctx, L('HAPİS', 'JAIL'), w * 0.65, h * 0.35, 22, '#fff3c4', 'Press Start 2P');
      text(ctx, L('SADECE ZİYARET', 'JUST VISITING'), cx, h * 0.86, 24);
      break;
    case 'parking':
      ctx.fillStyle = '#2b4c9b'; ctx.fillRect(w * 0.25, h * 0.18, w * 0.5, h * 0.5);
      text(ctx, 'P', cx, h * 0.44, 80, '#fff3c4', 'Press Start 2P');
      text(ctx, 'OTOPARK', cx, h * 0.84, 20, INK, 'Press Start 2P');
      break;
    case 'gotojail':
      drawPix(ctx, ICONS.siren, cx, h * 0.38, 12);
      text(ctx, 'HAPSE', cx, h * 0.7, 20, INK, 'Press Start 2P');
      text(ctx, L('GİR!', 'JAIL!'), cx, h * 0.84, 20, '#d7263d', 'Press Start 2P');
      break;
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(2, 2, w - 4, h - 4);
  return c;
}

function centerCanvas() {
  const n = 9 * 64, c = document.createElement('canvas'); c.width = c.height = n;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1f5f4a'; ctx.fillRect(0, 0, n, n);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < n; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < n; x += 8) ctx.fillRect(x, y, 4, 4);
  ctx.save(); ctx.translate(n / 2, n / 2); ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#d7263d'; ctx.fillRect(-250, -52, 500, 104);
  ctx.fillStyle = INK; ctx.fillRect(-250, 52, 500, 8);
  text(ctx, 'RETROPOLI', 4, 4, 44, INK, 'Press Start 2P');
  text(ctx, 'RETROPOLI', 0, 0, 44, '#fff3c4', 'Press Start 2P');
  text(ctx, L('EMLAK  ·  ENTRİKA  ·  İFLAS', 'DEEDS  ·  DEALS  ·  DEBT'), 0, 92, 30, '#f2c14e');
  ctx.restore();
  // kart desteleri yerleri
  const slot = (x, y, label, col) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 4);
    ctx.setLineDash([10, 8]); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.strokeRect(-70, -45, 140, 90);
    ctx.restore();
  };
  slot(n * 0.21, n * 0.21, L('TALİH', 'CHANCE'), '#f08a24');
  slot(n * 0.79, n * 0.79, L('HAZİNE', 'TREASURE'), '#7ec8e3');
  return c;
}

function diceFace(v) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff3e0'; ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#c9b89a'; ctx.fillRect(0, 30, 32, 2); ctx.fillRect(30, 0, 2, 32);
  ctx.fillStyle = v === 1 ? '#d7263d' : INK;
  const P = { 1: [[13, 13]], 2: [[5, 5], [21, 21]], 3: [[5, 5], [13, 13], [21, 21]], 4: [[5, 5], [21, 5], [5, 21], [21, 21]], 5: [[5, 5], [21, 5], [13, 13], [5, 21], [21, 21]], 6: [[5, 5], [21, 5], [5, 13], [21, 13], [5, 21], [21, 21]] }[v];
  for (const [x, y] of P) ctx.fillRect(x, y, 6, 6);
  return tex(c);
}

function tex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// kare konumları: s = kenar (0 alt, 1 sol, 2 üst, 3 sağ)
const rot = (s, x, z) => [[x, z], [-z, x], [-x, -z], [z, -x]][s];
function tileInfo(i) {
  const s = Math.floor(i / 10), k = i % 10;
  const [x, z] = rot(s, k === 0 ? 5.5 : 5 - k, 5.5);
  return { s, k, x, z, corner: k === 0 };
}

const DICE_FACE_ROT = { // hangi yüz yukarı gelecek
  1: new THREE.Euler(0, 0, 0), 6: new THREE.Euler(Math.PI, 0, 0),
  2: new THREE.Euler(-Math.PI / 2, 0, 0), 5: new THREE.Euler(Math.PI / 2, 0, 0),
  3: new THREE.Euler(0, 0, Math.PI / 2), 4: new THREE.Euler(0, 0, -Math.PI / 2),
};

// ---------------- piyonlar: 16 retro model (oyuncu rengi + koyu/beyaz/altın detaylar) ----------------
export const TOKEN_NAMES = ['Piyon', 'Araba', 'Şapka', 'Roket', 'UFO', 'Kaset', 'Joystick', 'Robot', 'Taç', 'Hayalet', 'Elmas', 'Kupa', 'Ördek', 'Çizme', 'Uçak', 'Mantar'];
export const TOKEN_NAMES_EN = ['Pawn', 'Car', 'Hat', 'Rocket', 'UFO', 'Cassette', 'Joystick', 'Robot', 'Crown', 'Ghost', 'Diamond', 'Trophy', 'Duck', 'Boot', 'Plane', 'Mushroom'];
const tokMat = (color) => new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.12), flatShading: true });
function makeToken(type, color) {
  const m = tokMat(color), dark = tokMat('#26202e'), white = tokMat('#f3efe6'), gold = tokMat('#f2c14e');
  const g = new THREE.Group();
  const add = (geo, x, y, z, mat = m, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s), S = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
  const H = Math.PI / 2;
  switch (((type % 16) + 16) % 16) {
    case 0: // klasik piyon
      add(C(0.16, 0.22, 0.12, 8), 0, 0.06, 0); add(new THREE.ConeGeometry(0.13, 0.32, 8), 0, 0.28, 0); add(S(0.11, 8, 6), 0, 0.48, 0); break;
    case 1: // retro araba
      add(B(0.44, 0.12, 0.24), 0, 0.11, 0); add(B(0.24, 0.11, 0.22), -0.03, 0.22, 0); add(B(0.25, 0.06, 0.23), -0.03, 0.22, 0, white);
      for (const [x, z] of [[0.13, 0.12], [-0.13, 0.12], [0.13, -0.12], [-0.13, -0.12]]) add(C(0.06, 0.06, 0.05, 8), x, 0.06, z, dark, H);
      add(B(0.02, 0.04, 0.06), 0.22, 0.12, 0.07, gold); add(B(0.02, 0.04, 0.06), 0.22, 0.12, -0.07, gold); break;
    case 2: // silindir şapka
      add(C(0.23, 0.23, 0.03, 12), 0, 0.015, 0); add(C(0.13, 0.14, 0.32, 12), 0, 0.19, 0); add(C(0.145, 0.145, 0.05, 12), 0, 0.07, 0, dark); break;
    case 3: // roket
      add(C(0.09, 0.09, 0.3), 0, 0.2, 0); add(new THREE.ConeGeometry(0.09, 0.15, 10), 0, 0.425, 0, white); add(S(0.035, 8, 6), 0, 0.27, 0.085, white);
      for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; add(B(0.02, 0.13, 0.1), Math.sin(a) * 0.1, 0.1, Math.cos(a) * 0.1, dark, 0, a); }
      add(new THREE.ConeGeometry(0.06, 0.08, 8), 0, 0.03, 0, gold, Math.PI); break;
    case 4: { // UFO
      const disc = add(S(0.22, 12, 8), 0, 0.17, 0); disc.scale.y = 0.3; add(S(0.1, 10, 8), 0, 0.22, 0, white);
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; add(S(0.025, 6, 4), Math.sin(a) * 0.19, 0.16, Math.cos(a) * 0.19, gold); }
      add(C(0.04, 0.07, 0.1, 8), 0, 0.05, 0, dark); break;
    }
    case 5: // kaset
      add(B(0.42, 0.27, 0.06), 0, 0.16, 0); add(B(0.32, 0.12, 0.065), 0, 0.18, 0, white);
      add(C(0.04, 0.04, 0.07, 8), -0.08, 0.17, 0, dark, H); add(C(0.04, 0.04, 0.07, 8), 0.08, 0.17, 0, dark, H); add(B(0.22, 0.03, 0.14), 0, 0.015, 0, dark); break;
    case 6: // joystick
      add(B(0.3, 0.08, 0.3), 0, 0.04, 0, dark); add(C(0.025, 0.025, 0.24, 6), 0, 0.2, 0, dark); add(S(0.08, 10, 8), 0, 0.34, 0);
      add(C(0.035, 0.035, 0.03, 8), 0.09, 0.095, 0.09); break;
    case 7: // robot
      add(B(0.26, 0.22, 0.18), 0, 0.13, 0); add(B(0.2, 0.14, 0.16), 0, 0.32, 0);
      add(B(0.04, 0.04, 0.02), -0.05, 0.33, 0.085, white); add(B(0.04, 0.04, 0.02), 0.05, 0.33, 0.085, white);
      add(C(0.012, 0.012, 0.1, 6), 0, 0.44, 0, dark); add(S(0.03, 6, 4), 0, 0.5, 0, gold); add(B(0.12, 0.05, 0.02), 0, 0.15, 0.095, gold); break;
    case 8: // taç
      add(C(0.17, 0.15, 0.14, 10), 0, 0.09, 0);
      for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; add(new THREE.ConeGeometry(0.045, 0.14, 6), Math.sin(a) * 0.14, 0.23, Math.cos(a) * 0.14); add(S(0.025, 6, 4), Math.sin(a) * 0.14, 0.31, Math.cos(a) * 0.14, gold); }
      add(S(0.035, 6, 4), 0, 0.1, 0.165, white); break;
    case 9: // hayalet
      add(S(0.16, 12, 8), 0, 0.3, 0); add(C(0.16, 0.18, 0.24, 12), 0, 0.17, 0);
      add(S(0.03, 6, 4), -0.055, 0.32, 0.14, dark); add(S(0.03, 6, 4), 0.055, 0.32, 0.14, dark);
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; add(new THREE.ConeGeometry(0.05, 0.08, 5), Math.sin(a) * 0.13, 0.03, Math.cos(a) * 0.13, m, Math.PI); } break;
    case 10: { // elmas
      const d = add(new THREE.OctahedronGeometry(0.2), 0, 0.32, 0); d.scale.y = 1.3; add(C(0.08, 0.12, 0.06, 8), 0, 0.03, 0, dark); break;
    }
    case 11: // kupa
      add(B(0.2, 0.05, 0.2), 0, 0.025, 0, dark); add(C(0.03, 0.05, 0.12, 8), 0, 0.11, 0); add(C(0.15, 0.08, 0.17, 12), 0, 0.255, 0);
      add(new THREE.TorusGeometry(0.05, 0.015, 5, 8), 0.15, 0.27, 0, m, 0, 0, 0); add(new THREE.TorusGeometry(0.05, 0.015, 5, 8), -0.15, 0.27, 0, m); add(S(0.03, 6, 4), 0, 0.26, 0.125, gold); break;
    case 12: { // ördek
      const body = add(S(0.15, 12, 8), 0, 0.14, 0); body.scale.set(1.3, 0.9, 1); add(S(0.09, 10, 8), 0.1, 0.3, 0);
      add(new THREE.ConeGeometry(0.04, 0.11, 6), 0.21, 0.29, 0, gold, 0, 0, -H); add(S(0.018, 6, 4), 0.15, 0.33, 0.06, dark); add(S(0.018, 6, 4), 0.15, 0.33, -0.06, dark);
      add(new THREE.ConeGeometry(0.05, 0.1, 5), -0.2, 0.2, 0, m, 0, 0, H); break;
    }
    case 13: // çizme
      add(B(0.13, 0.3, 0.15), -0.05, 0.19, 0); add(B(0.28, 0.08, 0.15), 0.02, 0.06, 0); add(B(0.29, 0.03, 0.16), 0.02, 0.015, 0, dark); add(B(0.15, 0.04, 0.17), -0.05, 0.33, 0, white); break;
    case 14: // uçak
      add(C(0.06, 0.06, 0.4, 8), 0, 0.24, 0, m, 0, 0, H); add(new THREE.ConeGeometry(0.06, 0.1, 8), 0.25, 0.24, 0, white, 0, 0, -H);
      add(B(0.1, 0.02, 0.46), 0.02, 0.24, 0); add(B(0.07, 0.12, 0.02), -0.17, 0.31, 0); add(B(0.06, 0.02, 0.18), -0.17, 0.25, 0);
      add(C(0.02, 0.02, 0.18, 6), 0, 0.1, 0, dark); add(C(0.1, 0.1, 0.03, 10), 0, 0.015, 0, dark); break;
    default: // mantar
      add(C(0.07, 0.08, 0.18, 10), 0, 0.09, 0, white); add(new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, H), 0, 0.17, 0);
      for (const [x, y, z] of [[0, 0.36, 0], [0.12, 0.29, 0.06], [-0.1, 0.3, -0.08], [-0.05, 0.28, 0.13], [0.07, 0.3, -0.12]]) add(S(0.03, 6, 4), x, y, z, white);
  }
  return g;
}

export class Board3D {
  constructor(canvas, { onTileClick, onIdle, onStep, onFollowEnd } = {}) {
    this.canvas = canvas; this.onTileClick = onTileClick; this.onIdle = onIdle; this.onStep = onStep; this.onFollowEnd = onFollowEnd;
    this.pixelScale = 1; // varsayılan tam çözünürlük; oyuncu ayarlardan düşürebilir
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#140c24');
    this.scene.fog = new THREE.Fog('#140c24', 24, 48);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    this.camera.position.set(0, 15, 17);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 7; this.controls.maxDistance = 26;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.target.set(0, 0, 0);
    // oyuncu kamerayı tuttuğu an süren otomatik hareketler biter (elle kaydırmayla çekişmesin)
    this.controls.addEventListener('start', () => { this.camAnim = null; this.recenter = false; });

    this.hemi = new THREE.HemisphereLight('#ffe9c4', '#3a2a5a', 1.2); this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight('#fff1d6', 1.6); this.sun = sun;
    sun.position.set(6, 14, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    this.scene.add(sun);

    this.floats = [];
    this.tiles = []; this.tokens = new Map(); this.houses = []; this.queue = []; this.running = false;
    this.disp = new Map(); // oyuncu id -> gösterilen kare
    this.stepAt = new Map(); // yürürken: oyuncu id -> piyonun o an girdiği kare
    this.introHidden = new Set(); // açılış animasyonunda henüz inmemiş piyonlar
    this.introSkip = false;
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster(); this.mouse = new THREE.Vector2();
    this.addStars();
    this.addPointer();
    this.addDice();
    this.addTimer();
    this.bubbleEl = document.createElement('div');
    this.bubbleEl.className = 'dicebubble';
    canvas.parentElement.appendChild(this.bubbleEl);

    let down = null;
    canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', (e) => {
      const d = down; down = null;
      if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return;
      const i = this.pick(e); if (i !== null && this.onTileClick) this.onTileClick(i);
    });
    canvas.addEventListener('pointermove', (e) => {
      // takipteyken oyuncu kamerayı eliyle sürüklerse takip sessizce kapanır (tekerlekle yakınlaştırma kapatmaz)
      if (down && this.follow && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) {
        this.setFollow(null); this.recenter = false; // kamerayı oyuncunun bıraktığı yerde bırak
        if (this.onFollowEnd) this.onFollowEnd();
      }
      this.hover = this.pick(e); canvas.style.cursor = this.hover !== null ? 'pointer' : 'grab';
    });

    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // tema: sahne arka planı, sis, yıldızlar, masa ve zemin ışığı
  setTheme(t) {
    this.theme = t;
    this.scene.background.set(t.bg); this.scene.fog.color.set(t.bg);
    this.starMat.color.set(t.star); this.hemi.groundColor.set(t.edge2);
    if (this.tableMat) this.tableMat.color.set(t.table);
    this.timerKey = ''; // sayaç bir sonraki karede yeni renklerle çizilsin
  }

  setPixelScale(v) { this.pixelScale = v; this.resize(); }
  // tuval sağa doğru taşabilir (sohbet küçülünce sağ sütunun boş yerinde de harita görünsün);
  // tahta yine görünür alanın ortasında ve aynı boyda kalır
  setExtraRight(px) {
    this.extraRight = px;
    this.canvas.style.width = px ? `calc(100% + ${px}px)` : '';
    this.resize();
  }
  resize() {
    const el = this.canvas.parentElement, ex = this.extraRight || 0, w = el.clientWidth + ex, h = el.clientHeight;
    this.renderer.setPixelRatio(this.pixelScale * Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    // tahtayı biraz yukarı kaydır ki alttaki eylem paneli kapatmasın; taşan kısım kadar da sola
    this.camera.setViewOffset(w, h, ex / 2, h * 0.09, w, h);
    this.camera.updateProjectionMatrix();
  }

  addStars() {
    const g = new THREE.BufferGeometry(), pts = [];
    for (let i = 0; i < 600; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(60 + Math.random() * 30);
      if (v.y < -5) v.y = -v.y; pts.push(v.x, v.y, v.z);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.starMat = new THREE.PointsMaterial({ color: '#c8b8ff', size: 0.35, fog: false });
    this.scene.add(new THREE.Points(g, this.starMat));
  }

  addPointer() {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 4), new THREE.MeshBasicMaterial({ color: '#ffe14d' }));
    m.rotation.x = Math.PI; m.visible = false;
    this.pointer = m; this.scene.add(m);
  }

  addDice() {
    const mats = [3, 4, 1, 6, 2, 5].map((v) => new THREE.MeshLambertMaterial({ map: diceFace(v) }));
    this.dice = [0, 1].map((k) => {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), mats);
      d.castShadow = true; d.position.set(k ? 0.6 : -0.6, 0.35, 0.9);
      this.scene.add(d); return d;
    });
  }

  // masanın ortasında süzülen retro LCD sayaç
  addTimer() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 112;
    this.timerCanvas = c; this.timerTex = tex(c); this.timerTex.minFilter = THREE.NearestFilter; this.timerTex.generateMipmaps = false;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.timerTex, fog: false, transparent: true }));
    sp.scale.set(2.6, 1.14, 1); sp.position.set(0, 2.4, -0.6); sp.visible = false;
    this.timerSprite = sp; this.scene.add(sp); this.timerKey = '';
  }
  setTimer(info) {
    if (!info) { this.timerSprite.visible = false; this.timerKey = ''; return; }
    this.timerSprite.visible = true;
    const key = info.secs + '|' + info.name + '|' + info.color;
    if (key === this.timerKey) return;
    this.timerKey = key;
    const ctx = this.timerCanvas.getContext('2d'), w = 256, h = 112;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = this.theme?.shadow || '#0a0612'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = info.color; ctx.fillRect(0, 0, w, 26);
    ctx.strokeStyle = this.theme?.frame || '#5a3f99'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
    text(ctx, U(info.name).slice(0, 14), w / 2, 15, 24, '#000');
    const m = Math.floor(info.secs / 60), s = String(info.secs % 60).padStart(2, '0');
    const col = info.secs <= 10 ? (info.secs % 2 ? '#ff4d4d' : '#ffb0b0') : '#7dff8a';
    ctx.fillStyle = 'rgba(125,255,138,0.08)'; ctx.fillRect(14, 34, w - 28, 66);
    text(ctx, `${m}:${s}`, w / 2, 70, 40, col, 'Press Start 2P');
    this.timerTex.needsUpdate = true;
  }

  floatText(pid, str, kind = 'plus') {
    if (!this.tokens.get(pid)) return;
    const f = document.createElement('div');
    f.className = 'floatmoney ' + kind; f.textContent = str;
    this.canvas.parentElement.appendChild(f);
    this.floats.push({ el: f, pid, t0: performance.now(), dur: 2200 });
  }

  // piyonun başının ekrandaki yeri (sayfa koordinatı); piyon yoksa ya da kamera arkasındaysa null
  tokenScreen(pid, lift = 1.1) {
    const m = this.tokens.get(pid);
    if (!m || !m.visible) return null;
    const p = m.position.clone(); p.y += lift; p.project(this.camera);
    if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return null;
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  }

  // zarların üstünde beliren baloncuk
  showBubble(n, sub) {
    const el = this.bubbleEl;
    el.innerHTML = `<div class="n">${n}</div>${sub ? `<div class="s">${sub}</div>` : ''}`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this.bubbleTimer);
    this.bubbleTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  build(state) {
    if (this.built) return;
    this.built = true;
    const base = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.6, 13.6), new THREE.MeshLambertMaterial({ color: '#3b2418' }));
    base.position.y = -0.3; base.receiveShadow = true; this.scene.add(base);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 0.4, 8), new THREE.MeshLambertMaterial({ color: this.theme?.table || '#2a1840' }));
    this.tableMat = table.material;
    table.position.y = -0.8; table.receiveShadow = true; this.scene.add(table);
    const center = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshLambertMaterial({ map: tex(centerCanvas()) }));
    center.rotation.x = -Math.PI / 2; center.position.y = 0.01; center.receiveShadow = true; this.scene.add(center);
    // kart desteleri
    const deck = (x, z, col, label) => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 80;
      const ctx = c.getContext('2d'); ctx.fillStyle = col; ctx.fillRect(0, 0, 128, 80);
      ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 122, 74);
      text(ctx, label, 64, 42, 14, '#fff3c4', 'Press Start 2P');
      const top = new THREE.MeshLambertMaterial({ map: tex(c) }), side = new THREE.MeshLambertMaterial({ color: '#efe3c4' });
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 1.3), [side, side, top, side, side, side]);
      m.position.set(x, 0.15, z); m.rotation.y = Math.PI / 4; m.castShadow = true; this.scene.add(m);
    };
    deck(-2.6, -2.6, '#f08a24', L('TALİH', 'CHANCE'));
    deck(2.6, 2.6, '#2b4c9b', L('HAZİNE', 'TREASURE'));

    state.board.forEach((sq, i) => {
      const t = tileInfo(i);
      const w = t.corner ? 2 : 1;
      const mat = new THREE.MeshLambertMaterial({ map: tex(tileCanvas(sq, state.groups, t.corner)) });
      const side = new THREE.MeshLambertMaterial({ color: '#d9c9a3' });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.12, 1.96), [side, side, mat, side, side, side]);
      const g = new THREE.Group();
      g.position.set(t.x, 0.06, t.z); g.rotation.y = -t.s * Math.PI / 2;
      mesh.receiveShadow = true; mesh.userData.tile = i; g.add(mesh);
      // sahiplik bayrağı: direk + sahibin renginde dalgalanan kumaş
      const flag = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 5), new THREE.MeshLambertMaterial({ color: '#e8e0d0' }));
      pole.position.y = 0.31; pole.castShadow = true;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), new THREE.MeshLambertMaterial({ color: '#f2c14e' }));
      knob.position.y = 0.64;
      const clothMat = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, side: THREE.DoubleSide });
      const clothGeo = new THREE.BoxGeometry(0.3, 0.19, 0.02); clothGeo.translate(0.15, 0, 0);
      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.position.set(0.02, 0.5, 0); cloth.castShadow = true;
      flag.add(pole, knob, cloth);
      flag.position.set(t.corner ? 0 : -0.22, 0.06, t.corner ? 0 : -0.62);
      flag.visible = false; g.add(flag);
      const bld = new THREE.Group(); g.add(bld);
      this.scene.add(g);
      this.tiles[i] = { group: g, mesh, mat, flag, cloth, clothMat, bld, info: t, houses: -1 };
    });
  }

  // --- piyonlar ---
  tokenMesh(type, color) { return makeToken(type, color); }

  // lobide piyon seçimi için küçük önizleme resmi (ayrı, küçük bir çizici ile)
  tokenPreview(type, color) {
    const key = type + color;
    this._prev ||= new Map();
    if (this._prev.has(key)) return this._prev.get(key);
    if (!this._pr) {
      const r = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
      r.setSize(72, 72); r.outputColorSpace = THREE.SRGBColorSpace;
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight('#ffe9c4', '#3a2a5a', 1.4));
      const sun = new THREE.DirectionalLight('#fff1d6', 1.6); sun.position.set(3, 6, 4); sc.add(sun);
      const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 20); cam.position.set(0.62, 0.62, 0.86); cam.lookAt(0, 0.25, 0);
      this._pr = { r, sc, cam };
    }
    const { r, sc, cam } = this._pr;
    const t = makeToken(type, color); sc.add(t);
    r.render(sc, cam);
    const url = r.domElement.toDataURL();
    sc.remove(t);
    this._prev.set(key, url);
    return url;
  }

  slot(i, n, k, jailed) {
    const t = tileInfo(i);
    let lx, lz;
    if (i === 10) {
      if (jailed) { lx = 0.1 + (k % 3) * 0.28; lz = -0.75 + Math.floor(k / 3) * 0.3; }
      else { lx = -0.75 + (k % 4) * 0.4; lz = 0.75 - Math.floor(k / 4) * 0.35; }
      if (!jailed && k >= 4) lx = -0.75;
    } else if (t.corner) { lx = -0.5 + (k % 3) * 0.5; lz = -0.2 + Math.floor(k / 3) * 0.5; }
    else { const cols = n > 4 ? 2 : 1; lx = cols === 1 ? 0 : (k % 2 ? 0.22 : -0.22); lz = 0.0 + Math.floor(k / cols) * 0.26 - (n > 1 ? 0.15 : 0); }
    const [ox, oz] = rot(t.s, lx, lz);
    return new THREE.Vector3(t.x + ox, 0.12, t.z + oz);
  }

  tilePos(i) { const t = tileInfo(i); const [ox, oz] = rot(t.s, 0, 0.2); return new THREE.Vector3(t.x + ox, 0.12, t.z + oz); }

  update(state) {
    this.state = state;
    this.build(state);
    // binalar, sahip işaretleri, ipotek
    state.own.forEach((o, i) => {
      const t = this.tiles[i]; if (!t) return;
      const owner = state.players.find((p) => p.id === o.owner);
      // bina yoksa bayrak dikili; ipotekliyse bayrak yarıya iner ve solar
      t.flag.visible = !!owner && o.houses === 0;
      if (owner) t.clothMat.color.set(o.mortgaged ? '#777777' : owner.color);
      t.cloth.position.y = o.mortgaged ? 0.22 : 0.5;
      t.mat.color.set(o.mortgaged ? '#6b6b6b' : '#ffffff');
      const bkey = `${o.houses}|${owner ? owner.color : ''}`;
      if (t.houses !== bkey) { t.houses = bkey; this.buildHouses(t, o.houses, owner ? owner.color : '#41d483'); }
    });
    // piyonlar
    const ids = new Set(state.players.map((p) => p.id));
    for (const [id, m] of this.tokens) if (!ids.has(id)) { this.scene.remove(m); this.tokens.delete(id); this.disp.delete(id); }
    state.players.forEach((p, idx) => {
      let m = this.tokens.get(p.id);
      const tk = p.token ?? idx;
      if (!m || m.userData.color !== p.color || m.userData.token !== tk) {
        if (m) this.scene.remove(m);
        m = this.tokenMesh(tk, p.color); m.userData.color = p.color; m.userData.token = tk;
        this.scene.add(m); this.tokens.set(p.id, m);
        if (!this.disp.has(p.id)) this.disp.set(p.id, p.pos);
      }
      m.visible = !p.bankrupt && !this.introHidden.has(p.id); // açılışta UFO bırakana kadar gizli
    });
    if (!this.running) this.layout();
  }

  // ev/otel malzemeleri sahibin rengine göre bir kez üretilir; hafif kendi ışığı gölgede kalan yüzlerin kararmasını önler.
  // ev: duvar ve çatı oyuncu renginde (çatı koyu ton); otel: duvar oyuncu renginde, çatı altın — uzaktan ayırt edilsin
  bldMats(hotel, color) {
    const key = (hotel ? 'hotel' : 'house') + color;
    this._bld ||= {};
    if (this._bld[key]) return this._bld[key];
    const base = new THREE.Color(color);
    const S = THREE.SRGBColorSpace, hsl = {}; base.getHSL(hsl, S);
    const wall = '#' + base.getHexString();
    const trim = '#' + new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s), Math.min(0.92, hsl.l + 0.3), S).getHexString();
    const win = hsl.l > 0.62 ? '#3a2a5a' : '#fff3b0'; // açık renklerde koyu pencere, koyularda sarı ışık
    const roofCol = hotel ? '#f2c14e' : '#' + new THREE.Color().setHSL(hsl.h, hsl.s, Math.max(0.12, hsl.l * 0.62), S).getHexString();
    const wallTex = (w, h, cols, rows) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = wall; g.fillRect(0, 0, w, h);
      g.fillStyle = trim; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1);
      g.fillStyle = win;
      const cw = w / cols, rh = (h - 2) / rows;
      for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) g.fillRect(Math.floor(x * cw + cw / 2 - 1), Math.floor(1 + y * rh + rh / 2 - 1), 2, 2);
      return tex(c);
    };
    const emi = (col) => new THREE.Color(col).multiplyScalar(0.35);
    const side = new THREE.MeshLambertMaterial({ map: hotel ? wallTex(24, 8, 6, 2) : wallTex(8, 8, 2, 1), emissive: emi(wall), flatShading: true });
    const plain = new THREE.MeshLambertMaterial({ color: wall, emissive: emi(wall), flatShading: true });
    const roof = new THREE.MeshLambertMaterial({ color: roofCol, emissive: emi(roofCol), flatShading: true });
    // kutu yüz sırası: +x, -x, +y, -y, +z, -z → yan yüzlere pencere, üst/alta düz renk
    return (this._bld[key] = { box: [side, side, plain, plain, side, side], roof });
  }

  buildHouses(t, n, color) {
    t.bld.clear();
    if (n <= 0) return;
    const { box: hm, roof } = this.bldMats(n === 5, color);
    const mk = (x, w) => {
      const h = n === 5 ? 0.22 : 0.16;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), hm); b.position.set(x, 0.06 + h / 2, -0.78); b.castShadow = true;
      // beşik çatı: kesiti üçgen olan prizma, mahya x ekseni boyunca
      const d = 0.18 + 0.04, rh = n === 5 ? 0.09 : 0.1, len = w + 0.03;
      const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]);
      const rg = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false });
      rg.translate(0, 0, -len / 2); rg.rotateY(Math.PI / 2);
      const r = new THREE.Mesh(rg, roof); r.position.set(x, 0.06 + h, -0.78); r.castShadow = true;
      t.bld.add(b, r);
    };
    if (n === 5) mk(0, 0.55); else for (let k = 0; k < n; k++) mk(-0.33 + k * 0.22, 0.17);
  }

  layout(only) {
    const st = this.state; if (!st) return;
    const groups = new Map();
    st.players.forEach((p) => { if (p.bankrupt) return; const pos = this.disp.get(p.id) ?? p.pos; const key = pos + (pos === 10 && p.inJail ? 'j' : ''); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(p); });
    for (const list of groups.values()) list.forEach((p, k) => {
      if (only && only !== p.id) return;
      const m = this.tokens.get(p.id); if (!m) return;
      const pos = this.disp.get(p.id) ?? p.pos;
      m.position.copy(this.slot(pos, list.length, k, pos === 10 && p.inJail));
      m.rotation.y = -tileInfo(pos).s * Math.PI / 2;
    });
  }

  // --- animasyon kuyruğu ---
  enqueue(item) { this.queue.push(item); if (!this.running) this.next(); }
  get busy() { return this.running || this.queue.length > 0; }

  async next() {
    const item = this.queue.shift();
    if (!item) {
      this.running = false;
      if (this.state) { this.state.players.forEach((p) => this.disp.set(p.id, p.pos)); this.layout(); }
      if (this.onIdle) this.onIdle();
      return;
    }
    this.running = true;
    try {
      if (item.type === 'dice') await this.animDice(item);
      else if (item.type === 'move') await this.animMove(item);
      else if (item.type === 'call') await item.fn();
      else if (item.type === 'intro') await this.animIntro(item);
    } catch (e) { console.error(e); }
    this.next();
  }

  tween(ms, fn) {
    return new Promise((res) => {
      const t0 = performance.now();
      // sekme arka plandaysa animasyonu atla, kuyruk takılmasın
      const sched = (f) => (document.hidden ? setTimeout(f, 0) : requestAnimationFrame(f));
      const step = () => { const k = document.hidden ? 1 : Math.min(1, (performance.now() - t0) / ms); fn(k); if (k < 1) sched(step); else res(); };
      sched(step);
    });
  }

  async animDice({ d1, d2 }) {
    const starts = this.dice.map((d) => d.quaternion.clone());
    const targets = [d1, d2].map((v) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * Math.PI * 2, 0)).multiply(new THREE.Quaternion().setFromEuler(DICE_FACE_ROT[v])));
    const spin = this.dice.map(() => new THREE.Vector3(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7));
    const from = this.dice.map((d, k) => new THREE.Vector3(k ? 2.5 : -2.5, 3.2, 3));
    const to = [new THREE.Vector3(-0.55 + Math.random() * 0.3, 0.35, 0.6 + Math.random() * 0.6), new THREE.Vector3(0.45 + Math.random() * 0.3, 0.35, 0.6 + Math.random() * 0.6)];
    await this.tween(1100, (k) => {
      const e = 1 - Math.pow(1 - k, 3);
      this.dice.forEach((d, i) => {
        d.position.lerpVectors(from[i], to[i], e);
        d.position.y = 0.35 + Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - e) * 2.8;
        if (k < 0.75) { d.rotation.x += spin[i].x * 0.016; d.rotation.y += spin[i].y * 0.016; d.rotation.z += spin[i].z * 0.016; starts[i].copy(d.quaternion); }
        else d.quaternion.slerpQuaternions(starts[i], targets[i], (k - 0.75) / 0.25);
      });
    });
    await this.tween(250, () => {});
  }

  async animMove({ pid, from, steps, to, mode }) {
    const m = this.tokens.get(pid); if (!m) return;
    if (mode === 'jump' || steps === 0) {
      const a = m.position.clone(), b = this.tilePos(to);
      this.stepAt.set(pid, to);
      await this.tween(700, (k) => { m.position.lerpVectors(a, b, k); m.position.y = 0.12 + Math.sin(k * Math.PI) * 2.5; m.rotation.y += 0.3; });
    } else {
      const dir = Math.sign(steps);
      let pos = from;
      for (let s = 0; s < Math.abs(steps); s++) {
        const a = m.position.clone(); pos = (pos + dir + 40) % 40; const b = this.tilePos(pos);
        m.rotation.y = -tileInfo(pos).s * Math.PI / 2;
        this.stepAt.set(pid, pos); // takip kamerası köşeyi dönerken (hamle bitmeden) yeni kenara dönsün
        await this.tween(260, (k) => { m.position.lerpVectors(a, b, k); m.position.y = 0.12 + Math.sin(k * Math.PI) * 0.45; });
        if (this.onStep) this.onStep(s === Math.abs(steps) - 1, pid, pos);
      }
      await this.tween(250, () => {}); // varış karesinde kısa bir duraklama
    }
    this.stepAt.delete(pid);
    this.disp.set(pid, to);
    this.layout(pid);
  }

  // --- oyun başı: UFO gelir, BAŞLA karesine ışın indirir, piyonları sırayla bırakır ve ufka fırlar ---
  // onEvent(kind, pid): 'arrive' | 'beam' | 'drop' | 'leave' (sesler için). introSkip true olunca kalan her şey anında biter.
  makeUfo() {
    const g = new THREE.Group();
    const body = makeToken(4, '#9fb0c8'); body.scale.setScalar(4.2); body.position.y = -0.55; g.add(body);
    // kenarda sırayla yanıp sönen ışıklar
    const lights = [];
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2;
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), new THREE.MeshBasicMaterial({ color: '#ffe14d', fog: false }));
      l.position.set(Math.sin(a) * 0.86, 0.12, Math.cos(a) * 0.86); g.add(l); lights.push(l);
    }
    // ışın: altta genişleyen, yarı saydam yeşil koni (yüksekliği animasyonda ölçeklenir)
    const beamGeo = new THREE.CylinderGeometry(0.22, 1.05, 1, 16, 1, true); beamGeo.translate(0, -0.5, 0);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: '#7dff8a', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    beam.position.y = -0.45; beam.scale.y = 0.001; beam.visible = false; g.add(beam);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(1.05, 20), new THREE.MeshBasicMaterial({ color: '#7dff8a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    spot.rotation.x = -Math.PI / 2;
    return { g, lights, beam, spot };
  }

  async animIntro({ onEvent = () => {} } = {}) {
    const st = this.state; if (!st) return;
    const ids = st.players.filter((p) => !p.bankrupt).map((p) => p.id);
    if (!ids.length) return;
    this.introSkip = false; this.introRunning = true;
    ids.forEach((id) => this.introHidden.add(id));
    for (const id of ids) { const m = this.tokens.get(id); if (m) m.visible = false; }
    // piyonların varacağı yerler: normal yerleşim (hepsi BAŞLA'da)
    st.players.forEach((p) => this.disp.set(p.id, p.pos));
    this.layout();
    const goal = new Map(ids.map((id) => [id, this.tokens.get(id) ? this.tokens.get(id).position.clone() : null]));
    const go = this.tilePos(0), H = 3.3;
    const { g, lights, beam, spot } = this.makeUfo();
    spot.position.set(go.x, 0.14, go.z);
    this.scene.add(g, spot);
    const tw = (ms, fn) => this.tween(this.introSkip ? 1 : ms, (k) => fn(this.introSkip ? 1 : k));
    let blink = 0;
    const wobble = (t) => { g.rotation.y += 0.06; g.rotation.z = Math.sin(t * 9) * 0.06; blink++; lights.forEach((l, k) => l.material.color.set((k + (blink >> 2)) % 3 ? '#ff4fd8' : '#ffe14d')); };
    const ease = (k) => 1 - Math.pow(1 - k, 3);
    // 1) uzaktan (ufuktan) salınarak gelir
    const from = new THREE.Vector3(-6, 11, -26), over = new THREE.Vector3(go.x, H, go.z);
    onEvent('arrive');
    await tw(1300, (k) => { const e = ease(k); g.position.lerpVectors(from, over, e); g.position.y += Math.sin(k * Math.PI) * 2.2; g.scale.setScalar(0.5 + 0.5 * e); wobble(k); });
    // 2) ışın iner
    beam.visible = true; onEvent('beam');
    await tw(450, (k) => { beam.scale.y = (H - 0.5) * k; spot.material.opacity = 0.45 * k; wobble(k); });
    // 3) piyonlar sırayla ışığın içinde dönerek süzülür, yere değince zıplar ve toz kalkar
    for (const id of ids) {
      const m = this.tokens.get(id), to = goal.get(id);
      if (!m || !to) continue;
      const p = st.players.find((x) => x.id === id);
      this.introHidden.delete(id); m.visible = true;
      const top = new THREE.Vector3(go.x, H - 0.7, go.z);
      await tw(560, (k) => {
        const e = k * k * (3 - 2 * k);
        m.position.lerpVectors(top, to, e);
        m.position.y = to.y + (1 - e) * (top.y - to.y) + (k > 0.85 ? Math.sin((k - 0.85) / 0.15 * Math.PI) * 0.12 : 0);
        m.rotation.y += 0.35 * (1 - k);
        m.scale.setScalar(0.4 + 0.6 * Math.min(1, k * 1.6));
        wobble(k); beam.material.opacity = 0.26 + Math.sin(k * 20) * 0.06;
      });
      m.scale.setScalar(1); m.position.copy(to);
      onEvent('drop', id);
      if (!this.introSkip && p) this.dust(to, p.color);
    }
    // 4) ışın kapanır, UFO bir an durur ve ufka fırlar
    await tw(320, (k) => { beam.scale.y = (H - 0.5) * (1 - k); spot.material.opacity = 0.45 * (1 - k); wobble(k); });
    beam.visible = false;
    await tw(220, (k) => { g.position.y = H + Math.sin(k * Math.PI) * 0.15; wobble(k); });
    onEvent('leave');
    const a = g.position.clone(), b = new THREE.Vector3(26, 16, -34);
    await tw(650, (k) => { const e = k * k; g.position.lerpVectors(a, b, e); g.scale.setScalar(1 - e * 0.75); g.rotation.x = -e * 0.5; wobble(k); });
    this.scene.remove(g, spot);
    this.introHidden.clear();
    this.layout(); this.update(this.state);
    this.introSkip = false; this.introRunning = false;
  }

  // piyon yere değince oyuncu renginde piksel tozu
  dust(at, color) {
    const parts = [], mat = new THREE.MeshBasicMaterial({ color, transparent: true });
    for (let i = 0; i < 12; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), mat);
      const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 0.9;
      b.position.copy(at); b.position.y = 0.15;
      b.userData.v = new THREE.Vector3(Math.cos(a) * s, 0.8 + Math.random() * 1.2, Math.sin(a) * s);
      this.scene.add(b); parts.push(b);
    }
    const t0 = performance.now();
    const step = () => {
      const k = (performance.now() - t0) / 600;
      if (k >= 1 || document.hidden) { parts.forEach((b) => this.scene.remove(b)); mat.dispose(); return; }
      parts.forEach((b) => { b.position.addScaledVector(b.userData.v, 0.016); b.userData.v.y -= 0.09; });
      mat.opacity = 1 - k;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // --- kamera ---
  sideOf(i) { return tileInfo(i).s; }
  snapTo(theta, phi) {
    const off = this.camera.position.clone().sub(this.controls.target);
    const sp = new THREE.Spherical().setFromVector3(off);
    let d = theta - sp.theta; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.camAnim = { theta: sp.theta + d, phi: phi ?? sp.phi, radius: sp.radius };
  }
  rotate(dir) {
    const sp = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    const base = this.camAnim ? this.camAnim.theta : sp.theta;
    const q = Math.round(base / (Math.PI / 2)) * (Math.PI / 2);
    const target = q + dir * Math.PI / 2;
    // hedefi -π..π aralığında tut (art arda basınca açı birikmesin)
    this.snapTo(Math.atan2(Math.sin(target), Math.cos(target)));
  }
  topView() { const sp = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target)); this.snapTo(sp.theta, 0.12); }
  faceSide(s) { this.snapTo(-s * Math.PI / 2, 0.85); }
  // Takip (sabitleme): kamera verilen oyuncunun piyonunu izler; piyon başka kenara geçince o kenarın dışına döner.
  setFollow(pid) {
    // takip kapanınca (serbest kamera) kamera olduğu yerde kalır; ortaya çekilmez, oyuncu hemen kaydırabilsin
    this.recenter = false;
    this.follow = pid || null; this.followSide = null;
  }
  followStep(dt) {
    const m = this.follow && this.tokens.get(this.follow);
    if (!m && !this.recenter) return;
    const goal = m ? new THREE.Vector3(m.position.x * 0.6, 0, m.position.z * 0.6) : new THREE.Vector3();
    if (!m && this.controls.target.distanceToSquared(goal) < 1e-4) { this.recenter = false; return; }
    const k = 1 - Math.pow(0.02, dt);
    const delta = goal.sub(this.controls.target).multiplyScalar(k);
    this.controls.target.add(delta); this.camera.position.add(delta);
    const at = this.stepAt.get(this.follow) ?? this.disp.get(this.follow);
    if (at != null) {
      const s = this.sideOf(at);
      if (s !== this.followSide) {
        this.followSide = s;
        const sp = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
        this.snapTo(-s * Math.PI / 2, Math.min(sp.phi, 0.95));
      }
    }
  }

  pick(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const hit = this.raycaster.intersectObjects(this.tiles.map((t) => t.mesh), false)[0];
    return hit ? hit.object.userData.tile : null;
  }

  frame() {
    const dt = this.clock.getDelta(), t = this.clock.elapsedTime;
    this.followStep(dt);
    if (this.camAnim) {
      const off = this.camera.position.clone().sub(this.controls.target);
      const sp = new THREE.Spherical().setFromVector3(off);
      const k = 1 - Math.pow(0.002, dt);
      // kalan açıyı her karede kısa yoldan (-π..π) hesapla: hedef ±π sınırını aşınca kamera sonsuza dek dönmesin
      const dTh = Math.atan2(Math.sin(this.camAnim.theta - sp.theta), Math.cos(this.camAnim.theta - sp.theta));
      const dPh = this.camAnim.phi - sp.phi;
      sp.theta += dTh * k;
      sp.phi += dPh * k;
      this.camera.position.copy(this.controls.target).add(new THREE.Vector3().setFromSpherical(sp));
      if (Math.abs(dTh) < 0.002 && Math.abs(dPh) < 0.002) this.camAnim = null;
    }
    this.controls.update();
    // kamera tahtadan kaçmasın: bakılan nokta tahtanın biraz dışına kadar gidebilir (kaydırınca kamera da birlikte durur)
    const tg = this.controls.target, LIM = 7.5;
    const cx = Math.max(-LIM, Math.min(LIM, tg.x)) - tg.x, cz = Math.max(-LIM, Math.min(LIM, tg.z)) - tg.z, cy = Math.max(-1, Math.min(3, tg.y)) - tg.y;
    if (cx || cy || cz) { tg.x += cx; tg.y += cy; tg.z += cz; this.camera.position.x += cx; this.camera.position.y += cy; this.camera.position.z += cz; }
    if (this.onFrame) this.onFrame(dt, t);
    // sıra göstergesi
    const st = this.state;
    if (st && st.phase === 'playing' && st.curId && this.tokens.get(st.curId)) {
      const m = this.tokens.get(st.curId);
      this.pointer.visible = true;
      this.pointer.position.set(m.position.x, m.position.y + 0.95 + Math.sin(t * 4) * 0.08, m.position.z);
      this.pointer.rotation.y += dt * 2;
    } else this.pointer.visible = false;
    // baloncuğu zarların üstüne yerleştir
    if (this.bubbleEl.classList.contains('show')) {
      const mid = this.dice[0].position.clone().add(this.dice[1].position).multiplyScalar(0.5);
      mid.y += 0.7; mid.project(this.camera);
      const el = this.canvas.parentElement;
      this.bubbleEl.style.left = ((mid.x + 1) / 2 * this.canvas.clientWidth) + 'px';
      this.bubbleEl.style.top = ((1 - mid.y) / 2 * el.clientHeight) + 'px';
    }
    // uçan para yazıları: piyonun üstünden yükselip kaybolur
    const el = this.canvas.parentElement;
    this.floats = this.floats.filter((f) => {
      const k = (performance.now() - f.t0) / f.dur;
      const m = this.tokens.get(f.pid);
      if (k >= 1 || !m) { f.el.remove(); return false; }
      const p = m.position.clone(); p.y += 0.9 + k * 0.9; p.project(this.camera);
      f.el.style.left = ((p.x + 1) / 2 * this.canvas.clientWidth) + 'px';
      f.el.style.top = ((1 - p.y) / 2 * el.clientHeight) + 'px';
      f.el.style.opacity = k < 0.15 ? k / 0.15 : 1 - Math.pow((k - 0.15) / 0.85, 2);
      return true;
    });
    // bayraklar hafifçe dalgalanır
    this.tiles.forEach((tl, i) => { if (tl.flag.visible) tl.cloth.rotation.y = Math.sin(t * 3 + i) * 0.35; });
    this.tiles.forEach((tl, i) => { tl.mat.emissive.set(i === this.hover || i === this.selected ? '#3a2a10' : '#000000'); });
    this.renderer.render(this.scene, this.camera);
  }
}
