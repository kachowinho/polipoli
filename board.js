// RETROPOLI — tahta, kartlar ve varsayılan ayarlar
'use strict';

const GROUPS = {
  brown:    { color: '#8b5a2b' },
  sky:      { color: '#7ec8e3' },
  pink:     { color: '#e05aa8' },
  orange:   { color: '#f08a24' },
  red:      { color: '#d7263d' },
  yellow:   { color: '#f2c14e' },
  green:    { color: '#2e9e5b' },
  navy:     { color: '#2b4c9b' },
};

// name: Türkçe ad, en: İngilizce ad (istemci oyuncunun diline göre seçer)
const P = (name, en, group, price, base) => ({ type: 'property', name, en, group, price, rent: [base] });
const BOARD = [
  { type: 'go', name: 'BAŞLA', en: 'GO' },
  P('Paslı Sokak', 'Rusty Lane', 'brown', 60, 2),
  { type: 'chest', name: 'Hazine', en: 'Treasure' },
  P('Teneke Çarşı', 'Tin Bazaar', 'brown', 60, 4),
  { type: 'tax', name: 'Gelir Vergisi', en: 'Income Tax', amount: 200 },
  { type: 'station', name: 'Kuzey Garı', en: 'North Station', price: 200 },
  P('Kaset Caddesi', 'Cassette Avenue', 'sky', 100, 6),
  { type: 'chance', name: 'Talih', en: 'Chance' },
  P('Plak Pasajı', 'Vinyl Arcade', 'sky', 100, 6),
  P('Walkman Yolu', 'Walkman Road', 'sky', 120, 8),
  { type: 'jail', name: 'HAPİS', en: 'JAIL' },
  P('Neon Bulvarı', 'Neon Boulevard', 'pink', 140, 10),
  { type: 'utility', name: 'Elektrik İdaresi', en: 'Electric Company', price: 150 },
  P('Atari Salonu', 'Arcade Hall', 'pink', 140, 10),
  P('Disko Meydanı', 'Disco Square', 'pink', 160, 12),
  { type: 'station', name: 'Doğu İskelesi', en: 'East Pier', price: 200 },
  P('Pikap Sokağı', 'Turntable Street', 'orange', 180, 14),
  { type: 'chest', name: 'Hazine', en: 'Treasure' },
  P('VHS Çıkmazı', 'VHS Alley', 'orange', 180, 14),
  P('Jeton Pazarı', 'Token Market', 'orange', 200, 16),
  { type: 'parking', name: 'OTOPARK', en: 'FREE PARKING' },
  P('Tramvay Durağı', 'Tram Stop', 'red', 220, 18),
  { type: 'chance', name: 'Talih', en: 'Chance' },
  P('Lunapark Yolu', 'Funfair Road', 'red', 220, 18),
  P('Sinema Caddesi', 'Cinema Street', 'red', 240, 20),
  { type: 'station', name: 'Güney Garı', en: 'South Station', price: 200 },
  P('Altın Sahil', 'Golden Coast', 'yellow', 260, 22),
  P('Güneş Rıhtımı', 'Sun Quay', 'yellow', 260, 22),
  { type: 'utility', name: 'Su İdaresi', en: 'Water Works', price: 150 },
  P('Gazino Tepesi', 'Casino Hill', 'yellow', 280, 24),
  { type: 'gotojail', name: 'HAPSE GİR', en: 'GO TO JAIL' },
  P('Zümrüt Park', 'Emerald Park', 'green', 300, 26),
  P('Çınar Konakları', 'Oak Mansions', 'green', 300, 26),
  { type: 'chest', name: 'Hazine', en: 'Treasure' },
  P('Köşk Bulvarı', 'Pavilion Boulevard', 'green', 320, 28),
  { type: 'station', name: 'Batı Havalimanı', en: 'West Airport', price: 200 },
  { type: 'chance', name: 'Talih', en: 'Chance' },
  P('Gökdelen Tepesi', 'Skyscraper Heights', 'navy', 350, 35),
  { type: 'tax', name: 'Lüks Vergisi', en: 'Luxury Tax', amount: 100 },
  P('Kristal Saray', 'Crystal Palace', 'navy', 400, 50),
];

