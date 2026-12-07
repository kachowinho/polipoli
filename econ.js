// RETROPOLI — ekonomi olayları: birkaç turda bir gazete manşetiyle kuralları geçici olarak değiştirir
'use strict';
const L = (tr, en) => ({ tr, en });

const GROUP_NAMES = {
  brown: L('Kahverengi', 'Brown'), sky: L('Açık mavi', 'Light blue'), pink: L('Pembe', 'Pink'), orange: L('Turuncu', 'Orange'),
  red: L('Kırmızı', 'Red'), yellow: L('Sarı', 'Yellow'), green: L('Yeşil', 'Green'), navy: L('Lacivert', 'Navy'),
};

// Her olay bir nesne üretir. Çarpanlar (yoksa 1 sayılır):
//   rentMult: tüm kiralar · groups + groupMult: seçilen renk gruplarında kira · stationMult / utilMult
//   taxMult: vergi kareleri · salaryMult: BAŞLA maaşı · buildMult: inşaat maliyeti
// instant: anında bir kez uygulanır (giveAll: herkese para, perProp: tapu başına vergi)
const EVENTS = [
  { key: 'crash', make: () => ({ rentMult: 0.5, h: L('Emlak krizi!', 'Property crash!'), b: L('Piyasalar çöktü: tüm kiralar yarıya indi.', 'The markets have crashed: all rents are halved.') }) },
  { key: 'rentBoom', make: () => ({ rentMult: 1.5, h: L('Kira patlaması', 'Rent boom'), b: L('Şehre göç akını var: tüm kiralar %50 arttı.', 'People are flocking to town: all rents are up 50%.') }) },
  {
    key: 'tourism',
    make: (groups) => {
      const gs = groups.slice().sort(() => Math.random() - 0.5).slice(0, 2);
      const n = (lang) => gs.map((g) => GROUP_NAMES[g][lang]).join(lang === 'tr' ? ' ve ' : ' and ');
      return { groups: gs, groupMult: 2, h: L('Turizm patlaması!', 'Tourism boom!'), b: L(`Turistler akın etti: ${n('tr')} bölgelerinde kiralar iki katı.`, `Tourists are pouring in: rents are doubled in the ${n('en')} districts.`) };
    },
  },
  { key: 'taxHoliday', make: () => ({ taxMult: 0, h: L('Vergi affı!', 'Tax amnesty!'), b: L('Vergi gişeleri kapandı: vergi karelerinde ödeme yok.', 'The tax desks are closed: tax spaces cost nothing.') }) },
  { key: 'taxHike', make: () => ({ taxMult: 2, h: L('Vergiye büyük zam', 'Big tax hike'), b: L('Maliye kemerleri sıktı: vergiler iki katına çıktı.', 'The treasury tightens its belt: taxes are doubled.') }) },
  { key: 'bonus', make: () => ({ salaryMult: 2, h: L('İkramiye dönemi', 'Bonus season'), b: L("Şirketler cömert: BAŞLA'dan geçen iki kat maaş alıyor.", 'Companies are generous: passing GO pays double salary.') }) },
  { key: 'buildSale', make: () => ({ buildMult: 0.5, h: L('İnşaat kampanyası', 'Construction sale'), b: L('Müteahhitler indirimde: binalar yarı fiyatına.', 'Builders are on sale: buildings cost half price.') }) },
  { key: 'cement', make: () => ({ buildMult: 1.5, h: L('Çimento krizi', 'Cement shortage'), b: L('Çimento bulunamıyor: bina maliyetleri %50 arttı.', 'Cement is scarce: buildings cost 50% more.') }) },
  { key: 'strike', make: () => ({ stationMult: 0, h: L('Ulaşım grevi!', 'Transit strike!'), b: L('Garlar ve iskeleler kapalı: istasyonlarda kira alınmıyor.', 'Stations and piers are closed: no rent is charged at stations.') }) },
  { key: 'energy', make: () => ({ utilMult: 2, h: L('Enerji zammı', 'Energy price hike'), b: L('Faturalar kabardı: idare kiraları iki katı.', 'Bills are soaring: utility rents are doubled.') }) },
  { key: 'stimulus', instant: true, make: () => ({ giveAll: 100, h: L('Devlet teşviki', 'Government stimulus'), b: L('Banka kasayı açtı ve her oyuncuya ₺100 dağıttı.', 'The bank opened the vault and handed every player ₺100.') }) },
  { key: 'propTax', instant: true, make: () => ({ perProp: 20, h: L('Emlak vergisi', 'Property tax'), b: L('Belediye tapu başına ₺20 emlak vergisi topluyor.', 'The council collects ₺20 property tax per deed.') }) },
];

function makeEvent(lastKey, groups) {
  const pool = EVENTS.filter((e) => e.key !== lastKey); // aynı olay üst üste gelmez
  const ev = pool[Math.floor(Math.random() * pool.length)];
  return { key: ev.key, instant: !!ev.instant, ...ev.make(groups) };
}

module.exports = { makeEvent, EVENTS, GROUP_NAMES };
