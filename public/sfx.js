// Küçük 8-bit ses efektleri (WebAudio ile üretilir, dosya gerekmez)
let ctx = null;
let muted = (() => { try { return localStorage.getItem('rp_mute') === '1'; } catch { return false; } })();

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// tarayıcılar sesi ilk kullanıcı etkileşiminden sonra açar
window.addEventListener('pointerdown', () => ac(), { once: true });

function tone(freq, dur, { type = 'square', vol = 0.06, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}

// titreşimli (LFO'lu) uzun ton: klasik "uçan daire" uğultusu
function wobble(freq, dur, { type = 'sine', vol = 0.05, delay = 0, rate = 7, depth = 40, slide = 0 } = {}) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t + dur);
  lfo.frequency.setValueAtTime(rate, t); lg.gain.setValueAtTime(depth, t);
  lfo.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.15); g.gain.setValueAtTime(vol, t + dur - 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); lfo.start(t); o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
}

// kısa gürültü patlaması: mühür / tokmak vuruşu için
function thud(delay = 0, vol = 0.12) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay, len = 0.09;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination); src.start(t);
  tone(140, 0.12, { type: 'triangle', vol: vol * 0.9, delay, slide: -70 });
}

// kağıt kart sesi: yüksek frekanslı, frekansı kayan kısa hışırtı (kart çekme / açma)
function swish(delay = 0, { vol = 0.3, from = 900, to = 2600, len = 0.11 } = {}) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) { const x = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * x) ** 0.6 * (1 - x * 0.5); }
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination); src.start(t);
}
// kartın masaya/ele "tak" diye oturması
function snap(delay = 0, vol = 0.25, hp = 900) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay, len = 0.035;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination); src.start(t);
}
// kiremit "tık"ı: kil gibi kuru, kısa vuruş + 8-bit nota
function clack(freq, delay = 0, vol = 0.06) {
  snap(delay, 0.22, 600);
  tone(freq, 0.05, { vol, delay });
  tone(freq * 0.5, 0.06, { type: 'triangle', vol: vol * 1.3, delay });
}

