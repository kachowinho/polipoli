// Dil desteği (Türkçe / English). Her oyuncu kendi dilini seçer; tarayıcıda saklanır.
// Kullanım: L('Türkçe metin', 'English text') — o anki dile göre birini döndürür.
// Sunucudan gelen { tr, en } nesneleri tx() ile çözülür.
export const LANGS = [{ id: 'tr', name: 'Türkçe' }, { id: 'en', name: 'English' }];

export const LANG = (() => {
  try { const l = localStorage.getItem('rp_lang'); if (l === 'tr' || l === 'en') return l; } catch {}
  return 'en'; // varsayılan dil İngilizce (TR düğmesiyle değişir, seçim hatırlanır)
})();

export const L = (tr, en) => (LANG === 'en' ? en : tr);
export const tx = (v) => (v && typeof v === 'object' && 'tr' in v ? (v[LANG] ?? v.tr) : v);
export const U = (s) => String(s).toLocaleUpperCase(LANG === 'en' ? 'en-US' : 'tr-TR');
// kare / mülk adı (sunucu tahtasında İngilizce ad "en" alanında)
export const nm = (sq) => (sq ? (LANG === 'en' && sq.en ? sq.en : sq.name) : '');

// dil değişince sayfa yenilenir: 3D tahta yazıları dahil her şey yeni dilde çizilir.
// Oyuncu kimliği sessionStorage'da durduğu için oyundan düşülmez.
export function setLang(l) {
  try { localStorage.setItem('rp_lang', l); } catch {}
  location.reload();
}

// index.html'deki sabit metinler: data-en (metin), data-en-title, data-en-ph (placeholder)
export function applyStaticLang() {
  document.documentElement.lang = LANG;
  if (LANG === 'tr') return;
  document.querySelectorAll('[data-en]').forEach((el) => { el.innerHTML = el.dataset.en; });
  document.querySelectorAll('[data-en-title]').forEach((el) => { el.title = el.dataset.enTitle; });
  document.querySelectorAll('[data-en-ph]').forEach((el) => { el.placeholder = el.dataset.enPh; });
}
