// RETROPOLI — istemci: ağ bağlantısı ve arayüz
import { Board3D, TOKEN_NAMES, TOKEN_NAMES_EN } from './board3d.js';
import { AVATARS, avatarHTML } from './avatars.js';
import { sfx } from './sfx.js';
import { EMOTES, emoteSVG } from './emotes.js';
import { deedArt, levelIcons, trainIcons } from './deedart.js';
import { Ambience, MOOD_OF } from './ambience.js';
import { THEMES, applyTheme } from './themes.js';
import { Synthwave } from './synthwave.js';
import { LANG, LANGS, L, tx, U, nm, setLang, applyStaticLang } from './i18n.js';
applyStaticLang();

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n < 0 ? '-₺' + Math.abs(n) : '₺' + n);

const clientId = sessionStorage.getItem('rp_id') || (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now());
sessionStorage.setItem('rp_id', clientId);
let wantJoin = sessionStorage.getItem('rp_joined') === '1';
// giriş adımları: 'profile' (isim + avatar) → 'rooms' (oda listesi) → odaya girince oda lobisi
let myRoom = sessionStorage.getItem('rp_room') || null; // bulunduğumuz odanın kodu (yenileyince geri döneriz)
let step = sessionStorage.getItem('rp_prof') === '1' ? 'rooms' : 'profile';
let roomsList = [];
let passFor = null, passFocus = false, passDraft = ''; // şifre kutusu açık olan oda kodu ve yazılan şifre
let myColor = localStorage.getItem('rp_color') || null;
let myAvatar = localStorage.getItem('rp_avatar');
myAvatar = myAvatar === null ? Math.floor(Math.random() * AVATARS.length) : Number(myAvatar);
let myToken = localStorage.getItem('rp_token'); // seçilmediyse sunucu boşta bir piyon verir
myToken = myToken === null ? null : Number(myToken);
$('#nameIn').value = localStorage.getItem('rp_name') || '';

const pendingSalary = {}; // oyuncu id -> piyon BAŞLA'dan geçince gösterilecek maaşlar
let ws = null, state = null, selectedTile = null, lastLead = null, lastChatKey = '', lastPending = null, clockOffset = 0, lastCur = null;

// fontlar yüklenmeden tahta dokuları çizilmesin
await Promise.race([
  Promise.all(['24px VT323', '20px "Press Start 2P"'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 3000)),
]);

const board = new Board3D($('#c'), {
  onTileClick: (i) => (selectedTile === i ? closeDeed() : openDeed(i)),
  onIdle: () => {
    for (const k in pendingSalary) delete pendingSalary[k];
    renderActions(); maybeShowBuy(); maybeShowLanded(); renderTileInfo();
  },
  onStep: (last, pid, pos) => {
    sfx.step(last);
    // BAŞLA'dan geçerken maaş piyonun üstünde belirsin
    if (pos === 0 && pendingSalary[pid] && pendingSalary[pid].length) {
      board.floatText(pid, `+₺${pendingSalary[pid].shift()}`, 'plus'); sfx.coin();
    }
  },
});
window.__board = board; // hata ayıklama için
// canlı ortam teması: ekonomi olaylarına tepki veren sahne ışığı (kişisel ayar, varsayılan açık)
const amb = new Ambience(board);
// synthwave teması seçiliyse neon ızgara zemin ve batan güneş
const synth = new Synthwave(board);
board.onFrame = (dt, t) => { amb.frame(dt, t); synth.frame(dt, t, amb.k); };
window.__synth = synth;
let fxOn = localStorage.getItem('rp_fx') !== '0';
amb.setEnabled(fxOn);
window.__amb = amb;

// ---------------- ağ ----------------
function connect() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => { $('#connstate').textContent = L('Sunucuya bağlandı.', 'Connected to server.'); send({ type: 'hello', id: clientId }); if (wantJoin && myRoom) sendJoin(myRoom, sessionStorage.getItem('rp_pass') || ''); };
  ws.onclose = () => { $('#connstate').textContent = L('Bağlantı koptu, yeniden bağlanılıyor...', 'Connection lost, reconnecting...'); toast(L('Bağlantı koptu, yeniden deneniyor', 'Connection lost, retrying')); setTimeout(connect, 1500); };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.type === 'state') {
      const prev = state; state = m.state; clockOffset = state.serverNow - Date.now(); propertySounds(prev, state); render();
      // oyun yeni başladıysa: UFO piyonları tahtaya bırakır (kişisel ayar, varsayılan açık)
      if (prev && prev.phase === 'lobby' && state.phase === 'playing' && introOn) queueIntro();
    }
    else if (m.type === 'rooms') { roomsList = m.rooms; if (!state) renderLobby(); }
    else if (m.type === 'joined') { wantJoin = true; myRoom = m.room; sessionStorage.setItem('rp_joined', '1'); sessionStorage.setItem('rp_room', m.room); sessionStorage.setItem('rp_pass', pendingPass); passFor = null; if (m.watching) toast(L('Oyun sürüyor: izleyici olarak bağlandın.', 'The game is on: you are watching as a spectator.')); }
    else if (m.type === 'error') {
      toast(m.msg);
      if (m.room && !state) {
        wantJoin = false; myRoom = null; sessionStorage.removeItem('rp_joined'); sessionStorage.removeItem('rp_room'); sessionStorage.removeItem('rp_pass');
        if (m.pass) { const pi = $('#roomlist .rpass input'); if (pi) pi.value = ''; passFor = m.pass; passFocus = true; if (step === 'profile') step = 'rooms'; } // şifreli oda: kartın içinde şifre kutusu açılır
        renderLobby();
      }
    }
    else if (m.type === 'event') onEvent(m);
  };
}
// ---- oyun başı UFO sahnesi ----
let introOn = localStorage.getItem('rp_intro') !== '0';
const introHint = document.createElement('div');
introHint.id = 'introHint'; introHint.className = 'hidden';
introHint.textContent = L('Tıkla ya da ESC: animasyonu geç', 'Click or ESC: skip the animation');
$('#stage').appendChild(introHint);
function queueIntro() {
  let n = 0;
  if (board.follow == null) board.faceSide(board.sideOf(0)); // BAŞLA karesini görecek şekilde dön
  board.enqueue({ type: 'call', fn: () => { introHint.classList.remove('hidden'); } });
  board.enqueue({ type: 'intro', onEvent: (k, pid) => {
    if (k === 'arrive') sfx.ufoArrive();
    else if (k === 'beam') sfx.ufoBeam();
    else if (k === 'drop') { sfx.ufoDrop(n++); const p = pl(pid); if (p) board.floatText(pid, p.name, 'name'); }
    else if (k === 'leave') { sfx.ufoLeave(); introHint.classList.add('hidden'); }
  } });
  board.enqueue({ type: 'call', fn: () => { introHint.classList.add('hidden'); } });
}
const skipIntro = () => { if (board.introRunning) { board.introSkip = true; introHint.classList.add('hidden'); } };
$('#c').addEventListener('pointerdown', skipIntro);
introHint.addEventListener('pointerdown', skipIntro);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') skipIntro(); });

// satın alma / ipotek seslerini iki durum arasındaki farktan çıkar (açık artırmayla satış zaten kendi sesini çalar)
function propertySounds(prev, cur) {
  if (!prev || prev.phase !== 'playing' || cur.phase !== 'playing' || prev.auction) return;
  let buy = false, mort = false, unmort = false, built = 0, sold = false;
  cur.own.forEach((o, i) => {
    const p = prev.own[i]; if (!p) return;
    if (o.owner && o.owner !== p.owner) buy = true;
    else if (o.owner && o.owner === p.owner) {
      if (o.mortgaged !== p.mortgaged) { if (o.mortgaged) mort = true; else unmort = true; }
      if (o.houses > p.houses) built = Math.max(built, o.houses); else if (o.houses < p.houses) sold = true;
    }
  });
  if (buy) sfx.buy(); else if (built) sfx.build(built >= 5); else if (sold) sfx.demolish();
  else if (mort) sfx.mortgage(); else if (unmort) sfx.unmortgage();
}
const send = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const myName = () => $('#nameIn').value.trim() || localStorage.getItem('rp_name') || L('Oyuncu', 'Player');
function joinPayload() {
  // kurucu olursa hatırlanan ayarlar sunucuda uygulanır (kurucu değilse yok sayılır)
  return { id: clientId, name: myName(), color: myColor, avatar: myAvatar, token: myToken, settings: savedSettings };
}
let pendingPass = ''; // girmeye çalıştığımız şifreli odanın şifresi (katılınca yenilemeler için saklanır)
function sendJoin(code, password = '') { wantJoin = true; pendingPass = password; send({ type: 'join', room: code, password, ...joinPayload() }); }
function createRoom() {
  const roomName = $('#roomNameIn').value.trim() || L(`${myName()} MASASI`, `${myName()}'S TABLE`);
  const password = $('#roomPassIn').value.trim();
  wantJoin = true; pendingPass = password;
  send({ type: 'createRoom', roomName, password, ...joinPayload() });
}
// odadan çık: oyun ekranındaki her şeyi temizlemenin en sağlam yolu sayfayı oda listesine yenilemek
function leaveRoom() {
  send({ type: 'leaveRoom' });
  sessionStorage.removeItem('rp_room'); sessionStorage.removeItem('rp_joined'); sessionStorage.removeItem('rp_pass');
  setTimeout(() => location.reload(), 120);
}
// kurucunun son ayarları: masa boşken taslak olarak düzenlenir, katılınca ve sunucu yeniden başlasa bile geri gelir
let savedSettings = (() => { try { return JSON.parse(localStorage.getItem('rp_settings') || 'null'); } catch { return null; } })();
function saveSettings(s) { savedSettings = s; try { localStorage.setItem('rp_settings', JSON.stringify(s)); } catch {} }
// varsayılanı değişen ayarları tarayıcıdaki eski kayıttan bir kez sil (yeni varsayılan gelsin): zar barı hızı ve şansı, hamle süresi, bina maliyeti büyümesi, taban / bankaya satış yüzdesi
if (savedSettings && localStorage.getItem('rp_settings_v') !== '5') {
  for (const k of ['barSpeed', 'diceBonus', 'turnTime', 'auctionMinPct', 'bankSellPct', 'buildCostGrowth']) delete savedSettings[k];
  saveSettings(savedSettings);
}
localStorage.setItem('rp_settings_v', '5');
// ayarlar artık odanın içinde, kurucu tarafından yapılır (oda dışında taslak yok)
const draftMode = () => false;
$('#joinBtn').onclick = () => {
  const n = $('#nameIn').value.trim();
  if (!n) return toast(L('Bir isim yaz', 'Enter a name'));
  localStorage.setItem('rp_name', n);
  step = 'rooms'; sessionStorage.setItem('rp_prof', '1');
  send({ type: 'rooms' }); renderLobby(); sfx.blip(6);
};
$('#nameIn').onkeydown = (e) => { if (e.key === 'Enter') $('#joinBtn').click(); };
$('#roomNameIn').placeholder = L('ör. Cuma akşamı', 'e.g. Friday night');
$('#roomNameIn').onkeydown = (e) => { if (e.key === 'Enter') createRoom(); };
$('#createRoomBtn').onclick = () => { createRoom(); sfx.blip(6); };
$('#leaveRoomBtn2').onclick = leaveRoom;
$('#topLeave').onclick = () => {
  // oyunu süren bir oyuncu çıkarsa sırası otomatik oynanır: önce sor (izleyici ve iflas eden doğrudan çıkar)
  const m = me();
  if (m && !m.bankrupt && state.phase === 'playing' && !confirm(L('Oyun sürüyor. Odadan çıkarsan sıran otomatik oynanır. Çıkmak istiyor musun?', 'The game is on. If you leave, your turns are played automatically. Leave anyway?'))) return;
  leaveRoom();
};

const me = () => state && state.players.find((p) => p.id === clientId);
const pl = (id) => state && state.players.find((p) => p.id === id);
const isHost = () => state && state.hostId === clientId;

function onEvent(e) {
  // dikkat: e.type === 'event'; kuyruk tipini en sonda yazmak gerekiyor
  if (e.event === 'dice') {
    sfx.dice();
    if (deedAuto) closeDeed(); // tekrar zar atılınca açık kalan kart yolu kapatmasın
    board.enqueue({ ...e, type: 'dice' });
    board.enqueue({ ...e, type: 'call', fn: () => {
      const hit = e.sum === e.target && state.settings.diceBonus > 0;
      $('#barinfo').innerHTML = '&nbsp;';
      cols.forEach((c) => c.classList.remove('on')); setLcd(null);
      sfx.pop(hit);
      board.showBubble(e.sum, e.double ? L('ÇİFT!', 'DOUBLES!') : hit ? L('TAM İSABET!', 'BULLSEYE!') : '');
    } });
  } else if (e.event === 'move') {
    if (e.pid === clientId) pendingLand = e.to;
    if (e.jail || e.mode === 'jump') board.enqueue({ type: 'call', fn: () => showJail(e) }); // sunucuda 'jump' sadece hapse gönderirken kullanılıyor
    board.enqueue({ ...e, type: 'move' });
  }
  else if (e.event === 'card') board.enqueue({ type: 'call', fn: () => { sfx.card(); return showCard(e); } });
  else if (e.event === 'salary') (pendingSalary[e.pid] ||= []).push(e.amt);
  else if (e.event === 'rent') board.enqueue({ type: 'call', fn: () => showRent(e) });
  else if (e.event === 'cash') board.enqueue({ type: 'call', fn: () => {
    board.floatText(e.pid, (e.amt >= 0 ? '+₺' : '-₺') + Math.abs(e.amt), e.amt >= 0 ? 'plus' : 'minus');
    if (e.amt >= 0) sfx.coin(); else sfx.pay();
  } });
  else if (e.event === 'tradeOffer') {
    if (e.to === clientId) { sfx.tradeIn(); toast(L(`⇄ ${pl(e.from)?.name} sana takas teklif etti`, `⇄ ${pl(e.from)?.name} sent you a trade offer`)); }
  }
  else if (e.event === 'trade') {
    sfx.tradeDone();
    const net = e.get.money - e.give.money; // teklifi verenin net para değişimi
    if (net) { board.floatText(e.from, (net > 0 ? '+₺' : '-₺') + Math.abs(net), net > 0 ? 'plus' : 'minus'); board.floatText(e.to, (net < 0 ? '+₺' : '-₺') + Math.abs(net), net < 0 ? 'plus' : 'minus'); }
    const a = pl(e.from), b = pl(e.to);
    toast(e.from === clientId || e.to === clientId ? L('⇄ TAKAS TAMAMLANDI!', '⇄ TRADE COMPLETE!') : L(`⇄ ${a?.name} ile ${b?.name} takas yaptı`, `⇄ ${a?.name} and ${b?.name} made a trade`));
  }
  else if (e.event === 'tradeEnd') {
    if (!e.cancel && e.from === clientId) { sfx.tradeNo(); toast(L(`${pl(e.to)?.name} teklifini reddetti`, `${pl(e.to)?.name} declined your offer`)); }
  }
  else if (e.event === 'econ') board.enqueue({ type: 'call', fn: () => { if (e.instant && MOOD_OF[e.key]) amb.pulse(MOOD_OF[e.key]); return showEcon(e); } });
  else if (e.event === 'emote') { onEmote(e); return; }
  else if (e.event === 'typing') { onTyping(e.pid); return; }
  else if (e.event === 'bid') { sfx.bid(); const a = $('#auction'); a.classList.remove('flash'); void a.offsetWidth; a.classList.add('flash'); }
  else if (e.event === 'auctionEnd') {
    if (e.buyer) { board.floatText(e.buyer, `-₺${e.amt}`, 'minus'); board.floatText(e.seller, `+₺${e.amt}`, 'plus'); sfx.cash(); }
    else if (e.bank) { board.floatText(e.seller, `+₺${e.amt}`, 'plus'); sfx.coin(); }
    const sq = state && state.board[e.sq], b = pl(e.buyer);
    toast(e.buyer ? L(`SATILDI! ${nm(sq)} → ${b?.name} (₺${e.amt})`, `SOLD! ${nm(sq)} → ${b?.name} (₺${e.amt})`) : e.bank ? L(`Teklif yok: BANKA ${nm(sq)} için ₺${e.amt} ödedi`, `No bids: the BANK paid ₺${e.amt} for ${nm(sq)}`) : L(`${nm(sq)} için teklif gelmedi`, `No bids for ${nm(sq)}`));
  }
  renderActions();
}

// ---------------- çizim ----------------
function render() {
  if (!state) return;
  const m = me();
  $('#lobby').classList.toggle('hidden', state.phase !== 'lobby');
  // oyun sırasında (izleyici ya da oyuncu) odadan çıkış hep görünür; lobide oda başlığındaki düğme var
  $('#topLeave').classList.toggle('hidden', !state.room || state.phase === 'lobby');
  $('#watchTag').classList.toggle('hidden', !state.room || state.phase === 'lobby' || !!m);
  renderLobby();
  board.update(state);
  amb.setMood(state.phase === 'playing' && state.econ ? MOOD_OF[state.econ.key] : null);
  if (board.follow !== camTarget()) applyFollow(); // "sıra" modunda kamera sıradaki oyuncuya geçer
  $('#roundinfo').textContent = state.phase === 'lobby' ? L('LOBİ', 'LOBBY') : `${L('TUR', 'ROUND')} ${state.round}${state.settings.freeParkingPot ? ` · ${L('OTOPARK KASASI', 'PARKING POT')} ${money(state.pot)}` : ''}${!m ? ` · ${L('İZLEYİCİ', 'SPECTATOR')}` : ''}`;
  renderPlayers(); renderPaper(); renderChat(); renderActions(); renderTileInfo(); renderGameOver(); renderSettings(); renderTimer(); renderTray(); renderAuction(); renderTradebox(); renderTrade(); renderEconBadge(); renderDebt();
  if (!$('#emopick').classList.contains('hidden')) { const k = state.players.map((p) => p.id + p.bankrupt).join() + LANG + !!me(); if (renderEmoPick.key !== k) { renderEmoPick.key = k; renderEmoPick(); } }
  maybeShowBuy();
  if (state.phase === 'playing' && m && state.curId === m.id && lastCur !== m.id) sfx.turn();
  lastCur = state.phase === 'playing' ? state.curId : null;
}

