// 12x12 piksel retro profil fotoğrafları ('.' = oyuncu renginde arka plan)
import { L } from './i18n.js';
const PAL = {
  K: '#1a1020', W: '#ffffff', L: '#c8c8d0', E: '#7a7a88', S: '#f1c27d', R: '#e0303a', B: '#3a6fdb',
  C: '#5ee0ff', G: '#4cc35a', Y: '#ffd23f', P: '#9b4fd6', O: '#f08a24', N: '#8a5a2b',
};

const ART = [
  { name: 'Robot', px: ['.....KK.....', '.....RR.....', '..KKKKKKKK..', '..KLLLLLLK..', '..KLCKKCLK..', '..KLCKKCLK..', '..KLLLLLLK..', '..KLKKKKLK..', '..KLLLLLLK..', '..KKKKKKKK..', '...KEEEEK...', '..KEEEEEEK..'] },
  { name: 'Kedi', en: 'Cat', px: ['..K......K..', '.KOK....KOK.', '.KOOKKKKOOK.', '.KOOOOOOOOK.', '.KOGGOOGGOK.', '.KOGKOOGKOK.', '.KOOORROOOK.', 'KKOOKOOKOOKK', '.KOOOKKOOOK.', '..KOOOOOOK..', '...KKKKKK...', '............'] },
  { name: 'Uzaylı', en: 'Alien', px: ['....KKKK....', '..KKGGGGKK..', '.KGGGGGGGGK.', 'KGGGGGGGGGGK', 'KGKKKGGKKKGK', 'KGKKKGGKKKGK', '.KGGGGGGGGK.', '.KGGGKKGGGK.', '..KGGGGGGK..', '...KGGGGK...', '....KKKK....', '............'] },
  { name: 'Hayalet', en: 'Ghost', px: ['....KKKK....', '..KKWWWWKK..', '.KWWWWWWWWK.', '.KWKKWWKKWK.', '.KWKBWWKBWK.', '.KWWWWWWWWK.', '.KWWWKKWWWK.', '.KWWWWWWWWK.', '.KWWWWWWWWK.', '.KWWWWWWWWK.', '.KK.KK.KK.K.', '............'] },
  { name: 'Punk', px: ['.....RR.....', '....RRRR....', '...KRRRRK...', '..KSSSSSSK..', '..KSKSSKSK..', '..KSSSSSSK..', '..KSSKKSSK..', '...KSSSSK...', '...KKSSKK...', '..KBBBBBBK..', '.KBBBBBBBBK.', '.KBBBBBBBBK.'] },
  { name: 'Kurdele', en: 'Ribbon', px: ['...KKKKKK...', '..KYYYYYYKRR', '.KYYYYYYYYKR', '.KYSSSSSSYK.', '.KYSKSSKSYK.', '.KYSSSSSSYK.', '.KYSSRRSSYK.', '.KYKSSSSKYK.', '.KY.KSSK.YK.', '..K.KPPK.K..', '...KPPPPK...', '..KPPPPPPK..'] },
  { name: 'Büyücü', en: 'Wizard', px: ['.....KK.....', '....KPPK....', '...KPYPPK...', '..KPPPPPPK..', '.KKKKKKKKKK.', '..KSKSSKSK..', '..KSSSSSSK..', '..KLLLLLLK..', '..KLLKKLLK..', '...KLLLLK...', '....KLLK....', '.....KK.....'] },
  { name: 'Astronot', en: 'Astronaut', px: ['...KKKKKK...', '..KWWWWWWK..', '.KWKKKKKKWK.', '.KWKCCCCKWK.', '.KWKCWCCKWK.', '.KWKCCCCKWK.', '.KWKKKKKKWK.', '..KWWWWWWK..', '...KKWWKK...', '..KWWWWWWK..', '.KWWRWWBWWK.', '.KWWWWWWWWK.'] },
  { name: 'Kurbağa', en: 'Frog', px: ['..KKK..KKK..', '.KWKWKKWKWK.', '.KWWWKKWWWK.', 'KGGGGGGGGGGK', 'KGGGGGGGGGGK', 'KGKGGGGGGKGK', 'KGGKKKKKKGGK', '.KGGGGGGGGK.', '..KKGGGGKK..', '.KGGK..KGGK.', '.KKK....KKK.', '............'] },
  { name: 'Köpek', en: 'Dog', px: ['.KK......KK.', 'KNNK....KNNK', 'KNNKKKKKKNNK', '.KNOOOOOONK.', '.KOKOOOOKOK.', '.KOOOOOOOOK.', '.KOOOKKOOOK.', '..KOOOOOOK..', '..KOORROOK..', '...KKKKKK...', '............', '............'] },
  { name: 'Şövalye', en: 'Knight', px: ['...KKKKKK...', '..KLLLLLLK..', '.KLLLLLLLLK.', '.KLKKKKKKLK.', '.KLKWKKWKLK.', '.KLKKKKKKLK.', '.KLLLKLLLLK.', '.KLLLKLLLLK.', '..KLLKLLLK..', '...KKKKKK...', '..KRRRRRRK..', '.KRRRRRRRRK.'] },
  { name: 'Ninja', px: ['...KKKKKK...', '..KKKKKKKK..', '.KKKKKKKKKK.', '.KRRRRRRRRKR', '.KSSSSSSSSKR', '.KSKKSSKKSK.', '.KKKKKKKKKK.', '.KKKKKKKKKK.', '..KKKKKKKK..', '...KKKKKK...', '............', '............'] },
];

function render(px) {
  const c = document.createElement('canvas'); c.width = c.height = 12;
  const ctx = c.getContext('2d');
  px.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { ctx.fillStyle = PAL[ch]; ctx.fillRect(x, y, 1, 1); } }));
  return c.toDataURL();
}

export const AVATARS = ART.map((a) => ({ name: a.name, en: a.en || a.name, url: render(a.px) }));

// küçük profil kutusu (oyuncu rengi arka plan)
export function avatarHTML(p, size = 28) {
  const a = AVATARS[p.avatar ?? 0] || AVATARS[0];
  return `<span class="ava" style="width:${size}px;height:${size}px;background-color:${p.color};background-image:url(${a.url})" title="${L(a.name, a.en)}"></span>`;
}
