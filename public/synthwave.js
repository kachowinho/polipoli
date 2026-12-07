// Synthwave arka planı: kayan neon ızgara zemin, ufukta mor tepe ve palmiye silüetleri,
// ardından doğan çizgili güneş. "Synthwave" teması seçilince açılır (kişisel görünüm, oyunu etkilemez).
// Silüetler ızgaranın bittiği yerde zemine oturan bir halkadır; güneş halkanın ardında, dünyada sabit durur.
import * as THREE from 'three';

const FLOOR_Y = -0.58; // ızgaranın yüksekliği (masanın üstü)
const RING_R = 64;     // tepe halkasının yarıçapı: ızgara tam burada biter
const RING_H = 15;     // halkanın yüksekliği (tepeler + palmiyeler)

function sunTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const x = c.getContext('2d');
  // dış parlama
  const glow = x.createRadialGradient(256, 256, 150, 256, 256, 256);
  glow.addColorStop(0, 'rgba(255,60,170,.45)'); glow.addColorStop(1, 'rgba(255,60,170,0)');
  x.fillStyle = glow; x.fillRect(0, 0, 512, 512);
  // güneş diski: üstte sarı, altta pembe
  const g = x.createLinearGradient(0, 96, 0, 416);
  g.addColorStop(0, '#fff36b'); g.addColorStop(0.45, '#ff9a3c'); g.addColorStop(1, '#ff2b8a');
  x.fillStyle = g; x.beginPath(); x.arc(256, 256, 160, 0, Math.PI * 2); x.fill();
  // alt yarıda aşağı indikçe kalınlaşan yatay boşluklar
  x.globalCompositeOperation = 'destination-out';
  let y = 262;
  for (let k = 0; y < 420; k++) { const h = 4 + k * 3; x.fillRect(0, y, 512, h); y += h + 14 - k; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// basit, tekrarlanabilir rastgele sayı (her açılışta aynı manzara)
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

// gerçekçi palmiye silüeti: kavisli, yukarı doğru incelen gövde; tepeden yay çizip sarkan, iki yanında
// tüy gibi yaprakçıklar olan dallar; dalların altında hindistan cevizleri. seed aynıysa aynı ağaç çizilir.
function palm(x, cx, base, h, lean, col, seed) {
  const r = rng(seed);
  // gövde: ikinci dereceden eğri, kalınlığı tabandan tepeye azalır
  const tx = cx + lean * h, ty = base - h, mx = cx + lean * h * 0.15, my = base - h * 0.55;
  const P = (s) => [(1 - s) * (1 - s) * cx + 2 * (1 - s) * s * mx + s * s * tx, (1 - s) * (1 - s) * base + 2 * (1 - s) * s * my + s * s * ty];
  const w0 = h * 0.055, w1 = h * 0.022, L = [], R = [];
  for (let i = 0; i <= 20; i++) {
    const s = i / 20, [px, py] = P(s), [qx, qy] = P(Math.min(1, s + 0.01)), [ox, oy] = P(Math.max(0, s - 0.01));
    let nx = -(qy - oy), ny = qx - ox; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const w = w0 + (w1 - w0) * s + (i % 2 ? 0.6 : 0); // hafif boğum boğum kenar
    L.push([px + nx * w, py + ny * w]); R.push([px - nx * w, py - ny * w]);
  }
  x.fillStyle = col; x.strokeStyle = col; x.lineCap = 'round';
  x.beginPath(); x.moveTo(...L[0]); L.forEach((p) => x.lineTo(...p)); R.reverse().forEach((p) => x.lineTo(...p)); x.closePath(); x.fill();
  // dallar
  const n = 9 + Math.floor(r() * 3);
  for (let f = 0; f < n; f++) {
    const side = f % 2 ? 1 : -1;
    const spread = (f / (n - 1)) * 2 - 1;                       // -1 (sol) .. 1 (sağ)
    const len = h * (0.42 + r() * 0.2) * (1 - 0.25 * Math.abs(spread) * (r() < 0.3 ? 0 : 1));
    const up = h * (0.06 + r() * 0.12) * (1 - Math.abs(spread));  // ortadakiler yukarı kalkar
    const ex = tx + spread * len * (0.85 + r() * 0.2), ey = ty + len * (0.25 + 0.45 * Math.abs(spread)) + r() * h * 0.06;
    const c1x = tx + spread * len * 0.45, c1y = ty - up - len * 0.18;
    const B = (s) => [(1 - s) * (1 - s) * tx + 2 * (1 - s) * s * c1x + s * s * ex, (1 - s) * (1 - s) * ty + 2 * (1 - s) * s * c1y + s * s * ey];
    // orta damar
    x.lineWidth = Math.max(1.5, h * 0.018); x.beginPath(); x.moveTo(tx, ty);
    for (let i = 1; i <= 16; i++) x.lineTo(...B(i / 16)); x.stroke();
    // yaprakçıklar: damar boyunca iki yana, aşağı doğru sarkan ve uca doğru kısalan çizgiler
    for (let i = 2; i <= 22; i++) {
      const s = i / 22, [px, py] = B(s), [qx, qy] = B(Math.min(1, s + 0.02));
      const dx = qx - px, dy = qy - py, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
      const lf = h * 0.13 * Math.sin(Math.PI * Math.min(1, s * 1.15)) * (0.8 + r() * 0.3);
      x.lineWidth = Math.max(1, h * 0.012 * (1 - s * 0.6));
      for (const sd of [-1, 1]) {
        // yaprakçık yönü: damara dik + aşağı doğru sarkma
        let vx = -uy * sd * 0.7 + ux * 0.55, vy = ux * sd * 0.7 + uy * 0.55 + 0.55;
        const vl = Math.hypot(vx, vy); vx /= vl; vy /= vl;
        x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + vx * lf * 0.5, py + vy * lf * 0.35, px + vx * lf, py + vy * lf); x.stroke();
      }
    }
    void side;
  }
  // tepe ve hindistan cevizleri
  x.beginPath(); x.arc(tx, ty, h * 0.035, 0, Math.PI * 2); x.fill();
  for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(tx + (k - 1) * h * 0.03, ty + h * 0.035 + (k % 2) * h * 0.015, h * 0.022, 0, Math.PI * 2); x.fill(); }
}