// satın alma kartını piyon kareye vardıktan sonra aç
function maybeShowBuy() {
  if (!state || board.busy) return;
  const m = me();
  if (state.phase === 'playing' && m && state.curId === m.id && state.turnPhase === 'buy' && state.pendingBuy !== lastPending) {
    openDeed(state.pendingBuy, true);
  }
  lastPending = state.pendingBuy;
}

// kendi mülküne geldiysen kartı bir kez aç (bina yap / sat aynı karttan)
let pendingLand = null;
function maybeShowLanded() {
  if (pendingLand === null || !state || board.busy) return;
  const i = pendingLand; pendingLand = null;
  const m = me(), sq = state.board[i], o = state.own[i];
  if (state.phase !== 'playing' || !m || state.curId !== m.id || !sq.price) return;
  if (o.owner === m.id && selectedTile !== i) openDeed(i, true);
}

function avatarPicker(el, selected, onPick) {
  el.innerHTML = '<div class="avagrid">' + AVATARS.map((a, i) => `<span class="ava ${i === selected ? 'sel' : ''}" data-i="${i}" title="${L(a.name, a.en || a.name)}" style="background-color:${(me() && me().color) || myColor || '#5a3f99'};background-image:url(${a.url})"></span>`).join('') + '</div>';
  el.querySelectorAll('.ava').forEach((s) => s.onclick = () => onPick(Number(s.dataset.i)));
}
function pickAvatar(i) { myAvatar = i; localStorage.setItem('rp_avatar', String(i)); }

// piyon seçimi: her model oyuncu renginde küçük 3D önizleme olarak gösterilir
function tokenPicker(el, selected, onPick) {
  const color = (me() && me().color) || myColor || '#ffd44d';
  // başka oyuncuların piyonları soluk ve seçilemez (üzerine gelince kimin olduğu yazar)
  const owner = {};
  if (state) for (const p of state.players) if (p.id !== clientId) owner[p.token] = p.name;
  const key = `${selected}|${color}|${JSON.stringify(owner)}|${LANG}`;
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.innerHTML = '<div class="tokgrid">' + TOKEN_NAMES.map((n0, i) => {
    const n = L(n0, TOKEN_NAMES_EN[i]), who = owner[i];
    return `<span class="tok ${i === selected ? 'sel' : ''}${who !== undefined ? ' taken' : ''}" data-i="${i}" title="${who !== undefined ? esc(L(`${n} · ${who} seçti`, `${n} · taken by ${who}`)) : n}"><img src="${board.tokenPreview(i, color)}" alt="${n}"><b>${n}</b></span>`;
  }).join('') + '</div>';
  el.querySelectorAll('.tok').forEach((s) => s.onclick = () => { if (!s.classList.contains('taken')) onPick(Number(s.dataset.i)); });
}
function pickToken(i) { myToken = i; localStorage.setItem('rp_token', String(i)); }

// ---------------- hamle sayacı ----------------
function renderTimer() {
  if (!state || state.phase !== 'playing' || !state.deadline) { board.setTimer(null); return; }
  const cur = pl(state.curId);
  // animasyon payı gösterilmez: sayaç en fazla ayarlanan süreden başlar
  const secs = Math.min(state.settings.turnTime, Math.max(0, Math.ceil((state.deadline - (Date.now() + clockOffset)) / 1000)));
  board.setTimer({ secs, name: cur ? cur.name : '', color: cur ? cur.color : '#fff' });
  const m = me();
  if (m && cur && cur.id === m.id && secs <= 10 && secs > 0 && secs !== renderTimer.lastTick) { renderTimer.lastTick = secs; sfx.tick(); }
  // borç ekranı açıkken sayaç tahtada görünmez: kalan süre pencerenin içinde de yazsın
  const dc = document.getElementById('debtClock');
  if (dc) { dc.textContent = L(`⏱ ${secs} sn`, `⏱ ${secs} s`); dc.classList.toggle('low', secs <= 10); }
}
setInterval(renderTimer, 250);

function swatches(el, selected, onPick) {
  const taken = new Set(state.players.filter((p) => p.id !== clientId).map((p) => p.color));
  el.innerHTML = '<div class="swatches">' + state.colors.map((c) => `<div class="sw ${c === selected ? 'sel' : ''} ${taken.has(c) ? 'taken' : ''}" data-c="${c}" style="background:${c}"></div>`).join('') + '</div>';
  el.querySelectorAll('.sw').forEach((s) => s.onclick = () => { if (!s.classList.contains('taken')) onPick(s.dataset.c); });
}

let formBuilt = false, settingsTimer = null;
let autoJoinKey = null;
function renderLobby() {
  if (state && state.phase !== 'lobby') return;
  const m = state && me();
  // izlerken oyun bitip lobiye dönüldüyse masaya kendiliğinden otur
  if (state && !m && wantJoin && myRoom && autoJoinKey !== state.round + '|' + state.players.length) { autoJoinKey = state.round + '|' + state.players.length; sendJoin(myRoom); }
  const view = m ? 'room' : state ? 'wait' : step;
  $('#joinform').classList.toggle('hidden', view !== 'profile');
  $('#roomstep').classList.toggle('hidden', view !== 'rooms');
  $('#lobbyroom').classList.toggle('hidden', view !== 'room');
  $('#lobbySetBtn').classList.toggle('hidden', view !== 'room');
  if (view === 'profile') {
    avatarPicker($('#avatarpick'), myAvatar, (i) => { pickAvatar(i); renderLobby(); });
    return;
  }
  if (view === 'rooms') { renderRooms(); return; }
  if (view !== 'room') return;
  const host = isHost();
  $('#roomhead').innerHTML = `<span class="rn">${state.room && state.room.locked ? `<span title="${L('Şifreli oda', 'Locked room')}">🔒</span> ` : ''}${esc(state.room ? state.room.name : '')}</span><span class="rc" title="${L('Oda kodu', 'Room code')}">${state.room ? state.room.code : ''}</span><button type="button" id="leaveRoomBtn">${L('◀ ODADAN ÇIK', '◀ LEAVE ROOM')}</button>`;
  $('#leaveRoomBtn').onclick = leaveRoom;
  tokenPicker($('#lobbytoken'), m.token, (i) => { pickToken(i); send({ type: 'token', token: i }); });
  const S = state.settings;
  $('#setsummary').innerHTML = L(
    `Başlangıç <b>${money(S.startMoney)}</b> · BAŞLA <b>${money(S.goSalary)}</b> · Kefalet <b>${money(S.jailFine)}</b> · Hapis <b>${S.jailMaxTurns} tur</b> · Zar bonusu <b>%${S.diceBonus}</b> · Hamle süresi <b>${S.turnTime ? S.turnTime + ' sn' : 'sınırsız'}</b><br>${host ? 'Değiştirmek için sağ üstteki AYARLAR düğmesine bas.' : 'Tüm ayarları görmek için AYARLAR düğmesine bas.'}`,
    `Start <b>${money(S.startMoney)}</b> · GO <b>${money(S.goSalary)}</b> · Bail <b>${money(S.jailFine)}</b> · Jail <b>${S.jailMaxTurns} turns</b> · Dice bonus <b>${S.diceBonus}%</b> · Turn time <b>${S.turnTime ? S.turnTime + ' s' : 'unlimited'}</b><br>${host ? 'Press SETTINGS at the top right to change them.' : 'Press SETTINGS to see all settings.'}`);
  $('#lobbyplayers').innerHTML = state.players.map((p) => `<div data-pid="${esc(p.id)}" class="lp">${avatarHTML(p, 30)}${esc(p.name)}${p.bot ? '<span class="tag">BOT</span>' : ''}${p.id === state.hostId ? `<span class="tag">${L('KURUCU', 'HOST')}</span>` : ''}${p.id === clientId ? `<span class="tag">${L('SEN', 'YOU')}</span>` : ''}${p.bot && host ? `<button class="rmbot" data-id="${esc(p.id)}" title="${L('Botu çıkar', 'Remove bot')}" style="margin-left:auto;padding:4px 7px;font-size:9px">X</button>` : ''}</div>`).join('');
  $('#lobbyplayers').querySelectorAll('.rmbot').forEach((b) => b.onclick = () => send({ type: 'removeBot', id: b.dataset.id }));
  $('#addBotBtn').classList.toggle('hidden', !host);
  $('#addBotBtn').disabled = state.players.length >= state.settings.maxPlayers;
  swatches($('#lobbycolor'), m.color, (c) => { myColor = c; localStorage.setItem('rp_color', c); send({ type: 'color', color: c }); });
  const hostName = pl(state.hostId)?.name || '';
  $('#hostnote').textContent = host ? L('Sen kurucusun: ayarları yap ve oyunu başlat. Arkadaşların bu sayfanın adresine girip listeden bu odayı seçerek katılabilir.', 'You are the host: set things up and start the game. Friends can open this page\'s address and pick this room from the list.') : L(`Kurucu (${hostName}) ayarları yapıyor ve oyunu başlatacak...`, `The host (${hostName}) is setting up and will start the game...`);
  $('#startBtn').classList.toggle('hidden', !host);
  $('#startBtn').disabled = state.players.length < 2;
  $('#startBtn').textContent = state.players.length < 2 ? L('EN AZ 2 OYUNCU GEREKLİ (YA DA BOT EKLE)', 'NEED AT LEAST 2 PLAYERS (OR ADD A BOT)') : L('OYUNU BAŞLAT ▶', 'START GAME ▶');
}

// oda listesi: lobideki odalara katıl, süren oyunları izle; sağda yeni oda kur
function renderRooms() {
  const col = localStorage.getItem('rp_color') || '#5a3f99';
  $('#profilebar').innerHTML = `${avatarHTML({ avatar: myAvatar, color: col }, 34)}<span>${L('Merhaba', 'Hi')}, <b>${esc(myName())}</b></span><button type="button" id="editProfile">${L('✎ DEĞİŞTİR', '✎ EDIT')}</button>`;
  $('#editProfile').onclick = () => { step = 'profile'; sessionStorage.removeItem('rp_prof'); renderLobby(); };
  // arama: oda adı, kurucu ya da kod (büyük/küçük harf ve Türkçe i/ı farkı gözetmeden)
  const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i');
  const q = norm($('#roomSearch').value.trim());
  // önce girilebilecek odalar (lobide ve yer var), sonra süren oyunlar, en sonda dolu ve biten odalar
  const rank = (r) => (r.phase === 'lobby' ? (r.players.length >= r.max ? 2 : 0) : r.phase === 'playing' ? 1 : 3);
  const all = roomsList.slice().sort((a, b) => rank(a) - rank(b));
  const list = q ? all.filter((r) => norm(r.name).includes(q) || norm(r.host).includes(q) || norm(r.code).includes(q)) : all;
  const nPl = roomsList.reduce((s, r) => s + r.players.filter((p) => !p.bot).length, 0);
  $('#roomcount').textContent = roomsList.length ? L(`${roomsList.length} oda · ${nPl} oyuncu`, `${roomsList.length} rooms · ${nPl} players`) : '';
  $('#roomSearch').classList.toggle('hidden', roomsList.length < 2 && !q);
  // listeyi yeniden çizerken açık şifre kutusundaki yazıyı ve imleci koru
  const pi = $('#roomlist .rpass input');
  if (pi) { passDraft = pi.value; if (document.activeElement === pi) passFocus = true; }
  if (!list.find((r) => r.code === passFor && r.locked)) passFor = null;
  $('#roomlist').innerHTML = list.length ? list.map((r) => {
    const full = r.phase === 'lobby' && r.players.length >= r.max;
    const st = r.phase === 'lobby' ? (full ? L('DOLU', 'FULL') : L('LOBİDE', 'IN LOBBY')) : r.phase === 'over' ? L('BİTTİ', 'FINISHED') : L(`OYUNDA · ${r.round}. TUR`, `PLAYING · ROUND ${r.round}`);
    const act = r.phase === 'lobby' ? (full ? '' : L('KATIL ▶', 'JOIN ▶')) : L('İZLE 👁', 'WATCH 👁');
    const pass = passFor === r.code ? `<div class="rpass"><input type="password" maxlength="16" placeholder="${L('Oda şifresi', 'Room password')}" autocomplete="off"><button type="button" class="rgo">${L('GİR ▶', 'ENTER ▶')}</button><button type="button" class="rx" title="${L('Vazgeç', 'Cancel')}">✕</button></div>` : '';
    return `<div class="room ${r.phase}${full ? ' full' : ''}${r.locked ? ' locked' : ''}" data-code="${r.code}">
      <div class="rtop"><b class="rname">${r.locked ? `<span class="lock" title="${L('Şifreli oda', 'Locked room')}">🔒</span>` : ''}${esc(r.name)}</b><span class="rstate">${st}</span></div>
      <div class="rmid"><span class="rps">${r.players.map((p) => `<span class="rp${p.online ? '' : ' off'}${p.out ? ' out' : ''}" title="${esc(p.name)}${p.bot ? ' (BOT)' : ''}">${avatarHTML(p, 20)}</span>`).join('')}</span><span class="rcount">${r.players.length}/${r.max}</span>
        <small>${esc(r.host || '—')} · ${r.code}${r.watchers ? ` · 👁 ${r.watchers}` : ''}</small>${act && !pass ? `<button type="button" class="rjoin">${act}</button>` : ''}</div>${pass}
    </div>`;
  }).join('') : q ? `<p class="empty">${L(`"${esc($('#roomSearch').value.trim())}" ile eşleşen oda yok.`, `No room matches "${esc($('#roomSearch').value.trim())}".`)}</p>`
    : `<p class="empty">${L('Henüz açık oda yok. Sağdan bir oda kur, arkadaşların buradan katılsın.', 'No open rooms yet. Create one on the right and friends can join from here.')}</p>`;
  $('#roomlist').querySelectorAll('.room').forEach((el) => {
    const code = el.dataset.code, r = list.find((x) => x.code === code);
    const b = el.querySelector('.rjoin');
    // şifreli odada önce kartın içinde şifre kutusu açılır
    if (b) b.onclick = () => { if (r.locked) { passFor = code; passDraft = ''; passFocus = true; renderRooms(); } else sendJoin(code); sfx.blip(6); };
    const inp = el.querySelector('.rpass input');
    if (inp) {
      inp.value = passDraft;
      const go = () => { if (!inp.value) return inp.focus(); passDraft = ''; sendJoin(code, inp.value); };
      inp.onkeydown = (e) => { if (e.key === 'Enter') go(); if (e.key === 'Escape') { passFor = null; renderRooms(); } };
      el.querySelector('.rgo').onclick = go;
      el.querySelector('.rx').onclick = () => { passFor = null; passDraft = ''; renderRooms(); };
      if (passFocus) { inp.focus(); passFocus = false; }
    }
  });
}
$('#roomSearch').addEventListener('input', () => renderRooms());

// ---------------- ayarlar penceresi ----------------
function renderSettings() {
  buildSettingsForm();
  const draft = draftMode();
  const editable = (isHost() && state.phase === 'lobby') || draft;
  const shown = draft && savedSettings ? { ...state.settings, ...savedSettings } : state.settings;
  const hostName = pl(state.hostId)?.name;
  $('#setnote').textContent = draft ? L('Masada henüz kimse yok: ayarları şimdi yapabilirsin. KATIL\'a basınca kurucu sen olursun ve bu ayarlar uygulanır.', 'Nobody is at the table yet: you can set things up now. When you press JOIN you become the host and these settings are applied.')
    : editable ? L('Değişiklikler anında kaydedilir ve herkese yansır.', 'Changes are saved instantly and shown to everyone.')
    : state.phase !== 'lobby' ? L('Oyun sürerken ayarlar değiştirilemez (sadece görüntüleme).', 'Settings cannot be changed during a game (view only).')
    : !me() ? L('Masada bir kurucu var; ayarları o yapıyor. Oyuna katılıp bekleyebilirsin.', 'There is already a host at the table setting things up. Join and wait.')
    : L(`Ayarları sadece kurucu (${hostName || '—'}) değiştirebilir.`, `Only the host (${hostName || '—'}) can change the settings.`);
  $('#settingsForm').querySelectorAll('[data-key]').forEach((inp) => {
    inp.disabled = !editable;
    if (document.activeElement === inp) return;
    const v = shown[inp.dataset.key];
    if (inp.type === 'checkbox') inp.checked = !!v; else inp.value = v;
  });
  $('#leaveRoomBtn2').classList.toggle('hidden', !state.room);
  $('#bonusHelp').textContent = L(`Barı bıraktığın sayının zarlarda doğrudan çıkma ihtimali: %${state.settings.diceBonus}`, `Chance that the dice show exactly the number you release on: ${state.settings.diceBonus}%`);
}

