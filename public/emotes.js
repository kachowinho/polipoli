// Animasyonlu yüzler: oyuncular birbirine fırlatır (dalga geçmek / sinir etmek için)
// Hepsi 32x32 SVG; hareketler style.css içindeki .em-* sınıflarıyla yapılır. Anahtarlar game.js EMOTES ile aynı olmalı.
const INK = '#2a1a3a';
const face = (fill = '#ffd44d') => `<circle cx="16" cy="17" r="12" fill="${fill}" stroke="${INK}" stroke-width="1.6"/><path d="M9 11 Q12 7.5 16 7.5" stroke="#fff" stroke-opacity=".45" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
const line = (d, w = 1.6, c = INK) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
// konum dıştaki <g> üzerinde: CSS animasyonu (transform) içteki şekli oynatır, yerini bozmaz
const heart = (x, y, s, cls = '') => `<g transform="translate(${x} ${y}) scale(${s})"><path class="${cls}" d="M0 -1.6 C-1.2 -3.4 -4 -2.6 -4 -0.4 C-4 1.6 -1.6 3 0 4.2 C1.6 3 4 1.6 4 -0.4 C4 -2.6 1.2 -3.4 0 -1.6Z" fill="#ff4d6d" stroke="${INK}" stroke-width="${0.6 / s}"/></g>`;

export const EMOTES = [
  { k: 'lol', tr: 'Kahkaha', en: 'LOL', anim: 'em-bounce',
    svg: face() + line('M8.5 14 L11 11.5 L13.5 14') + line('M18.5 14 L21 11.5 L23.5 14')
      + `<path d="M9 18.5 Q16 28 23 18.5 Z" fill="#6b1d2a" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M12.5 23.6 Q16 21.6 19.5 23.6 Q16 25.6 12.5 23.6Z" fill="#ff7a8a"/>`
      + `<circle class="em-tear" cx="6.5" cy="15" r="1.6" fill="#7fd0ff" stroke="${INK}" stroke-width=".6"/><circle class="em-tear em-d2" cx="25.5" cy="15" r="1.6" fill="#7fd0ff" stroke="${INK}" stroke-width=".6"/>` },
  { k: 'angry', tr: 'Sinirli', en: 'Angry', anim: 'em-shake',
    svg: `<g class="em-steam"><circle cx="5" cy="7" r="2.2" fill="#ddd"/><circle cx="7.4" cy="5.4" r="1.6" fill="#eee"/></g><g class="em-steam em-d2"><circle cx="27" cy="7" r="2.2" fill="#ddd"/><circle cx="24.6" cy="5.4" r="1.6" fill="#eee"/></g>`
      + face('#ff6a4a') + line('M8 11.5 L13.5 14', 2) + line('M24 11.5 L18.5 14', 2)
      + `<rect x="10.5" y="15" width="2.6" height="2.6" fill="${INK}"/><rect x="18.9" y="15" width="2.6" height="2.6" fill="${INK}"/>`
      + `<path d="M10.5 24 Q16 19.5 21.5 24" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/><path class="em-vein" d="M22 7 l2 2 m0 -2 l-2 2" stroke="#b3001b" stroke-width="1.4"/>` },
  { k: 'cry', tr: 'Ağlıyor', en: 'Crying', anim: 'em-sob',
    svg: face('#ffe08a') + line('M8.5 13.5 Q11 15.5 13.5 13.5') + line('M18.5 13.5 Q21 15.5 23.5 13.5') + line('M9 10.5 L13 9.5') + line('M23 10.5 L19 9.5')
      + line('M11 24 Q13.5 21.5 16 24 Q18.5 21.5 21 24', 1.6)
      + `<rect class="em-drip" x="10" y="15.5" width="2" height="4" rx="1" fill="#59b8ff"/><rect class="em-drip em-d2" x="20" y="15.5" width="2" height="4" rx="1" fill="#59b8ff"/><rect class="em-drip em-d3" x="10" y="15.5" width="2" height="4" rx="1" fill="#59b8ff"/><rect class="em-drip em-d4" x="20" y="15.5" width="2" height="4" rx="1" fill="#59b8ff"/>` },
  { k: 'cool', tr: 'Havalı', en: 'Cool', anim: 'em-nod',
    svg: face() + `<circle cx="11" cy="14.5" r="1.6" fill="${INK}"/><circle cx="21" cy="14.5" r="1.6" fill="${INK}"/>` + line('M8.5 11 L13 10.5') + line('M19 10 L23.5 9.5') + line('M11.5 22.5 Q17 25.5 21.5 20.5', 1.7)
      + `<g class="em-glasses"><rect x="6.5" y="12" width="8.5" height="5" rx="1" fill="${INK}"/><rect x="17" y="12" width="8.5" height="5" rx="1" fill="${INK}"/><rect x="14.5" y="13" width="3" height="1.5" fill="${INK}"/><rect x="4.5" y="12.4" width="2.4" height="1.2" fill="${INK}"/><rect x="25.1" y="12.4" width="2.4" height="1.2" fill="${INK}"/><rect class="em-shine" x="8" y="12.8" width="2" height="1.4" fill="#fff"/><rect class="em-shine" x="18.5" y="12.8" width="2" height="1.4" fill="#fff"/></g>` },
  { k: 'tongue', tr: 'Dil çıkar', en: 'Bleh', anim: 'em-tilt',
    svg: face() + line('M8.5 13.5 L13 13.5', 1.8) + `<circle cx="21" cy="13.5" r="1.8" fill="${INK}"/>`
      + `<path class="em-wag" d="M13 21 L13 25.5 Q16 29.5 19 25.5 L19 21Z" fill="#ff6f8a" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path class="em-wag" d="M16 21.5 L16 25.5" stroke="#c23a58" stroke-width=".8"/>` + line('M10 21 L22 21', 1.8) },
  { k: 'sleep', tr: 'Sıkıldım', en: 'Boring', anim: 'em-doze',
    svg: face('#f2d27a') + line('M8.5 15 Q11 16.5 13.5 15') + line('M18.5 15 Q21 16.5 23.5 15') + `<ellipse cx="16" cy="22.5" rx="1.8" ry="1.4" fill="#6b1d2a"/>`
      + `<text class="em-z" x="22" y="9" font-size="6" font-family="monospace" font-weight="bold" fill="#c9b8ff" stroke="${INK}" stroke-width=".4">Z</text><text class="em-z em-d2" x="22" y="9" font-size="5" font-family="monospace" font-weight="bold" fill="#c9b8ff" stroke="${INK}" stroke-width=".4">z</text><text class="em-z em-d3" x="22" y="9" font-size="4" font-family="monospace" font-weight="bold" fill="#c9b8ff" stroke="${INK}" stroke-width=".4">z</text>` },
  { k: 'clown', tr: 'Palyaço', en: 'Clown', anim: 'em-bounce',
    svg: `<circle cx="5.5" cy="12" r="3.6" fill="#ff8a1f" stroke="${INK}" stroke-width="1"/><circle cx="26.5" cy="12" r="3.6" fill="#36c96a" stroke="${INK}" stroke-width="1"/><circle cx="4.5" cy="17" r="2.6" fill="#ffd44d" stroke="${INK}" stroke-width="1"/><circle cx="27.5" cy="17" r="2.6" fill="#55aaff" stroke="${INK}" stroke-width="1"/>`
      + face('#fbf5ea') + `<path d="M8.5 13.5 L11 10 L13.5 13.5 L11 17Z" fill="#55aaff"/><path d="M18.5 13.5 L21 10 L23.5 13.5 L21 17Z" fill="#55aaff"/><circle cx="11" cy="13.5" r="1.1" fill="${INK}"/><circle cx="21" cy="13.5" r="1.1" fill="${INK}"/>`
      + `<path d="M8 20 Q16 30 24 20 Q16 25 8 20Z" fill="#e8233a" stroke="${INK}" stroke-width="1.2"/><circle class="em-honk" cx="16" cy="18" r="2.8" fill="#ff2a3d" stroke="${INK}" stroke-width="1"/>` },
  { k: 'money', tr: 'Paracık', en: 'Ka-ching', anim: 'em-bounce',
    svg: face() + `<text x="11.2" y="16.6" text-anchor="middle" font-size="8" font-weight="bold" font-family="monospace" fill="#1f9a46" stroke="${INK}" stroke-width=".5">₺</text><text x="20.8" y="16.6" text-anchor="middle" font-size="8" font-weight="bold" font-family="monospace" fill="#1f9a46" stroke="${INK}" stroke-width=".5">₺</text>`
      + `<path d="M9.5 19.5 Q16 27 22.5 19.5 Z" fill="#fff" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>` + line('M12 20.5 L12 22.6 M16 20.5 L16 23.6 M20 20.5 L20 22.6', 0.8)
      + `<g class="em-coin"><circle cx="5" cy="6" r="2.4" fill="#ffd44d" stroke="${INK}" stroke-width=".8"/></g><g class="em-coin em-d2"><circle cx="27" cy="6" r="2.4" fill="#ffd44d" stroke="${INK}" stroke-width=".8"/></g><g class="em-coin em-d3"><circle cx="16" cy="3" r="2" fill="#ffd44d" stroke="${INK}" stroke-width=".8"/></g>` },
  { k: 'shock', tr: 'Şok', en: 'Shocked', anim: 'em-jolt',
    svg: face('#cfe6ff') + `<path d="M4.6 13 A12 12 0 0 1 27.4 13 Z" fill="#7fb8ff" opacity=".55"/>`
      + `<circle cx="11" cy="14" r="3.4" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="21" cy="14" r="3.4" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle class="em-pupil" cx="11" cy="14" r="1.1" fill="${INK}"/><circle class="em-pupil" cx="21" cy="14" r="1.1" fill="${INK}"/>`
      + `<ellipse class="em-gasp" cx="16" cy="23.5" rx="2.6" ry="3.4" fill="#6b1d2a" stroke="${INK}" stroke-width="1.2"/>` + line('M2.5 6 L5 8.5 M29.5 6 L27 8.5 M16 1.5 L16 4', 1.4, '#ff4d6d') },
  { k: 'love', tr: 'Bayıldım', en: 'Love it', anim: 'em-tilt',
    svg: face() + heart(11, 13.6, 1, 'em-beat') + heart(21, 13.6, 1, 'em-beat') + line('M10.5 20.5 Q16 26.5 21.5 20.5', 1.8)
      + `<circle cx="8" cy="19" r="1.6" fill="#ff8aa0" opacity=".7"/><circle cx="24" cy="19" r="1.6" fill="#ff8aa0" opacity=".7"/>`
      + heart(4.5, 5, 0.55, 'em-float') + heart(27, 6, 0.45, 'em-float em-d2') },
];
export const EMO = Object.fromEntries(EMOTES.map((e) => [e.k, e]));
// size px; anim: yüzün kendi hareketi de oynasın mı
export const emoteSVG = (k, size = 32) => {
  const e = EMO[k];
  return e ? `<svg class="emo ${e.anim}" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${e.svg}</svg>` : '';
};