// ---- bina ekonomisi ----
// Her şehrin kendi SABİT bina fiyatı var: en ucuz şehirde ₺50, en pahalıda ₺200; aradakiler arsa fiyatıyla orantılı.
// 1. ev de otel de aynı fiyattır. Kira basamakları bu fiyattan türetilir: her yeni bina kirayı
// (bina fiyatı × BUILD_LADDER[k]) kadar artırır. Botlarla yapılan simülasyonda 4 kişilik oyun ~50 tur sürüyor,
// ilk iflas ~19. turda geliyor (eski sistem: 136 tur; sadece fiyatı sabitlemek: 33 tur, çok sert).
const BUILD_MIN = 50, BUILD_MAX = 200;
const BUILD_LADDER = [0.5, 0.75, 1, 1.25, 2.2]; // 1. ev, 2. ev, 3. ev, 4. ev, otel (otel büyük sıçrama: heyecan)
{
  // bina fiyatı arsa fiyatıyla doğru orantılı: en ucuz arsa → ₺50, en pahalı arsa → ₺200 (aynı fiyatlı şehirler aynı)
  const props = BOARD.filter((sq) => sq.type === 'property');
  const lo = Math.min(...props.map((sq) => sq.price)), hi = Math.max(...props.map((sq) => sq.price));
  for (const sq of props) {
    sq.house = Math.round((BUILD_MIN + (BUILD_MAX - BUILD_MIN) * (sq.price - lo) / (hi - lo)) / 10) * 10;
    let add = 0;
    for (let lv = 1; lv <= 5; lv++) { add += sq.house * BUILD_LADDER[lv - 1]; sq.rent[lv] = Math.round((sq.rent[0] + add) / 5) * 5; }
  }
}
const CHANCE = [
  { text: 'Kayıp kasetin bulundu! BAŞLA karesine ilerle.', en: 'Your lost cassette turned up! Advance to GO.', t: 'goto', to: 0 },
  { text: 'Gece seansına davetlisin. Sinema Caddesi\'ne ilerle.', en: 'You are invited to the late show. Advance to Cinema Street.', t: 'goto', to: 24 },
  { text: 'Neon ışıkları seni çağırıyor. Neon Bulvarı\'na ilerle.', en: 'The neon lights are calling. Advance to Neon Boulevard.', t: 'goto', to: 11 },
  { text: 'Treni kaçırma! En yakın istasyona ilerle; sahibi varsa iki kat kira öde.', en: 'Don\'t miss the train! Advance to the nearest station; if owned, pay double rent.', t: 'nearest', kind: 'station' },
  { text: 'Faturalar kabardı. En yakın idareye ilerle; sahibi varsa zarın 10 katını öde.', en: 'The bills piled up. Advance to the nearest utility; if owned, pay 10 times the dice.', t: 'nearest', kind: 'utility' },
  { text: 'Atari skor tablosunda birincisin! Banka sana 50 ödül veriyor.', en: 'Top of the arcade high-score table! The bank awards you 50.', t: 'money', a: 50 },
  { text: 'Avukatın çok becerikli. HAPİSTEN ÇIKIŞ kartı (sakla).', en: 'Your lawyer is very clever. GET OUT OF JAIL card (keep it).', t: 'jailcard' },
  { text: 'Walkman\'in bozuldu, geri dönüp aldın. 3 kare geri git.', en: 'Your Walkman broke, you went back for it. Go back 3 spaces.', t: 'back', n: 3 },
  { text: 'Karanlık işlere bulaştın. Doğrudan HAPSE GİR!', en: 'You got mixed up in shady business. GO TO JAIL directly!', t: 'jail' },
  { text: 'Belediye denetimi: ev başına 25, otel başına 100 bakım öde.', en: 'City inspection: pay 25 per house and 100 per hotel for upkeep.', t: 'repairs', h: 25, hotel: 100 },
  { text: 'Retro arabanla hız sınırını aştın. 15 ceza öde.', en: 'Speeding in your retro car. Pay a fine of 15.', t: 'money', a: -15 },
  { text: 'Buharlı lokomotif turu! Kuzey Garı\'na git.', en: 'Steam train tour! Go to North Station.', t: 'goto', to: 5 },
  { text: 'Kristal Saray\'da baloya davetlisin. Oraya ilerle.', en: 'You are invited to the ball at Crystal Palace. Advance there.', t: 'goto', to: 39 },
  { text: 'Mahalle muhtarı seçildin. Her oyuncuya 50 öde.', en: 'You were elected neighbourhood head. Pay each player 50.', t: 'each', a: -50 },
  { text: 'Plak koleksiyonun değerlendi. 150 al.', en: 'Your vinyl collection went up in value. Collect 150.', t: 'money', a: 150 },
];

