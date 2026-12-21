// The Wall Control – führt LAN-Sync und Art-Net zusammen (Main-Prozess)
// © oDerPaul – MIT-Lizenz
//
// Werte von Master und GrandMA liegen als Ebene ÜBER den Einstellungen: Sie gehen als „net“ an den Output und werden nie
// gespeichert. Fällt ein Signal aus, gelten nach 3 s wieder die Werte der App. Reihenfolge: App < Master < GrandMA.

const META = require('../shared/meta.js');
const { ArtNet } = require('./artnet.js');
const { LanSync } = require('./lansync.js');

const { NET, ROOM } = META;
const TICK_MS = 50;
const MASTER_MS = 100;        // Master bzw. wer GrandMA-Werte weitergibt: 10 Pakete pro Sekunde
const SLAVE_MS = 500;
const SYNC_FLASHES = ['strobe', 'strobeWhite', 'strobeColor', 'beatFlash', 'rgbBurst', 'blackoutFlash', 'beatCut'];
const AUDIO_MS = 1000;         // so lange gelten die Audio-Daten des Masters als „kommen an“
const COLOR = /^(#[0-9a-f]{6}|hsl\([\d.]{1,12},100%,50%\))$/i;
const HEX = /^#[0-9a-f]{6}$/i;
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
const cleanColors = (l) => (Array.isArray(l) ? l.slice(0, 8).filter((c) => COLOR.test(c)) : []);
const isRoom = (t) => ROOM.TYPES.some(([k]) => k === t);

class Net {
  // io: { settings(), toOutput(kanal, …), toControl(kanal, …), adoptRoom(room) }
  constructor(io) {
    this.io = io;
    this.moms = new Map();          // eigene gehaltene Flashes: id → { type, seen }
    this.live = { colors: ['#ffffff'], appColors: ['#ffffff'], exclusive: 0, bpm: 0 };   // letzter Stand vom Output
    this.master = null;             // zuletzt empfangener Master-Zustand (bleibt nach einem Ausfall für Farben/Genre)
    this.relay = null;              // GrandMA-Werte von einem anderen Rechner: { ch, at, ip }
    this.lastFx = '';
    this.scene = { want: 0, at: 0, done: 0 };
    this.sent = '';
    this.sentAt = this.infoAt = this.packetAt = 0;
    this.art = new ArtNet(() => this.dmxChanged());
    this.lan = new LanSync({
      body: () => this.body(),
      packet: (p, m) => this.packet(p, m),
      event: (e, age, p) => this.event(e, age, p),
      audio: (p, au) => this.audio(p, au),
    });
    this.audioAt = 0;               // letztes Audio-Paket vom Master
    this.clk = [];                  // Uhr-Vergleich mit dem Master: [Empfangszeit, Master-Uhr − eigene Uhr]
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  apply() {
    const s = this.io.settings();
    if (s.sync.role !== 'slave') this.master = null;
    if (s.sync.role === 'off') this.relay = null;
    this.lan.apply(s.sync);
    this.art.apply(s.artnet);
    this.push();
    this.lan.urgent();
    this.info(true);
  }
  // Einstellung in der App geändert: Nach einem Ausfall des Masters gilt wieder die eigene Wahl
  changed(p) {
    const m = this.master;
    if (m && Date.now() - m.at >= NET.LOST_MS) {
      if (p === 'palette' || p.startsWith('customColors')) m.colors = null;
      if (p === 'audio.genre') m.genre = '';
    }
    if (/^(palette|customColors|audio\.genre|master\.blackout|master\.wash|master\.cdTest|wash|countdown|surface)/.test(p)) this.tick();
  }
  stop() { clearInterval(this.timer); this.lan.close(); this.art.close(); }

  // ------------------------------------------------------------ vom eigenen Control-/Output-Fenster
  // true = erledigt, nicht weiterleiten
  cmd(name, arg) {
    const before = this.flashes().join();
    if (name === 'room') { this.room(arg); return true; }
    if (name === 'mom' && arg) {
      if (arg.on && SYNC_FLASHES.includes(arg.type)) this.moms.set(arg.id, { type: arg.type, seen: Date.now() });
      else if (!arg.on) this.moms.delete(arg.id);
    } else if (name === 'momAlive' && Array.isArray(arg)) {
      for (const [id, m] of this.moms) { if (arg.includes(id)) m.seen = Date.now(); else this.moms.delete(id); }
    } else if (name === 'momReset') this.moms.clear();
    if (this.flashes().join() !== before && this.isMaster()) this.lan.urgent();
    return false;
  }
  status(d) {
    if (!d) return true;
    if (d.kind === 'status') {
      this.live = d;
      return false;
    }
    if (d.kind === 'beat' || d.kind === 'switch') { if (this.isMaster()) this.lan.event({ k: d.kind }); return true; }
    if (d.kind === 'audio') {
      if (this.isMaster()) {
        const { kind, ...au } = d;
        this.lan.sendAudio(au);
      }
      return true;
    }
    if (d.kind === 'room') { this.room(d.type, d); return true; }
    return false;
  }

  // Raum-Effekt auslösen: hier und gleichzeitig auf allen anderen Rechnern
  room(type, d = {}) {
    if (!isRoom(type) && type !== 'hit' && type !== 'mark') return;
    const r = this.io.settings().room;
    const ev = {
      k: 'room', type, color: cleanColors([d.color || this.live.colors[0]])[0] || '#ffffff',
      speed: r.speed, power: r.power, width: r.width, offset: r.offset, bpm: this.live.bpm || 0, in: Math.round(d.in || 0),
    };
    this.io.toOutput('cmd', 'room', { ...ev, late: 0 });
    this.lan.event(ev);
  }

  isMaster() { return this.io.settings().sync.role === 'master'; }
  flashes() {
    const now = Date.now();
    for (const [id, m] of this.moms) if (now - m.seen > 1500) this.moms.delete(id);
    return [...new Set([...this.moms.values()].map((m) => m.type))].sort();
  }

  // ------------------------------------------------------------ Pakete
  body() {
    const s = this.io.settings(), own = s.artnet.forward ? this.art.live(Date.now()) : null;
    const b = { sf: s.surface, room: s.room };
    if (own) b.dmx = [...own];
    if (s.sync.role === 'master') {
      b.st = { c: cleanColors(this.live.appColors), x: this.live.exclusive | 0, g: s.audio.genre, b: !!s.master.blackout, m: this.flashes(), w: this.washOut(s), cd: this.cdOut(s) };
      b.tm = Date.now();            // Uhr des Masters (Countdown auf allen Rechnern gleichzeitig)
    }
    return b;
  }

  packet(p, m) {
    const s = this.io.settings();
    // Raum-Einmessung: der höhere Stand gewinnt, bei Gleichstand der Master
    if (m.room && typeof m.room === 'object') {
      const r = ROOM.clean(m.room), mine = s.room;
      const differs = Object.keys(r).some((k) => r[k] !== mine[k]);
      if (differs && (r.rev > mine.rev || (r.rev === mine.rev && p.role === 'master' && s.sync.role === 'slave'))) this.io.adoptRoom(r);
    }
    if (Array.isArray(m.dmx) && m.dmx.length === NET.CHANNELS.length && m.dmx.every((v) => Number.isInteger(v) && v >= 0 && v < 256)) {
      if (!this.relay || this.relay.id === p.id || Date.now() - this.relay.at > NET.LOST_MS) this.relay = { id: p.id, ip: p.ip, ch: m.dmx, at: Date.now() };
      this.dmxChanged();
    } else if (this.relay && this.relay.id === p.id) { this.relay = null; this.dmxChanged(); }
    if (p.role === 'master' && s.sync.role === 'slave' && m.st && typeof m.st === 'object') {
      // zwei Master im Netz: beim ersten bleiben
      if (this.master && this.master.id !== p.id && this.master.ip !== p.ip && Date.now() - this.master.at < NET.LOST_MS) return;
      const colors = cleanColors(m.st.c);
      this.master = {
        id: p.id, ip: p.ip, at: Date.now(),
        colors: colors.length ? colors : ['#ffffff'], exclusive: Math.min(2, Math.max(0, m.st.x | 0)),
        genre: META.GENRES.some((g) => g.id === m.st.g) ? m.st.g : '',
        black: !!m.st.b,
        moms: Array.isArray(m.st.m) ? SYNC_FLASHES.filter((t) => m.st.m.includes(t)) : [],
        wash: m.st.w && typeof m.st.w === 'object' && HEX.test(m.st.w.h)
          ? { hex: m.st.w.h, level: num(+m.st.w.l, 0.1, 1), fade: num(+m.st.w.f, 0.5, 10) } : null,
        cd: this.cdIn(m.st.cd),
      };
      this.clock(m.tm);
      this.push();
    }
  }

  event(e, age, p) {
    const s = this.io.settings();
    if (e.k === 'room' && (isRoom(e.type) || e.type === 'hit' || e.type === 'mark')) {
      const n = (v, d) => (Number.isFinite(v) ? v : d);
      const c = ROOM.clean(e);
      this.io.toOutput('cmd', 'room', {
        type: e.type, color: cleanColors([e.color])[0] || '#ffffff', speed: c.speed, power: c.power, width: c.width, offset: c.offset,
        bpm: n(e.bpm, 0), in: Math.min(5000, Math.max(0, n(e.in, 0))), late: age,
      });
      return;
    }
    if (p.role !== 'master' || s.sync.role !== 'slave' || !this.master || this.master.id !== p.id) return;
    if (e.k === 'switch' && s.sync.auto) this.io.toOutput('cmd', 'netSwitch');
    else if (e.k === 'beat' && s.sync.beat && !this.audioOn(s)) this.io.toOutput('cmd', 'netBeat');   // Audio-Daten bringen die Kicks schon mit
  }

  // Putzlicht / Dauerfarbe des Masters für die anderen Rechner
  washOut(s) {
    const w = META.WASH.clean(s.wash), id = s.master.wash, hex = META.WASH.hex(id, w);
    return hex ? { h: hex, l: id === 'clean' ? w.level : 1, f: w.fade } : 0;
  }

  // Countdown des Masters: nur solange scharf oder im Test, sonst 0 (der Slave nutzt dann seinen eigenen)
  cdOut(s) {
    const C = META.COUNTDOWN, c = C.clean(s.countdown), ts = +s.master.cdTest || 0, now = Date.now();
    const test = C.testOn(ts, now) || (ts > now && ts - now < 2000);
    return c.armed || test ? { c, t: C.time(c.at), ts: test ? ts : 0 } : 0;
  }
  cdIn(cd) {
    if (!cd || typeof cd !== 'object' || !Number.isFinite(+cd.t)) return null;
    return { c: META.COUNTDOWN.clean(cd.c), t: +cd.t, ts: Number.isFinite(+cd.ts) ? +cd.ts : 0 };
  }
  // Abstand der Uhren: Master-Uhr − eigene Uhr. Ein Paket kommt nie zu früh an, deshalb zählt der größte Wert der letzten
  // 20 s (das Paket mit der kürzesten Laufzeit). Springt eine Uhr, ist der alte Wert nach spätestens 20 s vergessen.
  clock(tm) {
    if (!Number.isFinite(+tm)) return;
    const now = Date.now();
    this.clk.push([now, +tm - now]);
    while (this.clk.length && (now - this.clk[0][0] > 20000 || this.clk.length > 200)) this.clk.shift();
  }
  clockOff() { return this.clk.length ? Math.max(...this.clk.map((x) => x[1])) : 0; }

  // Audio-Paket vom Master → Output (nur Slave mit „Audio vom Master“)
  audio(p, au) {
    const s = this.io.settings();
    if (p.role !== 'master' || s.sync.role !== 'slave' || !s.sync.audio) return;
    if (this.master && this.master.id !== p.id && Date.now() - this.master.at < NET.LOST_MS) return;   // zwei Master: beim ersten bleiben
    const f = (v) => num(+v, 0, 1);
    this.audioAt = Date.now();
    this.io.toOutput('cmd', 'netAudio', {
      b: f(au.b), m: f(au.m), h: f(au.h), c: f(au.c), bpm: num(+au.bpm, 0, 300),
      bc: Number.isInteger(au.bc) ? au.bc : 0, sc: Number.isInteger(au.sc) ? au.sc : 0, lb: num(+au.lb, 0, 60000), ls: num(+au.ls, 0, 60000),
    });
  }
  audioOn(s) { return s.sync.audio && Date.now() - this.audioAt < AUDIO_MS; }

  // ------------------------------------------------------------ GrandMA
  // eigener Art-Net-Empfang geht vor, sonst die von einem anderen Rechner weitergereichten Werte
  dmx(now = Date.now()) {
    const own = this.art.live(now);
    if (own) return { ch: own, ip: this.art.from, relay: false };
    const r = this.relay;
    return r && now - r.at < NET.LOST_MS ? { ch: r.ch, ip: r.ip, relay: true } : null;
  }
  dmxChanged() {
    const now = Date.now(), d = this.dmx(now);
    const v = d ? NET.decode(d.ch) : null;
    // Decken-Flash: einmal beim Erreichen des Bereichs
    const fx = v ? v.fx : '';
    if (fx === 'shot' && this.lastFx !== 'shot') this.io.toOutput('cmd', 'shot', 0);
    this.lastFx = fx;
    // Szene: erst wenn der Wert 80 ms steht, damit ein Fader unterwegs nicht alle Szenen abruft
    if (v && v.scene !== this.scene.want) { this.scene.want = v.scene; this.scene.at = now; }
    const own = this.io.settings().artnet.forward ? this.art.live(now) : null, key = own ? own.join() : '';
    if (key !== this.forwarded) { this.forwarded = key; if (now - this.packetAt >= 20) { this.packetAt = now; this.lan.urgent(); } }
    this.push();
  }

  // ------------------------------------------------------------ Takt
  tick() {
    const now = Date.now(), s = this.io.settings();
    const d = this.dmx(now);
    if (!d && this.lastFx) this.lastFx = '';
    if (d && this.scene.want !== this.scene.done && now - this.scene.at >= 80) {
      this.scene.done = this.scene.want;
      if (this.scene.want) this.io.toControl('net:scene', this.scene.want - 1);
    }
    const every = s.sync.role === 'master' || (s.artnet.forward && this.art.live(now)) ? MASTER_MS : SLAVE_MS;
    const state = this.isMaster() ? JSON.stringify(this.body().st) : '';
    if (state !== this.lastState) { this.lastState = state; this.packetAt = now; this.lan.urgent(); }   // Blackout, Farben, Genre sofort
    else if (now - this.packetAt >= every - 5) { this.packetAt = now; this.lan.send(); }
    this.push();
    this.info();
  }

  // Ebene für den Output: nur bei Änderung, sonst zweimal pro Sekunde (neu geladenes Output-Fenster)
  push() {
    const now = Date.now(), c = this.io.settings().sync, m = this.master;
    const on = !!m && now - m.at < NET.LOST_MS;
    const d = this.dmx(now);
    const o = {
      dmx: d ? NET.decode(d.ch) : null,
      sync: m ? {
        on,
        colors: c.colors ? m.colors : null, exclusive: m.exclusive,
        genre: c.genre ? m.genre : '',
        black: on && c.flashes && m.black, moms: on && c.flashes ? m.moms : [],
        wash: on && c.wash ? m.wash : null,
        cd: on && c.countdown && m.cd ? { ...m.cd, off: this.clockOff() } : null,
        auto: on && c.auto,
      } : null,
    };
    const str = JSON.stringify(o);
    if (str === this.sent && now - this.sentAt < 500) return;
    this.sent = str;
    this.sentAt = now;
    this.io.toOutput('net', o);
  }

  // Status fürs Control-Fenster
  info(force) {
    const now = Date.now();
    if (!force && now - this.infoAt < 100) return;
    const s = this.io.settings(), c = s.sync, peers = this.lan.online(now), m = this.master, d = this.dmx(now);
    const masters = peers.filter((p) => p.role === 'master');
    const str = JSON.stringify({
      sync: {
        role: c.role, error: this.lan.error || this.lan.sendError,
        ok: c.role === 'slave' ? !!m && now - m.at < NET.LOST_MS : peers.length > 0,
        master: m ? m.ip : '', lost: !!m && now - m.at >= NET.LOST_MS,
        black: !!m && now - m.at < NET.LOST_MS && c.flashes && m.black,
        peers: peers.map((p) => ({ ip: p.ip, role: p.role, surface: p.surface })),
        twoMasters: c.role === 'master' ? masters.length > 0 : masters.length > 1,
        version: now - this.lan.mismatch < 5000,
        audio: c.role === 'slave' && c.audio ? (now - this.audioAt < AUDIO_MS ? 'ok' : 'wait') : '',
      },
      art: this.art.info(now),
      dmx: d ? { ch: [...d.ch], ip: d.ip, relay: d.relay } : null,
    });
    if (!force && str === this.lastInfo && now - this.infoAt < 1000) return;
    this.lastInfo = str;
    this.infoAt = now;
    this.io.toControl('net:info', JSON.parse(str));
  }
}

module.exports = { Net };
