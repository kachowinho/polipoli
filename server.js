// RETROPOLI sunucusu: statik dosyalar + WebSocket + oda sistemi (her odanın kendi oyunu var)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');
const { Game } = require('./game');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.join(__dirname, 'public');
const THREE_DIR = path.join(__dirname, 'node_modules', 'three');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  let base = ROOT;
  if (url.startsWith('/vendor/three/')) { base = THREE_DIR; url = url.slice('/vendor/three'.length); }
  if (url === '/') url = '/index.html';
  const file = path.normalize(path.join(base, url));
  if (!file.startsWith(base)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Bulunamadı'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });
const conns = new Map(); // ws -> { id, room } (room: oda kodu ya da null = oda listesinde)
const rooms = new Map(); // kod -> Room
const L = (tr, en) => ({ tr, en });

function send(ws, obj) { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); }

// ---------- odalar ----------
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // karışan harfler (I, O, 0, 1) yok
function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
}

class Room {
  constructor(name, password) {
    this.code = newCode();
    this.name = name;
    this.password = password || ''; // boşsa herkese açık; istemcilere hiç gönderilmez
    this.createdAt = Date.now();
    this.sockets = new Set();
    this.emptySince = null;
    this.botTimer = null;
    this.game = new Game((type, payload) => this.broadcast({ type: 'event', event: type, ...payload }));
  }
  broadcast(obj) { const s = JSON.stringify(obj); for (const ws of this.sockets) if (ws.readyState === 1) ws.send(s); }
  push() {
    const state = this.game.view();
    state.room = { code: this.code, name: this.name, locked: !!this.password };
    this.broadcast({ type: 'state', state });
    this.scheduleBot();
    pushRooms();
  }
  // sıra bilgisayar oyuncusundaysa, istemcideki animasyonlar bitince bir hamle yaptır
  scheduleBot() {
    const game = this.game;
    if (this.botTimer) return;
    const cur = game.cur;
    if (game.phase !== 'playing' || !cur || !cur.bot) { game.animMs = 0; return; }
    const delay = 900 + game.animMs;
    game.animMs = 0;
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      if (!rooms.has(this.code)) return;
      try { game.botStep(); } catch (e) { console.error('Bot hatası:', e); }
      this.push();
    }, delay);
  }
  summary() {
    const g = this.game, host = g.find(g.hostId) || g.players.find((p) => !p.bot);
    return {
      code: this.code, name: this.name, phase: g.phase, round: g.round, locked: !!this.password,
      max: g.settings.maxPlayers, host: host ? host.name : '',
      players: g.players.map((p) => ({ name: p.name, color: p.color, avatar: p.avatar, bot: !!p.bot, online: !!p.online, out: !!p.bankrupt })),
      watchers: [...this.sockets].filter((ws) => { const c = conns.get(ws); return c && !g.find(c.id); }).length,
    };
  }
}

function roomList() {
  // lobide hiç insan kalmamış oda (kapanmayı bekliyor) listede görünmez
  return [...rooms.values()].filter((r) => r.game.phase !== 'lobby' || r.game.players.some((p) => !p.bot))
    .sort((a, b) => a.createdAt - b.createdAt).map((r) => r.summary());
}
// oda listesindeki herkese güncel listeyi gönder (değişmediyse gönderme)
let lastRooms = '';
function pushRooms(force) {
  const s = JSON.stringify({ type: 'rooms', rooms: roomList() });
  if (s === lastRooms && !force) return;
  lastRooms = s;
  for (const [ws, c] of conns) if (!c.room && ws.readyState === 1) ws.send(s);
}

const cleanName = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);

// oyuncuyu odaya al; oyun başladıysa izleyici olarak bağlanır
function enterRoom(ws, room, m) {
  const c = conns.get(ws);
  if (c.room && c.room !== room.code) leaveRoom(ws, true);
  const g = room.game;
  // şifreli oda: zaten masada olan (yeniden bağlanan) oyuncu hariç şifre sorulur; art arda yanlış denemeler yavaşlatılır
  if (room.password && !g.find(c.id)) {
    const now = Date.now();
    c.fails = (c.fails || []).filter((t) => now - t < 60e3);
    if (c.fails.length >= 5) return send(ws, { type: 'error', msg: L('Çok fazla yanlış deneme; bir dakika bekle.', 'Too many wrong tries; wait a minute.'), room: true, pass: room.code });
    if (String(m.password || '') !== room.password) {
      if (m.password) c.fails.push(now);
      return send(ws, { type: 'error', msg: m.password ? L('Şifre yanlış.', 'Wrong password.') : L('Bu oda şifreli.', 'This room is locked.'), room: true, pass: room.code });
    }
  }
  let err = g.join(c.id, m.name, m.color, m.avatar, m.token, m.settings);
  let watching = false;
  if (err && g.phase !== 'lobby' && !g.find(c.id)) { err = null; watching = true; } // başlamış oyunu izle
  if (err) return send(ws, { type: 'error', msg: err, room: true });
  c.room = room.code;
  room.sockets.add(ws);
  room.emptySince = null;
  send(ws, { type: 'joined', id: c.id, room: room.code, watching });
  room.push();
}

