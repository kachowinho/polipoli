// Oyun olaylarını gazete haberine çeviren muhabir
'use strict';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
// Türkçe büyük harf, ama oyunun adı hep noktasız I ile: RETROPOLI
const up = (s) => String(s).toLocaleUpperCase('tr-TR').replace(/RETROPOLİ/g, 'RETROPOLI');
const M = (n) => `₺${n}`;

const REPORTERS = ['Muhabirimiz Kemal', 'Foto muhabirimiz Nur', 'Ekonomi servisimiz', 'Magazin masamız', 'Asayiş muhabirimiz', 'Özel kaynaklarımız'];

const TR = {
  start: (d) => ({
    big: true,
    h: pick(['RETROPOLI\'DE YENİ DÖNEM BAŞLADI', 'ŞEHRİN KAPILARI AÇILDI', 'BÜYÜK EMLAK YARIŞI BAŞLIYOR']),
    b: `${d.names.join(', ')} şehre adım attı. Her biri cebinde ${M(d.money)} ile sokakları arşınlıyor. Kimin tapu çekmecesi dolacak, kimin cebi boşalacak? Gazetemiz her adımı takip edecek.`,
  }),
  buy: (d) => ({
    big: true,
    h: up(pick([`${d.prop} tapusu el değiştirdi`, `${d.p} emlak piyasasında`, `${d.prop} için imzalar atıldı`, `Yeni mülk sahibi: ${d.p}`])),
    b: pick([
      `${d.p}, ${M(d.price)} ödeyerek ${d.prop} tapusunu cebine koydu. Mahalle sakinleri yeni ev sahibini merakla bekliyor.`,
      `Kulislerde uzun süredir konuşulan anlaşma sonunda gerçekleşti: ${d.prop}, ${M(d.price)} karşılığında ${d.p} adına tescil edildi.`,
      `${d.p} bugün tapu dairesinden gülümseyerek çıktı. ${d.prop} artık resmen onun. Fiyat: ${M(d.price)}.`,
    ]),
  }),
  rent: (d) => ({
    big: d.amt >= 100,
    h: up(d.amt >= 300 ? pick([`Kira şoku: ${M(d.amt)}`, `${d.p} için kara gün`, `${d.prop} cüzdan yaktı`]) : pick([`${d.p} kirasını ödedi`, `${d.owner} kasasını doldurdu`])),
    b: d.amt >= 300
      ? `${d.p}, ${d.prop} önünde durduğunda yüzü bembeyaz oldu. Ev sahibi ${d.owner}, ${M(d.amt)} tutarındaki kirayı tahsil ederken gülümsemesini saklayamadı.`
      : `${d.p}, ${d.prop} için ${d.owner} adlı mülk sahibine ${M(d.amt)} kira ödedi.`,
  }),
  tax: (d) => ({
    big: d.amt >= 150,
    h: up(pick(['Vergi memurları iş başında', `${d.p} vergi kapanına yakalandı`, 'Maliye affetmiyor'])),
    b: `${d.name} gişesine uğrayan ${d.p}, ${M(d.amt)} ödemek zorunda kaldı. ${pick(['"Bu kadarı da fazla" dediği duyuldu.', 'Gişe görevlisi çay ikram etti, ama indirim yapmadı.', 'Kasadaki para hızla eridi.'])}`,
  }),
  card: (d) => ({
    big: true,
    h: up(d.deck === 'chance' ? pick(['Talih kuşu kondu', 'Kader çarkı döndü', 'Beklenmedik gelişme']) : pick(['Hazine sandığı açıldı', 'Sürpriz zarf', 'Postacı kapıyı çaldı'])),
    b: `${d.p} bir kart çekti ve şunu okudu: "${d.text}"`,
  }),
  jail: (d) => ({
    big: true,
    h: up(pick([`Skandal! ${d.p} parmaklıklar ardında`, `${d.p} tutuklandı`, 'Retropoli emniyeti göz açtırmıyor'])),
    b: `${d.reason} Asayiş kaynakları, ${d.p} adlı şahsın şehir hapishanesine teslim edildiğini doğruladı. ${pick(['Avukatı açıklama yapmadı.', 'Kapıda bekleyen gazetecilere el salladı.', 'Hücre arkadaşlarının kim olacağı merak konusu.'])}`,
  }),
  jailOut: (d) => ({
    big: false,
    h: up(`${d.p} özgür`),
    b: { bail: `${d.p} ${M(d.amt)} kefalet ödeyerek kapıdan çıktı.`, card: `${d.p} çıkış kartını gösterdi ve elini kolunu sallayarak hapisten ayrıldı.`, doubles: `${d.p} çift zar attı, gardiyanlar daha ne olduğunu anlamadan dışarıdaydı!`, forced: `Süresi dolan ${d.p}, ${M(d.amt)} ödeyerek tahliye edildi.` }[d.how],
  }),
  build: (d) => ({
    big: true,
    h: up(d.houses === 5 ? pick([`${d.prop} üzerinde otel yükseliyor`, 'Gökdelen çağı başladı']) : pick(['İnşaat patlaması', `${d.prop} hareketli`, 'Vinçler göğe uzandı'])),
    b: d.houses === 5
      ? `${d.p}, ${d.prop} üzerine görkemli bir otel dikti. Bundan sonra o karede duracak olanlara geçmiş olsun.`
      : `${d.p}, ${d.prop} üzerinde ${d.houses}. evini tamamladı. Komşular inşaat gürültüsünden şikayetçi, emlakçılar memnun.`,
  }),
  sell: (d) => ({ big: false, h: up('Yıkım ekipleri sahada'), b: `${d.p}, ${d.prop} üzerindeki bir yapıyı bankaya geri sattı.` }),
  mortgage: (d) => ({
    big: false,
    h: up(pick(['Bankada uzun kuyruk', `${d.p} nakit arıyor`])),
    b: `${d.p}, ${d.prop} tapusunu ipotek ederek ${M(d.amt)} nakit sağladı.`,
  }),
  unmortgage: (d) => ({ big: false, h: up('İpotek kalktı'), b: `${d.p}, ${d.prop} üzerindeki ipoteği ${M(d.amt)} ödeyerek kaldırdı.` }),
  bankrupt: (d) => ({
    big: true,
    h: up(pick([`Şok iflas: ${d.p}`, `${d.p} konkordato ilan etti`, 'Bir imparatorluk çöktü'])),
    b: d.creditor
      ? `${d.p} borçlarını ödeyemedi. Tüm varlıkları alacaklı ${d.creditor} adına devredildi. Eski dostlar şimdi sokakta selamlaşmıyor.`
      : `${d.p} borçlarını kapatamadı ve iflasını açıkladı. Tüm tapular ve binalar bankaya geçti; mülkler yeniden satışa çıkacak.`,
  }),
  winner: (d) => ({
    big: true,
    h: up(`Şampiyon: ${d.p}!`),
    b: `Retropoli'nin tartışmasız emlak kralı belli oldu. ${d.p}, rakiplerini birer birer saf dışı bırakarak şehrin tek hakimi oldu. Kutlamalar sabaha kadar sürdü.`,
  }),
  luckyHit: (d) => ({
    big: true,
    h: up(pick(['Nişancı zar!', `${d.p} istedi, zar dinledi`, 'Zarlar fısıldıyor'])),
    b: `${d.p} barı tam ${d.n} üzerinde bıraktı ve zarlar ${d.n} gösterdi! ${pick(['Kumarhane sahipleri endişeli.', 'Tanıklar bunun şans olmadığını söylüyor.', 'Bilim insanları açıklama bekliyor.'])}`,
  }),
  auctionStart: (d) => ({
    big: true,
    h: up(pick(['Çekiç masada!', `${d.prop} mezata çıktı`, 'Borç batağında açık artırma'])),
    b: `Alacaklılarından kaçamayan ${d.p}, ${d.prop} tapusunu açık artırmaya çıkardı. Meraklı yatırımcılar salonu doldurdu; taban fiyat ${M(d.min)}.`,
  }),
  auctionBank: (d) => ({
    big: true,
    h: up(pick(['Banka mezattan aldı', `${d.prop} hazineye döndü`])),
    b: `${d.prop} için taban fiyata teklif çıkmayınca banka devreye girdi ve mülkü ${M(d.amt)} ödeyerek satın aldı. ${d.p} borcunu kapatmak için bu parayı kullanacak.`,
  }),
  auctionWon: (d) => ({
    big: true,
    h: up(pick([`Satıldı! ${d.prop} yeni sahibinde`, `${d.buyer} mezattan zaferle çıktı`, `Çekiç indi: ${M(d.amt)}`])),
    b: `Kıyasıya geçen artırmanın sonunda ${d.prop}, ${M(d.amt)} karşılığında ${d.buyer} adına tescil edildi. ${d.p} borçlarını kapatmak için derin bir nefes aldı.`,
  }),
  auctionFail: (d) => ({ big: false, h: up('Mezatta sessizlik'), b: `${d.p} tarafından açık artırmaya çıkarılan ${d.prop} için kimse teklif vermedi.` }),
  pot: (d) => ({ big: true, h: up('Otopark kasası patladı'), b: `${d.p} OTOPARK karesine park etti ve biriken ${M(d.amt)} kasayı tek başına topladı!` }),
  go: (d) => ({ big: false, h: up('Maaş günü'), b: `${d.p} BAŞLA'dan geçti, ${M(d.amt)} aldı.` }),
  pass: (d) => ({ big: false, h: up('Teklif reddedildi'), b: `${d.p}, ${d.prop} için satın alma fırsatını geri çevirdi.` }),
  leave: (d) => ({ big: false, h: up('Bağlantı koptu'), b: `${d.p} şehirden geçici olarak ayrıldı.` }),
  back: (d) => ({ big: false, h: up('Geri dönüş'), b: `${d.p} yeniden aramızda.` }),
  trade: (d) => ({
    big: true,
    h: up(pick([`${d.a} ile ${d.b} el sıkıştı`, 'Kulislerde büyük takas', 'Tapular el değiştirdi'])),
    b: `${d.a} ve ${d.b} uzun pazarlığın ardından anlaştı. ${d.a} verdi: ${d.aGive}. Karşılığında ${d.b} verdi: ${d.bGive}. ${pick(['Kimin kazandığını zaman gösterecek.', 'Rakipler hesap makinelerine sarıldı.', 'Noter kahvesini bile bitiremedi.'])}`,
  }),
  econ: (d) => ({ big: true, h: up(`Son dakika: ${d.h}`), b: d.b }),
  bankSell: (d) => ({
    big: d.amt >= 150,
    h: up(pick([`${d.prop} bankaya geçti`, `${d.p} tapusunu bozdurdu`, 'Bankada acil satış'])),
    b: `Borç batağındaki ${d.p}, ${d.prop} tapusunu ${M(d.amt)} karşılığında bankaya sattı. Mülk yeniden satışa çıktı.`,
  }),
};