function buildSettingsForm() {
  if (formBuilt) return;
  formBuilt = true;
  const cats = {};
  for (const d of state.settingsDef) (cats[L(d.cat, d.catEn || d.cat)] ||= []).push(d);
  // her kategori açılır/kapanır bir başlık; ilki açık başlar
  $('#settingsForm').innerHTML = Object.entries(cats).map(([cat, list], k) => `<details ${k === 0 ? 'open' : ''}><summary>${esc(U(cat))}</summary><div class="rows">${list.map((d) => `
    <div class="setrow"><span>${esc(L(d.label, d.en || d.label))}${d.key === 'diceBonus' ? '<span class="help" id="bonusHelp"></span>' : ''}</span>
    ${d.type === 'bool' ? `<input type="checkbox" data-key="${d.key}">` : `<input type="number" data-key="${d.key}" min="${d.min}" max="${d.max}" step="${d.step}">`}</div>`).join('')}</div></details>`).join('');
  const push = () => {
    const s = {};
    $('#settingsForm').querySelectorAll('[data-key]').forEach((inp) => { s[inp.dataset.key] = inp.type === 'checkbox' ? inp.checked : Number(inp.value); });
    saveSettings(s); // taslak ya da kurucu ayarı: tarayıcıda hatırla
    if (isHost()) send({ type: 'settings', settings: s });
  };
  $('#settingsForm').addEventListener('input', () => { clearTimeout(settingsTimer); settingsTimer = setTimeout(push, 350); });
  $('#settingsForm').addEventListener('change', () => { clearTimeout(settingsTimer); push(); });
  $('#settingsForm').addEventListener('submit', (e) => e.preventDefault());
}
$('#startBtn').onclick = () => send({ type: 'start' });
// Görünüm teması (kişisel, localStorage'da)
let myTheme = localStorage.getItem('rp_theme') || 'mor';
function renderThemes() {
  $('#themes').innerHTML = THEMES.map((t) => `<button type="button" class="theme ${t.id === myTheme ? 'sel' : ''}" data-id="${t.id}" title="${L(t.name, t.en)}">
    <span class="sw" style="background:${t.bg};box-shadow:inset 0 0 0 3px ${t.frame}"><i style="background:${t.panel}"></i><i style="background:${t.frame}"></i><i style="background:${t.text}"></i></span>${L(t.name, t.en)}</button>`).join('');
  $('#themes').querySelectorAll('.theme').forEach((b) => b.onclick = () => {
    myTheme = b.dataset.id; localStorage.setItem('rp_theme', myTheme);
    synth.setEnabled(!!applyTheme(myTheme, board).synth); renderThemes(); sfx.blip(6);
  });
}
synth.setEnabled(!!applyTheme(myTheme, board).synth); renderThemes();

// dil seçici (lobi köşesi + ayarlar penceresi); seçince sayfa yenilenir
function renderLangPick() {
  for (const el of [$('#langpick'), $('#langpick2')]) {
    if (!el) continue;
    el.innerHTML = LANGS.map((l) => `<button type="button" class="lang ${l.id === LANG ? 'sel' : ''}" data-id="${l.id}" title="${l.name}">${l.id.toUpperCase()}</button>`).join('');
    el.querySelectorAll('.lang').forEach((b) => b.onclick = () => { if (b.dataset.id !== LANG) setLang(b.dataset.id); });
  }
}
renderLangPick();

const openSettings = () => $('#settingsModal').classList.remove('hidden');
$('#lobbySetBtn').onclick = openSettings;
$('#setClose').onclick = () => $('#settingsModal').classList.add('hidden');
$('#settingsModal').onclick = (e) => { if (e.target.id === 'settingsModal') $('#settingsModal').classList.add('hidden'); };
$('#addBotBtn').onclick = () => send({ type: 'addBot' });

function propChips(pid) {
  return state.own.map((o, i) => {
    if (o.owner !== pid) return '';
    const sq = state.board[i];
    const c = sq.type === 'property' ? state.groups[sq.group].color : sq.type === 'station' ? '#222' : '#bbb';
    return `<i class="${o.mortgaged ? 'm' : ''}" style="background:${c}" title="${esc(nm(sq))}"></i>`;
  }).join('');
}

function renderPlayers() {
  $('#plist').innerHTML = state.players.map((p) => `
    <div data-pid="${esc(p.id)}" class="pl ${state.phase === 'playing' && p.id === state.curId ? 'cur' : ''} ${p.online ? '' : 'off'} ${p.bankrupt ? 'bk' : ''}">
      ${avatarHTML(p, 32)}
      <span class="nm">${esc(p.name)}${p.bot ? '<span class="tag">BOT</span>' : ''}${p.id === state.hostId ? '<span class="tag">♛</span>' : ''}${p.id === clientId ? `<span class="tag">${L('SEN', 'YOU')}</span>` : ''}${p.inJail ? `<span class="tag">${L('HAPİS', 'JAIL')}</span>` : ''}${p.jailCards ? `<span class="tag">${L('KART', 'CARD')}×${p.jailCards}</span>` : ''}${p.online ? '' : `<span class="tag">${L('KOPTU', 'OFFLINE')}</span>`}</span>
      <span class="mn">${state.phase === 'lobby' ? '' : money(p.money)}</span>
      <span class="props">${propChips(p.id)}${canTradeWith(p) ? `<button class="tbtn" data-trade="${p.id}" title="${L('Takas teklif et', 'Offer a trade')}">⇄ ${L('TAKAS', 'TRADE')}</button>` : ''}</span>
    </div>`).join('') || `<div style="color:var(--muted)">${L('Henüz kimse yok.', 'Nobody here yet.')}</div>`;
}
const canTradeWith = (p) => { const m = me(); return state.phase === 'playing' && state.settings.tradeOn && m && !m.bankrupt && p.id !== m.id && !p.bankrupt; };
$('#plist').addEventListener('click', (e) => { const b = e.target.closest('[data-trade]'); if (b) openTrade(b.dataset.trade); });

// ---------------- takas ----------------
let tradeDraft = null; // { to, give: Set, get: Set, giveMoney, getMoney }
function openTrade(to, preset = {}) {
  tradeDraft = { to, give: new Set(preset.give || []), get: new Set(preset.get || []), giveMoney: preset.giveMoney || 0, getMoney: preset.getMoney || 0 };
  renderTrade.key = null;
  $('#tradeModal').classList.remove('hidden');
  sfx.cardOpen();
  renderTrade();
}
function closeTrade() { tradeDraft = null; $('#tradeModal').classList.add('hidden'); }
$('#tradeClose').onclick = closeTrade;
$('#tradeModal').onclick = (e) => { if (e.target.id === 'tradeModal') closeTrade(); };

// grubunda bina olan tapu takas edilemez (sunucu kuralıyla aynı)
const groupBuilt = (pid, sq) => sq.type === 'property' && state.board.some((s, j) => s.group === sq.group && state.own[j].owner === pid && state.own[j].houses > 0);
function deedPick(pid, set) {
  const list = state.own.map((o, i) => ({ o, i })).filter(({ o }) => o.owner === pid);
  if (!list.length) return `<div class="tnone">${L('Tapusu yok', 'No deeds')}</div>`;
  return list.map(({ o, i }) => {
    const sq = state.board[i], lock = groupBuilt(pid, sq);
    return `<button type="button" class="tdeed ${set.has(i) ? 'sel' : ''} ${o.mortgaged ? 'mort' : ''}" data-i="${i}" ${lock ? `disabled title="${L('Bu renk grubunda bina var', 'This colour group has buildings')}"` : ''}>
      <i style="background:${bandColor(sq)}"></i><span>${esc(nm(sq))}</span><small>${money(sq.price)}${o.mortgaged ? ` · ${L('İPOTEKLİ', 'MORTGAGED')}` : ''}${lock ? ` · ${L('BİNALI', 'BUILT')}` : ''}</small></button>`;
  }).join('');
}
function renderTrade() {
  if (!tradeDraft) return;
  const m = me();
  if (!state || !m || m.bankrupt || state.phase !== 'playing' || !state.settings.tradeOn) return closeTrade();
  const others = state.players.filter((p) => p.id !== m.id && !p.bankrupt);
  if (!others.some((p) => p.id === tradeDraft.to)) { tradeDraft.to = others[0]?.id; tradeDraft.get.clear(); }
  if (!tradeDraft.to) return closeTrade();
  const them = pl(tradeDraft.to), d = tradeDraft;
  for (const i of [...d.give]) if (state.own[i].owner !== m.id || groupBuilt(m.id, state.board[i])) d.give.delete(i);
  for (const i of [...d.get]) if (state.own[i].owner !== them.id || groupBuilt(them.id, state.board[i])) d.get.delete(i);
  // durum her güncellendiğinde yeniden çizme (yazarken odak kaybolmasın); sadece ilgili şey değişince
  const key = [d.to, [...d.give], [...d.get], m.money, them.money, state.own.map((o) => `${o.owner}${o.houses}${o.mortgaged}`).join(), others.map((p) => p.id).join()].join('|');
  if (renderTrade.key === key) return;
  renderTrade.key = key;
  const body = $('#tradeBody');
  body.innerHTML = `
    <div class="tpartners"><span>${L('Kiminle?', 'With whom?')}</span>${others.map((p) => `<button type="button" class="tp ${p.id === them.id ? 'sel' : ''}" data-id="${p.id}">${avatarHTML(p, 26)}<span>${esc(p.name)}</span>${p.bot ? '<span class="tag">BOT</span>' : ''}</button>`).join('')}</div>
    <div class="tcols">
      <div class="tcol"><h4>${L('SEN VERİRSİN', 'YOU GIVE')}</h4><div class="tdeeds" data-side="give">${deedPick(m.id, d.give)}</div>
        <label class="tmoney">+ ₺ <input type="number" id="tGiveMoney" min="0" step="10" value="${d.giveMoney}"><small>${L('kasan', 'you have')} ${money(m.money)}</small></label></div>
      <div class="tswap">⇄</div>
      <div class="tcol"><h4>${esc(U(them.name))} ${L('VERİR', 'GIVES')}</h4><div class="tdeeds" data-side="get">${deedPick(them.id, d.get)}</div>
        <label class="tmoney">+ ₺ <input type="number" id="tGetMoney" min="0" step="10" value="${d.getMoney}"><small>${L('kasası', 'has')} ${money(them.money)}</small></label></div>
    </div>
    <div class="thint" id="tHint"></div>
    <div class="btns"><button type="button" class="primary big" id="tSend">${L('TEKLİF GÖNDER ▶', 'SEND OFFER ▶')}</button></div>`;
  body.querySelectorAll('.tp').forEach((b) => b.onclick = () => { d.to = b.dataset.id; d.get.clear(); d.getMoney = 0; sfx.click?.(); renderTrade.key = null; renderTrade(); });
  body.querySelectorAll('.tdeeds').forEach((box) => box.onclick = (e) => {
    const b = e.target.closest('.tdeed'); if (!b || b.disabled) return;
    const set = box.dataset.side === 'give' ? d.give : d.get, i = Number(b.dataset.i);
    if (set.has(i)) set.delete(i); else set.add(i);
    b.classList.toggle('sel'); sfx.cardOpen(); validateTrade();
  });
  const mi = (id, k) => { const el = $(id); el.oninput = () => { d[k] = Math.max(0, Math.round(Number(el.value) || 0)); validateTrade(); }; };
  mi('#tGiveMoney', 'giveMoney'); mi('#tGetMoney', 'getMoney');
  $('#tSend').onclick = () => {
    send({ type: 'tradeOffer', to: d.to, give: { props: [...d.give], money: d.giveMoney }, get: { props: [...d.get], money: d.getMoney } });
    toast(L(`Teklif ${them.name} adlı oyuncuya gönderildi`, `Offer sent to ${them.name}`));
    closeTrade();
  };
  validateTrade();
}
function validateTrade() {
  const d = tradeDraft, m = me(), them = pl(d.to);
  let msg = '';
  if (!d.give.size && !d.get.size) msg = L('En az bir tapu seç.', 'Pick at least one deed.');
  else if (d.giveMoney > Math.max(0, m.money)) msg = L('Bu kadar paran yok.', "You don't have that much money.");
  else if (d.getMoney > Math.max(0, them.money)) msg = L(`${them.name} bu kadar paraya sahip değil.`, `${them.name} doesn't have that much money.`);
  $('#tHint').textContent = msg || (them.bot ? L('Botlar teklifi birkaç saniyede değerlendirir.', 'Bots answer within a few seconds.') : L('Karşı taraf kabul edene kadar hiçbir şey el değiştirmez.', 'Nothing changes hands until they accept.'));
  $('#tHint').classList.toggle('err', !!msg);
  $('#tSend').disabled = !!msg;
}

// gelen / giden teklif kartları
function sideHTML(side) {
  const parts = side.props.map((i) => `<span class="tchip"><i style="background:${bandColor(state.board[i])}"></i>${esc(nm(state.board[i]))}${state.own[i].mortgaged ? '*' : ''}</span>`);
  if (side.money) parts.push(`<span class="tchip money">${money(side.money)}</span>`);
  return parts.join('') || `<span class="tnone">${L('hiçbir şey', 'nothing')}</span>`;
}
function renderTradebox() {
  const box = $('#tradebox'), m = me();
  const list = state.phase === 'playing' && m ? (state.trades || []).filter((t) => t.to === m.id || t.from === m.id) : [];
  const key = list.map((t) => t.id).join(',');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.innerHTML = list.map((t) => {
    const inc = t.to === m.id, o = pl(inc ? t.from : t.to);
    if (!o) return '';
    return inc
      ? `<div class="tcard in" data-id="${t.id}"><div class="th">${avatarHTML(o, 30)}<b>${L(`${esc(o.name)} takas teklif ediyor`, `${esc(o.name)} offers a trade`)}</b></div>
          <div class="tl"><span>${L('Sana verir', 'You get')}</span>${sideHTML(t.give)}</div>
          <div class="tl"><span>${L('Senden ister', 'You give')}</span>${sideHTML(t.get)}</div>
          <div class="btns"><button class="primary" data-a="accept">${L('KABUL', 'ACCEPT')}</button><button data-a="counter">${L('KARŞI TEKLİF', 'COUNTER')}</button><button class="danger" data-a="reject">${L('REDDET', 'DECLINE')}</button></div></div>`
      : `<div class="tcard out" data-id="${t.id}"><div class="th">${avatarHTML(o, 24)}<b>${L(`${esc(o.name)} yanıtı bekleniyor`, `Waiting for ${esc(o.name)}`)}<span class="dots">...</span></b></div>
          <div class="tl"><span>${L('Verirsin', 'You give')}</span>${sideHTML(t.give)}</div>
          <div class="tl"><span>${L('Alırsın', 'You get')}</span>${sideHTML(t.get)}</div>
          <div class="btns"><button data-a="cancel">${L('GERİ ÇEK', 'WITHDRAW')}</button></div></div>`;
  }).join('');
  box.querySelectorAll('.tcard button').forEach((b) => b.onclick = () => {
    const id = Number(b.closest('.tcard').dataset.id), t = state.trades.find((x) => x.id === id), a = b.dataset.a;
    if (!t) return;
    if (a === 'accept') send({ type: 'tradeAccept', id });
    else if (a === 'reject') send({ type: 'tradeReject', id });
    else if (a === 'cancel') send({ type: 'tradeCancel', id });
    else if (a === 'counter') { send({ type: 'tradeReject', id }); openTrade(t.from, { give: t.get.props, get: t.give.props, giveMoney: t.get.money, getMoney: t.give.money }); }
  });
}

// ---------------- borç ekranı: bankaya sat / açık artırma ----------------
// sunucudaki Game.bankSellValue ile aynı
function bankSellValue(i) {
  const sq = state.board[i], o = state.own[i];
  let v = Math.round(sq.price * (state.settings.bankSellPct ?? 50) / 100 / 10) * 10;
  if (o.mortgaged) v -= Math.floor(sq.price / 2);
  for (let k = 1; k <= o.houses; k++) v += Math.floor(buildCost(sq, k, true) / 2);
  return Math.max(0, v);
}
// sunucudaki Game.auctionMin ile aynı: taban, bankaya satış fiyatından düşük olamaz
const auctionFloor = (i) => { const sq = state.board[i], o = state.own[i], pct = Math.max(state.settings.auctionMinPct, state.settings.bankSellPct ?? 0); return Math.max(10, Math.round(sq.price * pct / 100 / 10) * 10 - (o.mortgaged ? Math.floor(sq.price / 2) : 0)); };
let debtMode = null, debtWasNeg = false;
function openDebt(mode) { debtMode = mode; debtWasNeg = true; renderDebt.key = null; $('#debtModal').classList.remove('hidden'); sfx.cardOpen(); renderDebt(); }
function closeDebt() { debtMode = null; $('#debtModal').classList.add('hidden'); }
$('#debtModal').onclick = (e) => { if (e.target.id === 'debtModal') closeDebt(); };
function renderDebt() {
  if (!debtMode) return;
  const m = me();
  if (!m || m.bankrupt || state.phase !== 'playing' || state.curId !== m.id || state.auction) return closeDebt();
  const mine = state.own.map((o, i) => ({ o, i })).filter(({ o }) => o.owner === m.id);
  const key = [debtMode, m.money, LANG, mine.map(({ o, i }) => `${i}:${o.houses}:${o.mortgaged}`).join()].join('|');
  if (renderDebt.key === key) return;
  renderDebt.key = key;
  const neg = m.money < 0, bank = debtMode === 'bank';
  if (debtWasNeg && !neg) sfx.kaching(); // borç kapandı
  debtWasNeg = neg;
  const total = mine.reduce((s, { i }) => s + bankSellValue(i), 0);
  const status = neg
    ? `<div class="dstat neg">${L('BORCUN', 'YOUR DEBT')} <b>${money(m.money)}</b>${state.deadline ? '<span id="debtClock"></span>' : ''}<small>${bank ? L(`Tüm tapularını satarsan: ${money(total)}`, `Selling all your deeds: ${money(total)}`) : L('Mezatta en yüksek teklif kazanır; teklif gelmezse banka taban fiyattan alır.', 'Highest bid wins; with no bids the bank pays the floor price.')}${state.deadline ? L(' Süre dolarsa oyun senin yerine binaları satar, ipotek eder ve bankaya satar; yetmezse iflas edersin.', ' If time runs out the game sells buildings, mortgages and sells to the bank for you; if that is not enough you go bankrupt.') : ''}</small></div>`
    : `<div class="dstat ok">✓ ${L('BORÇ KAPANDI!', 'DEBT CLEARED!')} <b>${money(m.money)}</b><small>${L('Oyuna devam edebilirsin.', 'You can carry on playing.')}</small></div>`;
  const cards = mine.map(({ o, i }) => {
    const sq = state.board[i];
    const tag = o.mortgaged ? L('İPOTEKLİ', 'MORTGAGED') : o.houses === 5 ? L('OTEL', 'HOTEL') : o.houses ? L(`${o.houses} EV`, `${o.houses} HOUSE${o.houses > 1 ? 'S' : ''}`) : '';
    const blocked = !bank && o.houses > 0;
    const val = bank ? bankSellValue(i) : auctionFloor(i);
    return `<div class="dcard ${blocked ? 'blk' : ''}" data-i="${i}">
      <div class="db" style="background:${bandColor(sq)}">${esc(U(nm(sq)))}</div>
      <div class="dl">${L('Liste', 'List')} ${money(sq.price)}${tag ? `<span>${tag}</span>` : ''}</div>
      <div class="dv">${bank ? '' : `<small>${L('taban', 'floor')}</small>`}${money(val)}</div>
      <button class="${bank ? 'primary' : 'danger'}" ${blocked || !neg ? 'disabled' : ''}>${blocked ? L('ÖNCE BİNA SAT', 'SELL BUILDINGS') : bank ? L('SAT', 'SELL') : L('MEZATA ÇIKAR', 'AUCTION')}</button></div>`;
  }).join('') || `<div class="tnone">${L('Satacak tapun kalmadı.', 'You have no deeds left to sell.')}</div>`;
  $('#debtBody').innerHTML = `
    <div class="dtabs"><button class="${bank ? 'sel' : ''}" data-m="bank">${L('BANKAYA SAT', 'SELL TO BANK')}</button>${state.settings.debtAuction ? `<button class="${bank ? '' : 'sel'}" data-m="auction">${L('AÇIK ARTIRMA', 'AUCTION')}</button>` : ''}</div>
    ${status}
    <div class="dgrid">${cards}</div>
    <div class="btns">${neg ? `<button class="danger" id="dBankrupt">${L('İFLAS ET', 'GO BANKRUPT')}</button>` : `<button class="primary big" id="dGo">${L('OYUNA DEVAM ▶', 'CARRY ON ▶')}</button>`}<button id="dClose">${L('KAPAT', 'CLOSE')}</button></div>`;
  $('#debtBody').querySelectorAll('.dtabs button').forEach((b) => b.onclick = () => { debtMode = b.dataset.m; renderDebt.key = null; renderDebt(); });
  $('#debtBody').querySelectorAll('.dcard button').forEach((b) => b.onclick = () => {
    const card = b.closest('.dcard'), i = Number(card.dataset.i);
    if (debtMode === 'bank') { card.classList.add('sold'); sfx.cardClose(); setTimeout(() => send({ type: 'bankSell', sq: i }), 260); }
    else { send({ type: 'auction', sq: i }); closeDebt(); }
  });
  $('#dClose').onclick = closeDebt;
  if ($('#dGo')) $('#dGo').onclick = closeDebt;
  if ($('#dBankrupt')) $('#dBankrupt').onclick = () => { if (confirm(L('Gerçekten iflas etmek istiyor musun? Tüm paran, tapuların ve binaların bankaya geçer ve oyundan çıkarsın.', 'Do you really want to go bankrupt? All your money, deeds and buildings go to the bank and you leave the game.'))) { send({ type: 'bankrupt' }); closeDebt(); } };
}