function leaveRoom(ws, silent) {
  const c = conns.get(ws);
  if (!c || !c.room) return;
  const room = rooms.get(c.room);
  c.room = null;
  if (!room) return;
  room.sockets.delete(ws);
  // aynı oyuncunun bu odada başka açık bağlantısı yoksa çık / çevrimdışı say
  const still = [...room.sockets].some((o) => conns.get(o) && conns.get(o).id === c.id);
  if (!still) room.game.leave(c.id);
  room.push();
  if (!silent) send(ws, { type: 'rooms', rooms: roomList() });
}

// süre, açık artırma, takas zamanlayıcıları ve boş odaların temizliği
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    const game = room.game;
    try { if (game.timeoutStep()) room.push(); } catch (e) { console.error('Süre hatası:', e); }
    try { if (game.auctionTick()) room.push(); } catch (e) { console.error('Açık artırma hatası:', e); }
    try { if (game.phase === 'playing' && game.trades.length && game.tradeTick()) room.push(); } catch (e) { console.error('Takas hatası:', e); }
    try { if (game.lobbyTick()) room.push(); } catch (e) { console.error('Lobiye dönüş hatası:', e); }
    // kimse bağlı değilse: lobide 20 sn, oyun bittiyse 1 dk, oyun sürüyorsa 10 dk sonra (geri dönebilsinler) oda kapanır
    if (room.sockets.size) { room.emptySince = null; continue; }
    room.emptySince = room.emptySince || now;
    const ttl = game.phase === 'lobby' ? 20e3 : game.phase === 'over' ? 60e3 : 600e3;
    if (now - room.emptySince > ttl) { clearTimeout(room.botTimer); rooms.delete(room.code); pushRooms(); }
  }
}, 250);

wss.on('connection', (ws) => {
  conns.set(ws, { id: null, room: null });
  send(ws, { type: 'rooms', rooms: roomList() });
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.type !== 'string') return;
    const c = conns.get(ws);
    if (m.id && !c.id) c.id = String(m.id).slice(0, 64);
    if (m.type === 'hello' || m.type === 'rooms') return send(ws, { type: 'rooms', rooms: roomList() });
    if (m.type === 'createRoom') {
      if (!c.id) return;
      if (rooms.size >= 50) return send(ws, { type: 'error', msg: L('Çok fazla oda var, birini seç.', 'Too many rooms; pick one.'), room: true });
      const pname = cleanName(m.name, 16) || 'Oyuncu';
      const room = new Room(cleanName(m.roomName, 24) || `${pname} · ${L('MASA', 'TABLE').tr}`, String(m.password || '').trim().slice(0, 16));
      rooms.set(room.code, room);
      return enterRoom(ws, room, m);
    }
    if (m.type === 'join') {
      if (!c.id) return;
      let room = m.room ? rooms.get(String(m.room).toUpperCase()) : null;
      if (m.room && !room) { send(ws, { type: 'error', msg: L('Oda bulunamadı; kapanmış olabilir.', 'Room not found; it may have closed.'), room: true, gone: true }); return send(ws, { type: 'rooms', rooms: roomList() }); }
      // eski istemci / test betikleri oda belirtmezse: lobideki ilk odaya, yoksa yeni bir odaya
      if (!room) { room = [...rooms.values()].find((r) => r.game.phase === 'lobby' && !r.password); if (!room) { room = new Room('RETROPOLI'); rooms.set(room.code, room); } }
      return enterRoom(ws, room, m);
    }
    if (m.type === 'leaveRoom') return leaveRoom(ws);
    const room = c.room && rooms.get(c.room);
    const id = c.id;
    if (!room || !id) return send(ws, { type: 'error', msg: L('Önce bir odaya katılmalısın.', 'You need to join a room first.') });
    const game = room.game;
    if (m.type === 'chat') { game.addChat(id, m.text); return room.push(); }
    if (m.type === 'typing') return game.typing(id);
    if (m.type === 'emote') { if (game.addEmote(id, String(m.e || ''), m.to ? String(m.to) : null)) room.push(); return; }
    // test senaryoları sadece RP_DEV=1 ile başlatılan sunucuda (normal oyunda kapalı)
    if (m.type === 'dev') {
      if (process.env.RP_DEV !== '1') return;
      const err = game.devScenario(id, m.kind);
      if (err) send(ws, { type: 'error', msg: err });
      return room.push();
    }
    const err = game.action(id, m);
    if (err) send(ws, { type: 'error', msg: err });
    room.push();
  });
  ws.on('close', () => {
    leaveRoom(ws, true);
    conns.delete(ws);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  ██ RETROPOLI sunucusu çalışıyor ██\n');
  console.log(`  Bu bilgisayarda:  http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  Yerel ağda:       http://${a.address}:${PORT}`);
  }
  console.log('\n  Uzaktaki arkadaşlar için README.md dosyasına bakın.\n');
});