// { tr, en } biçimindeki değerleri (mülk adı, kart metni...) seçilen dile çöz
const loc = (data, lang) => {
  const o = {};
  for (const k in data) { const v = data[k]; o[k] = v && typeof v === 'object' && !Array.isArray(v) && 'tr' in v ? v[lang] : v; }
  return o;
};

// Her haber iki dilde yazılır; istemci oyuncunun diline göre gösterir.
function makeNews(kind, data) {
  const ft = TR[kind], fe = EN[kind];
  if (!ft) return null;
  const tr = ft(loc(data, 'tr')), en = (fe || ft)(loc(data, 'en'));
  tr.by = tr.big ? pick(REPORTERS) : '';
  en.by = tr.big ? pick(REPORTERS_EN) : '';
  return { big: tr.big, tr: { h: tr.h, b: tr.b, by: tr.by }, en: { h: en.h, b: en.b, by: en.by } };
}

// ---------------- English edition ----------------
const UP = (s) => String(s).toUpperCase();
const REPORTERS_EN = ['Our reporter Kemal', 'Photographer Nur', 'Business desk', 'Gossip desk', 'Crime reporter', 'Our special sources'];

const EN = {
  start: (d) => ({
    big: true,
    h: pick(['A NEW ERA BEGINS IN RETROPOLI', 'THE CITY GATES ARE OPEN', 'THE GREAT PROPERTY RACE BEGINS']),
    b: `${d.names.join(', ')} stepped into town, each with ${M(d.money)} in their pocket. Whose deed drawer will fill up, and whose pockets will empty? This paper will follow every move.`,
  }),
  buy: (d) => ({
    big: true,
    h: UP(pick([`${d.prop} changes hands`, `${d.p} enters the property market`, `Deal signed for ${d.prop}`, `New owner: ${d.p}`])),
    b: pick([
      `${d.p} paid ${M(d.price)} and pocketed the deed to ${d.prop}. The neighbours can't wait to meet the new landlord.`,
      `The long-rumoured deal finally went through: ${d.prop} was registered to ${d.p} for ${M(d.price)}.`,
      `${d.p} left the land registry smiling today. ${d.prop} is officially theirs. Price: ${M(d.price)}.`,
    ]),
  }),
  rent: (d) => ({
    big: d.amt >= 100,
    h: UP(d.amt >= 300 ? pick([`Rent shock: ${M(d.amt)}`, `Dark day for ${d.p}`, `${d.prop} burns a hole in a wallet`]) : pick([`${d.p} pays the rent`, `${d.owner} fills the till`])),
    b: d.amt >= 300
      ? `${d.p} went pale on arriving at ${d.prop}. Landlord ${d.owner} could not hide a smile while collecting ${M(d.amt)} in rent.`
      : `${d.p} paid ${M(d.amt)} rent to ${d.owner} for ${d.prop}.`,
  }),
  tax: (d) => ({
    big: d.amt >= 150,
    h: UP(pick(['The taxman is at work', `${d.p} caught in the tax trap`, 'The treasury shows no mercy'])),
    b: `Stopping at the ${d.name} desk, ${d.p} had to pay ${M(d.amt)}. ${pick(['"This is too much," they were heard saying.', 'The clerk offered tea, but no discount.', 'The cash melted away fast.'])}`,
  }),
  card: (d) => ({
    big: true,
    h: UP(d.deck === 'chance' ? pick(['Lady Luck lands', 'The wheel of fate turns', 'Unexpected turn of events']) : pick(['The treasure chest opens', 'Surprise envelope', 'The postman knocks'])),
    b: `${d.p} drew a card and read: "${d.text}"`,
  }),
  jail: (d) => ({
    big: true,
    h: UP(pick([`Scandal! ${d.p} behind bars`, `${d.p} arrested`, 'Retropoli police never sleep'])),
    b: `${d.reason} Police sources confirmed that ${d.p} has been handed over to the city jail. ${pick(['Their lawyer declined to comment.', 'They waved at reporters at the gate.', 'Who their cellmates will be remains a mystery.'])}`,
  }),
  jailOut: (d) => ({
    big: false,
    h: UP(`${d.p} is free`),
    b: { bail: `${d.p} paid ${M(d.amt)} bail and walked out.`, card: `${d.p} showed a get-out card and strolled out of jail.`, doubles: `${d.p} rolled doubles and was outside before the guards knew what happened!`, forced: `With time served, ${d.p} paid ${M(d.amt)} and was released.` }[d.how],
  }),
  build: (d) => ({
    big: true,
    h: UP(d.houses === 5 ? pick([`A hotel rises on ${d.prop}`, 'The skyscraper age begins']) : pick(['Construction boom', `${d.prop} is busy`, 'Cranes reach for the sky'])),
    b: d.houses === 5
      ? `${d.p} built a grand hotel on ${d.prop}. Good luck to anyone who lands there from now on.`
      : `${d.p} finished house number ${d.houses} on ${d.prop}. The neighbours complain about the noise; the estate agents are delighted.`,
  }),
  sell: (d) => ({ big: false, h: UP('Demolition crews on site'), b: `${d.p} sold a building on ${d.prop} back to the bank.` }),
  mortgage: (d) => ({
    big: false,
    h: UP(pick(['Long queue at the bank', `${d.p} looks for cash`])),
    b: `${d.p} mortgaged the deed to ${d.prop} and raised ${M(d.amt)}.`,
  }),
  unmortgage: (d) => ({ big: false, h: UP('Mortgage lifted'), b: `${d.p} paid ${M(d.amt)} to lift the mortgage on ${d.prop}.` }),
  bankrupt: (d) => ({
    big: true,
    h: UP(pick([`Shock bankruptcy: ${d.p}`, `${d.p} files for bankruptcy`, 'An empire collapses'])),
    b: d.creditor
      ? `${d.p} could not pay their debts. All assets were transferred to creditor ${d.creditor}. Old friends no longer say hello in the street.`
      : `${d.p} could not cover their debts and declared bankruptcy. All deeds and buildings went to the bank; the properties will be up for sale again.`,
  }),
  winner: (d) => ({
    big: true,
    h: UP(`Champion: ${d.p}!`),
    b: `Retropoli's undisputed property king has been crowned. ${d.p} knocked out the rivals one by one and now rules the city alone. The celebrations went on until morning.`,
  }),
  luckyHit: (d) => ({
    big: true,
    h: UP(pick(['Sharpshooter dice!', `${d.p} asked, the dice listened`, 'The dice whisper'])),
    b: `${d.p} stopped the bar right on ${d.n} and the dice showed ${d.n}! ${pick(['Casino owners are worried.', 'Witnesses say it was not luck.', 'Scientists await an explanation.'])}`,
  }),
  auctionStart: (d) => ({
    big: true,
    h: UP(pick(['The gavel is on the table!', `${d.prop} goes under the hammer`, 'Auction in a sea of debt'])),
    b: `Unable to escape the creditors, ${d.p} put the deed to ${d.prop} up for auction. Curious investors filled the hall; the floor price is ${M(d.min)}.`,
  }),
  auctionBank: (d) => ({
    big: true,
    h: UP(pick(['The bank buys at auction', `${d.prop} returns to the treasury`])),
    b: `With no bids at the floor price for ${d.prop}, the bank stepped in and bought it for ${M(d.amt)}. ${d.p} will use the money to pay off debts.`,
  }),
  auctionWon: (d) => ({
    big: true,
    h: UP(pick([`Sold! ${d.prop} has a new owner`, `${d.buyer} wins the auction`, `Gavel down: ${M(d.amt)}`])),
    b: `After fierce bidding, ${d.prop} was registered to ${d.buyer} for ${M(d.amt)}. ${d.p} breathed a sigh of relief to settle the debts.`,
  }),
  auctionFail: (d) => ({ big: false, h: UP('Silence at the auction'), b: `Nobody bid on ${d.prop}, put up for auction by ${d.p}.` }),
  pot: (d) => ({ big: true, h: UP('Parking pot jackpot'), b: `${d.p} parked on FREE PARKING and scooped the ${M(d.amt)} pot all alone!` }),
  go: (d) => ({ big: false, h: UP('Payday'), b: `${d.p} passed GO and collected ${M(d.amt)}.` }),
  pass: (d) => ({ big: false, h: UP('Offer declined'), b: `${d.p} turned down the chance to buy ${d.prop}.` }),
  leave: (d) => ({ big: false, h: UP('Connection lost'), b: `${d.p} has left town for a while.` }),
  back: (d) => ({ big: false, h: UP('Back again'), b: `${d.p} is with us again.` }),
  trade: (d) => ({
    big: true,
    h: UP(pick([`${d.a} and ${d.b} shake hands`, 'Big trade behind the scenes', 'Deeds change hands'])),
    b: `After long haggling, ${d.a} and ${d.b} struck a deal. ${d.a} gave: ${d.aGive}. In return ${d.b} gave: ${d.bGive}. ${pick(['Time will tell who won.', 'Rivals reached for their calculators.', 'The notary did not even finish his coffee.'])}`,
  }),
  econ: (d) => ({ big: true, h: UP(`Breaking: ${d.h}`), b: d.b }),
  bankSell: (d) => ({
    big: d.amt >= 150,
    h: UP(pick([`${d.prop} goes to the bank`, `${d.p} cashes in a deed`, 'Fire sale at the bank'])),
    b: `Deep in debt, ${d.p} sold the deed to ${d.prop} to the bank for ${M(d.amt)}. The property is up for sale again.`,
  }),
};

module.exports = { makeNews };