// ---------------- ekonomi olayları ----------------
function econRent(sq) {
  const e = state.econ;
  if (!e) return 1;
  let f = e.rentMult ?? 1;
  if (sq.type === 'property' && e.groups && e.groups.includes(sq.group)) f *= e.groupMult;
  if (sq.type === 'station') f *= e.stationMult ?? 1;
  if (sq.type === 'utility') f *= e.utilMult ?? 1;
  return f;
}
function showEcon(e) {
  return new Promise((res) => {
    const el = $('#econpop'), left = e.until - e.round;
    el.innerHTML = `<div class="ek">${L('★ SON DAKİKA ★', '★ BREAKING NEWS ★')}</div><div class="eh">${esc(U(tx(e.h)))}</div><div class="eb">${esc(tx(e.b))}</div>
      <div class="ed">${e.instant ? L('Tek seferlik', 'One-off') : L(`${left} tur sürecek`, `Lasts ${left} round${left > 1 ? 's' : ''}`)}</div>`;
    el.classList.remove('hidden');
    sfx.econ();
    let done = false;
    const close = () => { if (done) return; done = true; el.classList.add('hidden'); res(); };
    el.onclick = close; setTimeout(close, 2900);
  });
}
function renderEconBadge() {
  const b = $('#econbadge'), e = state.phase === 'playing' ? state.econ : null;
  if (!e) { b.classList.add('hidden'); return; }
  const left = Math.max(1, e.until - state.round);
  b.classList.remove('hidden');
  b.innerHTML = `<b>📰 ${esc(U(tx(e.h)))}</b><span>${esc(tx(e.b))}</span><small>${L(`${left} tur kaldı`, `${left} round${left > 1 ? 's' : ''} left`)}</small>`;
}

function renderPaper() {
  // haberler iki dilde gelir; oyuncunun diline göre seç
  const news = (state.news || []).map((n) => (n.tr ? { ...n[LANG], id: n.id, big: n.big, round: n.round } : n));
  const lead = news.find((n) => n.big);
  const key = (news[0]?.id || 0) + ':' + state.round;
  if (renderPaper.key === key) return;
  renderPaper.key = key;
  const briefs = news.filter((n) => n !== lead).slice(0, 14);
  $('#paperinner').innerHTML = `
    <div class="mast"><div class="name">${L('Retropoli Postası', 'The Retropoli Post')}</div>
      <div class="meta"><span>${L('Sayı', 'No.')} ${news[0]?.id || 0}</span><span>${state.phase === 'lobby' ? L('Özel baskı', 'Special edition') : L(state.round + '. Tur', 'Round ' + state.round)}</span><span>${L('5 Kuruş', '5 Cents')}</span></div></div>
    ${lead ? `<div class="lead"><h3>${esc(lead.h)}</h3><div class="by">${esc(lead.by || '')}</div><p>${esc(lead.b)}</p></div>` : `<div class="paper-empty">${L('Matbaa çalışıyor... Oyun başlayınca ilk sayı çıkacak.', 'The presses are rolling... The first issue comes out when the game starts.')}</div>`}
    ${briefs.length ? `<div class="rule"></div><div class="brief-title">${L('— KISA KISA —', '— IN BRIEF —')}</div><div class="briefs">${briefs.map((n) => `<div class="brief"><b>${esc(n.h)}</b>${esc(n.b)}</div>`).join('')}</div>` : ''}`;
  if (lead && lead.id !== lastLead) {
    // dönme animasyonu yok: yeni manşet sadece kısa bir mürekkep parıltısıyla belirir
    if (lastLead !== null) { const h = $('#paperinner .lead'); if (h) h.classList.add('new-flash'); }
    lastLead = lead.id;
    $('#paper').scrollTop = 0;
  }
}
function setPaperCollapsed(c) {
  $('#paper').classList.toggle('collapsed', c);
  $('#paperToggle').textContent = c ? '▼' : '▲';
  $('#paperToggle').title = c ? L('Gazeteyi aç', 'Open newspaper') : L('Gazeteyi küçült', 'Minimise newspaper');
  try { localStorage.setItem('rp_paper', c ? '1' : '0'); } catch {}
}
setPaperCollapsed((() => { try { return localStorage.getItem('rp_paper') === '1'; } catch { return false; } })());
$('#paperToggle').onclick = () => setPaperCollapsed(!$('#paper').classList.contains('collapsed'));

// ---------------- sohbet ----------------
let chatSnd = localStorage.getItem('rp_chatsnd') !== '0'; // sohbet seslerini ayrıca kısabilmek için
let lastChatT = null, unread = 0;
const baseTitle = document.title;
// küçültülmüş sohbet sessizdir: mesaj, yazıyor ve yüz sesleri çalmaz, sadece okunmamış sayısı görünür
let chatMin = localStorage.getItem('rp_chatmin') === '1', chatMinUnread = 0;
const csfx = (fn, ...a) => { if (chatSnd && !chatMin) sfx[fn](...a); };
function applyChatSnd() {
  const b = $('#chatSnd'), on = chatSnd && !chatMin;
  b.classList.toggle('off', !on); b.textContent = on ? '♪' : '♪̸';
  b.title = chatMin ? L('Sohbet küçültüldü, sesler kapalı', 'Chat is minimised, sounds are off') : chatSnd ? L('Sohbet sesleri açık (tıkla: kapat)', 'Chat sounds on (click: mute)') : L('Sohbet sesleri kapalı (tıkla: aç)', 'Chat sounds off (click: unmute)');
}
// dar ekranda (tek sütun) sağ sütun alta iner; orada tuvali uzatmak anlamsız
const wideLayout = () => getComputedStyle($('#app')).gridTemplateColumns.split(' ').length > 1;
function sideOverlay() { board.setExtraRight(chatMin && wideLayout() ? $('#side').offsetWidth : 0); }
window.addEventListener('resize', () => sideOverlay());
function applyChatMin() {
  $('#chat').classList.toggle('collapsed', chatMin);
  // sohbet küçükken harita sağ sütunun altına kadar uzanır, paneller üstünde yüzer
  $('#app').classList.toggle('chatmin', chatMin);
  sideOverlay();
  const m = $('#chatMin');
  m.textContent = chatMin ? '▲' : '▼';
  m.title = chatMin ? L('Sohbeti aç', 'Open chat') : L('Sohbeti küçült ve sessize al', 'Minimise and mute chat');
  if (!chatMin) chatMinUnread = 0;
  const bd = $('#chatBadge'); bd.textContent = chatMinUnread > 99 ? '99+' : String(chatMinUnread); bd.classList.toggle('hidden', !chatMin || !chatMinUnread);
  if (chatMin) toggleEmoPick(false);
  applyChatSnd();
}
$('#chatSnd').onclick = () => { if (chatMin) return setChatMin(false); chatSnd = !chatSnd; localStorage.setItem('rp_chatsnd', chatSnd ? '1' : '0'); applyChatSnd(); };
function setChatMin(v) {
  chatMin = v; localStorage.setItem('rp_chatmin', v ? '1' : '0'); applyChatMin();
  if (!v) { const log = $('#chatlog'); log.scrollTop = log.scrollHeight; }
}
$('#chatMin').onclick = () => setChatMin(!chatMin);
applyChatMin();
const mentions = (text) => { const n = me()?.name; return !!n && n.length > 1 && text.toLocaleLowerCase('tr').includes(n.toLocaleLowerCase('tr')); };
function chatLine(c) {
  if (c.sys) return `<div class="m" style="color:var(--muted)">★ ${esc(tx(c.text))}</div>`;
  const who = `<b style="color:${c.color}">${esc(c.name)}</b>`;
  if (c.emote) return `<div class="m emo-line">${who}${c.toName ? ` <span class="arrow">➜</span> <b style="color:${pl(c.to)?.color || 'inherit'}">${esc(c.toName)}</b>` : ''} ${emoteSVG(c.emote, 26)}</div>`;
  return `<div class="m ${c.pid !== clientId && mentions(c.text) ? 'ment' : ''}">${who}: ${esc(c.text)}</div>`;
}
function renderChat() {
  const chat = state.chat || [];
  const key = chat.length + ':' + (chat[chat.length - 1]?.t || 0) + ':' + LANG;
  if (key === lastChatKey) return;
  lastChatKey = key;
  // yeni gelen mesajlar: ses + sekme başlığında okunmamış sayısı (ilk yüklemede çalmaz)
  if (lastChatT !== null) {
    const fresh = chat.filter((c) => c.t > lastChatT && !c.sys && !c.emote);
    const theirs = fresh.filter((c) => c.pid !== clientId);
    if (theirs.some((c) => mentions(c.text))) csfx('mention');
    else if (theirs.length) csfx('msgIn');
    else if (fresh.length) csfx('msgOut');
    if (theirs.length && chatMin) { chatMinUnread += theirs.length; applyChatMin(); }
    if (theirs.length && document.hidden) { unread += theirs.length; document.title = `(${unread}) ${baseTitle}`; }
    for (const c of theirs) typers.delete(c.pid); // mesajı gelen artık "yazıyor" değil
    renderTyping();
  }
  lastChatT = chat.length ? chat[chat.length - 1].t : 0;
  const log = $('#chatlog');
  const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  log.innerHTML = chat.map(chatLine).join('') || `<div style="color:var(--muted)">${L('Masaya selam ver!', 'Say hi to the table!')}</div>`;
  if (atBottom || chat.length < 3) log.scrollTop = log.scrollHeight;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { unread = 0; document.title = baseTitle; } });
$('#chatform').onsubmit = (e) => {
  e.preventDefault();
  const t = $('#chatin').value.trim();
  if (!t) return;
  if (!me()) return toast(L('Sohbet için oyuna katılmalısın', 'Join the game to chat'));
  send({ type: 'chat', text: t }); $('#chatin').value = ''; lastTypingSent = 0;
};
// yazarken: kendi klavye sesin + diğerlerine "yazıyor..." sinyali (en fazla 1.5 sn'de bir)
let lastTypingSent = 0;
$('#chatin').addEventListener('keydown', (e) => {
  if (e.key.length === 1 || e.key === 'Backspace') csfx('key');
});
$('#chatin').addEventListener('input', () => {
  if (!me() || !$('#chatin').value.trim()) return;
  const now = Date.now();
  if (now - lastTypingSent > 1500) { lastTypingSent = now; send({ type: 'typing' }); }
});
const typers = new Map(); // oyuncu id -> "yazıyor" bitiş zamanı
let typingSndAt = 0;
function onTyping(pid) {
  if (pid === clientId) return;
  typers.set(pid, Date.now() + 3200);
  if (Date.now() - typingSndAt > 2500) { typingSndAt = Date.now(); csfx('typing'); }
  renderTyping();
  setTimeout(renderTyping, 3300);
}
function renderTyping() {
  const now = Date.now();
  for (const [k, t] of typers) if (t < now || !pl(k)) typers.delete(k);
  const names = [...typers.keys()].map((k) => `<b style="color:${pl(k).color}">${esc(pl(k).name)}</b>`);
  $('#typing').innerHTML = names.length ? `${names.join(', ')} ${names.length > 1 ? L('yazıyor', 'are typing') : L('yazıyor', 'is typing')}<span class="dots"><i>.</i><i>.</i><i>.</i></span>` : '';
}

// ---------------- animasyonlu yüzler ----------------
let emoTarget = null; // null = herkese
function renderEmoPick() {
  const m = me(), others = state ? state.players.filter((p) => p.id !== clientId && !p.bankrupt) : [];
  if (emoTarget && !others.some((p) => p.id === emoTarget)) emoTarget = null;
  $('#emopick').innerHTML = `
    <div class="eptgt"><span>${L('KİME:', 'AT:')}</span>${(() => { const t = emoTarget && pl(emoTarget); return `<button data-to="cycle" class="cyc" ${others.length ? '' : 'disabled'} style="--pc:${t ? t.color : 'transparent'}" title="${L('Tıkla: sıradaki oyuncu', 'Click: next player')}">${t ? esc(t.name) : L('HERKESE', 'EVERYONE')} ⇄</button>`; })()}</div>
    <div class="epwait"></div>
    <div class="epgrid">${EMOTES.map((e) => `<button class="epi" data-e="${e.k}" title="${L(e.tr, e.en)}">${emoteSVG(e.k, 40)}<small>${L(e.tr, e.en)}</small></button>`).join('')}</div>`;
  if (!m) $('#emopick').insertAdjacentHTML('afterbegin', `<div class="epnote">${L('Yüz atmak için oyuna katıl', 'Join the game to throw faces')}</div>`);
}
function toggleEmoPick(show = $('#emopick').classList.contains('hidden')) {
  if (show) { renderEmoPick(); if (emoLeft() > 0) startEmoCooldown(); }
  $('#emopick').classList.toggle('hidden', !show);
  $('#emoBtn').classList.toggle('on', show);
}
$('#emoBtn').onclick = () => toggleEmoPick();
let emoSentAt = 0;
$('#emopick').addEventListener('click', (e) => {
  const t = e.target.closest('[data-to]');
  if (t) {
    // tek düğme: HERKESE → 1. oyuncu → 2. oyuncu → ... → HERKESE
    const ids = [null, ...state.players.filter((p) => p.id !== clientId && !p.bankrupt).map((p) => p.id)];
    emoTarget = ids[(ids.indexOf(emoTarget) + 1) % ids.length] ?? null;
    renderEmoPick(); return;
  }
  const b = e.target.closest('[data-e]');
  if (!b) return;
  if (!me()) return toast(L('Yüz atmak için oyuna katılmalısın', 'Join the game to throw faces'));
  if (emoLeft() > 0) return toast(L(`Biraz bekle: ${Math.ceil(emoLeft() / 1000)} sn`, `Wait a bit: ${Math.ceil(emoLeft() / 1000)} s`));
  emoSentAt = Date.now(); startEmoCooldown(); // sunucu onaylayınca (kendi yüzün gelince) süre yeniden kurulur
  send({ type: 'emote', e: b.dataset.e, to: emoTarget });
  toggleEmoPick(false);
});
// bekleme süresi: ☻ düğmesi saat gibi dolar, üstünde kalan saniye yazar; seçici kilitlenir
const emoCd = () => (state?.settings?.emoteCooldown || 8) * 1000;
const emoLeft = () => Math.max(0, emoSentAt + emoCd() - Date.now());
let emoCdTimer = null;
function startEmoCooldown() {
  clearInterval(emoCdTimer);
  const tick = () => {
    const left = emoLeft(), btn = $('#emoBtn');
    btn.classList.toggle('cd', left > 0);
    btn.style.setProperty('--cd', left > 0 ? (left / emoCd() * 360).toFixed(1) + 'deg' : '0deg');
    btn.dataset.left = left > 0 ? Math.ceil(left / 1000) : '';
    const pk = $('#emopick'); pk.classList.toggle('cooling', left > 0);
    const w = pk.querySelector('.epwait'); if (w) w.textContent = left > 0 ? L(`⏳ ${Math.ceil(left / 1000)} sn sonra tekrar atabilirsin`, `⏳ You can throw again in ${Math.ceil(left / 1000)} s`) : '';
    if (!left) { clearInterval(emoCdTimer); emoCdTimer = null; }
  };
  tick(); emoCdTimer = setInterval(tick, 100);
}
document.addEventListener('pointerdown', (e) => { if (!$('#emopick').classList.contains('hidden') && !e.target.closest('#emopick, #emoBtn')) toggleEmoPick(false); });