const CHEST = [
  { text: 'Hazine kapısı açıldı. BAŞLA karesine ilerle.', en: 'The treasure gate opened. Advance to GO.', t: 'goto', to: 0 },
  { text: 'Banka hatası senin lehine! 200 al.', en: 'Bank error in your favour! Collect 200.', t: 'money', a: 200 },
  { text: 'Disko gecesinde ayağını burktun. Doktora 50 öde.', en: 'You twisted your ankle at disco night. Pay the doctor 50.', t: 'money', a: -50 },
  { text: 'Eski oyun konsolunu sattın. 50 al.', en: 'You sold your old game console. Collect 50.', t: 'money', a: 50 },
  { text: 'Tanıdık bir gardiyan. HAPİSTEN ÇIKIŞ kartı (sakla).', en: 'A friendly guard. GET OUT OF JAIL card (keep it).', t: 'jailcard' },
  { text: 'Vergi kaçırdığın ortaya çıktı. Doğrudan HAPSE GİR!', en: 'Your tax evasion came to light. GO TO JAIL directly!', t: 'jail' },
  { text: 'Doğum günün kutlu olsun! Her oyuncudan 10 al.', en: 'Happy birthday! Collect 10 from each player.', t: 'each', a: 10 },
  { text: 'Vergi iadesi geldi. 20 al.', en: 'Tax refund. Collect 20.', t: 'money', a: 20 },
  { text: 'Sigortan sonunda ödedi. 100 al.', en: 'Your insurance finally paid out. Collect 100.', t: 'money', a: 100 },
  { text: 'Hastane masrafları. 100 öde.', en: 'Hospital fees. Pay 100.', t: 'money', a: -100 },
  { text: 'Bilgisayar kursu kaydı. 50 öde.', en: 'Computer course enrolment. Pay 50.', t: 'money', a: -50 },
  { text: 'Danışmanlık ücreti aldın. 25 al.', en: 'You received a consulting fee. Collect 25.', t: 'money', a: 25 },
  { text: 'Sokak onarımı: ev başına 40, otel başına 115 öde.', en: 'Street repairs: pay 40 per house and 115 per hotel.', t: 'repairs', h: 40, hotel: 115 },
  { text: 'Breakdance yarışmasında ikinci oldun. 10 al.', en: 'Second place in the breakdance contest. Collect 10.', t: 'money', a: 10 },
  { text: 'Uzak bir akrabadan miras kaldı. 100 al.', en: 'You inherit from a distant relative. Collect 100.', t: 'money', a: 100 },
];

