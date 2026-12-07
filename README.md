# RETROPOLI

Arkadaşlarla tarayıcıdan oynanan, retro tarzda, 3D tahtalı bir emlak oyunu.

## Çalıştırma

1. [Node.js](https://nodejs.org) kurulu olmalı (18 veya üstü).
2. `BASLAT.bat` dosyasına çift tıkla (ya da terminalde `npm install` ve ardından `npm start`).
3. Tarayıcıda `http://localhost:3000` adresini aç. İlk katılan kişi **kurucu** olur ve ayarları o yapar.

## Arkadaşlar nasıl bağlanır?

- **Aynı ev/ağ:** Sunucu penceresinde yazan `http://192.168.x.x:3000` adresini paylaş.
  Windows Güvenlik Duvarı izin sorarsa "Özel ağlar" için izin ver.
- **Uzaktaki arkadaşlar:** En kolay yol, herkesin [Tailscale](https://tailscale.com) (ücretsiz)
  kurup aynı ağa katılması; arkadaşlar senin Tailscale IP'nle `http://100.x.x.x:3000` adresine girer.
  Alternatifler: modemde 3000 portunu bilgisayarına yönlendirmek (port forwarding) ya da
  `ngrok http 3000` gibi bir tünel aracı.

Sayfayı yenileyen ya da bağlantısı kopan oyuncu aynı sekmeden geri döndüğünde oyununa devam eder.
Kopan oyuncunun sırasını kurucu "SIRAYI GEÇ" ile atlayabilir.

**Canlı ortam** (tema kutusunda, kişisel, varsayılan açık): ekonomik kriz, zam, grev gibi olaylarda sahnenin
ışıkları kararır ve arada elektrik gidip gelir; patlama, ikramiye gibi iyi olaylarda sahne pembe-mor bir parti
ışığına bürünür. **Synthwave** temasını seçen oyuncunun ekranında masa yerine kayan neon ızgara zemin, ufukta mor
tepe ve palmiye silüetleri ve onların ardından doğan çizgili bir güneş çıkar. Izgara tam silüetlerin dibinde
biter; kamerayı alçaltıp ufka bakınca güneşle birlikte görünürler. Kamera tahtanın dışına kaydırılamaz ve en fazla belli bir mesafeye kadar uzaklaşır.

## Odalar

Aynı sunucuda birden çok masa aynı anda oynanabilir. Giriş üç adımdır:
1. **İsim ve profil fotoğrafı** (sadece bunlar; ayar yok).
2. **Oda listesi**: açık odalar, kurucusu, oyuncuları ve durumu (LOBİDE / OYUNDA / BİTTİ) ile listelenir.
   Lobideki odaya KATIL, süren oyunu İZLE; ya da sağdan oda adı yazıp **+ ODA KUR** (kuran kurucu olur).
   Girilebilir odalar üstte, süren oyunlar altta, dolu/biten odalar en sonda sıralanır. Üstteki **arama kutusu**
   oda adına, kurucuya ya da koda göre süzer. Oda kurarken **🔒 şifre** verilebilir: şifreli odaya girmek (ya da
   izlemek) için kartta açılan kutuya şifre yazılır; masada oturan oyuncu yeniden bağlanırken şifre sorulmaz.
   Art arda 5 yanlış denemeden sonra bir dakika beklenir. Sunucu en fazla 50 oda tutar.
3. **Oda lobisi**: piyon ve renk burada seçilir; kurucu AYARLAR'dan oyun ayarlarını yapar ve oyunu başlatır.
   Üstte oda adı ve 4 harfli kodu, yanında **ODADAN ÇIK** düğmesi var (oyun sırasında ayarlar penceresinde).

Sayfayı yenileyen ya da bağlantısı kopan oyuncu aynı odaya geri döner. Kimsenin bağlı olmadığı oda lobideyse
20 saniye, oyun bittiyse 1 dakika, oyun sürüyorsa 10 dakika sonra kapanır.

## Açılış animasyonu

Oyun başlarken ufuktan bir UFO gelir, BAŞLA karesinin üstünde durup yeşil bir ışın indirir ve piyonları
oyun sırasıyla tek tek bırakır (her piyon dönerek süzülür, yere değince zıplar, oyuncu renginde piksel tozu kalkar,
üstünde adı belirir); sonra ufka fırlar. Sesleri WebAudio ile üretilir. Ekrana tıklayınca ya da ESC'ye basınca
atlanır; AYARLAR → "AÇILIŞ ANİMASYONU" ile kapatılabilir (kişisel ayar). Sunucu animasyon süresince ilk hamle
sayacını ve botları bekletir (`game.js` → `start`, oyuncu sayısına göre ~3–7 sn).

## Oyun sonu ekranı

Son rakip iflas edince herkesin ekranında zafer müziği ve konfetiyle neredeyse tam ekran, iki sütunlu bir özet açılır
(solda kazanan, kürsü ve ödüller; sağda büyük grafik; dar ekranda alt alta). Grafiğin üzerinde gezinince en yakın turda
dikey çizgi çıkar ve bir kutu o turdaki her oyuncunun değerini, varsa ekonomi olayını ve o turun önemli anlarını gösterir:
- kazanan, oyunun kaç tur ve kaç dakika sürdüğü, elenme sırasına göre kürsü;
- **grafik**: altındaki 💎 Toplam servet / 💰 Nakit / 📜 Tapu sayısı / 🏠 Bina sayısı (otel = 5) düğmeleri neyin çizileceğini
  seçer. Oyuncu isimlerine tıklayınca sadece o oyuncunun çizgisi kalır, tıklananlar eklenip çıkarılır; HEPSİ herkesi geri getirir. Ekonomi olayları kırmızı (kriz) ve yeşil (patlama)
  bantlarla, ilk oteller ve iflaslar noktalarla işaretlenir (üzerine gelince açıklaması çıkar);
- eğlenceli ödüller: emlak kralı, en pahalı kira, kira canavarı, cömert kiracı, hapis müdavimi, şanslı zar, takas ustası.

Veriler oyun boyunca sunucuda toplanır (`game.js` içinde `histStart` / `histSnap`) ve yalnızca oyun bitince gönderilir.

**Lobiye dönüş:** ekranın altında 60 saniyelik geri sayım ve masadaki oyuncuların avatarları var. Her oyuncu
**LOBİYE DÖN** diyebilir (avatarının yanına ✓ gelir); bağlı herkes hazır olunca ya da süre dolunca oda lobiye
döner. Tahta, para, tapular, binalar, kartlar, ekonomi olayları ve oyun özeti sıfırlanır; bağlantısı kopanlar
masadan kalkar, botlar ve bağlı oyuncular kalır. Kurucu ayarları değiştirip temiz bir oyun başlatabilir.
Oyun sonunda **ODADAN ÇIK** ile oda listesine de dönülebilir.

## Tapular, kira ve açık artırma

- Sahipsiz ya da kendi mülküne gelince tapu kartı ekranın ortasında bir kez açılır.
  Satın alma kararı karttan verilir; satın aldıktan sonra kart açık kalır ve aynı karttan
  bina yap / sat, ipotek yapılabilir. Kartı X, Esc ya da dışına tıklayarak kapatırsın.
- Her tapunun kendi piksel-art manzarası var (dönen dönme dolap, yanıp sönen sinema tabelası, sallanan
  gemi...). Kartta fiyat rozeti, sahip kurdelesi, bina simgeli kira listesi ve ipotekliyse kırmızı damga
  görünür. Manzaralar `public/deedart.js` içinde çizilir.
- Sahip olduğun tapular ekranın altında UNO eli gibi yelpaze halinde durur; üzerine gelince
  kalkar, tıklayınca açılır. Tahtadaki bir kareye tıklayarak da kartını görebilirsin.
- Sahipli ama binasız mülklerde sahibinin renginde bir bayrak dalgalanır.
- Başkasının mülküne gelince kira kartı çıkar; ödenen/alınan para piyonların üstünde uçar.
- Borca giren oyuncunun panelinde **BANKAYA SAT** ve **AÇIK ARTIRMA** düğmeleri çıkar; ikisi de tapularını
  değerleriyle birlikte kart kart önüne serer. **Bankaya sat**: tapu anında liste fiyatının %50'sine (ayardan
  değişir; ipotekliyse ipotek değeri düşülür, binalar yarı maliyetinden bozdurulur) bankaya geçer. Borç kapanınca
  "BORÇ KAPANDI" yazar ve oyuna devam edilir.
- Borca giren oyuncu (ayar açıksa) binasız bir mülkünü açık artırmaya çıkarabilir;
  diğer oyuncular ve botlar teklif verir, son teklifte süre 5 sn uzar.
  - **Taban fiyat** (varsayılan liste fiyatının %50'si, ayarlardan değişir; bankaya satış fiyatından düşük olamaz): kimse bundan
    ucuza alamaz, böylece rakiplerin parası azken mülk yok pahasına gitmez.
  - Teklif gelmezse **banka** mülkü taban fiyattan alır; mülk yeniden satılığa düşer.
  - Para yetmezse başka bir şehri de açık artırmaya çıkarabilirsin.
- Oyuncu açık artırmaya gerek duymadan **İFLAS ET** diyebilir; o zaman tüm parası,
  tapuları ve binaları bankaya geçer, mülkler yeniden satılığa düşer.

## Takas

Ayarlar > Takas ve Olaylar > **Oyuncular arası takas** açıkken (varsayılan açık) oyuncu listesindeki
**⇄ TAKAS** düğmesiyle bir oyuncuya teklif gönderilir: iki taraftan tapu seçilir, istenirse para eklenir.
Takas sıradan bağımsızdır; teklif sağ üstte bir kart olarak görünür ve **KABUL**, **REDDET** ya da
**KARŞI TEKLİF** ile yanıtlanır. Karşı taraf kabul edene kadar hiçbir şey el değiştirmez.
- Renk grubunda bina olan tapular takas edilemez (önce binalar satılır). İpotekli tapu ipotekli olarak geçer.
- Aynı kişiye yeni teklif eskisinin yerine geçer; en fazla 3 açık teklif olabilir; yanıtsız teklif 2 dakikada düşer.
- Botlar teklifleri birkaç saniyede değerlendirir: grubunu tamamlayan tapuya çok değer verir, rakibine grup
  tamamlatacak tapuyu zor verir. Botlar kendileri teklif göndermez.

## Ekonomi olayları

Ayarlar > Takas ve Olaylar > **Ekonomi olayları** açılırsa (varsayılan kapalı) her **N turda bir** (varsayılan 3)
"SON DAKİKA" manşeti çıkar ve kuralları **M tur** (varsayılan 2) değiştirir. Etkin olay sol üstte rozet olarak
durur, tapu kartlarında kira ve inşaat fiyatları olaya göre güncellenir. Olaylar: emlak krizi (kiralar yarı),
kira patlaması (+%50), turizm patlaması (iki renk grubunda kira 2 kat), vergi affı / vergi zammı, ikramiye
(BAŞLA maaşı 2 kat), inşaat kampanyası (binalar yarı fiyat) / çimento krizi (+%50), ulaşım grevi (istasyonda
kira yok), enerji zammı (idare kirası 2 kat); tek seferlik: devlet teşviki (herkese ₺100), emlak vergisi
(tapu başına ₺20). Olaylar `econ.js` içinde tanımlıdır.

## Sohbet ve animasyonlu yüzler

- Yazarken klavye tıkırtısı duyulur; diğer oyuncularda "**Ali yazıyor...**" belirir.
- Mesaj gelince "bip-bop" çalar; mesajda **adın geçerse** daha belirgin bir ses çalar ve satır vurgulanır.
  Sekme arkadayken başlıkta okunmamış sayısı görünür: `(2) RETROPOLI`.
- Sohbet başlığındaki **♪** düğmesi sadece sohbet seslerini kapatır (oyun sesleri sürer).
- Yazı kutusunun solundaki **☻** ile 10 animasyonlu yüzden biri atılır: kahkaha, sinirli, ağlıyor, havalı,
  dil çıkar, sıkıldım, palyaço, paracık, şok, bayıldım. **KİME** satırından bir oyuncu seçilirse yüz kendi
  piyonunun başından dönerek uçar ve hedefin piyonuna "bonk" diye çarpar; **HERKESE** seçiliyse senin
  piyonunun üstünde belirir. Her yüzün kendi sesi vardır ve sohbete küçük hali düşer. Lobide yüzler oyuncu
  listesinin üstünde görünür. Spam olmasın diye yüz attıktan sonra **bekleme süresi** başlar (varsayılan 8 sn, Ayarlar > Sohbet); bu sırada ☻ düğmesi saat gibi dolar ve kalan saniyeyi gösterir.
  Yüzler `public/emotes.js` içinde SVG olarak çizilir.

## Bilgisayar oyuncuları

Varsayılan olarak oyunda bot yoktur. Kurucu, lobide **+ BİLGİSAYAR OYUNCUSU** düğmesiyle
bot ekleyebilir, listedeki **X** ile çıkarabilir. Botlar kendi sıralarında zar atar, parası
yetiyorsa mülk alır, bina yapar, borca girerse bina satar / ipotek eder, açık artırmalara teklif verir.

## Kontroller

| Tuş / Fare | İşlev |
|---|---|
| Sol tık + sürükle | Tahtayı döndür |
| Tekerlek | Yakınlaş / uzaklaş |
| Q / E | 90° sola / sağa döndür |
| T | Kuşbakışı |
| F | Piyonunun bulunduğu kenara dön |
| G (üstteki kamera tuşu) | Sırayla üç mod: **BEN** (kendi piyonunu izler) → **SIRA** (sırası gelen oyuncuyu izler, oyunu takip edersin) → serbest. Kamerayı elle sürükleyince ya da Q/E/T/F'ye basınca sessizce serbest kameraya döner; tekerlekle yakınlaştırmak takibi bozmaz |
| Ayarlar > Piksel yoğunluğu | 0–100 kaydırıcı; varsayılan %100, düşürdükçe daha iri retro pikseller |
| Kareye tıkla | Kare bilgisi; kendi mülkünde bina / ipotek |
| ZAR AT basılı tut (veya Boşluk) | Zar barını çalıştır, istediğin sayıda bırak |

## Zar barı

Zar atarken 2–12 arası bir bar üzerinde imleç gidip gelir. Bıraktığın sayı "hedef" olur.
Kurucunun belirlediği **ekstra şans** yüzdesi kadar ihtimalle zarlar doğrudan o sayıyı gösterir;
kalan ihtimalde normal iki zar atılır. Yani hedefin gelme şansı:
`bonus + (1 − bonus) × normal_şans`. (Örn. varsayılan %10 bonusla 7: %16.7 → %25.0.)

## Dil / Language

Oyun Türkçe ve İngilizce oynanabilir. Lobi kutusunun sol üst köşesindeki **TR / EN** düğmeleriyle
ya da ayarlar penceresinin **GÖRÜNÜM VE DİL** bölümünden herkes kendi dilini seçer; aynı masada biri
Türkçe, biri İngilizce oynayabilir. Dil değişince sayfa yenilenir, oyundan düşülmez.
Tahta adları, kartlar ve ayar etiketleri `board.js` içinde (`en` alanları), gazete `news.js` içinde
iki dilde, arayüz metinleri `L('Türkçe', 'English')` çiftleriyle yazılmıştır.

## Görünüm teması

Ayarlar penceresinin en üstündeki **GÖRÜNÜM** bölümünden herkes kendi ekranı için renk teması
seçebilir: Gece Moru (varsayılan), Lacivert, Okyanus, Orman, Bordo, Sepya, Arcade Gri. Seçim
oyunu ve diğer oyuncuları etkilemez, tarayıcıda hatırlanır. Paletler `public/themes.js` içindedir.

## Kurucu ayarları

Ayarlar lobide sağ üstteki **⚙ AYARLAR** düğmesiyle açılır (oyun sırasında dişli simgesinden
sadece görüntülenebilir). Masaya ilk katılan kurucu olur. Masa boşken ayarlar katılmadan da
hazırlanabilir; KATIL'a basınca uygulanır. Kurucunun son ayarları tarayıcıda hatırlanır ve sunucu
yeniden başlasa bile bir sonraki oyunda geri gelir. **Hamle süresi** dolan oyuncu için oyun otomatik hamle yapar
(zar atar, satın almaz, turu bitirir), böylece oyun hiç durmaz; ortadaki sayaç kalan süreyi gösterir.
Ev dikmek için arsaya sahip olmak yeterlidir; istenirse "Ev için tüm renk grubu gerekir" açılabilir.
Varsayılan olarak ev sadece **o an üzerinde durduğun** arsaya dikilir; geçmişte aldığın uzaktaki
arsalara başka bir kareden ev dikmek için Emlak Ayarları'ndan **Uzaktan inşaat** açılmalıdır
(bina satmak ve ipotek her yerden yapılabilir).
Her şehrin kendi **sabit bina fiyatı** var: en ucuz şehirde ₺50, en pahalıda (Kristal Saray) ₺200, aradakiler arsa
fiyatıyla orantılı. 1. ev de otel de aynı fiyattır. Kira basamakları bu fiyattan türetilir: her bina kirayı
bina fiyatının ×0,5 / ×0,75 / ×1 / ×1,25 katı kadar, otel ise ×2,2 katı kadar artırır (ör. Kristal Saray:
arsa 50 → 150 → 300 → 500 → 750 → otel 1190). Botlarla yapılan simülasyonda 4 kişilik bir oyun ortalama ~55 tur
sürüyor, ilk iflas ~20. turda geliyor. İstenirse **Bina maliyeti kirayla birlikte artar** ayarı açılarak eski
"kira arttıkça bina pahalanır" sistemine dönülebilir. Satılan bina, dikiliş maliyetinin yarısını geri öder. **Otel en erken kaçıncı turda dikilebilir** ayarı (varsayılan 5)
ilk turlarda otel dikilmesini engeller. Tapu kartında her seviyenin kirası ve inşaat maliyeti yan yana görünür.

Başlangıç parası, BAŞLA maaşı, BAŞLA'ya tam gelene çift maaş, OTOPARK kasası, vergi çarpanı,
hapiste bekleme süresi, kefalet ücreti, hapisteyken kira, 3 çift = hapis, zar barı şansı ve hızı,
fiyat/kira çarpanları, tam grupta çift kira, eşit inşaat kuralı, ipotek faizi,
başta rastgele dağıtılan mülk sayısı ve en fazla oyuncu sayısı.

## Dosyalar

- `server.js` — HTTP + WebSocket sunucusu
- `game.js` — oyun kuralları (sunucu tek yetkili kaynak, hile yapılamaz)
- `board.js` — kareler, kartlar, ayar tanımları
- `news.js` — olayları gazete haberine çeviren "muhabir"
- `public/` — tarayıcı tarafı (Three.js 3D tahta, arayüz)