// yüzün durduğu yer: tahtadaki piyonun başı, yoksa oyuncu listesindeki satırı
function emoAnchor(pid) {
  const s = state && state.phase === 'playing' ? board.tokenScreen(pid) : null;
  if (s) return { x: s.x, y: s.y - 30 };
  // lobide pencerenin içindeki listede, oyunda (piyonu görünmüyorsa) yan paneldeki satırda
  const sel = state && state.phase === 'lobby' && me() ? `#lobbyplayers .lp[data-pid="${CSS.escape(pid)}"]` : `#plist .pl[data-pid="${CSS.escape(pid)}"]`;
  const row = document.querySelector(sel);
  if (row) { const r = row.getBoundingClientRect(); if (r.width) return { x: r.left + Math.min(r.width - 50, 150), y: r.top + 6 }; }
  return { x: innerWidth / 2, y: innerHeight / 2 };
}
const flying = [];
function onEmote(e) {
  const from = pl(e.pid); if (!from) return;
  if (e.pid === clientId) { emoSentAt = Date.now(); startEmoCooldown(); }
  const el = document.createElement('div');
  el.className = 'emopop';
  const toP = e.to ? pl(e.to) : null;
  el.innerHTML = `${emoteSVG(e.e, 84)}<div class="ename"><b style="color:${from.color}">${esc(from.name)}</b>${toP ? ` ➜ <b style="color:${toP.color}">${esc(toP.name)}</b>` : ''}</div>`;
  $('#emolayer').appendChild(el);
  sfx.emote(e.e);
  // en fazla 6 yüz aynı anda; fazlası en eskisini kapatır
  if (flying.length >= 6) flying.shift().el.remove();
  flying.push({ el, from: e.pid, to: toP ? e.to : null, t0: performance.now(), hit: false, dur: toP ? 3400 : 2800 });
  if (flying.length === 1) requestAnimationFrame(emoLoop);
}
const FLY0 = 380, FLY1 = 980; // fırlatma: önce gönderenin başında belirir, sonra hedefe uçar
function emoLoop() {
  const now = performance.now();
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i], k = now - f.t0;
    if (k >= f.dur) { f.el.remove(); flying.splice(i, 1); continue; }
    let p = emoAnchor(f.from), sc = 1, rot = 0;
    if (k < 260) sc = 0.2 + 0.95 * (k / 260) + Math.sin(k / 260 * Math.PI) * 0.25; // zıplayarak belirir
    if (f.to) {
      if (k > FLY0) {
        const q = emoAnchor(f.to), u = Math.min(1, (k - FLY0) / (FLY1 - FLY0)), ease = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
        const lift = Math.sin(u * Math.PI) * Math.min(160, 60 + Math.hypot(q.x - p.x, q.y - p.y) * 0.3);
        p = { x: p.x + (q.x - p.x) * ease, y: p.y + (q.y - p.y) * ease - lift };
        rot = u < 1 ? u * 720 : 0; sc = u < 1 ? 0.7 + 0.3 * Math.abs(Math.cos(u * Math.PI)) : 1;
        if (u >= 1 && !f.hit) { f.hit = true; f.el.classList.add('hit'); csfx('bonk'); }
      }
    }
    p = { x: Math.max(60, Math.min(innerWidth - 60, p.x)), y: Math.max(112, Math.min(innerHeight - 4, p.y)) };
    const fade = f.dur - k < 320 ? (f.dur - k) / 320 : 1;
    f.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%) rotate(${rot}deg) scale(${sc})`;
    f.el.style.opacity = fade;
  }
  if (flying.length) requestAnimationFrame(emoLoop);
}

// ---------------- zar barı ----------------
// tek sıra bar: soldan sağa retro gökkuşağı (renk olasılık anlamı taşımaz, sadece süs)
const bar = $('#bar'), dicebarEl = $('#dicebar');
const BAR_COLORS = ['#d7263d', '#ef5a2a', '#f08a24', '#f2b632', '#c9c53a', '#5dbb4a', '#2e9e5b', '#1f9e9a', '#2b7bd1', '#4b56c9', '#8a3fb8'];
const cols = [];
for (let n = 2; n <= 12; n++) {
  const s = document.createElement('div'); s.className = 'seg'; s.textContent = n;
  s.style.setProperty('--c', BAR_COLORS[n - 2]);
  bar.appendChild(s); cols.push(s);
}
const cursor = document.createElement('div'); cursor.className = 'cursor'; bar.appendChild(cursor);
const setLcd = (n) => { $('#barinfo').textContent = n ? `${L('Hedef', 'Target')} ${n}` : ' '; };
let aiming = false, aimT0 = 0, aimSeg = 5;
function startAim() {
  if (aiming || !canRoll()) return;
  aiming = true; aimT0 = performance.now(); dicebarEl.classList.add('aiming');
  let last = -1;
  const tick = () => {
    if (!aiming) return;
    const sweep = Math.max(0.3, 2.2 - 0.18 * state.settings.barSpeed);
    // kare kare gidip gel: 0..10..1 (20 adım). Uçlarda dönüşte aynı kare iki kez sayılmaz,
    // yoksa imleç 2 ve 12'de iki kat uzun bekler ve bırakması çok kolaylaşır.
    const step = Math.floor((performance.now() - aimT0) / 1000 / sweep * 11) % 20;
    aimSeg = step <= 10 ? step : 20 - step;
    cursor.style.left = `${(aimSeg + 0.5) / 11 * 100}%`;
    if (aimSeg !== last) {
      if (last >= 0) cols[last].classList.remove('on');
      cols[aimSeg].classList.add('on'); last = aimSeg;
      setLcd(aimSeg + 2); sfx.blip(aimSeg + 2);
    }
    requestAnimationFrame(tick);
  };
  tick();
}
function releaseAim() {
  if (!aiming) return;
  aiming = false; dicebarEl.classList.remove('aiming');
  const target = aimSeg + 2;
  $('#barinfo').textContent = L(`Hedef ${target} — zarlar yuvarlanıyor...`, `Target ${target} — the dice are rolling...`);
  send({ type: 'roll', target });
}
function canRoll() { const m = me(); return state && state.phase === 'playing' && m && state.curId === m.id && state.turnPhase === 'roll' && !board.busy; }
const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
window.addEventListener('keydown', (e) => {
  if (typing()) return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) startAim(); }
  const k = e.key.toLowerCase();
  if ('qetf'.includes(k) && k.length === 1) freeCam(); // elle kamera hareketi takibi bitirir
  if (k === 'q') board.rotate(1); if (k === 'e') board.rotate(-1); if (k === 't') board.topView(); if (k === 'f') faceMe(); if (k === 'g') toggleFollow();
});
// buton yeniden çizilse bile bırakma algılansın
window.addEventListener('pointerup', releaseAim);
window.addEventListener('pointercancel', releaseAim);
window.addEventListener('keyup', (e) => { if (e.code === 'Space' && !typing()) { e.preventDefault(); releaseAim(); } });

// ---------------- eylem paneli ----------------
function btn(label, fn, cls = '', disabled = false) {
  const b = document.createElement('button'); b.textContent = label; b.className = cls; b.disabled = disabled;
  if (fn) b.onclick = fn; return b;
}

// Sunucudaki Game.buildCost ile aynı formül: varsayılan her seviyede şehrin sabit bina fiyatı; büyüme ayarı açıksa kirayla artar.
// raw: ekonomi olayı indirimi/zammı olmadan (satış iadesi bundan hesaplanır)
function buildCost(sq, level, raw = false) {
  const g = (state.settings.buildCostGrowth ?? 0) / 100;
  const ratio = sq.rent[level] / sq.rent[1];
  const base = Math.max(sq.house, Math.round(sq.house * (1 + (ratio - 1) * g) / 10) * 10);
  const m = raw ? 1 : (state.econ?.buildMult ?? 1);
  return m === 1 ? base : Math.max(10, Math.round(base * m / 10) * 10);
}

function renderActions() {
  const box = $('#actions'), btns = $('#buttons');
  if (!state || state.phase !== 'playing') { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  btns.innerHTML = '';
  const m = me(), cur = pl(state.curId), myTurn = m && cur && cur.id === m.id, busy = board.busy;
  const S = state.settings;
  let line = '';
  $('#dicebar').classList.toggle('hidden', !(myTurn && state.turnPhase === 'roll'));

  if (!myTurn) {
    line = cur ? `${L('SIRA', 'TURN')}: ${avatarHTML(cur, 26)} <span class="who" style="background:${cur.color}">${esc(cur.name)}</span>` : '';
    if (cur && !cur.online) {
      line += `<br><span style="color:#ff8a8a">${L('Oyuncunun bağlantısı koptu', 'The player has disconnected')}</span>`;
      if (isHost()) btns.append(btn(L('SIRAYI GEÇ', 'SKIP TURN'), () => send({ type: 'skip' })));
    }
    if (!m) line += `<br><span style="color:var(--muted)">${L('İzleyici modundasın', 'You are spectating')}</span>`;
    $('#turnline').innerHTML = line;
    return;
  }

  line = `<span style="color:var(--hi)">${L('SIRA SENDE!', 'YOUR TURN!')}</span>`;
  if (state.turnPhase === 'roll') {
    if (m.inJail) {
      line += `<br><span style="font-family:var(--vt);font-size:20px">${L(`Hapistesin (deneme ${m.jailTurns}/${S.jailMaxTurns}). Çift atarsan çıkarsın; ${S.jailMaxTurns}. denemede kefalet zorunlu.`, `You are in jail (try ${m.jailTurns}/${S.jailMaxTurns}). Roll doubles to get out; bail is required on try ${S.jailMaxTurns}.`)}</span>`;
      btns.append(btn(`${L('KEFALET ÖDE', 'PAY BAIL')} (${money(S.jailFine)})`, () => send({ type: 'payBail' }), '', busy || m.money < S.jailFine));
      if (m.jailCards > 0) btns.append(btn(L('ÇIKIŞ KARTI KULLAN', 'USE GET-OUT CARD'), () => send({ type: 'useCard' }), '', busy));
    } else if (state.doubles > 0) line += ` <span style="font-family:var(--vt);font-size:20px">${L('Çift attın, tekrar at!', 'Doubles, roll again!')}</span>`;
    const rb = btn(busy ? L('BEKLE...', 'WAIT...') : L('ZAR AT (BASILI TUT)', 'ROLL (HOLD)'), null, 'primary big', busy);
    rb.addEventListener('pointerdown', (e) => { e.preventDefault(); startAim(); });
    btns.append(rb);
  } else if (state.turnPhase === 'buy') {
    const sq = state.board[state.pendingBuy];
    line += `<br><span style="font-family:var(--vt);font-size:22px">${L(`${esc(nm(sq))} sahipsiz — kararını karttan ver.`, `${esc(nm(sq))} is unowned — decide on the card.`)}</span>`;
    btns.append(btn(L('KARTI GÖSTER', 'SHOW CARD'), () => openDeed(state.pendingBuy, true), 'primary', busy));
  } else if (state.auction) {
    line += `<br><span style="font-family:var(--vt);font-size:22px">${L('Açık artırma sürüyor...', 'Auction in progress...')}</span>`;
  } else if (state.turnPhase === 'manage') {
    if (m.money < 0) {
      line += `<br><span style="font-family:var(--vt);font-size:22px;color:#ff8a8a">${L(`BORÇTASIN (${money(m.money)})! Tapularını bankaya sat${S.debtAuction ? ' ya da açık artırmaya çıkar' : ''}; bina satmak / ipotek için alttaki tapulara tıkla. Kurtulamazsan iflas et.`, `YOU ARE IN DEBT (${money(m.money)})! Sell deeds to the bank${S.debtAuction ? ' or put them up for auction' : ''}; click your deeds below to sell buildings / mortgage. If you can't recover, go bankrupt.`)}</span>`;
      btns.append(btn(L('BANKAYA SAT', 'SELL TO BANK'), () => openDebt('bank'), 'primary', busy));
      if (S.debtAuction) btns.append(btn(L('AÇIK ARTIRMA', 'AUCTION'), () => openDebt('auction'), '', busy));
      btns.append(btn(L('İFLAS ET', 'GO BANKRUPT'), () => { if (confirm(L('Gerçekten iflas etmek istiyor musun? Tüm paran, tapuların ve binaların bankaya geçer ve oyundan çıkarsın.', 'Do you really want to go bankrupt? All your money, deeds and buildings go to the bank and you leave the game.'))) send({ type: 'bankrupt' }); }, 'danger', busy));
    } else line += `<br><span style="font-family:var(--vt);font-size:20px;color:var(--muted)">${S.buildRemote ? L('Bina yapmak / ipotek için alttaki tapularından birine tıkla.', 'Click one of your deeds below to build / mortgage.') : L('Bulunduğun arsana bina yapabilirsin; ipotek için alttaki tapularına tıkla.', 'You can build on the lot you are standing on; click your deeds below to mortgage.')}</span>`;
    btns.append(btn(L('TURU BİTİR ▶', 'END TURN ▶'), () => send({ type: 'endTurn' }), 'primary', busy || m.money < 0));
  }
  $('#turnline').innerHTML = line;
}

// ---------------- tapu kartı (ortada açılır) ----------------
const bandColor = (sq) => sq.type === 'property' ? state.groups[sq.group].color : ({ station: '#333', utility: '#777', chance: '#f08a24', chest: '#2b4c9b', tax: '#6b4b2b' }[sq.type] || '#d7263d');
let deedAuto = false; // gelinen kare için otomatik açıldıysa sıra bitince kendiliğinden kapanır
function openDeed(i, auto = false) {
  if (selectedTile !== i) sfx.cardOpen(); // kart (tapu) açılma sesi
  selectedTile = i; deedAuto = auto; board.selected = i; renderTileInfo();
}
function closeDeed() { selectedTile = null; deedAuto = false; board.selected = null; renderTileInfo(); }
// oyuncu kendisi kapattığında kartı geri koyma sesi
function userCloseDeed() { if (selectedTile !== null) sfx.cardClose(); closeDeed(); }
$('#deedwrap').onclick = (e) => { if (e.target.id === 'deedwrap') userCloseDeed(); };
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') userCloseDeed(); });

function renderTileInfo() {
  const wrap = $('#deedwrap'), box = $('#deed');
  if (selectedTile === null || !state || state.phase !== 'playing') { wrap.classList.add('hidden'); return; }
  const i = selectedTile, sq = state.board[i], o = state.own[i], S = state.settings;
  const m = me(), myTurn = m && state.curId === m.id;
  const buying = myTurn && state.turnPhase === 'buy' && state.pendingBuy === i;
  // satın aldıktan sonra kart açık kalır (bina yap için); oyuncu kendisi kapatır.
  // sadece sıra başkasına geçince ya da GEÇ deyince kapanır.
  if (deedAuto && (!myTurn || (o.owner !== m.id && !buying))) { closeDeed(); return; }
  const ef = econRent(sq);
  const r = (v) => money(Math.round(v * ef * S.rentMult / 100));
  const owner = pl(o.owner);
  const band = bandColor(sq);
  let body = '';
  if (sq.type === 'property') {
    const names = LANG === 'en' ? ['Lot' + (S.doubleRentSet ? ' <small>set ×2</small>' : ''), '1 House', '2 Houses', '3 Houses', '4 Houses', 'Hotel'] : ['Arsa' + (S.doubleRentSet ? ' <small>grup ×2</small>' : ''), '1 Ev', '2 Ev', '3 Ev', '4 Ev', 'Otel'];
    body += `<table><tr class="hd"><td></td><td>${L('Kira', 'Rent')}</td><td>${L('İnşaat', 'Build')}</td></tr>${sq.rent.map((v, k) => `<tr class="${owner && o.houses === k ? 'cur' : ''}"><td><span class="li">${levelIcons(k)}</span>${names[k]}</td><td>${r(v)}</td><td>${k ? money(buildCost(sq, k)) : '—'}</td></tr>`).join('')}</table>
      ${S.hotelRound > 1 ? `<div class="note">🏨 ${L(`Otel ${S.hotelRound}. turdan itibaren`, `Hotel from round ${S.hotelRound}`)}</div>` : ''}`;
  } else if (sq.type === 'station') {
    body += `<table>${[1, 2, 3, 4].map((n) => `<tr><td><span class="li">${trainIcons(n)}</span>${n} ${L('istasyon', n > 1 ? 'stations' : 'station')}</td><td>${r(25 * 2 ** (n - 1))}</td></tr>`).join('')}</table>`;
  } else if (sq.type === 'utility') {
    body += L(`<div>1 idare: zarın 4 katı<br>2 idare: zarın 10 katı<br>(kira çarpanı %${S.rentMult})</div>`, `<div>1 utility: 4 × dice<br>2 utilities: 10 × dice<br>(rent multiplier ${S.rentMult}%)</div>`);
  } else {
    body += `<div>${(LANG === 'en' ? { go: `Collect ${money(Math.round(S.goSalary * (state.econ?.salaryMult ?? 1)))} salary as you pass.`, jail: `Jail: at most ${S.jailMaxTurns} turns; bail ${money(S.jailFine)}.`, parking: S.freeParkingPot ? `Pot: ${money(state.pot)}` : 'Rest area.', gotojail: 'Straight to jail!', chance: 'Draw a Chance card.', chest: 'Draw a Treasure card.', tax: `Pay ${money(Math.round(sq.amount * (state.econ?.taxMult ?? 1)))} tax.` } : { go: `Geçerken ${money(Math.round(S.goSalary * (state.econ?.salaryMult ?? 1)))} maaş al.`, jail: `Hapis: en fazla ${S.jailMaxTurns} tur; kefalet ${money(S.jailFine)}.`, parking: S.freeParkingPot ? `Kasa: ${money(state.pot)}` : 'Dinlenme alanı.', gotojail: 'Doğrudan hapse!', chance: 'Bir Talih kartı çek.', chest: 'Bir Hazine kartı çek.', tax: `${money(Math.round(sq.amount * (state.econ?.taxMult ?? 1)))} vergi öde.` })[sq.type]}</div>`;
  }
  const E = state.econ;
  if (E && (ef !== 1 || (sq.type === 'property' && (E.buildMult ?? 1) !== 1) || (sq.type === 'tax' && (E.taxMult ?? 1) !== 1) || (sq.type === 'go' && (E.salaryMult ?? 1) !== 1))) {
    body += `<div class="econnote">📰 ${esc(tx(E.h))} — ${L('bu karede geçerli', 'applies here')}</div>`;
  }
  if (sq.price) {
    const mv = Math.floor(sq.price / 2);
    body += `<div class="chips"><span>${L('İpotek', 'Mortgage')} <b>${money(mv)}</b></span><span>${L('Kaldırma', 'Lift')} <b>${money(Math.ceil(mv * (1 + S.mortgageInterest / 100)))}</b></span></div>`;
    body += `<div class="owner">${L('Sahibi', 'Owner')}: ${owner ? `${avatarHTML(owner, 24)}<b style="color:${owner.color};text-shadow:1px 1px 0 #000">${esc(owner.name)}</b>${o.mortgaged ? ` · <b>${L('İPOTEKLİ', 'MORTGAGED')}</b>` : ''}` : L('Banka (satılık)', 'Bank (for sale)')}</div>`;
  }
  const mine = m && owner && owner.id === m.id && myTurn && !state.auction;
  const art = sq.price ? deedArt(i, band) : null;
  box.classList.toggle('hasart', !!art);
  box.style.setProperty('--band', band);
  box.innerHTML = `<button class="x" title="${L('Kapat (Esc)', 'Close (Esc)')}">X</button><div class="band" style="background:${band}"><small>${sq.price ? L('TAPU SENEDİ', 'TITLE DEED') : L('KARE', 'SPACE')}</small><b>${esc(U(nm(sq)))}</b></div>${art ? `<div class="art">${art}<div class="price"><small>${L('FİYAT', 'PRICE')}</small>${money(sq.price)}</div>${owner ? `<div class="ownrib" style="background:${owner.color}">${owner.id === clientId ? L('SENİN', 'YOURS') : esc(owner.name)}</div>` : `<div class="ownrib bank">${L('SATILIK', 'FOR SALE')}</div>`}${o.mortgaged ? `<div class="mstamp">${L('İPOTEKLİ', 'MORTGAGED')}</div>` : ''}</div>` : ''}<div class="body">${body}<div class="btns"></div></div>`;
  box.querySelector('.x').onclick = userCloseDeed;
  const b = box.querySelector('.btns');
  if (buying) {
    b.append(btn(`${L('SATIN AL', 'BUY')} ${money(sq.price)}`, () => send({ type: 'buy' }), 'primary big', board.busy || m.money < sq.price));
    b.append(btn(L('GEÇ', 'PASS'), () => send({ type: 'pass' }), 'big', board.busy));
    if (m.money < sq.price) b.insertAdjacentHTML('afterend', `<div class="hint">${L('Bu mülk için paran yetmiyor.', 'You cannot afford this property.')}</div>`);
  } else if (mine && state.turnPhase !== 'buy') {
    const act = (type) => () => send({ type, sq: i });
    if (sq.type === 'property') {
      const here = S.buildRemote || m.pos === i; // varsayılan: sadece üzerinde durduğun arsaya ev
      const hotelLock = o.houses === 4 && state.round < S.hotelRound;
      const next = o.houses < 5 ? buildCost(sq, o.houses + 1) : 0;
      b.append(btn(o.houses >= 5 ? L('BİNA YAP', 'BUILD') : L(`${o.houses === 4 ? 'OTEL' : 'EV'} YAP ${money(next)}`, `BUILD ${o.houses === 4 ? 'HOTEL' : 'HOUSE'} ${money(next)}`), act('build'), 'primary', o.houses >= 5 || o.mortgaged || !here || hotelLock || m.money < next));
      if (!here) b.insertAdjacentHTML('afterend', `<div class="hint">${L('Ev sadece üzerinde durduğun arsaya dikilebilir.', 'You can only build on the lot you are standing on.')}</div>`);
      else if (hotelLock) b.insertAdjacentHTML('afterend', `<div class="hint">${L(`Otel ${S.hotelRound}. turdan itibaren dikilebilir (şu an ${state.round}. tur).`, `Hotels can be built from round ${S.hotelRound} (now round ${state.round}).`)}</div>`);
      b.append(btn(o.houses ? `${L('BİNA SAT', 'SELL BUILDING')} +${money(Math.floor(buildCost(sq, o.houses, true) / 2))}` : L('BİNA SAT', 'SELL BUILDING'), act('sell'), '', o.houses < 1));
    }
    if (!o.mortgaged) b.append(btn(L('İPOTEK ET', 'MORTGAGE'), act('mortgage'), '', o.houses > 0));
    else b.append(btn(L('İPOTEĞİ KALDIR', 'LIFT MORTGAGE'), act('unmortgage')));
    if (m.money < 0) b.append(btn(`${L('BANKAYA SAT', 'SELL TO BANK')} +${money(bankSellValue(i))}`, () => { send({ type: 'bankSell', sq: i }); closeDeed(); }, 'primary'));
    if (m.money < 0 && S.debtAuction) {
      const min = auctionFloor(i);
      b.append(btn(L(`AÇIK ARTIRMAYA ÇIKAR (taban ${money(min)})`, `PUT UP FOR AUCTION (floor ${money(min)})`), () => { send({ type: 'auction', sq: i }); closeDeed(); }, 'danger', o.houses > 0));
    }
  }
  wrap.classList.remove('hidden');
}

// ---------------- alttaki tapu dizisi (sadece kendi kartların) ----------------
function renderTray() {
  const tray = $('#tray'), m = me();
  const mine = m && state.phase === 'playing' ? state.own.map((o, i) => ({ o, i })).filter(({ o }) => o.owner === m.id) : [];
  $('#stage').classList.toggle('hastray', mine.length > 0);
  if (!mine.length) { tray.classList.add('hidden'); return; }
  const key = mine.map(({ o, i }) => `${i}:${o.houses}:${o.mortgaged}`).join('|');
  tray.classList.remove('hidden');
  if (tray.dataset.key === key) return;
  tray.dataset.key = key;
  // yelpaze: ortadan kenarlara doğru döner ve aşağı iner; kart çoksa daha çok üst üste biner
  const n = mine.length, mid = (n - 1) / 2;
  const step = Math.min(5, 36 / Math.max(1, n));
  // ekrana sığacak kadar üst üste bindir (en az 22px her kartın görünür kalsın)
  const avail = Math.min(900, $('#stage').clientWidth * 0.62);
  const ov = Math.round(Math.max(-52, Math.min(-12, (avail - n * 74) / Math.max(1, n - 1))));
  tray.innerHTML = mine.map(({ o, i }, k) => {
    const sq = state.board[i], d = k - mid;
    // bina / ipotek durumu kartın altında açık yazıyla
    const tag = o.mortgaged ? `<div class="mt mort">${L('İPOTEKLİ', 'MORTGAGED')}</div>` : o.houses === 5 ? `<div class="mt hotel">${L('OTEL', 'HOTEL')}</div>` : o.houses > 0 ? `<div class="mt">${o.houses} ${L('EV', o.houses > 1 ? 'HOUSES' : 'HOUSE')}</div>` : '';
    return `<div class="mini ${o.mortgaged ? 'mort' : ''}" data-i="${i}" title="${esc(nm(sq))}" style="--r:${(d * step).toFixed(1)}deg;--y:${(d * d * step * 0.35).toFixed(1)}px;--ov:${ov}px;z-index:${k + 1}"><div class="mb" style="background:${bandColor(sq)}">${deedArt(i, bandColor(sq), { still: true }) || ''}</div><div class="mn">${esc(nm(sq))}</div>${tag}</div>`;
  }).join('');
  tray.querySelectorAll('.mini').forEach((c) => c.onclick = () => openDeed(Number(c.dataset.i)));
}

// ---------------- kodes animasyonu ----------------
function showJail(e) {
  return new Promise((res) => {
    const el = $('#jailpop'), p = pl(e.pid);
    if (!p) return res();
    el.innerHTML = `<div class="siren"><i></i><i></i><i></i><i></i></div>
      <div class="cell">${avatarHTML(p, 84)}<div class="bars">${'<i></i>'.repeat(6)}</div><div class="lock"></div></div>
      <div class="t">${L('KODES!', 'BUSTED!')}</div>
      <div class="sub">${L(`${esc(p.name)} ${e.pid === clientId ? '(sen)' : ''} doğruca hapse!`, `${esc(p.name)} ${e.pid === clientId ? '(you)' : ''} straight to jail!`)}</div>`;
    el.className = '';
    sfx.siren();
    const t1 = setTimeout(() => { sfx.slam(); el.classList.add('shake'); }, 1000);
    let done = false;
    const close = () => { if (done) return; done = true; clearTimeout(t1); el.classList.add('hidden'); res(); };
    el.onclick = close; setTimeout(close, 2900);
  });
}

// ---------------- kira kartı ----------------
function showRent(e) {
  return new Promise((res) => {
    const el = $('#rentpop'), sq = state.board[e.sq], payer = pl(e.pid), owner = pl(e.owner);
    const lvl = sq.type === 'property' ? ((LANG === 'en' ? ['EMPTY LOT', '1 HOUSE', '2 HOUSES', '3 HOUSES', '4 HOUSES', 'HOTEL'] : ['BOŞ ARSA', '1 EV', '2 EV', '3 EV', '4 EV', 'OTEL'])[e.houses] || '') : sq.type === 'station' ? L('İSTASYON', 'STATION') : L('İDARE', 'UTILITY');
    // kimin gözünden bakıyoruz: ödeyen, alan ya da izleyen
    const role = clientId === e.pid ? 'payer' : clientId === e.owner ? 'owner' : 'watch';
    const title = role === 'payer' ? L('KİRA ÖDÜYORSUN', 'YOU PAY RENT') : role === 'owner' ? L('KİRA GELDİ!', 'RENT COLLECTED!') : L('KİRA ÖDENİYOR', 'RENT PAID');
    const hasBal = Number.isFinite(e.payerMoney) && Number.isFinite(e.ownerMoney);
    const money = (v) => `${v < 0 ? '-' : ''}₺${Math.abs(Math.round(v))}`;
    const side = (p, cls, start) => `<div class="side ${cls}"><span class="av">${p ? avatarHTML(p, 52) : ''}</span>
      <b>${esc(p?.name || '')}</b>${hasBal ? `<span class="wal">${money(start)}</span>` : ''}</div>`;
    el.className = 'r-' + role;
    el.innerHTML = `<div class="band" style="background:${bandColor(sq)}">${esc(U(nm(sq)))} · <span class="lv">${lvl}</span></div>
      <div class="rtitle">${title}</div>
      <div class="lane">${side(payer, 'from', hasBal ? e.payerMoney + e.amt : 0)}<div class="track"></div>${side(owner, 'to', hasBal ? e.ownerMoney - e.amt : 0)}</div>
      <div class="amt">${role === 'owner' ? '+' : '-'}₺<span class="n">0</span></div>`;
    el.classList.remove('hidden');
    const fx = $('#payfx'); fx.className = 'on ' + role; fx.innerHTML = '';

    const timers = [], T = (ms, fn) => timers.push(setTimeout(fn, ms));
    const fromAv = el.querySelector('.from .av'), toAv = el.querySelector('.to .av');
    const wals = el.querySelectorAll('.wal'), nEl = el.querySelector('.amt .n');
    const N = Math.min(12, 4 + Math.floor(e.amt / 60));
    const bump = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
    const center = (node) => { const r = node.getBoundingClientRect(), er = el.getBoundingClientRect(); return [r.left + r.width / 2 - er.left, r.top + r.height / 2 - er.top]; };
    // jetonlar ödeyenden alana yay çizerek uçar
    for (let i = 0; i < N; i++) {
      T(380 + i * (1300 / N), () => {
        const [x0, y0] = center(fromAv), [x1, y1] = center(toAv);
        const c = document.createElement('i'); c.className = 'coin'; c.textContent = '₺'; el.appendChild(c);
        const lift = 50 + Math.random() * 30;
        c.animate([
          { transform: `translate(${x0}px,${y0}px) scale(.6)` },
          { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - lift}px) scale(1.35) rotate(180deg)` },
          { transform: `translate(${x1}px,${y1}px) scale(.7) rotate(360deg)` }
        ], { duration: 520, easing: 'ease-in-out', fill: 'forwards' });
        bump(fromAv, 'out');
        if (role === 'payer') sfx.coinOut(i);
        T(520, () => {
          c.remove(); bump(toAv, 'in');
          if (role !== 'payer') sfx.coinIn(role === 'owner' ? i : Math.min(i, 3));
          const k = (i + 1) / N;
          nEl.textContent = Math.round(e.amt * k);
          if (hasBal) { wals[0].textContent = money(e.payerMoney + e.amt * (1 - k)); wals[1].textContent = money(e.ownerMoney - e.amt * (1 - k)); }
        });
      });
    }
    // final: alan için ka-çing + jeton yağmuru, veren için vah vah + kartın sönmesi
    T(380 + 1300 + 560, () => {
      el.classList.add('final');
      if (role === 'owner') {
        sfx.kaching();
        for (let j = 0; j < 28; j++) {
          const c = document.createElement('i'); c.className = 'rain'; c.textContent = '₺';
          c.style.left = `${Math.random() * 100}%`; c.style.animationDelay = `${Math.random() * 0.5}s`; c.style.animationDuration = `${0.9 + Math.random() * 0.6}s`;
          fx.appendChild(c);
        }
      } else if (role === 'payer') sfx.lose();
      else sfx.coin();
    });

    let done = false;
    const close = () => {
      if (done) return; done = true; timers.forEach(clearTimeout);
      el.classList.add('hidden'); el.querySelectorAll('.coin').forEach((c) => c.remove());
      fx.className = ''; fx.innerHTML = '';
      board.floatText(e.pid, `-₺${e.amt}`, 'minus');
      board.floatText(e.owner, `+₺${e.amt}`, 'plus');
      res();
    };
    el.onclick = close; T(3200, close);
  });
}

