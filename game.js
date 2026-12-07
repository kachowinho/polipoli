// RETROPOLI — sunucu tarafı oyun mantığı (tek yetkili kaynak)
'use strict';
const { GROUPS, BOARD, CHANCE, CHEST, SETTINGS_DEF, defaultSettings, sanitizeSettings } = require('./board');
const { makeNews } = require('./news');
const { makeEvent } = require('./econ');
// iki dilli mesaj: istemci oyuncunun diline göre seçer
const L = (tr, en) => ({ tr, en });
const SN = (sq) => ({ tr: sq.name, en: sq.en || sq.name });

const COLORS = ['#ff5555', '#55aaff', '#55dd66', '#ffd44d', '#c080ff', '#ff9a3c', '#44e0d0', '#ff7ac8'];
const r6 = () => 1 + Math.floor(Math.random() * 6);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const AVATAR_COUNT = 12; // public/avatars.js ile aynı olmalı
const TOKEN_COUNT = 16; // public/board3d.js TOKEN_NAMES ile aynı olmalı
const EMOTES = ['lol', 'angry', 'cry', 'cool', 'tongue', 'sleep', 'clown', 'money', 'shock', 'love']; // public/emotes.js ile aynı olmalı
const LOBBY_RETURN_MS = 60e3; // oyun bitince lobiye kendiliğinden dönmeden önce sonuç ekranına bakma süresi
const BUYABLE =(sq) => sq.type === 'property' || sq.type === 'station' || sq.type === 'utility';

class Game {
  constructor(emit) {
    // emit(type, payload) -> tüm istemcilere olay; animMs: istemcideki animasyonların süresi (botlar bekler)
    this.animMs = 0;
    this.emit = (type, payload) => {
      if (type === 'dice') this.animMs += 1400;
      else if (type === 'move') this.animMs += (payload.mode === 'jump' || payload.steps === 0) ? 750 + (payload.jail ? 3000 : 0) : Math.abs(payload.steps) * 270 + 300;
      else if (type === 'card') this.animMs += 2700;
      else if (type === 'rent') this.animMs += 3300;
      else if (type === 'econ') this.animMs += 3000;
      emit(type, payload);
    };
    this.settings = defaultSettings();
    this.resetToLobby();
    this.players = [];
    this.chat = [];
  }

  // oyun bitti → temiz lobi: bağlantısı kopanlar masadan kalkar, tahta / para / tapular / kartlar sıfırlanır
  backToLobby() {
    this.players = this.players.filter((o) => o.online);
    this.resetToLobby();
    this.sysChat(L('Yeni oyun için lobiye dönüldü: tahta sıfırlandı.', 'Back to the lobby for a new game: the board has been reset.'));
  }
  // süre dolduysa kendiliğinden lobiye dön (sunucu zamanlayıcısı çağırır)
  lobbyTick() {
    if (this.phase !== 'over' || !this.lobbyAt) return false;
    // oy vermeyen son kişi oyundan ayrıldıysa da beklemeye gerek yok
    const humans = this.players.filter((o) => o.online && !o.bot);
    const allVoted = this.lobbyVotes.length && humans.every((o) => this.lobbyVotes.includes(o.id));
    if (Date.now() < this.lobbyAt && !allVoted) return false;
    this.backToLobby();
    return true;
  }

  resetToLobby() {
    this.lobbyAt = null; this.lobbyVotes = [];
    this.phase = 'lobby';
    this.board = BOARD.map((s) => ({ ...s }));
    this.own = BOARD.map(() => ({ owner: null, houses: 0, mortgaged: false }));
    this.turn = 0; this.turnPhase = 'roll'; this.doubles = 0; this.extraRoll = false;
    this.lastDice = null; this.pot = 0; this.round = 1; this.news = []; this.newsId = 0;
    this.winner = null; this.pendingBuy = null; this.deadline = null; this.auction = null; this.hist = null;
    this.chanceDeck = []; this.chestDeck = [];
    this.econ = null; this.lastEconKey = null; this.nextEcon = 0; this.trades = []; this.tradeId = 0;
    if (this.players) for (const p of this.players) Object.assign(p, this.freshStats());
  }

  freshStats() {
    return { money: this.settings.startMoney, pos: 0, inJail: false, jailTurns: 0, jailCards: 0, bankrupt: false, debtTo: null };
  }

  // ---------- oyuncu yönetimi ----------
  get host() {
    const h = this.find(this.hostId);
    if (h && h.online) return h;
    const n = this.players.find((p) => p.online && !p.bot) || null;
    this.hostId = n ? n.id : null; // kurucu koptuysa sıradaki bağlı oyuncu devralır
    return n;
  }
  find(id) { return this.players.find((p) => p.id === id); }
  get cur() { return this.players[this.turn]; }

  join(id, name, color, avatar, token, settings) {
    const err = this.joinPlayer(id, name, color, avatar, token);
    // masaya ilk oturan kurucu olur: katılmadan önce hazırladığı (ya da tarayıcısında hatırlanan) ayarlar uygulanır
    if (!err && settings && typeof settings === 'object' && this.phase === 'lobby' && this.hostId === id) this.applySettings(settings);
    return err;
  }

  applySettings(input) {
    this.settings = sanitizeSettings(input, this.settings);
    for (const pl of this.players) pl.money = this.settings.startMoney;
  }

