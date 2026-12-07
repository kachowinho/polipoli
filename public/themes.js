// Görünüm temaları: her oyuncu kendi ekranı için seçer (oyunu etkilemez, tarayıcıda saklanır).
// Anahtarlar style.css'teki :root değişkenleriyle aynıdır; star/table yalnızca 3D sahnede kullanılır.
export const THEMES = [
  { id: 'mor', name: 'Gece Moru', en: 'Night Purple', bg: '#140c24', panel: '#241640', panel2: '#2f1d52', deep: '#120a20', edge: '#4b3480', shadow: '#0a0612', frame: '#5a3f99', hover: '#2a1c48', sel: '#3d2a66', edge2: '#3a2a5a', soft: '#cfc6e6', text: '#efe6ff', muted: '#a998c9', star: '#c8b8ff', table: '#2a1840' },
  { id: 'mavi', name: 'Lacivert', en: 'Navy', bg: '#0b1226', panel: '#15224a', panel2: '#1c2d5e', deep: '#0a1020', edge: '#34508f', shadow: '#050a16', frame: '#3f66b8', hover: '#1b2b52', sel: '#27407a', edge2: '#2a3c66', soft: '#c6d4ee', text: '#e6eeff', muted: '#93a8d0', star: '#b8ccff', table: '#16244a' },
  { id: 'okyanus', name: 'Okyanus', en: 'Ocean', bg: '#061a1d', panel: '#0f3236', panel2: '#144046', deep: '#051416', edge: '#2a6f75', shadow: '#020b0c', frame: '#2f9aa1', hover: '#12393d', sel: '#1b5257', edge2: '#22494d', soft: '#c8eaec', text: '#e6fbfc', muted: '#8fc4c8', star: '#b8f4f8', table: '#0f3236' },
  { id: 'orman', name: 'Orman', en: 'Forest', bg: '#0d1a12', panel: '#183022', panel2: '#1f3d2b', deep: '#0a140e', edge: '#3a6b4a', shadow: '#050c07', frame: '#4a8a5c', hover: '#1c3526', sel: '#2a4f37', edge2: '#2e4a38', soft: '#cde6d3', text: '#e8f5ea', muted: '#97bfa1', star: '#c8f0d0', table: '#173322' },
  { id: 'bordo', name: 'Bordo', en: 'Burgundy', bg: '#1e0b10', panel: '#36141c', panel2: '#451a24', deep: '#170810', edge: '#7a2c3c', shadow: '#0e0407', frame: '#a03a4e', hover: '#3a1620', sel: '#5a2230', edge2: '#4f2530', soft: '#ecccd2', text: '#ffe8ec', muted: '#c99aa4', star: '#ffc8d0', table: '#3a121c' },
  { id: 'kahve', name: 'Sepya', en: 'Sepia', bg: '#1a120b', panel: '#2f2216', panel2: '#3b2b1c', deep: '#140e08', edge: '#6b4f33', shadow: '#0b0704', frame: '#8a6a44', hover: '#33251a', sel: '#4a3624', edge2: '#45331f', soft: '#ecdcc4', text: '#fbf0de', muted: '#c4aa88', star: '#ffe6c0', table: '#2e1f12' },
  // synthwave: kayan neon ızgara zemin ve batan güneş arka planı (synthwave.js) ile gelir
  { id: 'synth', name: 'Synthwave', en: 'Synthwave', synth: true, bg: '#12052a', panel: '#24103f', panel2: '#2f1550', deep: '#0e0420', edge: '#7a2a9a', shadow: '#07020f', frame: '#ff2bd6', hover: '#2c1250', sel: '#4a1a70', edge2: '#3a1860', soft: '#f3c8ff', text: '#fff0ff', muted: '#c79ae0', star: '#ffd0f8', table: '#0a0418' },
  { id: 'gri', name: 'Arcade Gri', en: 'Arcade Grey', bg: '#121214', panel: '#222226', panel2: '#2c2c31', deep: '#0e0e10', edge: '#4a4a52', shadow: '#060607', frame: '#6a6a75', hover: '#2a2a2f', sel: '#3a3a42', edge2: '#34343a', soft: '#d8d8de', text: '#f0f0f2', muted: '#a5a5ad', star: '#e0e0e8', table: '#1e1e22' },
];

const CSS_KEYS = ['bg', 'panel', 'panel2', 'deep', 'edge', 'shadow', 'frame', 'hover', 'sel', 'edge2', 'soft', 'text', 'muted'];

export function getTheme(id) { return THEMES.find((t) => t.id === id) || THEMES[0]; }

export function applyTheme(id, board) {
  const t = getTheme(id), root = document.documentElement.style;
  for (const k of CSS_KEYS) root.setProperty('--' + k, t[k]);
  if (board) board.setTheme(t);
  return t;
}