// ---------------- açık artırma paneli ----------------
function renderAuction() {
  const el = $('#auction'), a = state && state.auction;
  if (!a || state.phase !== 'playing') { el.classList.add('hidden'); el.dataset.key = ''; return; }
  const sq = state.board[a.sq], seller = pl(a.seller), lead = pl(a.bidder), m = me();
  const left = Math.max(0, (a.endsAt - (Date.now() + clockOffset)) / 1000);
  const total = state.settings.auctionTime;
  const key = `${a.sq}|${a.bid}|${a.bidder}|${m ? m.money : ''}`;
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    const canBid = m && !m.bankrupt && m.id !== a.seller;
    // teklif yoksa en az taban fiyat; varsa en az +10
    const offers = a.bidder ? [10, 50, 100].map((inc) => ({ lbl: `+${inc}`, amt: a.bid + inc })) : [0, 50, 100].map((inc) => ({ lbl: inc ? `${L('TABAN', 'FLOOR')}+${inc}` : L('TABAN', 'FLOOR'), amt: a.min + inc }));
    el.innerHTML = `<div class="t">🔨 ${L('AÇIK ARTIRMA', 'AUCTION')}</div>
      <div><span class="prop" style="background:${bandColor(sq)}">${esc(U(nm(sq)))}</span></div>
      <div style="font-size:18px;margin-top:6px;color:var(--muted)">${L('Satıcı', 'Seller')}: ${esc(seller?.name || '')} · ${L('Liste fiyatı', 'List price')} ${money(sq.price)}${state.own[a.sq].mortgaged ? ` · ${L('İPOTEKLİ', 'MORTGAGED')}` : ''}</div>
      <div style="font-size:18px;color:#ffd166">${L(`Taban fiyat ${money(a.min)} — alıcı çıkmazsa banka bu fiyata alır`, `Floor price ${money(a.min)} — if nobody bids, the bank buys at this price`)}</div>
      <div class="bid">${a.bidder ? money(a.bid) : L('TEKLİF YOK', 'NO BIDS')}</div>
      <div class="lead">${lead ? `${avatarHTML(lead, 26)} ${L(`${esc(lead.name)} önde`, `${esc(lead.name)} leads`)}` : `<span style="color:var(--muted)">${L(`İlk teklif en az ${money(a.min)}`, `First bid at least ${money(a.min)}`)}</span>`}</div>
      <div class="tbar"><i></i></div><div class="btns"></div>`;
    const b = el.querySelector('.btns');
    if (canBid) offers.forEach((f, k) => b.append(btn(`${f.lbl} (${money(f.amt)})`, () => send({ type: 'bid', amount: f.amt }), k === 0 ? 'primary' : '', f.amt > m.money || a.bidder === m.id)));
    else b.innerHTML = `<div style="color:var(--muted);font-size:18px">${m && m.id === a.seller ? L('Teklifler bekleniyor...', 'Waiting for bids...') : L('İzliyorsun', 'Watching')}</div>`;
  }
  el.querySelector('.tbar i').style.width = Math.min(100, left / total * 100) + '%';
  el.classList.remove('hidden');
}
setInterval(() => { if (state) renderAuction(); }, 200);