// Ayar tanımları: istemci de formu bunlardan üretir
// cat = ayarlar penceresindeki açılır başlık (sırası da buradaki sıradır); en = İngilizce etiket
const CAT_EN = { 'Genel Ayarlar': 'General', 'Para Ayarları': 'Money', 'Zar Ayarları': 'Dice', 'Zaman Ayarları': 'Time', 'Hapis Ayarları': 'Jail', 'Emlak Ayarları': 'Property', 'İflas Ayarları': 'Bankruptcy', 'Takas ve Olaylar': 'Trades & Events', 'Sohbet': 'Chat' };
const SETTINGS_DEF = [
  { key: 'maxPlayers', label: 'En fazla oyuncu', en: 'Max players', type: 'number', min: 2, max: 8, step: 1, def: 6, cat: 'Genel Ayarlar' },
  { key: 'startProps', label: 'Başta dağıtılan rastgele mülk (kişi başı)', en: 'Random properties dealt at start (per player)', type: 'number', min: 0, max: 5, step: 1, def: 0, cat: 'Genel Ayarlar' },
  { key: 'startMoney', label: 'Başlangıç parası', en: 'Starting money', type: 'number', min: 100, max: 10000, step: 50, def: 1500, cat: 'Para Ayarları' },
  { key: 'goSalary', label: 'BAŞLA\'dan geçince alınan', en: 'Collected when passing GO', type: 'number', min: 0, max: 2000, step: 10, def: 200, cat: 'Para Ayarları' },
  { key: 'goExactDouble', label: 'BAŞLA\'ya tam gelene iki kat maaş', en: 'Double salary for landing exactly on GO', type: 'bool', def: false, cat: 'Para Ayarları' },
  { key: 'freeParkingPot', label: 'Vergi/cezalar OTOPARK kasasında birikir', en: 'Taxes/fines collect in the FREE PARKING pot', type: 'bool', def: false, cat: 'Para Ayarları' },
  { key: 'taxMult', label: 'Vergi çarpanı (%)', en: 'Tax multiplier (%)', type: 'number', min: 0, max: 300, step: 10, def: 100, cat: 'Para Ayarları' },
  { key: 'diceBonus', label: 'Zar barı ekstra şansı (%)', en: 'Dice bar bonus chance (%)', type: 'number', min: 0, max: 100, step: 5, def: 10, cat: 'Zar Ayarları' },
  { key: 'barSpeed', label: 'Zar barı hızı (1-10)', en: 'Dice bar speed (1-10)', type: 'number', min: 1, max: 10, step: 1, def: 8, cat: 'Zar Ayarları' },
  { key: 'threeDoublesJail', label: '3 kez üst üste çift = hapis', en: '3 doubles in a row = jail', type: 'bool', def: true, cat: 'Zar Ayarları' },
  { key: 'turnTime', label: 'Hamle süresi (sn, 0 = sınırsız)', en: 'Turn time (s, 0 = unlimited)', type: 'number', min: 0, max: 300, step: 5, def: 30, cat: 'Zaman Ayarları' },
  { key: 'auctionTime', label: 'Açık artırma süresi (sn)', en: 'Auction time (s)', type: 'number', min: 5, max: 60, step: 1, def: 15, cat: 'Zaman Ayarları' },
  { key: 'jailMaxTurns', label: 'Hapiste en fazla bekleme (tur)', en: 'Max turns in jail', type: 'number', min: 1, max: 10, step: 1, def: 3, cat: 'Hapis Ayarları' },
  { key: 'jailFine', label: 'Erken çıkış kefaleti', en: 'Bail for early release', type: 'number', min: 0, max: 1000, step: 10, def: 50, cat: 'Hapis Ayarları' },
  { key: 'rentInJail', label: 'Hapisteyken kira toplanabilir', en: 'Rent can be collected while in jail', type: 'bool', def: true, cat: 'Hapis Ayarları' },
  { key: 'priceMult', label: 'Mülk fiyat çarpanı (%)', en: 'Property price multiplier (%)', type: 'number', min: 25, max: 400, step: 5, def: 100, cat: 'Emlak Ayarları' },
  { key: 'rentMult', label: 'Kira çarpanı (%)', en: 'Rent multiplier (%)', type: 'number', min: 25, max: 400, step: 5, def: 100, cat: 'Emlak Ayarları' },
  { key: 'needFullSet', label: 'Ev için tüm renk grubu gerekir', en: 'Full colour group needed to build', type: 'bool', def: false, cat: 'Emlak Ayarları' },
  { key: 'buildRemote', label: 'Uzaktan inşaat: üzerinde durmadığın arsalarına da ev dikebilirsin', en: 'Remote building: you can also build on lots you are not standing on', type: 'bool', def: false, cat: 'Emlak Ayarları' },
  { key: 'buildCostGrowth', label: 'Bina maliyeti kirayla birlikte artar (%; 100 = kira ne kadar artıyorsa o kadar, 0 = hep aynı fiyat)', en: 'Building cost grows with rent (%; 100 = as much as rent grows, 0 = always the same price)', type: 'number', min: 0, max: 100, step: 10, def: 0, cat: 'Emlak Ayarları' },
  { key: 'hotelRound', label: 'Otel en erken kaçıncı turda dikilebilir', en: 'Earliest round a hotel can be built', type: 'number', min: 1, max: 50, step: 1, def: 5, cat: 'Emlak Ayarları' },
  { key: 'doubleRentSet', label: 'Tam renk grubunda boş arsa kirası 2 kat', en: 'Double rent on empty lots in a full colour group', type: 'bool', def: true, cat: 'Emlak Ayarları' },
  { key: 'evenBuild', label: 'Eşit inşaat kuralı (inşaatta yalnızca uzaktan inşaat açıkken geçerli)', en: 'Even building rule (only applies to building when remote building is on)', type: 'bool', def: true, cat: 'Emlak Ayarları' },
  { key: 'mortgageInterest', label: 'İpotek kaldırma faizi (%)', en: 'Mortgage lift interest (%)', type: 'number', min: 0, max: 100, step: 5, def: 10, cat: 'Emlak Ayarları' },
  { key: 'debtAuction', label: 'Borçlu oyuncu mülkünü açık artırmaya çıkarabilir', en: 'Players in debt can auction their property', type: 'bool', def: true, cat: 'İflas Ayarları' },
  { key: 'auctionMinPct', label: 'Açık artırma taban fiyatı (liste fiyatının %) — alıcı çıkmazsa banka bu fiyata alır; bankaya satış fiyatından düşük olamaz', en: 'Auction floor price (% of list price) - if nobody bids, the bank buys at this price; never below the bank sale price', type: 'number', min: 10, max: 100, step: 5, def: 50, cat: 'İflas Ayarları' },
  { key: 'bankSellPct', label: 'Bankaya satış fiyatı (liste fiyatının %) — borçlu oyuncu tapusunu doğrudan bankaya satabilir', en: 'Bank sale price (% of list price) - a player in debt can sell a deed straight to the bank', type: 'number', min: 10, max: 100, step: 5, def: 50, cat: 'İflas Ayarları' },
  { key: 'tradeOn', label: 'Oyuncular arası takas (mülk + para teklifleri)', en: 'Trading between players (property + money offers)', type: 'bool', def: true, cat: 'Takas ve Olaylar' },
  { key: 'econEvents', label: 'Ekonomi olayları (gazete manşetiyle kuralları geçici olarak değiştirir)', en: 'Economy events (a headline temporarily changes the rules)', type: 'bool', def: false, cat: 'Takas ve Olaylar' },
  { key: 'econEvery', label: 'Ekonomi olayı kaç turda bir', en: 'Economy event every N rounds', type: 'number', min: 1, max: 10, step: 1, def: 3, cat: 'Takas ve Olaylar' },
  { key: 'econDuration', label: 'Ekonomi olayı kaç tur sürer', en: 'Economy event lasts N rounds', type: 'number', min: 1, max: 5, step: 1, def: 2, cat: 'Takas ve Olaylar' },
  { key: 'emoteCooldown', label: 'Animasyonlu yüz bekleme süresi (sn, spam olmasın)', en: 'Animated face cooldown (s, prevents spam)', type: 'number', min: 2, max: 60, step: 1, def: 8, cat: 'Sohbet' },
];

function defaultSettings() {
  const s = {};
  for (const d of SETTINGS_DEF) s[d.key] = d.def;
  return s;
}

function sanitizeSettings(input, current) {
  const s = { ...current };
  for (const d of SETTINGS_DEF) {
    if (!(d.key in (input || {}))) continue;
    const v = input[d.key];
    if (d.type === 'bool') s[d.key] = !!v;
    else {
      let n = Math.round(Number(v));
      if (!Number.isFinite(n)) continue;
      n = Math.min(d.max, Math.max(d.min, n));
      if (d.key === 'turnTime' && n > 0) n = Math.max(15, n); // çok kısa süre oynanamaz
      s[d.key] = n;
    }
  }
  return s;
}

for (const d of SETTINGS_DEF) d.catEn = CAT_EN[d.cat] || d.cat;

module.exports = { GROUPS, BOARD, CHANCE, CHEST, SETTINGS_DEF, defaultSettings, sanitizeSettings };