// ufuk halkası dokusu: üst üste iki sıra tepe, aralarda palmiyeler, tepelerin üstünde ince pembe ışık
function hillsTexture() {
  // yüksek çözünürlük: palmiye yaprakçıkları uzaktan da seçilsin
  const W = 4096, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), r = rng(7), base = H - 48;
  // doku halkada uç uca eklenir: tüm frekanslar tam sayı (sol ve sağ kenar aynı yükseklikte biter),
  // çizimler kenarların biraz dışına taşırılır ve palmiyeler iki kenarda da çizilir ki ek yeri görünmesin
  const ridge = (amp, freq, off, ph) => (u) => base - off - amp * (0.55 * Math.sin(u * freq + ph) + 0.3 * Math.sin(u * freq * 2 + ph * 2) + 0.15 * Math.sin(u * freq * 5 + ph * 3));
  const draw = (fn, col, rim) => {
    const pts = [];
    for (let px = -80; px <= W + 80; px += 6) pts.push([px, fn((px / W) * Math.PI * 2)]);
    x.beginPath(); x.moveTo(-80, H); for (const [a, b] of pts) x.lineTo(a, b); x.lineTo(W + 80, H); x.closePath();
    x.fillStyle = col; x.fill();
    if (rim) { // ışık çizgisi yalnızca tepe sırtında (kapalı şeklin dikey kenarlarında değil)
      x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
      x.strokeStyle = rim; x.lineWidth = 4; x.shadowColor = rim; x.shadowBlur = 14; x.stroke(); x.shadowBlur = 0;
    }
  };
  draw(ridge(80, 3, 96, 1.3), '#3a1260', 'rgba(255,90,210,.6)');  // uzak, daha açık tepeler
  const near = ridge(40, 5, 30, 0.4);
  draw(near, '#0a0216', 'rgba(255,60,190,.85)');                   // yakın, koyu tepeler
  // palmiyeler: kümeler halinde, yakın tepelerin üstüne dikili, simsiyah (gökyüzü ve uzak tepelerle tam zıt)
  for (let k = 0; k < 22; k++) {
    const cx = r() * W, n = 1 + Math.floor(r() * 3);
    for (let j = 0; j < n; j++) {
      const px = cx + j * (40 + r() * 40), gy = near((px / W) * Math.PI * 2) + 10 + r() * 10;
      const h = 130 + r() * 120, lean = (r() - 0.5) * 0.55, seed = 1 + Math.floor(r() * 1e6);
      for (const sh of [-W, 0, W]) palm(x, px + sh, gy, h, lean, '#050010', seed);
    }
  }
  // halkanın alt kenarı zeminin sisiyle birleşsin
  x.fillStyle = '#0a0216'; x.fillRect(0, base, W, H - base);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3; // halka çevresinde üç kez tekrar (palmiyeler yamuk görünmesin diye oranı buna göre)
  return t;
}