// ---------- oyun sonu ekranı: kazanan, kürsü, tur tur servet grafiği, ödüller ----------
let goKey = null;
function renderGameOver() {
  const ov = $('#gameover');
  if (state.phase !== 'over') { ov.classList.add('hidden'); goKey = null; return; }
  const h = state.hist, key = h ? h.endedAt : 'x';
  if (goKey === key) { renderGoFoot(); return; } // her durum güncellemesinde baştan çizilmesin (animasyon ve konfeti bir kez)
  goKey = key;
  const w = pl(state.winner) || (h && h.players.find((p) => p.id === state.winner));
  const hp = (id) => pl(id) || (h && h.players.find((p) => p.id === id));
  const host = '<div id="goFoot"></div>'; // alt kısım (geri sayım, hazır olanlar, düğmeler) renderGoFoot ile canlı güncellenir
  if (!h) { // özet yoksa (eski sunucu) sade ekran
    $('#gameoverbox').innerHTML = `<h1>${L('OYUN BİTTİ', 'GAME OVER')}</h1><div class="go-name" style="color:${w ? w.color : '#fff'}">${w ? esc(w.name) : '—'}</div><div class="go-foot">${host}</div>`;
  } else {
    const last = h.worth[h.worth.length - 1], mins = Math.max(1, Math.round((h.endedAt - h.startedAt) / 60000));
    const rounds = last ? last.r : state.round;
    // kürsü: kazanan, sonra elenme sırasına göre (geç elenen önde)
    const order = h.players.map((p) => p.id).sort((a, b) => {
      const pa = a === state.winner ? 1 : (h.stats[a] && h.stats[a].out ? h.stats[a].out.place : 99);
      const pb = b === state.winner ? 1 : (h.stats[b] && h.stats[b].out ? h.stats[b].out.place : 99);
      return pa - pb;
    });
    const podium = order.map((id, k) => {
      const p = hp(id), st = h.stats[id] || {};
      const sub = id === state.winner ? money(last ? last.w[id] || 0 : 0) : st.out ? L(`${st.out.r}. turda iflas`, `bankrupt in round ${st.out.r}`) : L('oyundan ayrıldı', 'left the game');
      return `<div class="go-place p${k + 1}" style="--c:${p ? p.color : '#888'};--d:${0.6 + k * 0.15}s">${p ? avatarHTML(p, k ? 34 : 46) : ''}<b>${k + 1}.</b><span class="nm">${esc(p ? p.name : '?')}</span><small>${sub}</small></div>`;
    }).join('');
    $('#gameoverbox').innerHTML = `<div class="go-grid"><div class="go-left">
      <div class="go-head">
        <div class="go-crown">${L('OYUN BİTTİ', 'GAME OVER')}</div>
        <div class="go-win">${w ? avatarHTML(w, 64) : ''}<div><div class="go-name" style="color:${w ? w.color : '#fff'}">${esc(w ? w.name : '—')}</div>
          <div class="go-sub">${L("RETROPOLI'NİN YENİ SAHİBİ", 'THE NEW OWNER OF RETROPOLI')}</div>
          <div class="go-meta">${L(`${rounds} tur · ${mins} dk`, `${rounds} rounds · ${mins} min`)}</div></div></div>
      </div>
      <div class="go-podium">${podium}</div>
      <div class="go-awards">${awards(h, hp)}</div>
      <div class="go-foot">${host}</div>
      </div><div class="go-right">
      <div class="go-chartbox"><div class="go-t" id="goTitle"></div>
        <div id="goChart"></div>
        <div class="go-legend"><button type="button" class="go-pl all" data-id="*">${L('HEPSİ', 'ALL')}</button>${order.map((id) => { const p = hp(id); return `<button type="button" class="go-pl" data-id="${esc(id)}" style="--c:${p ? p.color : '#888'}" title="${L('Tıkla: sadece bu oyuncuyu göster', 'Click: show only this player')}"><i></i>${esc(p ? p.name : '?')}</button>`; }).join('')}
          ${h.econ.length ? `<span class="lg-band dark"><i></i>${L('kriz', 'crisis')}</span><span class="lg-band neon"><i></i>${L('patlama', 'boom')}</span>` : ''}</div>
        <div class="go-metrics">${GO_METRICS.map((m) => `<button type="button" data-m="${m.k}" title="${L(m.tr, m.en)}"><span>${m.ic}</span>${L(m.tr, m.en)}</button>`).join('')}</div>
      </div></div></div>`;
    // alttaki düğmeler hangi değerin çizileceğini, oyuncu düğmeleri kimlerin çizgisinin görüneceğini seçer
    const box = $('#gameoverbox'), all = order.slice();
    let metric = 'w', shown = new Set(all), first = true;
    const draw = () => {
      const m = GO_METRICS.find((x) => x.k === metric);
      $('#goTitle').textContent = L(m.title, m.titleEn);
      $('#goChart').innerHTML = worthChart(h, hp, metric, shown, first);
      first = false;
      chartHover(h, hp, metric);
      box.querySelectorAll('.go-metrics button').forEach((b) => b.classList.toggle('sel', b.dataset.m === metric));
      box.querySelectorAll('.go-pl').forEach((b) => b.classList.toggle('off', b.dataset.id === '*' ? shown.size !== all.length : !shown.has(b.dataset.id)));
    };
    box.querySelectorAll('.go-metrics button').forEach((b) => b.onclick = () => { metric = b.dataset.m; first = true; draw(); sfx.blip(4); });
    box.querySelectorAll('.go-pl').forEach((b) => b.onclick = () => {
      const id = b.dataset.id;
      // herkes görünürken bir oyuncuya tıklamak sadece onu gösterir; sonra tıklananlar eklenip çıkarılır
      if (id === '*') shown = new Set(all);
      else if (shown.size === all.length) shown = new Set([id]);
      else if (shown.has(id)) { shown.delete(id); if (!shown.size) shown = new Set(all); }
      else shown.add(id);
      draw(); sfx.blip(6);
    });
    draw();
    confetti(w ? w.color : '#ffe14d');
    sfx.victory();
  }
  renderGoFoot();
  ov.classList.remove('hidden');
}

// oyun sonu alt kısmı: herkes LOBİYE DÖN diyene ya da süre dolana kadar geri sayım; sonra temiz bir lobi
function renderGoFoot() {
  const el = document.getElementById('goFoot');
  if (!el || !state || state.phase !== 'over') return;
  const secs = state.lobbyAt ? Math.max(0, Math.ceil((state.lobbyAt - (Date.now() + clockOffset)) / 1000)) : 0;
  const votes = new Set(state.lobbyVotes || []);
  const humans = state.players.filter((p) => !p.bot && p.online);
  const m = me(), voted = m && votes.has(m.id);
  const key = `${secs}|${[...votes].join()}|${humans.map((p) => p.id).join()}|${!!m}`;
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const btn = !m ? '' : voted ? `<button type="button" class="big" disabled>${L('HAZIRSIN ✓', 'YOU ARE READY ✓')}</button>`
    : `<button type="button" id="toLobby" class="big">${L('LOBİYE DÖN ▶', 'BACK TO LOBBY ▶')}</button>`;
  const left = humans.filter((p) => !votes.has(p.id)).length;
  el.innerHTML = `<div class="go-ready">${humans.map((p) => `<span class="gr${votes.has(p.id) ? ' ok' : ''}" title="${esc(p.name)}${votes.has(p.id) ? L(' · hazır', ' · ready') : L(' · bekleniyor', ' · waiting')}">${avatarHTML(p, 30)}<i>${votes.has(p.id) ? '✓' : '…'}</i></span>`).join('')}</div>
    <div class="go-count">${L(`Yeni oyun için <b>${secs} sn</b> sonra lobiye dönülecek`, `Returning to the lobby for a new game in <b>${secs}s</b>`)}${votes.size && left ? L(` · ${left} kişi bekleniyor`, ` · waiting for ${left}`) : ''}<small>${L('Tahta, para ve tapular sıfırlanır; herkes LOBİYE DÖN derse hemen geçilir.', 'The board, cash and deeds are reset; if everyone presses BACK TO LOBBY it happens right away.')}</small></div>
    <div class="go-btns">${btn}<button type="button" id="goLeave">${L('◀ ODADAN ÇIK', '◀ LEAVE ROOM')}</button></div>`;
  const tl = $('#toLobby'); if (tl) tl.onclick = () => { send({ type: 'toLobby' }); sfx.blip(6); };
  $('#goLeave').onclick = leaveRoom;
}
setInterval(renderGoFoot, 500);

// grafikte seçilebilen değerler (w toplam servet, c nakit, d tapu sayısı, b bina sayısı)
const GO_METRICS = [
  { k: 'w', ic: '💎', tr: 'Toplam', en: 'Total', title: 'TOPLAM SERVET (₺)', titleEn: 'NET WORTH (₺)' },
  { k: 'c', ic: '💰', tr: 'Nakit', en: 'Cash', title: 'NAKİT (₺)', titleEn: 'CASH (₺)' },
  { k: 'd', ic: '📜', tr: 'Tapular', en: 'Deeds', title: 'TAPU SAYISI', titleEn: 'NUMBER OF DEEDS', count: true },
  { k: 'b', ic: '🏠', tr: 'Binalar', en: 'Buildings', title: 'BİNA SAYISI (OTEL = 5)', titleEn: 'BUILDINGS (HOTEL = 5)', count: true },
];

// tur tur çizgiler; ekonomi olayları renkli bant, önemli anlar nokta olarak.
// shown: çizgisi görünecek oyuncular (eksen onlara göre ölçeklenir), anim: çizgiler çizilerek açılsın mı
function worthChart(h, hp, metric = 'w', shown = null, anim = true) {
  const isCount = !!(GO_METRICS.find((m) => m.k === metric) || {}).count;
  const vis = (id) => !shown || shown.has(id);
  const rows = h.worth.map((row) => ({ r: row.r, w: row[metric] || row.w })); // eski kayıtlarda yalnızca toplam vardır
  if (!rows.length) return '';
  const W = 900, H = 400, pl0 = 58, pr = 16, pt = 14, pb = 28;
  const r0 = rows[0].r, r1 = rows[rows.length - 1].r, span = Math.max(1, r1 - r0);
  const top = Math.max(isCount ? 4 : 500, ...rows.flatMap((row) => Object.entries(row.w).filter(([id]) => vis(id)).map(([, v]) => v)));
  let max;
  if (isCount) max = Math.ceil(top / 4) * 4; // sayılarda eksen hep tam sayı
  else { const step = Math.pow(10, Math.floor(Math.log10(top))); max = Math.ceil(top / step * 2) / 2 * step; }
  const X = (r) => pl0 + (r - r0) / span * (W - pl0 - pr), Y = (v) => pt + (1 - v / max) * (H - pt - pb);
  let s = '';
  // ekonomi olayı bantları
  for (const e of h.econ) {
    const mood = MOOD_OF[e.key] || 'other', a = X(Math.max(r0, e.r0)), b = X(Math.min(r1, Math.max(e.r1, e.r0 + 0.4)));
    s += `<rect class="band ${mood}" x="${a.toFixed(1)}" y="${pt}" width="${Math.max(3, b - a).toFixed(1)}" height="${H - pt - pb}"><title>${esc(L(e.h.tr, e.h.en))}</title></rect>`;
  }
  // yatay kılavuz çizgileri ve eksen yazıları
  for (let k = 0; k <= 4; k++) {
    const v = max * k / 4, y = Y(v).toFixed(1);
    s += `<line class="gl" x1="${pl0}" x2="${W - pr}" y1="${y}" y2="${y}"/><text class="ax" x="${pl0 - 6}" y="${(+y + 3).toFixed(1)}" text-anchor="end">${v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'k' : v}</text>`;
  }
  const ticks = [...new Set([r0, Math.round((r0 + r1) / 2), r1])];
  for (const r of ticks) s += `<text class="ax" x="${X(r).toFixed(1)}" y="${H - 6}" text-anchor="middle">${r}</text>`;
  s += `<text class="ax" x="${W - pr}" y="${H - 6}" text-anchor="end" dx="-22">${L('tur', 'rnd')}</text>`;
  // oyuncu çizgileri: iflastan sonra çizgi sıfırda biter
  h.players.forEach((p0, k) => {
    if (!vis(p0.id)) return;
    const p = hp(p0.id), pts = [], out = h.stats[p0.id] && h.stats[p0.id].out;
    for (const row of rows) {
      if (!(p0.id in row.w)) continue;
      pts.push(`${X(row.r).toFixed(1)},${Y(row.w[p0.id]).toFixed(1)}`);
      if (out && row.r >= out.r) break; // nakit/bina sıfır olabilir; çizgi yalnızca iflas turunda biter
    }
    if (pts.length > 1) s += `<polyline class="ln" pathLength="1" style="--c:${p ? p.color : '#888'};animation-delay:${(0.9 + k * 0.25).toFixed(2)}s" points="${pts.join(' ')}"/>`;
  });
  // önemli anlar
  const icon = { hotel: '★', trade: '⇄', bankrupt: '✖' };
  for (const m of h.marks) {
    if (!vis(m.pid)) continue;
    const row = rows.reduce((best, r) => (Math.abs(r.r - m.r) < Math.abs(best.r - m.r) ? r : best), rows[0]);
    const v = m.kind === 'bankrupt' ? 0 : (row.w[m.pid] || 0), p = hp(m.pid);
    s += `<g class="mk ${m.kind}" style="--c:${p ? p.color : '#888'}"><circle cx="${X(m.r).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="6"/><text x="${X(m.r).toFixed(1)}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="middle">${icon[m.kind] || '•'}</text><title>${esc(L(m.label.tr, m.label.en))} · ${L(`${m.r}. tur`, `round ${m.r}`)}</title></g>`;
  }
  goGeo = { rows, X, Y, W, H, pt, pb, pl0, pr, r0, r1, vis, isCount };
  s += `<g class="hov" visibility="hidden"><line class="hl" y1="${pt}" y2="${H - pb}"/><g class="hd"></g></g>`;
  return `<svg class="go-chart${anim ? '' : ' still'}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L('Oyuncuların tur tur serveti', 'Each player’s net worth by round')}">${s}</svg><div class="go-tip hidden"></div>`;
}

// grafiğin üzerinde gezinince: en yakın turda dikey çizgi, oyuncu noktaları ve o turun değerleri
let goGeo = null;
function chartHover(h, hp, metric) {
  const wrap = $('#goChart'), svg = wrap.querySelector('svg'), g = goGeo;
  if (!svg || !g) return;
  const hov = svg.querySelector('.hov'), hl = hov.querySelector('.hl'), hd = hov.querySelector('.hd'), tip = wrap.querySelector('.go-tip');
  const fmt = (v) => (g.isCount ? String(v) : money(v));
  let lastR = null;
  const hide = () => { hov.setAttribute('visibility', 'hidden'); tip.classList.add('hidden'); lastR = null; };
  svg.onmouseleave = hide;
  svg.onmousemove = (ev) => {
    const rc = svg.getBoundingClientRect(), sx = (ev.clientX - rc.left) / rc.width * g.W;
    if (sx < g.pl0 - 10 || sx > g.W - g.pr + 10) return hide();
    const row = g.rows.reduce((b, r) => (Math.abs(g.X(r.r) - sx) < Math.abs(g.X(b.r) - sx) ? r : b), g.rows[0]);
    const x = g.X(row.r);
    if (lastR !== row.r) {
      lastR = row.r;
      // o turda hâlâ oyunda olan ve görünür oyuncular, değere göre sıralı
      const list = h.players.filter((p) => g.vis(p.id) && p.id in row.w && !(h.stats[p.id] && h.stats[p.id].out && h.stats[p.id].out.r < row.r))
        .map((p) => ({ p: hp(p.id) || p, v: row.w[p.id] || 0, out: h.stats[p.id] && h.stats[p.id].out && h.stats[p.id].out.r === row.r }))
        .sort((a, b) => b.v - a.v);
      hl.setAttribute('x1', x.toFixed(1)); hl.setAttribute('x2', x.toFixed(1));
      hd.innerHTML = list.map((o) => `<circle cx="${x.toFixed(1)}" cy="${g.Y(o.out ? 0 : o.v).toFixed(1)}" r="5.5" style="--c:${o.p.color}"/>`).join('');
      const ev0 = h.econ.find((e) => row.r >= e.r0 && row.r <= Math.max(e.r1, e.r0));
      const icon = { hotel: '★', trade: '⇄', bankrupt: '✖' };
      const marks = h.marks.filter((m) => m.r === row.r && g.vis(m.pid));
      tip.innerHTML = `<div class="tt">${L(`${row.r}. TUR`, `ROUND ${row.r}`)}${ev0 ? `<span class="ev ${MOOD_OF[ev0.key] || 'other'}">${esc(L(ev0.h.tr, ev0.h.en))}</span>` : ''}</div>`
        + list.map((o) => `<div class="tr" style="--c:${o.p.color}"><i></i><span>${esc(o.p.name)}</span><b>${o.out ? L('İFLAS', 'BANKRUPT') : fmt(o.v)}</b></div>`).join('')
        + marks.map((m) => `<div class="tm">${icon[m.kind] || '•'} ${esc(L(m.label.tr, m.label.en))}</div>`).join('');
      hov.setAttribute('visibility', 'visible');
      tip.classList.remove('hidden');
    }
    // kutu imlecin sağında, sağ kenara yaklaşınca solunda
    const px = x / g.W * rc.width, left = px > rc.width * 0.62 ? px - tip.offsetWidth - 14 : px + 14;
    const py = Math.min(Math.max(4, ev.clientY - rc.top - tip.offsetHeight / 2), rc.height - tip.offsetHeight - 4);
    tip.style.left = `${left}px`; tip.style.top = `${py}px`;
  };
}