export const sfx = {
  // elden kart açma: hışırtı + yukarı kayan "fırt" + tak
  cardOpen() { swish(0, { vol: 0.3 }); tone(500, 0.08, { vol: 0.045, slide: 700 }); snap(0.1, 0.25); tone(1047, 0.06, { type: 'triangle', vol: 0.05, delay: 0.1 }); },
  // kartı geri koyma: aşağı kayan hışırtı ve nota
  cardClose() { swish(0, { vol: 0.22, from: 2600, to: 800, len: 0.09 }); tone(900, 0.07, { vol: 0.035, slide: -500 }); },
  // ev: kiremitler tık tık tık üst üste dizilir, sonra küçük "tamam" çanı
  build(hotel) {
    const notes = hotel ? [262, 330, 392, 440, 523, 587, 659, 784] : [392, 440, 523, 587];
    const gap = hotel ? 0.075 : 0.09;
    notes.forEach((f, i) => clack(f, i * gap));
    const end = notes.length * gap + 0.04;
    if (hotel) { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i === 3 ? 0.35 : 0.1, { vol: 0.05, delay: end + i * 0.09 })); }
    else { tone(1047, 0.08, { vol: 0.045, delay: end }); tone(1568, 0.22, { type: 'triangle', vol: 0.05, delay: end + 0.08 }); }
  },
  // bina satma: kiremitler sökülür, inen tıklar
  demolish() { [587, 523, 440, 392].forEach((f, i) => clack(f, i * 0.07, 0.045)); tone(220, 0.25, { type: 'triangle', vol: 0.05, delay: 0.32, slide: -60 }); },
  get muted() { return muted; },
  toggle() { muted = !muted; try { localStorage.setItem('rp_mute', muted ? '1' : '0'); } catch {} return muted; },
  step(last) { tone(last ? 660 : 440 + Math.random() * 60, last ? 0.12 : 0.05, { vol: 0.05 }); },
  dice() { for (let i = 0; i < 7; i++) tone(180 + Math.random() * 260, 0.035, { type: 'triangle', vol: 0.07, delay: i * 0.11 }); },
  pop(hit) {
    tone(520, 0.08, { vol: 0.06 }); tone(780, 0.12, { vol: 0.06, delay: 0.07 });
    if (hit) [880, 1100, 1320].forEach((f, i) => tone(f, 0.1, { vol: 0.05, delay: 0.2 + i * 0.08 }));
  },
  // klasik 8-bit jeton sesi
  coin() { tone(988, 0.07, { vol: 0.06 }); tone(1319, 0.22, { vol: 0.06, delay: 0.07 }); },
  // yazar kasa: düşen notalar + jeton
  cash() { [784, 659, 523].forEach((f, i) => tone(f, 0.07, { vol: 0.06, delay: i * 0.06 })); tone(1319, 0.25, { vol: 0.05, delay: 0.22 }); tone(1760, 0.2, { vol: 0.04, delay: 0.3 }); },
  pay() { tone(392, 0.1, { vol: 0.06 }); tone(262, 0.18, { vol: 0.06, delay: 0.09 }); },
  // kira: cebinden çıkan jeton (her biri biraz daha pes)
  coinOut(i = 0) { const f = Math.max(500, 1150 - i * 50); tone(f, 0.05, { vol: 0.05 }); tone(f * 0.7, 0.08, { type: 'triangle', vol: 0.05, delay: 0.04, slide: -150 }); },
  // kira: kasana düşen jeton (her biri biraz daha tiz)
  coinIn(i = 0) { const f = 990 + i * 60; snap(0, 0.12, 2500); tone(f, 0.05, { vol: 0.05 }); tone(f * 1.5, 0.12, { type: 'triangle', vol: 0.04, delay: 0.04 }); },
  // yazar kasa "ka-çing" + yükselen arpej
  kaching() {
    snap(0, 0.3, 1500); tone(1568, 0.06, { vol: 0.06, delay: 0.02 }); tone(2093, 0.35, { vol: 0.05, delay: 0.08 }); tone(2637, 0.3, { type: 'triangle', vol: 0.04, delay: 0.1 });
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.1, { vol: 0.05, delay: 0.32 + i * 0.07 }));
  },
  // kaybeden: inen "vah vah" trombonu
  lose() {
    [392, 370, 349].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.08, delay: i * 0.22, slide: -15 }));
    tone(330, 0.6, { type: 'triangle', vol: 0.08, delay: 0.66, slide: -70 }); tone(165, 0.6, { type: 'square', vol: 0.025, delay: 0.66, slide: -35 });
  },
  // takas teklifi geldi: kapı zili gibi iki nota
  tradeIn() { tone(1047, 0.12, { vol: 0.06 }); tone(784, 0.2, { vol: 0.06, delay: 0.14 }); tone(1047, 0.08, { type: 'triangle', vol: 0.04, delay: 0.36 }); },
  // takas tamam: kağıt hışırtısı + damga + mutlu kadans
  tradeDone() { swish(0, { vol: 0.25, len: 0.1 }); thud(0.12, 0.12); [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.09, { vol: 0.05, delay: 0.25 + i * 0.07 })); },
  tradeNo() { tone(330, 0.1, { vol: 0.05 }); tone(247, 0.18, { vol: 0.05, delay: 0.1 }); },
  // son dakika: teleks tıkırtısı + manşet fanfarı
  econ() {
    for (let i = 0; i < 8; i++) snap(i * 0.05, 0.16, 2500);
    tone(523, 0.12, { vol: 0.06, delay: 0.45 }); tone(659, 0.12, { vol: 0.06, delay: 0.57 }); tone(784, 0.12, { vol: 0.06, delay: 0.69 });
    tone(1047, 0.4, { vol: 0.06, delay: 0.81 }); tone(523, 0.4, { type: 'triangle', vol: 0.05, delay: 0.81 });
  },
  bid() { tone(880, 0.05, { vol: 0.05 }); tone(1175, 0.08, { vol: 0.05, delay: 0.05 }); },
  // Talih/Hazine kartı: desteden çekme hışırtısı, çevirme, ardından küçük melodi
  card() { swish(0, { vol: 0.32, len: 0.14 }); swish(0.18, { vol: 0.25, from: 1200, to: 3200, len: 0.08 }); snap(0.27, 0.25); tone(600, 0.08, { vol: 0.04, delay: 0.3 }); tone(900, 0.12, { vol: 0.04, delay: 0.38, slide: 150 }); },
  blip(n) { tone(300 + n * 55, 0.035, { vol: 0.035 }); }, // zar barında sayıya göre yükselen bip
  // satın alma: tapuya mühür vurulur, ardından yükselen zafer arpeji
  buy() {
    thud(0, 0.13);
    [523, 659, 784].forEach((f, i) => tone(f, 0.09, { vol: 0.055, delay: 0.12 + i * 0.08 }));
    tone(1047, 0.3, { vol: 0.055, delay: 0.36 }); tone(1319, 0.3, { type: 'triangle', vol: 0.035, delay: 0.36 });
  },
  // ipotek: bankanın damgası, inen hüzünlü notalar ve cebe giren bozukluk
  mortgage() {
    thud(0, 0.11); thud(0.16, 0.08);
    [392, 311, 262].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.07, delay: 0.3 + i * 0.15 }));
    tone(988, 0.05, { vol: 0.035, delay: 0.8 }); tone(1319, 0.12, { vol: 0.035, delay: 0.85 });
  },
  // ipoteği kaldırma: inen notaların tersi, ferahlama
  unmortgage() {
    [262, 330, 392, 523].forEach((f, i) => tone(f, 0.1, { type: 'triangle', vol: 0.06, delay: i * 0.08 }));
    tone(784, 0.2, { vol: 0.04, delay: 0.34 });
  },
  // polis sireni: iki ton arasında gidip gelir
  siren() { for (let i = 0; i < 4; i++) { tone(660, 0.13, { type: 'sawtooth', vol: 0.04, delay: i * 0.26, slide: 220 }); tone(880, 0.13, { type: 'sawtooth', vol: 0.04, delay: i * 0.26 + 0.13, slide: -220 }); } },
  // parmaklıklar iner, kilit şakırdar, ardından "vah vah"
  slam() {
    thud(0, 0.16); tone(1500, 0.05, { type: 'triangle', vol: 0.05, delay: 0.05 }); tone(1100, 0.06, { type: 'triangle', vol: 0.05, delay: 0.1 });
    tone(2200, 0.04, { vol: 0.03, delay: 0.6 }); tone(1800, 0.06, { vol: 0.03, delay: 0.64 });
    tone(311, 0.25, { type: 'triangle', vol: 0.06, delay: 0.8, slide: -30 }); tone(277, 0.25, { type: 'triangle', vol: 0.06, delay: 1.05, slide: -30 }); tone(233, 0.5, { type: 'triangle', vol: 0.06, delay: 1.3, slide: -40 });
  },
  // ---- sohbet ----
  // kendi klavyen: kısa, hafif mekanik tık (her tuşta biraz farklı)
  key() { snap(0, 0.07 + Math.random() * 0.03, 1800 + Math.random() * 1200); },
  // başkası yazıyor: uzaktan gelen iki minik tık
  typing() { snap(0, 0.04, 2600); snap(0.09, 0.03, 3000); },
  // kendi mesajın gitti: yukarı kayan "fşşt"
  msgOut() { swish(0, { vol: 0.14, from: 700, to: 2400, len: 0.08 }); tone(880, 0.05, { type: 'triangle', vol: 0.03, slide: 400 }); },
  // mesaj geldi: iki notalı "bip-bop"
  msgIn() { tone(784, 0.07, { type: 'triangle', vol: 0.06 }); tone(1175, 0.12, { type: 'triangle', vol: 0.06, delay: 0.08 }); },
  // adın geçti: daha belirgin üç nota
  mention() { [988, 1319, 1760].forEach((f, i) => tone(f, i === 2 ? 0.18 : 0.07, { vol: 0.055, delay: i * 0.08 })); },
  // fırlatılan yüz hedefe çarptı
  bonk() { thud(0, 0.1); tone(620, 0.1, { vol: 0.05, slide: -300 }); },
  // her yüzün kendi sesi
  emote(k) {
    const S = {
      lol: () => [0, 1, 2, 3].forEach((i) => { tone(660 - i * 30, 0.08, { vol: 0.055, delay: i * 0.12, slide: 120 }); tone(330 - i * 15, 0.08, { type: 'triangle', vol: 0.04, delay: i * 0.12 }); }),
      angry: () => { tone(110, 0.5, { type: 'sawtooth', vol: 0.05, slide: 40 }); tone(116, 0.5, { type: 'sawtooth', vol: 0.04, delay: 0.02, slide: -20 }); swish(0.3, { vol: 0.2, from: 3000, to: 1200, len: 0.35 }); },
      cry: () => [0, 1, 2].forEach((i) => tone(620 - i * 60, 0.24, { type: 'triangle', vol: 0.06, delay: i * 0.26, slide: -120 })),
      cool: () => { tone(392, 0.08, { vol: 0.05 }); tone(523, 0.08, { vol: 0.05, delay: 0.09 }); tone(784, 0.3, { type: 'triangle', vol: 0.06, delay: 0.18, slide: 30 }); snap(0.18, 0.15, 3000); },
      tongue: () => { tone(160, 0.45, { type: 'sawtooth', vol: 0.05, slide: 60 }); for (let i = 0; i < 6; i++) tone(200 + (i % 2) * 40, 0.06, { type: 'square', vol: 0.025, delay: i * 0.07 }); },
      sleep: () => { tone(140, 0.6, { type: 'triangle', vol: 0.07, slide: 50 }); swish(0.65, { vol: 0.12, from: 2000, to: 600, len: 0.4 }); },
      clown: () => { tone(330, 0.12, { type: 'square', vol: 0.06, slide: 60 }); tone(262, 0.18, { type: 'square', vol: 0.06, delay: 0.16, slide: 40 }); tone(523, 0.06, { vol: 0.04, delay: 0.4 }); tone(392, 0.06, { vol: 0.04, delay: 0.47 }); tone(523, 0.15, { vol: 0.04, delay: 0.54 }); },
      money: () => { snap(0, 0.3, 1500); tone(1568, 0.06, { vol: 0.06, delay: 0.02 }); tone(2093, 0.3, { vol: 0.05, delay: 0.08 }); [0, 1, 2].forEach((i) => tone(1319 + i * 200, 0.05, { vol: 0.035, delay: 0.3 + i * 0.07 })); },
      shock: () => { tone(300, 0.25, { type: 'square', vol: 0.05, slide: 900 }); tone(1200, 0.25, { type: 'triangle', vol: 0.04, delay: 0.22, slide: -100 }); },
      love: () => { [523, 659, 784].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.055, delay: i * 0.1 })); tone(1047, 0.35, { type: 'triangle', vol: 0.05, delay: 0.3 }); },
    };
    (S[k] || S.lol)();
  },
  tick() { tone(1000, 0.03, { vol: 0.03 }); },
  // oyun sonu zafer müziği: yükselen arpej ve uzun akor
  victory() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.5 : 0.12, { vol: 0.06, delay: i * 0.13 }));
    [523, 659, 784].forEach((f) => tone(f, 0.9, { type: 'triangle', vol: 0.035, delay: 0.8 }));
    tone(1319, 0.7, { vol: 0.04, delay: 0.85 });
  },
  // oyun başı UFO sahnesi
  ufoArrive() { wobble(520, 1.4, { vol: 0.045, rate: 8, depth: 60, slide: -220 }); wobble(780, 1.2, { type: 'triangle', vol: 0.02, rate: 11, depth: 30, slide: -300, delay: 0.1 }); },
  ufoBeam() { wobble(220, 0.5, { type: 'sawtooth', vol: 0.025, rate: 24, depth: 25, slide: 440 }); swish(0.05, { vol: 0.18, from: 400, to: 2400, len: 0.4 }); },
  ufoDrop(i = 0) { const f = 660 + i * 90; tone(f * 1.5, 0.18, { type: 'triangle', vol: 0.05, slide: -f }); tone(f, 0.08, { vol: 0.045, delay: 0.17 }); thud(0.17, 0.05); },
  ufoLeave() { wobble(300, 0.7, { type: 'square', vol: 0.03, rate: 18, depth: 50, slide: 1500 }); swish(0.1, { vol: 0.2, from: 800, to: 4000, len: 0.5 }); },
  turn() { tone(523, 0.08, { vol: 0.05 }); tone(659, 0.08, { vol: 0.05, delay: 0.09 }); tone(784, 0.14, { vol: 0.05, delay: 0.18 }); },
};