// yıldız dokuları: yuvarlak yumuşak nokta ve dört köşeli parıltı
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,230,255,.8)'); g.addColorStop(1, 'rgba(255,200,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
function sparkTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.shadowColor = '#ffb8f4'; x.shadowBlur = 6;
  x.beginPath();
  x.moveTo(32, 2); x.quadraticCurveTo(35, 29, 62, 32); x.quadraticCurveTo(35, 35, 32, 62);
  x.quadraticCurveTo(29, 35, 2, 32); x.quadraticCurveTo(29, 29, 32, 2); x.fill();
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 12); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.shadowBlur = 0; x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Synthwave {
  constructor(board) {
    this.b = board; this.on = false;
    this.group = new THREE.Group(); this.group.visible = false; board.scene.add(this.group);
    // ızgara: uzakta sise karışır; derinlik yazmaz ki uzaktaki güneşi ve silüetleri kesmesin
    this.cell = 2;
    this.grid = new THREE.GridHelper(132, 66, '#ff2bd6', '#ff2bd6');
    this.grid.material.transparent = true; this.grid.material.opacity = 0.85; this.grid.material.depthWrite = false;
    this.grid.position.y = -0.58;
    this.group.add(this.grid);
    // ufuk halkası: zemine oturan, içeriden görülen açık uçlu silindir; ızgara tam bu halkanın dibinde biter.
    // Dolu pikseller derinlik yazar (alphaTest), böylece halkanın ardında kalan ızgara köşeleri ve güneşin alt yarısı gizlenir.
    this.hillMat = new THREE.MeshBasicMaterial({ map: hillsTexture(), alphaTest: 0.4, side: THREE.BackSide, fog: false });
    this.hills = new THREE.Mesh(new THREE.CylinderGeometry(RING_R, RING_R, RING_H, 128, 1, true), this.hillMat);
    this.hills.position.y = FLOOR_Y + RING_H / 2; this.hills.rotation.y = 0.6;
    this.group.add(this.hills);
    // ufuk ışıltısı: tepelerin hemen ardında aşağıdan yukarı sönen mor-pembe parıltı (silüetler net seçilsin)
    const gc = document.createElement('canvas'); gc.width = 4; gc.height = 256;
    const gx = gc.getContext('2d'), gg = gx.createLinearGradient(0, 256, 0, 0);
    gg.addColorStop(0, 'rgba(255,70,190,.75)'); gg.addColorStop(0.3, 'rgba(160,50,200,.45)'); gg.addColorStop(1, 'rgba(60,20,120,0)');
    gx.fillStyle = gg; gx.fillRect(0, 0, 4, 256);
    const gtex = new THREE.CanvasTexture(gc); gtex.colorSpace = THREE.SRGBColorSpace;
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(RING_R + 6, RING_R + 6, 30, 96, 1, true),
      new THREE.MeshBasicMaterial({ map: gtex, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    glow.position.y = FLOOR_Y + 15;
    this.group.add(glow);
    // güneş: halkanın ardında, dünyada sabit (başlangıç kamerasının karşısında); tepeler önünde kalır
    this.sunMat = new THREE.SpriteMaterial({ map: sunTexture(), fog: false, transparent: true, depthWrite: false });
    this.sun = new THREE.Sprite(this.sunMat); this.sun.scale.set(44, 44, 1);
    this.sun.position.set(0, 7, -RING_R - 30); this.sun.renderOrder = 1; // yıldızlardan sonra çizilir, hep önlerinde
    this.group.add(this.sun);
    // yıldızlı gökyüzü: tepelerin üstünden tepeye kadar yoğun küçük yıldızlar (iki grup, sırayla göz kırpar)
    // ve arada büyük, dört köşeli parlayan yıldızlar. Alçaktakiler tepe halkasının ardında kalır.
    const r = rng(42), dot = dotTexture();
    // güneşin ve parıltısının kapladığı bölgeye yıldız konmaz (kamera kayınca da taşmasın diye pay bırakılır)
    const sunDir = this.sun.position.clone().normalize(), keepOut = Math.cos(0.3);
    const skyPoint = (minEl) => {
      for (;;) {
        const az = r() * Math.PI * 2, el = minEl + Math.pow(r(), 1.7) * (Math.PI / 2 - minEl) /* ekranda görünen alçak gökyüzünde daha yoğun */, d = 100 + r() * 20;
        const v = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
        if (v[0] * sunDir.x + v[1] * sunDir.y + v[2] * sunDir.z > keepOut) continue;
        return [v[0] * d, FLOOR_Y + v[1] * d, v[2] * d];
      }
    };
    this.starSets = [0, 1].map((k) => {
      const pts = []; for (let i = 0; i < 1300; i++) pts.push(...skyPoint(0.06));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const m = new THREE.PointsMaterial({ map: dot, size: k ? 1.9 : 1.3, transparent: true, depthWrite: false, fog: false, color: k ? '#ffe0fb' : '#ffffff' });
      const p = new THREE.Points(g, m); this.group.add(p); return m;
    });
    const spark = new THREE.SpriteMaterial({ map: sparkTexture(), transparent: true, depthWrite: false, fog: false });
    this.sparks = [];
    for (let i = 0; i < 110; i++) {
      const s = new THREE.Sprite(spark.clone()); s.position.set(...skyPoint(0.12));
      const size = 2.5 + r() * 4; s.scale.set(size, size, 1);
      this.group.add(s); this.sparks.push({ s, size, ph: r() * 10, sp: 0.6 + r() * 1.6 });
    }
  }

  // açıkken düz masa gizlenir, zemin yalnızca ızgaradan oluşur; sis de uzağa itilir ki çizgiler tepelere kadar uzansın
  setEnabled(on) {
    this.on = on; this.group.visible = on;
    const b = this.b;
    if (b.tableMat) b.tableMat.visible = !on;
    if (!this.fog0) this.fog0 = { near: b.scene.fog.near, far: b.scene.fog.far };
    b.scene.fog.near = on ? 34 : this.fog0.near; b.scene.fog.far = on ? 110 : this.fog0.far;
  }

  // k: ortam temasının kriz/patlama değerleri (krizde ızgara söner ve titrer, güneş kızarır)
  frame(dt, t, k = { dark: 0, neon: 0 }) {
    if (!this.on) return;
    const b = this.b;
    if (b.tableMat) b.tableMat.visible = false;
    // ızgara güneşten bize doğru akar
    this.grid.position.z = (t * 1.2) % this.cell;
    const flick = k.dark > 0.5 && Math.sin(t * 37) > 0.6 ? 0.4 : 1;
    this.grid.material.opacity = (0.75 + 0.1 * Math.sin(t * 2) - 0.45 * k.dark + 0.15 * k.neon) * flick;
    // yıldızlar göz kırpar; parıltılar büyüyüp küçülür
    this.starSets[0].opacity = 0.65 + 0.35 * Math.sin(t * 1.3);
    this.starSets[1].opacity = 0.65 + 0.35 * Math.sin(t * 1.3 + Math.PI);
    for (const p of this.sparks) {
      const w = 0.55 + 0.45 * Math.sin(t * p.sp + p.ph);
      p.s.scale.set(p.size * w, p.size * w, 1); p.s.material.opacity = 0.35 + 0.65 * w;
    }
    this.sunMat.opacity = 1 - 0.5 * k.dark;
    this.sunMat.color.setRGB(1, 1 - 0.4 * k.dark, 1 - 0.4 * k.dark);
  }
}