// eğlenceli unvanlar: her biri en yüksek sayaca sahip oyuncuya (sıfırsa verilmez)
function awards(h, hp) {
  const best = (k) => {
    let id = null, v = 0;
    for (const [pid, st] of Object.entries(h.stats)) if (st[k] > v) { v = st[k]; id = pid; }
    return id ? { id, v, st: h.stats[id] } : null;
  };
  const sqName = (i) => (i === null || i === undefined || !state.board[i] ? '' : L(state.board[i].name, state.board[i].en || state.board[i].name));
  const list = [
    ['builds', '🏗', L('EMLAK KRALI', 'PROPERTY TYCOON'), (b) => L(`${b.v} bina dikti`, `built ${b.v} buildings`)],
    ['maxRent', '💸', L('EN PAHALI KİRA', 'PRICIEST RENT'), (b) => `${money(b.v)} · ${esc(sqName(b.st.maxRentSq))}`],
    ['rentGot', '🤑', L('KİRA CANAVARI', 'RENT MONSTER'), (b) => L(`${money(b.v)} kira topladı`, `collected ${money(b.v)} in rent`)],
    ['rentPaid', '🥲', L('CÖMERT KİRACI', 'GENEROUS TENANT'), (b) => L(`${money(b.v)} kira ödedi`, `paid ${money(b.v)} in rent`)],
    ['jail', '🚔', L('HAPİS MÜDAVİMİ', 'JAIL REGULAR'), (b) => L(`${b.v} kez içeri girdi`, `went to jail ${b.v} times`)],
    ['doubles', '🎲', L('ŞANSLI ZAR', 'LUCKY DICE'), (b) => L(`${b.v} kez çift attı`, `rolled ${b.v} doubles`)],
    ['trades', '🤝', L('TAKAS USTASI', 'DEAL MAKER'), (b) => L(`${b.v} takas yaptı`, `made ${b.v} trades`)],
  ];
  return list.map(([k, ic, title, txt], n) => {
    const b = best(k); if (!b) return '';
    const p = hp(b.id);
    return `<div class="go-award" style="--c:${p ? p.color : '#888'};--d:${(1.6 + n * 0.12).toFixed(2)}s"><span class="ic">${ic}</span><div><b>${title}</b><span class="who">${esc(p ? p.name : '?')}</span><small>${txt(b)}</small></div></div>`;
  }).join('');
}

// kazananın rengiyle karışık piksel konfeti (birkaç saniye sonra temizlenir)
function confetti(main) {
  const box = $('#gameover'), cols = [main, '#ffe14d', '#ff4fd8', '#44e0ff', '#5dff8a', '#fff'];
  const layer = document.createElement('div'); layer.className = 'confetti';
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('i');
    c.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % cols.length]};animation-delay:${(Math.random() * 1.8).toFixed(2)}s;animation-duration:${(2.6 + Math.random() * 2).toFixed(2)}s;--x:${(Math.random() * 160 - 80).toFixed(0)}px;--r:${(Math.random() * 720 - 360).toFixed(0)}deg`;
    layer.appendChild(c);
  }
  box.appendChild(layer);
  setTimeout(() => layer.remove(), 7000);
}

// ---------------- kart, bildirim, kamera ----------------
// küçük piksel ikonlar (her karakter bir piksel; '.' boş)
function pixelSVG(rows, pal, size) {
  const h = rows.length, w = rows[0].length;
  let r = '';
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (pal[c]) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[c]}"/>`; }));
  return `<svg viewBox="0 0 ${w} ${h}" width="${size * w / h}" height="${size}" shape-rendering="crispEdges">${r}</svg>`;
}
const K = '#2a1e17';
const ICON_ROWS = {
  chance: [['..kkkk..', '.kyyyyk.', 'kyykkyyk', 'kyk..kyk', '....kyyk', '...kyyk.', '..kyyk..', '..kyk...', '..kkk...', '........', '..kyk...', '..kkk...'], { y: '#ffe14d' }],
  chest: [['..kkkkkkkk..', '.kbbbbbbbbk.', 'kbbbbbbbbbbk', 'kggggggggggk', 'kbbbbkkbbbbk', 'kkkkkyykkkkk', 'kbbbbkkbbbbk', 'kbbbbbbbbbbk', 'kggggggggggk', 'kkkkkkkkkkkk'], { b: '#9a5a2a', g: '#f2c14e', y: '#fff3b0' }],
  bag: [['...kkkkkk...', '....kggk....', '.....kk.....', '....kggk....', '...kggggk...', '..kggyyggk..', '.kggygggggk.', '.kgggyyyggk.', '.kgggggyggk.', '.kggyyyyggk.', '..kggggggk..', '...kkkkkk...'], { g: '#c99a4a', y: '#ffe14d' }],
  bill: [['..kkkkkkkk..', '..kwwwwwwk..', '..kwrrrrwk..', '..kwwwwwwk..', '..kwkkkkwk..', '..kwwwwwwk..', '..kwkkkwwk..', '..kwwwwwwk..', '..kwkkkkwk..', '..kwwwwwwk..', '..kwkwkwkk..', '..k.k.k.k...'], { w: '#ffffff', r: '#d7263d' }],
  car: [['...kkkkkk...', '..kbbkbbbk..', '.kkkkkkkkkk.', 'krrrrrrrrrrk', 'krrrrrrrrryk', 'kkkkkkkkkkkk', '..kwk..kwk..', '...k....k...'], { b: '#9fd3ff', r: '#d7263d', y: '#ffe14d', w: '#bbbbbb' }],
  train: [['..kk........', '..kk..kkkkk.', '.kkkk.kbbbk.', '.kggkkkbbbk.', 'kggggggggggk', 'kggggggggggk', 'kkkkkkkkkkkk', '.kwk.kwk.kwk', '..k...k...k.'], { g: '#2e9e5b', b: '#9fd3ff', w: '#bbbbbb' }],
  bulb: [['...kkkk...', '..kyyyyk..', '.kyywwyyk.', '.kyywyyyk.', '.kyyyyyyk.', '.kyyyyyyk.', '..kyyyyk..', '...kyyk...', '...kkkk...', '...kggk...', '...kkkk...', '....kk....'], { y: '#ffe14d', w: '#ffffff', g: '#888888' }],
  back: [['....k.......', '...kk.......', '..kyk.......', '.kyykkkkkkk.', 'kyyyyyyyyyk.', '.kyykkkkkkk.', '..kyk.......', '...kk.......', '....k.......'], { y: '#ffe14d' }],
  bars: [['kkkkkkkkkk', 'kgdgdgdgdk', 'kgdgdgdgdk', 'kgdgdgdgdk', 'kggggggggk', 'kgdgdgdgdk', 'kgdgdgdgdk', 'kgdgdgdgdk', 'kgdgdgdgdk', 'kkkkkkkkkk'], { g: '#bbbbbb', d: '#2a2433' }],
  key: [['.kkk........', 'kyyyk.......', 'ky.ykkkkkkkk', 'ky.yyyyyyyyk', 'kyyykkkkykyk', '.kkk....k.k.'], { y: '#f2c14e' }],
  hammer: [['kkkkkkkkk', 'kgggggggk', 'kgggggggk', 'kkkkkkkkk', '...kbk...', '...kbk...', '...kbk...', '...kbk...', '...kbk...', '...kkk...'], { g: '#9a9aa8', b: '#9a5a2a' }],
};
const icon = (name, size) => { const [rows, pal] = ICON_ROWS[name]; return pixelSVG(rows, { k: K, ...pal }, size); };

// kart türünü bul (sunucu gönderiyorsa onu kullan, yoksa metinden tahmin et) ve görselini seç
function cardInfo(e) {
  let { t, a, to, n, kind, h, hotel } = e;
  const tx = e.text; // tür tahmini Türkçe metinden yapılır
  if (!t) {
    let m;
    if (/HAPSE GİR/.test(tx)) t = 'jail';
    else if (/ÇIKIŞ kartı/.test(tx)) t = 'jailcard';
    else if ((m = tx.match(/ev başına (\d+), otel başına (\d+)/))) { t = 'repairs'; h = +m[1]; hotel = +m[2]; }
    else if ((m = tx.match(/(\d+) kare geri/))) { t = 'back'; n = +m[1]; }
    else if (/en yakın istasyon/i.test(tx)) { t = 'nearest'; kind = 'station'; }
    else if (/en yakın idare/i.test(tx)) { t = 'nearest'; kind = 'utility'; }
    else if ((m = tx.match(/her oyuncu(ya|dan) (\d+)/i))) { t = 'each'; a = m[1] === 'ya' ? -m[2] : +m[2]; }
    else if ((m = tx.match(/(\d+)\s*(ödül|al|öde|ceza)/))) { t = 'money'; a = /öde|ceza/.test(m[2]) ? -m[1] : +m[1]; }
    else t = 'goto';
  }
  const others = state ? state.players.filter((q) => !q.bankrupt && q.id !== e.pid).length : 1;
  const dest = to !== undefined && state ? (to === 0 ? L('BAŞLA', 'GO') : nm(state.board[to])) : L('İLERLE', 'ADVANCE');
  switch (t) {
    case 'money': return a >= 0 ? { ico: 'bag', title: L('ŞANSLI GÜN!', 'LUCKY DAY!'), stamp: `+₺${a}`, sc: 'good' } : { ico: 'bill', title: L('FATURA!', 'BILL!'), stamp: `-₺${-a}`, sc: 'bad' };
    case 'each': return a >= 0 ? { ico: 'bag', title: L('HERKESTEN!', 'FROM EVERYONE!'), stamp: `+₺${a} × ${others}`, sc: 'good' } : { ico: 'bill', title: L('HERKESE!', 'TO EVERYONE!'), stamp: `-₺${-a} × ${others}`, sc: 'bad' };
    case 'goto': return { ico: 'car', title: L('YOLCULUK', 'ROAD TRIP'), stamp: `→ ${U(dest)}`, sc: 'go' };
    case 'nearest': return kind === 'utility' ? { ico: 'bulb', title: L('İDAREYE!', 'TO THE UTILITY!'), stamp: L('→ EN YAKIN İDARE', '→ NEAREST UTILITY'), sc: 'go' } : { ico: 'train', title: L('TRENE YETİŞ!', 'CATCH THE TRAIN!'), stamp: L('→ EN YAKIN GAR', '→ NEAREST STATION'), sc: 'go' };
    case 'back': return { ico: 'back', title: L('GERİ VİTES', 'REVERSE GEAR'), stamp: `← ${n} ${L('KARE', 'SPACES')}`, sc: 'go' };
    case 'jail': return { ico: 'bars', title: L('YAKALANDIN!', 'CAUGHT!'), stamp: L('HAPSE!', 'JAIL!'), sc: 'bad' };
    case 'jailcard': return { ico: 'key', title: L('KURTARICI', 'LIFESAVER'), stamp: L('SAKLA!', 'KEEP IT!'), sc: 'good' };
    case 'repairs': return { ico: 'hammer', title: L('TAMİRAT', 'REPAIRS'), stamp: L(`₺${h}/EV · ₺${hotel}/OTEL`, `₺${h}/HOUSE · ₺${hotel}/HOTEL`), sc: 'bad' };
  }
  return { ico: e.deck, title: e.deck === 'chance' ? L('TALİH', 'CHANCE') : L('HAZİNE', 'TREASURE'), stamp: '', sc: 'go' };
}

function showCard(e) {
  return new Promise((res) => {
    const el = $('#cardpop'), p = pl(e.pid), chance = e.deck === 'chance';
    const name = chance ? L('TALİH', 'CHANCE') : L('HAZİNE', 'TREASURE'), info = cardInfo(e);
    const no = e.no || ([...e.text].reduce((s, c) => s + c.charCodeAt(0), 0) % 15) + 1;
    const sparks = [[12, 18], [80, 14], [22, 70], [86, 62], [50, 10]].map(([x, y], k) => `<i style="left:${x}%;top:${y}%;animation-delay:${k * 0.17}s">✦</i>`).join('');
    el.className = e.deck;
    el.innerHTML = `<div class="flip">
        <div class="face back"><div class="frame"><div class="ico">${icon(e.deck, 70)}</div><div class="nm">${name}</div><div class="bk">RETROPOLI</div></div></div>
        <div class="face front"><div class="frame">
          <div class="rib">${name}</div><div class="no">№${String(no).padStart(2, '0')}</div>
          <div class="scene"><div class="rays"></div>${sparks}<div class="ico">${icon(info.ico, 64)}</div></div>
          <div class="title">${info.title}</div>
          <div class="txt">${esc(LANG === 'en' && e.en ? e.en : e.text)}</div>
          ${info.stamp ? `<div class="stamp ${info.sc}">${esc(info.stamp)}</div>` : ''}
          <div class="who">${p ? avatarHTML(p, 22) + esc(p.name) : ''}<span>${L('tıkla', 'click')}</span></div>
        </div></div>
      </div>`;
    let done = false;
    const close = () => { if (done) return; done = true; el.classList.add('hidden'); res(); };
    el.onclick = close; setTimeout(close, 3200);
  });
}

function toast(msg) {
  const d = document.createElement('div'); d.textContent = tx(msg);
  $('#toast').appendChild(d); setTimeout(() => d.remove(), 3200);
}

function faceMe() {
  const p = me() || pl(state?.curId);
  if (p) board.faceSide(board.sideOf(p.pos));
}
// Kamera modları (tercih tarayıcıda saklanır):
//   'me'   = kendi piyonunu takip et
//   'turn' = sırası gelen oyuncuyu takip et (oyunu izle)
//   'off'  = serbest kamera; ayrıca seçilmez: kamerayı elle oynatınca kendiliğinden buna döner
let camMode = (() => { const v = localStorage.getItem('rp_follow'); return v === '1' || v === 'me' ? 'me' : v === 'turn' ? 'turn' : 'off'; })();
const camTarget = () => {
  if (!state || state.phase !== 'playing') return null;
  if (camMode === 'me') return me() && !me().bankrupt ? me().id : null;
  if (camMode === 'turn') return state.curId;
  return null;
};
function applyFollow() {
  const t = camTarget();
  if (board.follow !== t) board.setFollow(t);
  const btn = $('#followBtn');
  btn.classList.toggle('on', camMode !== 'off');
  btn.dataset.mode = camMode;
  $('#camLabel').textContent = camMode === 'me' ? L('BEN', 'ME') : camMode === 'turn' ? L('SIRA', 'TURN') : '';
  btn.title = camMode === 'me' ? L('Kamera: piyonunu takip ediyor (G) · tıkla: sıradaki oyuncuyu takip et', 'Camera: following your token (G) · click: follow the current player')
    : camMode === 'turn' ? L('Kamera: sırası gelen oyuncuyu takip ediyor (G) · tıkla: serbest kamera', 'Camera: following the current player (G) · click: free camera')
    : L('Kamera: serbest (G) · tıkla: piyonunu takip et · kamerayı elle oynatınca takip biter', 'Camera: free (G) · click: follow your token · moving the camera by hand ends follow');
}
function setCamMode(mode) {
  camMode = mode;
  localStorage.setItem('rp_follow', mode);
  applyFollow();
}
// kamera tuşu sırayla döner: serbest → benim piyonum → sıradaki oyuncu → serbest (izleyicide "benim piyonum" atlanır)
function toggleFollow() {
  const order = me() ? ['off', 'me', 'turn'] : ['off', 'turn'];
  setCamMode(order[(order.indexOf(camMode) + 1) % order.length]);
}
// oyuncu kamerayı eliyle oynatınca (sürükleme ya da Q/E/T/F) takip sessizce biter, serbest kameraya geçilir
function freeCam() { if (camMode !== 'off') { camMode = 'off'; localStorage.setItem('rp_follow', 'off'); board.setFollow(null); board.recenter = false; applyFollow(); } }
board.onFollowEnd = freeCam;
applyFollow(); // tuşun görünümü ilk açılışta da doğru olsun
// Piksel yoğunluğu: ayarlardaki 0–100 kaydırıcı (kişisel, tarayıcıda saklanır; varsayılan %100)
let pxPct = (() => { const v = Number(localStorage.getItem('rp_px')); return localStorage.getItem('rp_px') !== null && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 100; })();
function applyPx() {
  board.setPixelScale(Math.max(0.08, pxPct / 100)); // 0 = en iri pikseller (tamamen boş ekran olmasın diye alt sınır)
  $('#pxRange').value = pxPct; $('#pxVal').textContent = `%${pxPct}`;
}
$('#fxToggle').checked = fxOn;
$('#fxToggle').onchange = (e) => { fxOn = e.target.checked; localStorage.setItem('rp_fx', fxOn ? '1' : '0'); amb.setEnabled(fxOn); };
$('#introToggle').checked = introOn;
$('#introToggle').onchange = (e) => { introOn = e.target.checked; localStorage.setItem('rp_intro', introOn ? '1' : '0'); };
$('#pxRange').addEventListener('input', (e) => { pxPct = Number(e.target.value); localStorage.setItem('rp_px', String(pxPct)); applyPx(); });
applyPx();
document.querySelectorAll('#camctl button').forEach((b) => b.onclick = () => {
  const c = b.dataset.cam;
  if (c === 'left') board.rotate(1); else if (c === 'right') board.rotate(-1);
  else if (c === 'top') board.topView(); else if (c === 'me') faceMe();
  else if (c === 'follow') toggleFollow();
  else if (c === 'set') openSettings();
  else if (c === 'snd') { const m = sfx.toggle(); b.textContent = m ? L('SESSİZ', 'MUTED') : L('SES', 'SOUND'); toast(m ? L('Ses kapatıldı', 'Sound off') : L('Ses açıldı', 'Sound on')); }});

$('#sndBtn').textContent = sfx.muted ? L('SESSİZ', 'MUTED') : L('SES', 'SOUND');
// hata ayıklama için konsoldan erişim
window.__dbg = { get state() { return state; }, renderAuction, showRent, openDeed, renderTray, showJail, showCard, showEcon, renderEconBadge, openTrade, renderGameOver };
renderLobby(); // oda dışındayken giriş adımları
connect();