  joinPlayer(id, name, color, avatar, token) {
    name = String(name || '').trim().slice(0, 16) || 'Oyuncu';
    const ex = this.find(id);
    if (ex) { ex.online = true; if (this.phase === 'lobby') { ex.name = name; this.setColor(ex, color); this.setAvatar(ex, avatar); this.setToken(ex, token); } else this.sysChat(L(`${ex.name} yeniden bağlandı.`, `${ex.name} reconnected.`)); return null; }
    if (this.phase !== 'lobby') return L('Oyun başladı; yeni oyuncu katılamaz.', "The game has started; new players cannot join.");
    if (this.players.length >= this.settings.maxPlayers) return L('Oda dolu.', "The room is full.");
    if (this.players.some((p) => p.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))) name += ' ' + (this.players.length + 1);
    const p = { id, name, color: null, online: true, ...this.freshStats() };
    this.players.push(p);
    if (!this.hostId || !this.find(this.hostId)) this.hostId = id;
    this.setColor(p, color);
    this.setAvatar(p, avatar);
    this.setToken(p, token);
    return null;
  }

  setAvatar(p, a) {
    a = a == null || a === '' ? NaN : Math.round(Number(a));
    if (Number.isInteger(a) && a >= 0 && a < AVATAR_COUNT) p.avatar = a;
    else if (p.avatar === undefined) p.avatar = Math.floor(Math.random() * AVATAR_COUNT);
  }

  // piyon modeli; seçilmediyse masada kullanılmayan bir model verilir
  // her piyon masada tek oyuncuya ait: başkasının piyonu seçilemez (seçilirse hata döner, eldeki piyon kalır)
  setToken(p, t) {
    t = t == null || t === '' ? NaN : Math.round(Number(t)); // Number(null) 0 olur, onu "seçim yok" say
    const used = new Set(this.players.filter((o) => o !== p).map((o) => o.token));
    let err = null;
    if (Number.isInteger(t) && t >= 0 && t < TOKEN_COUNT) {
      if (!used.has(t)) { p.token = t; return null; }
      err = L('Bu piyonu başka bir oyuncu seçti.', 'Another player already has this token.');
    }
    if (p.token !== undefined && !used.has(p.token)) return err;
    const free = [...Array(TOKEN_COUNT).keys()].filter((k) => !used.has(k));
    p.token = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * TOKEN_COUNT);
    return err;
  }

  addBot() {
    if (this.players.length >= this.settings.maxPlayers) return L('Oda dolu.', "The room is full.");
    const names = ['Robo Rıza', 'Teneke Tarık', 'Çip Çiğdem', 'Disket Deniz', 'Piksel Pelin', 'Bit Bora', 'Kaset Kaan', 'Modem Melis'];
    const used = new Set(this.players.map((p) => p.name));
    const name = names.find((n) => !used.has(n)) || 'Bot ' + (this.players.length + 1);
    const p = { id: 'bot-' + Math.random().toString(36).slice(2, 10), name, color: null, online: true, bot: true, ...this.freshStats() };
    this.players.push(p);
    this.setColor(p, null);
    this.setAvatar(p, null);
    this.setToken(p, null);
    return null;
  }

  // ---------- bilgisayar oyuncusu: her çağrıda tek bir hamle yapar ----------
  botStep() {
    const p = this.cur;
    if (this.phase !== 'playing' || !p || !p.bot || p.bankrupt || this.auction) return;
    this.autoStep(p, true);
  }

  // süresi dolan oyuncu adına güvenli otomatik hamle (satın almaz, bina yapmaz)
  timeoutStep() {
    const p = this.cur;
    if (this.phase !== 'playing' || !p || p.bankrupt || !this.deadline || Date.now() < this.deadline) return false;
    this.sysChat(L(`⏱ ${p.name} süresini doldurdu, otomatik hamle yapıldı.`, `⏱ ${p.name} ran out of time; an automatic move was made.`));
    this.autoStep(p, false);
    if (this.deadline && this.deadline <= Date.now()) this.setDeadline(0);
    return true;
  }

  setDeadline(extraMs) {
    const p = this.cur, t = this.settings.turnTime;
    this.deadline = (this.phase === 'playing' && p && !p.bot && t > 0) ? Date.now() + extraMs + t * 1000 : null;
  }

  autoStep(p, smart) {
    const act = (m) => this.action(p.id, m);
    if (this.turnPhase === 'roll') {
      if (p.inJail && smart) {
        if (p.jailCards > 0) return act({ type: 'useCard' });
        if (p.money >= this.settings.jailFine + 350) return act({ type: 'payBail' });
      }
      return act({ type: 'roll', target: 5 + Math.floor(Math.random() * 5) });
    }
    if (this.turnPhase === 'buy') {
      const sq = this.board[this.pendingBuy];
      return act({ type: smart && p.money - sq.price >= 120 ? 'buy' : 'pass' });
    }
    if (this.turnPhase === 'manage') {
      if (p.money < 0) {
        for (let pass = 0; pass < 60 && p.money < 0; pass++) {
          let did = false;
          for (let i = 0; i < 40 && p.money < 0; i++) if (!this.manage(p, 'sell', i)) did = true;
          if (!did) break;
        }
        for (let i = 0; i < 40 && p.money < 0; i++) this.manage(p, 'mortgage', i);
        for (let i = 0; i < 40 && p.money < 0; i++) if (this.own[i].owner === p.id) this.manage(p, 'bankSell', i);
        if (p.money < 0) return act({ type: 'bankrupt' });
      } else if (smart) {
        for (let pass = 0; pass < 20; pass++) {
          let did = false;
          for (let i = 0; i < 40; i++) {
            const sq = this.board[i];
            if (sq.type === 'property' && this.own[i].owner === p.id && this.own[i].houses < 5 && p.money - this.buildCost(i, this.own[i].houses + 1) >= 250 && !this.manage(p, 'build', i)) did = true;
          }
          if (!did) break;
        }
        for (let i = 0; i < 40; i++) {
          const sq = this.board[i];
          if (this.own[i].owner === p.id && this.own[i].mortgaged && p.money - sq.price >= 400) this.manage(p, 'unmortgage', i);
        }
      }
      return act({ type: 'endTurn' });
    }
  }

  setColor(p, color) {
    const taken = new Set(this.players.filter((o) => o !== p).map((o) => o.color));
    if (COLORS.includes(color) && !taken.has(color)) p.color = color;
    else if (!p.color || taken.has(p.color)) p.color = COLORS.find((c) => !taken.has(c));
  }

  leave(id) {
    const p = this.find(id);
    if (!p) return;
    if (this.phase === 'lobby') this.players = this.players.filter((o) => o !== p);
    else { p.online = false; this.sysChat(L(`${p.name} bağlantısı koptu.`, `${p.name} disconnected.`)); }
  }

  sysChat(text) {
    this.chat.push({ name: '★', color: '#a998c9', text, t: Date.now(), sys: true });
    if (this.chat.length > 100) this.chat.shift();
  }

  addChat(id, text) {
    const p = this.find(id);
    text = String(text || '').trim().slice(0, 240);
    if (!p || !text) return;
    this.chat.push({ pid: p.id, name: p.name, color: p.color, text, t: Date.now() });
    if (this.chat.length > 100) this.chat.shift();
  }

  // animasyonlu yüz: herkese ya da bir oyuncuya fırlatılır; sohbete de küçük hali düşer
  addEmote(id, e, to) {
    const p = this.find(id), now = Date.now();
    if (!p || !EMOTES.includes(e)) return false;
    if (now - (p.lastEmote || 0) < (this.settings.emoteCooldown || 8) * 1000 - 150) return false; // bekleme süresi: spam olmasın (ağ gecikmesi payı 150 ms)
    const target = to && to !== id ? this.find(to) : null;
    p.lastEmote = now;
    this.chat.push({ pid: p.id, name: p.name, color: p.color, emote: e, to: target ? target.id : null, toName: target ? target.name : null, t: now });
    if (this.chat.length > 100) this.chat.shift();
    this.emit('emote', { pid: p.id, e, to: target ? target.id : null });
    return true;
  }

  // "yazıyor..." sinyali: saklanmaz, sadece yayınlanır
  typing(id) {
    const p = this.find(id), now = Date.now();
    if (!p || now - (p.lastTyping || 0) < 1000) return;
    p.lastTyping = now;
    this.emit('typing', { pid: p.id });
  }

  addNews(kind, data) {
    const n = makeNews(kind, data);
    if (!n) return;
    n.id = ++this.newsId; n.round = this.round;
    this.news.unshift(n);
    if (this.news.length > 40) this.news.pop();
  }

  // ---------- oyun başlangıcı ----------
  start() {
    if (this.players.length < 2) return L('En az 2 oyuncu gerekli.', "At least 2 players are needed.");
    const s = this.settings;
    this.resetToLobby();
    this.phase = 'playing';
    this.board = BOARD.map((sq) => {
      const c = { ...sq };
      if (c.price) c.price = Math.max(10, Math.round(c.price * s.priceMult / 100 / 5) * 5);
      if (c.type === 'property') { c.house = Math.max(10, Math.round(sq.house * s.priceMult / 100 / 5) * 5); c.rent = [...sq.rent]; } // şehrin kendi sabit bina fiyatı
      if (c.type === 'tax') c.amount = Math.round(c.amount * s.taxMult / 100);
      return c;
    });
    this.chanceDeck = shuffle(CHANCE.map((_, i) => i));
    this.chestDeck = shuffle(CHEST.map((_, i) => i));
    shuffle(this.players);
    if (s.startProps > 0) {
      const pool = shuffle(this.board.map((sq, i) => (BUYABLE(sq) ? i : -1)).filter((i) => i >= 0));
      for (let k = 0; k < s.startProps; k++) for (const p of this.players) { const i = pool.pop(); if (i !== undefined) this.own[i].owner = p.id; }
    }
    this.turn = 0;
    this.nextEcon = 1 + s.econEvery;
    this.histStart();
    // istemcilerde UFO açılış animasyonu oynarken ilk hamle sayacı başlamasın, bot da beklesin
    const intro = 2700 + this.players.length * 560;
    this.animMs += intro;
    this.setDeadline(1500 + intro);
    this.addNews('start', { names: this.players.map((p) => p.name), money: s.startMoney });
    return null;
  }

  // ---------- oyun sonu özeti: tur tur servet, önemli anlar, ekonomi olayları ve sayaçlar ----------
  histStart() {
    this.hist = {
      startedAt: Date.now(), endedAt: null,
      players: this.players.map((p) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, bot: !!p.bot })),
      worth: [], marks: [], econ: [],
      stats: Object.fromEntries(this.players.map((p) => [p.id, { rentPaid: 0, rentGot: 0, maxRent: 0, maxRentSq: null, jail: 0, doubles: 0, builds: 0, hotels: 0, trades: 0, bought: 0, out: null }])),
    };
    this.histSnap();
  }
  // w: toplam servet (nakit + tapular, ipotekliyse yarısı + binaların maliyeti), c: nakit,
  // d: tapu sayısı, b: bina sayısı (her ev 1, otel 5 sayılır; böylece otele geçince sayı düşmez)
  worthOf(p) {
    const r = { c: 0, d: 0, b: 0, w: 0 };
    if (p.bankrupt) return r;
    r.c = Math.max(0, p.money);
    let w = r.c;
    this.own.forEach((o, i) => {
      if (o.owner !== p.id) return;
      const sq = this.board[i];
      r.d++; r.b += o.houses || 0;
      w += (o.mortgaged ? Math.floor(sq.price / 2) : sq.price) + (o.houses || 0) * (sq.house || 0);
    });
    r.w = w;
    return r;
  }
  histSnap() {
    if (!this.hist) return;
    const row = { r: this.round, w: {}, c: {}, d: {}, b: {} };
    for (const p of this.players) { const v = this.worthOf(p); for (const k of ['w', 'c', 'd', 'b']) row[k][p.id] = v[k]; }
    const last = this.hist.worth[this.hist.worth.length - 1];
    if (last && last.r === row.r) this.hist.worth[this.hist.worth.length - 1] = row; else this.hist.worth.push(row);
  }
  histStat(pid, k, add = 1) { const s = this.hist && this.hist.stats[pid]; if (s) s[k] += add; }
  histMark(pid, kind, label) {
    if (!this.hist || this.hist.marks.length >= 60) return;
    this.hist.marks.push({ r: this.round, pid, kind, label });
  }

  // ---------- yardımcılar ----------
  name(id) { const p = this.find(id); return p ? p.name : 'Banka'; }
  groupIdx(group) { return this.board.map((sq, i) => (sq.group === group ? i : -1)).filter((i) => i >= 0); }
  ownsGroup(pid, group) { return this.groupIdx(group).every((i) => this.own[i].owner === pid); }
  countOwned(pid, type) { return this.board.filter((sq, i) => sq.type === type && this.own[i].owner === pid).length; }

  pay(p, to, amt, toPot = false) {
    amt = Math.max(0, Math.round(amt));
    p.money -= amt;
    if (to) to.money += amt;
    else if (toPot && this.settings.freeParkingPot) this.pot += amt;
    if (p.money < 0) p.debtTo = to ? to.id : null;
    return amt;
  }

  rollDice(target) {
    const bonus = this.settings.diceBonus / 100;
    let d1, d2;
    if (target >= 2 && target <= 12 && Math.random() < bonus) {
      const pairs = [];
      for (let a = 1; a <= 6; a++) { const b = target - a; if (b >= 1 && b <= 6) pairs.push([a, b]); }
      [d1, d2] = pairs[Math.floor(Math.random() * pairs.length)];
    } else { d1 = r6(); d2 = r6(); }
    if (this.devDice) { [d1, d2] = this.devDice; this.devDice = null; } // sadece geliştirici senaryosunda
    return { d1, d2, sum: d1 + d2, double: d1 === d2, target };
  }

  walk(p, steps) {
    const from = p.pos;
    p.pos = ((from + steps) % 40 + 40) % 40;
    this.emit('move', { pid: p.id, from, steps, to: p.pos, mode: 'walk' });
    if (steps > 0 && from + steps >= 40) {
      let amt = Math.round(this.settings.goSalary * this.em('salaryMult'));
      if (p.pos === 0 && this.settings.goExactDouble) amt *= 2;
      if (amt > 0) { p.money += amt; this.addNews('go', { p: p.name, amt }); this.emit('salary', { pid: p.id, amt }); }
    }
  }

  walkTo(p, to) { this.walk(p, (to - p.pos + 40) % 40); }

  sendToJail(p, reason) {
    const from = p.pos;
    p.pos = 10; p.inJail = true; p.jailTurns = 0;
    this.extraRoll = false; this.doubles = 0;
    this.histStat(p.id, 'jail');
    this.emit('move', { pid: p.id, from, steps: 0, to: 10, mode: 'jump', jail: true });
    this.addNews('jail', { p: p.name, reason });
  }

  rentFor(i, sum, opt = {}) {
    const sq = this.board[i], o = this.own[i], s = this.settings;
    let rent = 0;
    if (sq.type === 'property') {
      rent = o.houses > 0 ? sq.rent[o.houses] : sq.rent[0] * (s.doubleRentSet && this.ownsGroup(o.owner, sq.group) ? 2 : 1);
    } else if (sq.type === 'station') {
      rent = 25 * Math.pow(2, this.countOwned(o.owner, 'station') - 1) * (opt.doubleStation ? 2 : 1);
    } else if (sq.type === 'utility') {
      const mult = opt.util10 ? 10 : (this.countOwned(o.owner, 'utility') >= 2 ? 10 : 4);
      rent = mult * sum;
    }
    // ekonomi olayı çarpanları
    rent *= this.em('rentMult');
    if (sq.type === 'property' && this.econ && this.econ.groups && this.econ.groups.includes(sq.group)) rent *= this.econ.groupMult;
    if (sq.type === 'station') rent *= this.em('stationMult');
    if (sq.type === 'utility') rent *= this.em('utilMult');
    return Math.round(rent * s.rentMult / 100);
  }

  // etkin ekonomi olayının çarpanı (olay yoksa 1)
  em(k) { return this.econ && typeof this.econ[k] === 'number' ? this.econ[k] : 1; }

  // tur başında: süresi biten olayı kaldır, zamanı geldiyse yenisini manşete taşı
  econTick() {
    if (this.econ && this.round >= this.econ.until) {
      this.sysChat(L(`📰 "${this.econ.h.tr}" sona erdi; kurallar normale döndü.`, `📰 "${this.econ.h.en}" is over; the rules are back to normal.`));
      this.econ = null;
    }
    if (!this.settings.econEvents || this.round < this.nextEcon) return;
    this.nextEcon = this.round + this.settings.econEvery;
    const groups = Object.keys(GROUPS);
    const ev = makeEvent(this.lastEconKey, groups);
    this.lastEconKey = ev.key;
    if (ev.giveAll) for (const p of this.players) if (!p.bankrupt) { p.money += ev.giveAll; this.emit('cash', { pid: p.id, amt: ev.giveAll }); }
    if (ev.perProp) for (const p of this.players) {
      if (p.bankrupt) continue;
      const n = this.own.filter((o) => o.owner === p.id).length;
      if (n > 0) { const amt = this.pay(p, null, n * ev.perProp, true); this.emit('cash', { pid: p.id, amt: -amt }); }
    }
    ev.round = this.round;
    ev.until = ev.instant ? this.round : this.round + this.settings.econDuration;
    if (this.hist && this.hist.econ.length < 40) this.hist.econ.push({ key: ev.key, r0: ev.round, r1: ev.until, h: ev.h });
    this.econ = ev.instant ? null : ev;
    this.addNews('econ', { h: ev.h, b: ev.b });
    this.emit('econ', ev);
  }

  // ---------- takas ----------
  normSide(x) {
    const props = [...new Set((Array.isArray(x && x.props) ? x.props : []).map(Number).filter(Number.isInteger))].slice(0, 28);
    return { props, money: Math.max(0, Math.min(1e6, Math.round(Number(x && x.money) || 0))) };
  }

  // teklif hâlâ geçerli mi? (tapular el değiştirmiş, bina dikilmiş ya da para azalmış olabilir)
  checkTrade(t) {
    const a = this.find(t.from), b = this.find(t.to);
    if (!a || !b || a.bankrupt || b.bankrupt) return L('Oyuncu artık oyunda değil.', 'That player is no longer in the game.');
    for (const [pid, side] of [[a.id, t.give], [b.id, t.get]]) {
      for (const i of side.props) {
        const sq = this.board[i], o = this.own[i];
        if (!sq || !BUYABLE(sq) || !o || o.owner !== pid) return L('Teklifteki bir tapu artık o oyuncunun değil.', 'A deed in the offer no longer belongs to that player.');
        if (sq.type === 'property' && this.groupIdx(sq.group).some((j) => this.own[j].owner === pid && this.own[j].houses > 0)) return L(`${sq.name} grubunda bina var; önce binaları satmak gerekir.`, `There are buildings in the ${sq.en} group; they must be sold first.`);
        if (this.auction && this.auction.sq === i) return L('Açık artırmadaki mülk takas edilemez.', 'A property under auction cannot be traded.');
      }
    }
    if (t.give.money > Math.max(0, a.money)) return L(`${a.name} teklif ettiği parayı karşılayamıyor.`, `${a.name} can't cover the money offered.`);
    if (t.get.money > Math.max(0, b.money)) return L(`${b.name} istenen parayı karşılayamıyor.`, `${b.name} can't cover the money asked for.`);
    return null;
  }

  offerTrade(p, m) {
    if (!this.settings.tradeOn) return L('Takas ayarlardan kapalı.', 'Trading is turned off in the settings.');
    const to = this.find(m.to);
    if (!to || to === p || to.bankrupt) return L('Geçersiz oyuncu.', 'Invalid player.');
    const t = { id: ++this.tradeId, from: p.id, to: to.id, give: this.normSide(m.give), get: this.normSide(m.get), t: Date.now() };
    if (!t.give.props.length && !t.get.props.length) return L('Takasta en az bir tapu olmalı.', 'A trade must include at least one deed.');
    const err = this.checkTrade(t);
    if (err) return err;
    this.trades = this.trades.filter((o) => !(o.from === p.id && o.to === to.id)); // aynı kişiye yeni teklif eskisinin yerine geçer
    if (this.trades.filter((o) => o.from === p.id).length >= 3) return L('Aynı anda en fazla 3 açık teklifin olabilir.', 'You can have at most 3 open offers at once.');
    this.trades.push(t);
    this.emit('tradeOffer', { id: t.id, from: p.id, to: to.id });
    return null;
  }

  acceptTrade(p, id) {
    const t = this.trades.find((o) => o.id === id);
    if (!t || t.to !== p.id) return L('Bu teklif artık geçerli değil.', 'This offer is no longer valid.');
    const err = this.checkTrade(t);
    if (err) { this.trades = this.trades.filter((o) => o !== t); return err; }
    const a = this.find(t.from), b = p;
    a.money += t.get.money - t.give.money; b.money += t.give.money - t.get.money;
    for (const i of t.give.props) this.own[i].owner = b.id; // ipotekli tapu ipotekli olarak geçer
    for (const i of t.get.props) this.own[i].owner = a.id;
    for (const x of [a, b]) if (x.money >= 0) x.debtTo = null;
    this.trades = this.trades.filter((o) => o !== t && !this.checkTrade(o)); // bozulan diğer teklifler düşer
    const list = (side) => {
      const f = (lang) => [...side.props.map((i) => (lang === 'tr' ? this.board[i].name : this.board[i].en)), ...(side.money ? [`₺${side.money}`] : [])].join(', ') || (lang === 'tr' ? 'hiçbir şey' : 'nothing');
      return L(f('tr'), f('en'));
    };
    this.addNews('trade', { a: a.name, b: b.name, aGive: list(t.give), bGive: list(t.get) });
    this.histStat(a.id, 'trades'); this.histStat(b.id, 'trades');
    this.histMark(a.id, 'trade', { tr: `${a.name} ↔ ${b.name}`, en: `${a.name} ↔ ${b.name}` });
    this.emit('trade', { id: t.id, from: a.id, to: b.id, give: t.give, get: t.get });
    return null;
  }

  dropTrade(p, id, cancel) {
    const t = this.trades.find((o) => o.id === id);
    if (!t || (cancel ? t.from : t.to) !== p.id) return null;
    this.trades = this.trades.filter((o) => o !== t);
    this.emit('tradeEnd', { id, from: t.from, to: t.to, cancel: !!cancel });
    return null;
  }

  // botlara gelen teklifleri değerlendir, eskiyen teklifleri düşür
  tradeTick() {
    let changed = false;
    for (const t of this.trades.slice()) {
      if (this.checkTrade(t)) { this.trades = this.trades.filter((o) => o !== t); changed = true; continue; }
      const to = this.find(t.to);
      if (to && to.bot && Date.now() - t.t > 1800) {
        if (this.botLikes(to, t)) this.acceptTrade(to, t.id); else this.dropTrade(to, t.id, false);
        changed = true;
      } else if (Date.now() - t.t > 120000) { this.dropTrade(this.find(t.to), t.id, false); changed = true; }
    }
    return changed;
  }

  // bot gözünden takasın değeri: grubu tamamlayan tapu çok değerli, rakibe grup tamamlatan tapu çok pahalı
  botLikes(bot, t) {
    const after = this.own.map((o) => o.owner);
    for (const i of t.give.props) after[i] = bot.id;
    for (const i of t.get.props) after[i] = t.from;
    const full = (owners, pid, group) => this.groupIdx(group).every((j) => owners[j] === pid);
    const base = (i) => (this.own[i].mortgaged ? this.board[i].price * 0.55 : this.board[i].price);
    let gain = t.give.money, loss = t.get.money;
    for (const i of t.give.props) {
      const sq = this.board[i];
      let v = base(i);
      if (sq.type === 'property') v *= full(after, bot.id, sq.group) ? 2.2 : this.groupIdx(sq.group).some((j) => j !== i && after[j] === bot.id) ? 1.3 : 1;
      gain += v;
    }
    for (const i of t.get.props) {
      const sq = this.board[i];
      let v = base(i) * 1.15;
      if (sq.type === 'property') {
        if (full(this.own.map((o) => o.owner), bot.id, sq.group)) v *= 2;
        if (full(after, t.from, sq.group)) v *= 1.8; // rakibe grup tamamlatmak
      }
      loss += v;
    }
    if (bot.money - t.get.money < (bot.money < 0 ? -Infinity : 60)) return false;
    return gain >= loss * (bot.money < 0 ? 1 : 1.1);
  }

  land(p, sum, opt = {}) {
    const i = p.pos, sq = this.board[i];
    switch (sq.type) {
      case 'property': case 'station': case 'utility': {
        const o = this.own[i];
        if (!o.owner) { this.turnPhase = 'buy'; this.pendingBuy = i; return; }
        if (o.owner === p.id || o.mortgaged) return;
        const owner = this.find(o.owner);
        if (!owner || owner.bankrupt) return;
        if (owner.inJail && !this.settings.rentInJail) return;
        const amt = this.pay(p, owner, this.rentFor(i, sum, opt));
        if (amt > 0) {
          this.addNews('rent', { p: p.name, owner: owner.name, prop: SN(sq), amt });
          this.emit('rent', { pid: p.id, owner: owner.id, sq: i, amt, houses: o.houses, payerMoney: p.money, ownerMoney: owner.money });
          this.histStat(p.id, 'rentPaid', amt); this.histStat(owner.id, 'rentGot', amt);
          const st = this.hist && this.hist.stats[owner.id];
          if (st && amt > st.maxRent) { st.maxRent = amt; st.maxRentSq = i; }
        }
        return;
      }
      case 'tax': {
        const amt = this.pay(p, null, sq.amount * this.em('taxMult'), true);
        if (amt <= 0) return;
        this.addNews('tax', { p: p.name, name: SN(sq), amt });
        this.emit('cash', { pid: p.id, amt: -amt });
        return;
      }
      case 'chance': case 'chest': return this.drawCard(p, sq.type, sum);
      case 'gotojail': return this.sendToJail(p, L(`${p.name}, şüpheli hareketler nedeniyle polis tarafından durduruldu.`, `${p.name} was stopped by the police for suspicious behaviour.`));
      case 'parking':
        if (this.settings.freeParkingPot && this.pot > 0) { const amt = this.pot; p.money += amt; this.pot = 0; this.addNews('pot', { p: p.name, amt }); this.emit('cash', { pid: p.id, amt }); }
        return;
      case 'go':
        return;
    }
  }

  drawCard(p, deck, sum) {
    const list = deck === 'chance' ? CHANCE : CHEST;
    const d = deck === 'chance' ? this.chanceDeck : this.chestDeck;
    const idx = d.shift(); d.push(idx);
    const c = list[idx];
    // kart türü ve değerleri istemcide illüstrasyon / damga için gönderilir
    this.emit('card', { pid: p.id, deck, text: c.text, en: c.en, t: c.t, a: c.a, to: c.to, n: c.n, kind: c.kind, h: c.h, hotel: c.hotel, no: idx + 1 });
    this.addNews('card', { p: p.name, deck, text: L(c.text, c.en) });
    switch (c.t) {
      case 'money':
        if (c.a >= 0) p.money += c.a; else this.pay(p, null, -c.a, true);
        this.emit('cash', { pid: p.id, amt: c.a });
        break;
      case 'goto': this.walkTo(p, c.to); this.land(p, sum); break;
      case 'back': this.walk(p, -c.n); this.land(p, sum); break;
      case 'jail': this.sendToJail(p, L('Bir kartın talihsiz yönlendirmesiyle hapse yolu düştü.', 'An unlucky card sent them straight to jail.')); break;
      case 'jailcard': p.jailCards++; break;
      case 'nearest': {
        let j = p.pos;
        do { j = (j + 1) % 40; } while (this.board[j].type !== c.kind);
        this.walkTo(p, j);
        this.land(p, sum, c.kind === 'station' ? { doubleStation: true } : { util10: true });
        break;
      }
      case 'repairs': {
        let total = 0;
        this.own.forEach((o) => { if (o.owner === p.id) total += o.houses === 5 ? c.hotel : o.houses * c.h; });
        if (total > 0) this.pay(p, null, total, true);
        break;
      }
      case 'each':
        for (const o of this.players) {
          if (o === p || o.bankrupt) continue;
          if (c.a < 0) this.pay(p, o, -c.a); else this.pay(o, p, c.a);
        }
        break;
    }
  }

  afterMove(p) {
    if (this.turnPhase === 'buy') return;
    this.turnPhase = (this.extraRoll && !p.inJail && !p.bankrupt) ? 'roll' : 'manage';
  }

  nextTurn() {
    const n = this.players.length;
    let roundUp = false;
    for (let k = 1; k <= n; k++) {
      const j = (this.turn + k) % n;
      if (!this.players[j].bankrupt) { if (j <= this.turn) { this.round++; roundUp = true; } this.turn = j; break; }
    }
    if (roundUp) { this.histSnap(); this.econTick(); }
    this.turnPhase = 'roll'; this.doubles = 0; this.extraRoll = false; this.pendingBuy = null;
    this.setDeadline(0);
  }

  bankrupt(p) {
    // iflas eden oyuncunun tüm malı mülkü bankaya geçer; tapular yeniden satılığa düşer
    this.own.forEach((o) => {
      if (o.owner !== p.id) return;
      o.owner = null; o.houses = 0; o.mortgaged = false;
    });
    p.money = 0; p.jailCards = 0; p.bankrupt = true; p.inJail = false;
    this.trades = this.trades.filter((t) => t.from !== p.id && t.to !== p.id);
    this.addNews('bankrupt', { p: p.name, creditor: null });
    const alive = this.players.filter((o) => !o.bankrupt);
    if (this.hist && this.hist.stats[p.id]) this.hist.stats[p.id].out = { r: this.round, place: alive.length + 1 };
    this.histMark(p.id, 'bankrupt', { tr: `${p.name} iflas`, en: `${p.name} bankrupt` });
    this.histSnap();
    if (alive.length <= 1) {
      this.phase = 'over'; this.winner = alive[0] ? alive[0].id : null;
      // oyun sonu: herkes "lobiye dön" deyince ya da süre dolunca oda temiz bir lobiye döner
      this.lobbyAt = Date.now() + LOBBY_RETURN_MS; this.lobbyVotes = [];
      this.deadline = null; this.auction = null;
      if (this.hist) this.hist.endedAt = Date.now();
      if (alive[0]) this.addNews('winner', { p: alive[0].name });
      return;
    }
    if (this.cur === p) this.nextTurn();
  }

  // ---------- iflas açık artırması ----------
  startAuction(p, i) {
    const sq = this.board[i], o = this.own[i];
    if (!this.settings.debtAuction) return L('Açık artırma ayarlardan kapalı.', "Auctions are turned off in the settings.");
    if (this.auction) return L('Zaten bir açık artırma sürüyor.', "An auction is already running.");
    if (p.money >= 0) return L('Açık artırma sadece borcun varken yapılabilir.', "You can only start an auction while in debt.");
    if (!sq || !o || o.owner !== p.id) return L('Bu mülk senin değil.', "This property is not yours.");
    if (o.houses > 0) return L('Önce bu arsadaki binaları sat.', "Sell the buildings on this lot first.");
    // taban fiyat: kimse bundan ucuza alamaz; teklif gelmezse banka bu fiyatı öder.
    // ipotekli mülkte ipotek değeri zaten alınmış olduğundan tabandan düşülür.
    const min = this.auctionMin(i);
    this.auction = { sq: i, seller: p.id, bid: 0, bidder: null, min, endsAt: Date.now() + this.settings.auctionTime * 1000, lastBot: Date.now() };
    this.deadline = null; // açık artırma sürerken tur sayacı durur
    this.addNews('auctionStart', { p: p.name, prop: SN(sq), min });
    return null;
  }

  // bankanın tapu için ödediği: liste fiyatının ayardaki yüzdesi (ipotekliyse ipotek değeri düşülür) + binaların yarı maliyeti
  bankSellValue(i) {
    const sq = this.board[i], o = this.own[i];
    let v = Math.round(sq.price * this.settings.bankSellPct / 100 / 10) * 10;
    if (o.mortgaged) v -= Math.floor(sq.price / 2);
    for (let k = 1; k <= o.houses; k++) v += Math.floor(this.buildCost(i, k, true) / 2);
    return Math.max(0, v);
  }

  auctionMin(i) {
    const sq = this.board[i], o = this.own[i];
    // taban, doğrudan bankaya satış fiyatından düşük olamaz: teklif gelmese bile oyuncu bankaya satmaktan kötü çıkmaz
    const pct = Math.max(this.settings.auctionMinPct, this.settings.bankSellPct);
    let min = Math.round(sq.price * pct / 100 / 10) * 10;
    if (o.mortgaged) min -= Math.floor(sq.price / 2);
    return Math.max(10, min);
  }

  bid(p, amount) {
    const a = this.auction;
    if (!a) return L('Şu an açık artırma yok.', "There is no auction right now.");
    if (p.id === a.seller) return L('Kendi mülküne teklif veremezsin.', "You cannot bid on your own property.");
    if (p.bankrupt) return L('İflas ettin.', "You are bankrupt.");
    amount = Math.round(Number(amount));
    const minNext = a.bidder ? a.bid + 10 : a.min;
    if (!(amount >= minNext)) return L(`En az ₺${minNext} teklif etmelisin.`, `You must bid at least ₺${minNext}.`);
    if (amount > p.money) return L('Yeterli paran yok.', "Not enough money.");
    a.bid = amount; a.bidder = p.id;
    a.endsAt = Math.max(a.endsAt, Date.now() + 5000); // son saniye teklifinde süre uzar
    this.emit('bid', { pid: p.id, amt: amount });
    return null;
  }

  auctionTick() {
    const a = this.auction;
    if (!a) return false;
    if (Date.now() >= a.endsAt) { this.finishAuction(); return true; }
    if (Date.now() - a.lastBot < 1100) return false;
    a.lastBot = Date.now();
    const sq = this.board[a.sq];
    for (const b of shuffle(this.players.filter((o) => o.bot && !o.bankrupt && o.id !== a.seller && o.id !== a.bidder))) {
      const next = a.bidder ? a.bid + (Math.random() < 0.6 ? 10 : 50) : a.min + 10 * Math.floor(Math.random() * 3);
      const worth = (this.own[a.sq].mortgaged ? sq.price / 2 : sq.price) * (0.75 + Math.random() * 0.45);
      if (next <= worth && next <= b.money - 100 && Math.random() < 0.6) { this.bid(b, next); return true; }
    }
    return false;
  }

  finishAuction() {
    const a = this.auction;
    this.auction = null;
    const seller = this.find(a.seller), sq = this.board[a.sq], o = this.own[a.sq];
    const buyer = a.bidder ? this.find(a.bidder) : null;
    if (buyer && !buyer.bankrupt && buyer.money >= a.bid && seller && o.owner === seller.id) {
      buyer.money -= a.bid; seller.money += a.bid; o.owner = buyer.id;
      this.addNews('auctionWon', { p: seller.name, buyer: buyer.name, prop: SN(sq), amt: a.bid });
      this.emit('auctionEnd', { sq: a.sq, seller: seller.id, buyer: buyer.id, amt: a.bid });
    } else if (seller && o.owner === seller.id) {
      // alıcı çıkmadı: banka taban fiyattan satın alır, mülk tekrar satılığa düşer
      seller.money += a.min;
      o.owner = null; o.houses = 0; o.mortgaged = false;
      this.addNews('auctionBank', { p: seller.name, prop: SN(sq), amt: a.min });
      this.emit('auctionEnd', { sq: a.sq, seller: a.seller, buyer: null, bank: true, amt: a.min });
    }
    if (this.phase === 'playing') this.setDeadline(0);
  }

  // ---------- oyuncu eylemleri ----------
  action(id, m) {
    const p = this.find(id);
    if (!p) return L('Oyuncu bulunamadı.', "Player not found.");
    const isHost = this.host === p;

    if (m.type === 'settings') {
      if (!isHost || this.phase !== 'lobby') return L('Ayarları sadece kurucu lobide değiştirebilir.', "Only the host can change settings, in the lobby.");
      this.applySettings(m.settings);
      return null;
    }
    if (m.type === 'addBot') { if (!isHost || this.phase !== 'lobby') return L('Botu sadece kurucu lobide ekleyebilir.', "Only the host can add bots, in the lobby."); return this.addBot(); }
    if (m.type === 'removeBot') {
      if (!isHost || this.phase !== 'lobby') return L('Botu sadece kurucu lobide çıkarabilir.', "Only the host can remove bots, in the lobby.");
      this.players = this.players.filter((o) => !(o.bot && o.id === m.id));
      return null;
    }
    if (m.type === 'color') { if (this.phase === 'lobby') this.setColor(p, m.color); return null; }
    if (m.type === 'avatar') { if (this.phase === 'lobby') this.setAvatar(p, m.avatar); return null; }
    if (m.type === 'token') { return this.phase === 'lobby' ? this.setToken(p, m.token) : null; }
    if (m.type === 'start') { if (!isHost) return L('Oyunu sadece kurucu başlatabilir.', "Only the host can start the game."); if (this.phase !== 'lobby') return L('Oyun zaten başladı.', "The game has already started."); return this.start(); }
    // oyun sonu oylaması: bağlı herkes "lobiye dön" dediğinde hemen, demeyen varsa süre dolunca lobiye dönülür
    if (m.type === 'toLobby') {
      if (this.phase !== 'over') return L('Şu an yapılamaz.', "That can't be done right now.");
      if (!this.lobbyVotes.includes(p.id)) this.lobbyVotes.push(p.id);
      const waiting = this.players.filter((o) => o.online && !o.bot && !this.lobbyVotes.includes(o.id));
      if (!waiting.length) this.backToLobby();
      return null;
    }
    if (m.type === 'skip') {
      if (!isHost || this.phase !== 'playing') return L('Şu an yapılamaz.', "That can't be done right now.");
      if (this.cur.online) return L('Sıradaki oyuncu bağlı; sadece kopan oyuncunun sırası geçilebilir.', "The current player is connected; only a disconnected player's turn can be skipped.");
      if (this.cur.money < 0) this.bankrupt(this.cur); else this.nextTurn();
      return null;
    }

    if (this.phase !== 'playing') return L('Oyun devam etmiyor.', "No game in progress.");
    if (p.bankrupt) return L('İflas ettin.', "You are bankrupt.");
    if (m.type === 'bid') return this.bid(p, m.amount);
    // takas sıradan bağımsızdır: herkes her an teklif verip yanıtlayabilir
    if (m.type === 'tradeOffer') return this.offerTrade(p, m);
    if (m.type === 'tradeAccept') return this.acceptTrade(p, Number(m.id));
    if (m.type === 'tradeReject' || m.type === 'tradeCancel') return this.dropTrade(p, Number(m.id), m.type === 'tradeCancel');
    if (m.type === 'bankrupt') { if (this.auction) return L('Açık artırmanın bitmesini bekle.', "Wait for the auction to finish."); this.bankrupt(p); return null; }
    if (this.cur !== p) return L('Sıra sende değil.', "It's not your turn.");

    const inDebt = p.money < 0;
    const err = this.turnAction(p, m);
    // her önemli hamleden sonra süre yenilenir (animasyon süresi kadar ek pay)
    if (!err && this.cur === p && ['roll', 'buy', 'pass', 'payBail', 'useCard'].includes(m.type)) this.setDeadline(this.animMs);
    // borçtayken geri alınamaz bir kurtarma hamlesi (bina sat / ipotek / bankaya sat) en az 15 sn daha kazandırır:
    // tapular sınırlı olduğu için bununla oyun sonsuza kadar oyalanamaz; hiçbir şey yapmayan oyuncunun süresi biter
    if (!err && inDebt && this.deadline && ['sell', 'mortgage', 'bankSell'].includes(m.type)) this.deadline = Math.max(this.deadline, Date.now() + 15000);
    return err;
  }

  turnAction(p, m) {
    if (this.auction) return L('Açık artırma sürüyor, bitmesini bekle.', "An auction is running, wait for it to finish.");
    switch (m.type) {
      case 'auction': return this.startAuction(p, Math.round(Number(m.sq)));
      case 'roll': {
        if (this.turnPhase !== 'roll') return L('Şu an zar atamazsın.', "You can't roll right now.");
        const target = Math.round(Number(m.target));
        const d = this.rollDice(target);
        this.lastDice = d;
        this.emit('dice', { pid: p.id, ...d });
        if (d.sum === target && this.settings.diceBonus > 0) this.addNews('luckyHit', { p: p.name, n: d.sum });
        if (p.inJail) {
          if (d.double) {
            p.inJail = false; p.jailTurns = 0; this.addNews('jailOut', { p: p.name, how: 'doubles' });
          } else {
            p.jailTurns++;
            if (p.jailTurns < this.settings.jailMaxTurns) { this.turnPhase = 'manage'; return null; }
            const amt = this.pay(p, null, this.settings.jailFine, true);
            p.inJail = false; p.jailTurns = 0; this.addNews('jailOut', { p: p.name, how: 'forced', amt });
          }
          this.extraRoll = false;
          this.walk(p, d.sum); this.land(p, d.sum); this.afterMove(p);
          return null;
        }
        if (d.double) {
          this.doubles++; this.histStat(p.id, 'doubles');
          if (this.doubles >= 3 && this.settings.threeDoublesJail) {
            this.sendToJail(p, L(`${p.name} üst üste üç kez çift atınca hile şüphesiyle gözaltına alındı.`, `${p.name} was detained on suspicion of cheating after three doubles in a row.`));
            this.turnPhase = 'manage'; return null;
          }
        }
        this.extraRoll = d.double;
        this.walk(p, d.sum); this.land(p, d.sum); this.afterMove(p);
        return null;
      }
      case 'payBail': {
        if (!p.inJail || this.turnPhase !== 'roll') return L('Şu an kefalet ödenemez.', "You can't pay bail right now.");
        if (p.money < this.settings.jailFine) return L('Yeterli paran yok.', "Not enough money.");
        const amt = this.pay(p, null, this.settings.jailFine, true);
        p.inJail = false; p.jailTurns = 0;
        this.addNews('jailOut', { p: p.name, how: 'bail', amt });
        return null;
      }
      case 'useCard': {
        if (!p.inJail || this.turnPhase !== 'roll' || p.jailCards < 1) return L('Kart kullanılamaz.', "The card can't be used.");
        p.jailCards--; p.inJail = false; p.jailTurns = 0;
        this.addNews('jailOut', { p: p.name, how: 'card' });
        return null;
      }
      case 'buy': {
        if (this.turnPhase !== 'buy') return L('Satın alınacak mülk yok.', "There is nothing to buy.");
        const i = this.pendingBuy, sq = this.board[i];
        if (p.money < sq.price) return L('Yeterli paran yok.', "Not enough money.");
        this.pay(p, null, sq.price);
        this.own[i].owner = p.id;
        this.histStat(p.id, 'bought');
        this.addNews('buy', { p: p.name, prop: SN(sq), price: sq.price });
        this.pendingBuy = null; this.turnPhase = 'x'; this.afterMove(p);
        return null;
      }
      case 'pass': {
        if (this.turnPhase !== 'buy') return L('Şu an yapılamaz.', "That can't be done right now.");
        this.addNews('pass', { p: p.name, prop: SN(this.board[this.pendingBuy]) });
        this.pendingBuy = null; this.turnPhase = 'x'; this.afterMove(p);
        return null;
      }
      case 'endTurn': {
        if (this.turnPhase !== 'manage') return L('Önce zar atmalısın.', "You must roll first.");
        if (p.money < 0) return L('Borcun var! Ev sat, ipotek et ya da iflas et.', "You are in debt! Sell houses, mortgage, or declare bankruptcy.");
        this.nextTurn();
        return null;
      }
      case 'build': case 'sell': case 'mortgage': case 'unmortgage': case 'bankSell':
        return this.manage(p, m.type, Math.round(Number(m.sq)));
    }
    return L('Bilinmeyen eylem.', "Unknown action.");
  }

  // level. binanın (1-4 ev, 5 otel) maliyeti: varsayılan olarak her seviyede şehrin sabit bina fiyatı (board.js);
  // buildCostGrowth > 0 ise kira 1 evden bu seviyeye ne kadar artıyorsa maliyet de o oranda artar
  // raw: ekonomi olayının indirimi/zammı olmadan (bina satışındaki iade bu taban fiyattan hesaplanır)
  buildCost(i, level, raw = false) {
    const sq = this.board[i], r = sq.rent, g = this.settings.buildCostGrowth / 100;
    const ratio = r[level] / r[1];
    const base = Math.max(sq.house, Math.round(sq.house * (1 + (ratio - 1) * g) / 10) * 10);
    const m = raw ? 1 : this.em('buildMult');
    return m === 1 ? base : Math.max(10, Math.round(base * m / 10) * 10);
  }

  manage(p, type, i) {
    const sq = this.board[i], o = this.own[i];
    if (!sq || !o || o.owner !== p.id) return L('Bu mülk senin değil.', "This property is not yours.");
    if (this.turnPhase === 'buy') return L('Önce satın alma kararını ver.', "Decide on the purchase first.");
    const s = this.settings;
    // borçluyken tapuyu doğrudan bankaya sat: üzerindeki binalar yarı maliyetinden bozdurulur, tapu yeniden satılığa düşer
    if (type === 'bankSell') {
      if (p.money >= 0) return L('Bankaya satış sadece borçluyken yapılabilir.', 'You can only sell to the bank while in debt.');
      const amt = this.bankSellValue(i);
      o.owner = null; o.houses = 0; o.mortgaged = false;
      p.money += amt;
      if (p.money >= 0) p.debtTo = null;
      this.addNews('bankSell', { p: p.name, prop: SN(sq), amt });
      this.emit('cash', { pid: p.id, amt });
      return null;
    }
    if (type === 'build' || type === 'sell') {
      if (sq.type !== 'property') return L('Buraya bina yapılamaz.', "You can't build here.");
      // eşit inşaat kuralı, gruptaki KENDİ arsaların arasında uygulanır
      const grp = this.groupIdx(sq.group).map((j) => this.own[j]).filter((g) => g.owner === p.id);
      if (type === 'build') {
        if (!s.buildRemote && p.pos !== i) return L('Sadece üzerinde durduğun arsaya ev dikebilirsin.', "You can only build on the lot you are standing on.");
        if (s.needFullSet && !this.ownsGroup(p.id, sq.group)) return L('Önce renk grubunun tamamına sahip olmalısın.', "You need to own the whole colour group first.");
        if (o.mortgaged) return L('İpotekli arsaya bina yapılamaz.', "You can't build on a mortgaged lot.");
        if (s.needFullSet && grp.some((g) => g.mortgaged)) return L('Grupta ipotekli mülk var.', "There is a mortgaged property in the group.");
        if (o.houses >= 5) return L('Zaten otel var.', "There is already a hotel.");
        if (o.houses === 4 && this.round < s.hotelRound) return L(`Otel ${s.hotelRound}. turdan itibaren dikilebilir.`, `Hotels can be built from round ${s.hotelRound}.`);
        // sadece durduğun yere inşaat yapılabiliyorsa eşit inşaat kuralı oyuncuyu kilitler; o yüzden yalnızca uzaktan inşaatta geçerli
        if (s.evenBuild && s.buildRemote && o.houses > Math.min(...grp.filter((g) => !g.mortgaged).map((g) => g.houses))) return L('Eşit inşaat kuralı: önce bu renkteki diğer arsalarına bina yap.', "Even building rule: build on your other lots of this colour first.");
        const cost = this.buildCost(i, o.houses + 1);
        if (p.money < cost) return L('Yeterli paran yok.', "Not enough money.");
        this.pay(p, null, cost); o.houses++;
        this.histStat(p.id, 'builds');
        if (o.houses === 5) {
          // ilk oteli grafikte işaretle (her oyuncu için bir kez)
          if (this.hist && !this.hist.stats[p.id].hotels) this.histMark(p.id, 'hotel', { tr: `${p.name}: ilk otel`, en: `${p.name}: first hotel` });
          this.histStat(p.id, 'hotels');
        }
        this.addNews('build', { p: p.name, prop: SN(sq), houses: o.houses });
      } else {
        if (o.houses < 1) return L('Satılacak bina yok.', "There are no buildings to sell.");
        if (s.evenBuild && o.houses < Math.max(...grp.map((g) => g.houses))) return L('Eşit inşaat kuralı: önce en çok binası olan arsadan sat.', "Even building rule: sell from the lot with the most buildings first.");
        p.money += Math.floor(this.buildCost(i, o.houses, true) / 2); o.houses--; // en son dikilen binanın yarı fiyatı geri gelir
        this.addNews('sell', { p: p.name, prop: SN(sq) });
      }
      return null;
    }
    const mv = Math.floor(sq.price / 2);
    if (type === 'mortgage') {
      if (o.mortgaged) return L('Zaten ipotekli.', "Already mortgaged.");
      if (sq.type === 'property' && o.houses > 0) return L('Önce bu arsadaki binaları sat.', "Sell the buildings on this lot first.");
      if (sq.type === 'property' && s.evenBuild && this.groupIdx(sq.group).some((j) => this.own[j].owner === p.id && this.own[j].houses > 0)) return L('Eşit inşaat kuralı: önce bu renkteki binaları sat.', "Even building rule: sell the buildings of this colour first.");
      o.mortgaged = true; p.money += mv;
      this.addNews('mortgage', { p: p.name, prop: SN(sq), amt: mv });
      return null;
    }
    const cost = Math.ceil(mv * (1 + s.mortgageInterest / 100));
    if (!o.mortgaged) return L('İpotekli değil.', "Not mortgaged.");
    if (p.money < cost) return L('Yeterli paran yok.', "Not enough money.");
    this.pay(p, null, cost); o.mortgaged = false;
    this.addNews('unmortgage', { p: p.name, prop: SN(sq), amt: cost });
    return null;
  }

  // ---------- geliştirici senaryoları (sunucu RP_DEV=1 ile açıldıysa) ----------
  // bankrupt: sıradaki zarda kesin olarak otelli kırmızı gruba düşüp borca girersin
  devScenario(id, kind) {
    const p = this.find(id);
    if (!p) return L('Önce katıl.', 'Join first.');
    if (kind === 'gameover') {
      // gameover: sen dahil herkes bot gibi oynar, oyun saniyeler içinde sona kadar simüle edilir ve oyun sonu ekranı açılır
      while (this.players.filter((o) => o.bot).length < 3 && this.players.length < this.settings.maxPlayers) this.addBot();
      Object.assign(this.settings, { startProps: 0, econEvents: true });
      this.start();
      const emit = this.emit, tt = this.settings.turnTime, wasBot = p.bot;
      this.emit = () => {}; this.settings.turnTime = 0; p.bot = true;
      for (let n = 0; this.phase === 'playing' && n < 100000; n++) this.botStep();
      this.emit = emit; this.settings.turnTime = tt; p.bot = wasBot;
      this.sysChat(L('🧪 Test senaryosu: oyun sonu ekranı.', '🧪 Test scenario: game-over screen.'));
      return null;
    }
    if (kind !== 'bankrupt') return L('Bilinmeyen senaryo.', 'Unknown scenario.');
    while (this.players.filter((o) => o.bot).length < 2 && this.players.length < this.settings.maxPlayers) this.addBot();
    this.settings.startProps = 0;
    this.start();
    this.players = [p, ...this.players.filter((o) => o !== p)];
    this.turn = 0; this.round = 6;
    const [b1, b2] = this.players.filter((o) => o.bot);
    for (const i of [21, 23, 24]) Object.assign(this.own[i], { owner: b1.id, houses: 5 });
    for (const i of [1, 3]) this.own[i].owner = p.id;
    this.own[1].houses = 1;
    for (const i of [5, 12, 15, 25, 34, 37, 39]) this.own[i].owner = p.id; // hepsini satarsa borçtan kurtulabilir
    for (const i of [31, 32]) this.own[i].owner = b2.id;
    p.money = 150; p.pos = 20;
    b1.pos = 15; b2.pos = 35;
    this.devDice = [1, 3]; // 20 + 4 = Sinema Caddesi (otel)
    this.setDeadline(0);
    this.sysChat(L('🧪 Test senaryosu: iflas. Zar at; Sinema Caddesi\'ndeki otele düşeceksin.', '🧪 Test scenario: bankruptcy. Roll; you will land on the hotel on Cinema Street.'));
    return null;
  }

  // ---------- istemciye giden durum ----------
  view() {
    return {
      phase: this.phase, settings: this.settings, settingsDef: SETTINGS_DEF, colors: COLORS, groups: GROUPS,
      hostId: this.host ? this.host.id : null,
      deadline: this.phase === 'playing' ? this.deadline : null, serverNow: Date.now(),
      auction: this.auction ? { sq: this.auction.sq, seller: this.auction.seller, bid: this.auction.bid, bidder: this.auction.bidder, min: this.auction.min, endsAt: this.auction.endsAt } : null,
      players: this.players.map((p) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, token: p.token, online: p.online, bot: !!p.bot, money: p.money, pos: p.pos, inJail: p.inJail, jailTurns: p.jailTurns, jailCards: p.jailCards, bankrupt: p.bankrupt })),
      board: this.board, own: this.own,
      turn: this.turn, curId: this.cur ? this.cur.id : null, turnPhase: this.turnPhase, pendingBuy: this.pendingBuy,
      lastDice: this.lastDice, pot: this.pot, round: this.round, news: this.news, winner: this.winner, chat: this.chat,
      econ: this.econ, trades: this.trades,
      lobbyAt: this.phase === 'over' ? this.lobbyAt : null, lobbyVotes: this.phase === 'over' ? this.lobbyVotes : [],
      hist: this.phase === 'over' ? this.hist || null : null, // oyun sonu özeti yalnızca oyun bitince gönderilir
    };
  }
}

module.exports = { Game };
