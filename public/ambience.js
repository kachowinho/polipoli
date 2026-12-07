// Ortam teması: sahnenin ışığı ekonomi olaylarına tepki verir.
//  - kriz / zam / grev gibi kötü olaylar: ışıklar kararır, arada elektrik gider gelir
//  - patlama / ikramiye / teşvik gibi iyi olaylar: sahne sıcak, pembe-mor bir parti ışığına bürünür
// Ayarlardan kapatılabilir (kişisel).
import * as THREE from 'three';

export const MOOD_OF = {
  crash: 'dark', taxHike: 'dark', cement: 'dark', strike: 'dark', energy: 'dark', propTax: 'dark',
  rentBoom: 'neon', tourism: 'neon', taxHoliday: 'neon', bonus: 'neon', buildSale: 'neon', stimulus: 'neon',
};

export class Ambience {
  constructor(board) {
    this.b = board; this.on = true; this.mood = 'normal'; this.pulseUntil = 0; this.pulseMood = null;
    this.k = { dark: 0, neon: 0 }; // 0..1 arası yumuşak geçiş
    this.flicker = 0;
    this.baseBg = new THREE.Color(); this.tmp = new THREE.Color(); this.hemiSky = board.hemi.color.clone();
  }

  setEnabled(on) { this.on = on; }
  // olay sürdüğü müddetçe geçerli ruh hali
  setMood(m) { this.mood = m || 'normal'; }
  // tek seferlik olaylar için kısa süreli ruh hali (ms)
  pulse(m, ms = 9000) { this.pulseMood = m; this.pulseUntil = performance.now() + ms; }

  frame(dt, t) {
    const b = this.b;
    const now = performance.now();
    const mood = !this.on ? 'normal' : (now < this.pulseUntil ? this.pulseMood : this.mood);
    const step = Math.min(1, dt * 1.6);
    for (const key of ['dark', 'neon']) this.k[key] += ((mood === key ? 1 : 0) - this.k[key]) * step;
    const d = this.k.dark, n = this.k.neon;
    // kriz: ara sıra elektrik gidip gelir
    if (d > 0.6 && this.flicker <= 0 && Math.random() < dt * 0.25) this.flicker = 0.35;
    if (this.flicker > 0) this.flicker -= dt;
    const blink = this.flicker > 0 && Math.sin(t * 60) > 0 ? 0.35 : 1;
    b.hemi.intensity = (1.2 - 0.85 * d - 0.1 * n) * blink;
    if (b.sun) b.sun.intensity = (1.6 - 1.15 * d - 0.25 * n) * blink;
    b.hemi.color.copy(this.hemiSky).lerp(this.tmp.set('#ffc8f0'), n * 0.45).lerp(this.tmp.set('#8a9ccf'), d * 0.5);
    if (b.theme) {
      this.baseBg.set(b.theme.bg);
      b.scene.background.copy(this.baseBg).lerp(this.tmp.set('#030208'), d * 0.7).lerp(this.tmp.set('#2a0a3a'), n * 0.35);
      b.scene.fog.color.copy(b.scene.background);
    }
  }
}
