// The Wall Control – LAN-Sync zwischen mehreren Rechnern (Main-Prozess, nur UDP im lokalen Netz)
// © oDerPaul – MIT-Lizenz
//
// Jeder Teilnehmer schickt regelmäßig seinen vollen Zustand, der Master zehnmal pro Sekunde. Geht ein Paket verloren,
// steht alles Nötige im nächsten. Änderungen (Flashes, Blackout) gehen sofort raus und werden zweimal wiederholt.
// Ereignisse (Raum-Übergabe, Beat, Wechsel) hängen 300 ms lang an jedem Paket und werden beim Empfänger nur einmal ausgelöst.
// Der Master schickt außerdem ~50× pro Sekunde ein kleines Audio-Paket (Pegel, Kick-Zähler, BPM) ohne Paketnummer:
// Es läuft neben den Zustandspaketen her und wird nur von bekannten Partnern angenommen.

const dgram = require('dgram');
const os = require('os');
const { LOST_MS } = require('../shared/meta.js').NET;

const MAGIC = 'TWC', VERSION = 1;
const RETRY_MS = 5000;
const EVENT_MS = 300;
const MAX_PEERS = 16;

// Broadcast-Adresse jeder Netzwerkkarte (255.255.255.255 ginge unter Windows nur über eine davon raus)
function broadcasts() {
  const set = new Set();
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) {
      if (i.family !== 'IPv4' || i.internal) continue;
      const a = i.address.split('.').map(Number), m = i.netmask.split('.').map(Number);
      set.add(a.map((x, k) => (x & m[k]) | (~m[k] & 255)).join('.'));
    }
  }
  return [...set];
}

class LanSync {
  // cb.body() → Inhalt für das nächste Paket · cb.packet(peer, msg) · cb.event(ev, alterMs, peer) · cb.audio(peer, daten)
  constructor(cb) {
    this.cb = cb;
    this.sock = null;
    this.retry = null;
    this.key = '';
    this.peers = new Map();
    this.events = [];
    this.error = '';
    this.sendError = '';
    this.mismatch = 0;
    this.n = 0;
    this.newId();
  }

  // Neue Kennung je Start: Der Empfänger beginnt damit wieder bei Paket 0
  newId() { this.id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); this.n = 0; this.evN = 0; }

  apply(cfg) {
    this.cfg = cfg;
    const key = cfg.role === 'off' ? '' : `${cfg.role}:${cfg.port}`;
    if (key === this.key) return;
    this.close();
    this.key = key;
    if (key) { this.newId(); this.open(); }
  }

  open() {
    this.retry = null;
    const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    this.sock = s;
    s.on('message', (buf, r) => { if (this.sock === s) this.receive(buf, r); });
    s.on('error', (e) => {
      if (this.sock !== s) return;
      this.sock = null;
      this.ready = false;
      try { s.close(); } catch (_) { /* schon zu */ }
      this.error = e.code === 'EADDRINUSE' || e.code === 'EACCES'
        ? `Port ${this.cfg.port} ist auf diesem PC belegt – bitte auf allen Rechnern einen anderen wählen.` : e.message;
      this.retry = setTimeout(() => this.open(), RETRY_MS);
    });
    s.bind(this.cfg.port, '0.0.0.0', () => {
      if (this.sock !== s) return;
      s.setBroadcast(true);
      this.ready = true;
      this.error = '';
      this.urgent();
    });
  }

  close() {
    clearTimeout(this.retry);
    this.retry = null;
    const s = this.sock;
    this.sock = null;
    this.ready = false;
    this.error = this.sendError = '';
    this.peers.clear();
    this.events = [];
    if (s) try { s.close(); } catch (_) { /* schon zu */ }
  }

  send() {
    if (!this.ready) return;
    const now = Date.now();
    this.events = this.events.filter((e) => now - e.at < EVENT_MS);
    const buf = Buffer.from(JSON.stringify({
      a: MAGIC, v: VERSION, id: this.id, n: ++this.n, r: this.cfg.role === 'master' ? 'm' : 's', ...this.cb.body(),
      ev: this.events.map((e) => ({ i: e.i, t: now - e.at, ...e.ev })),
    }));
    if (!this.addrs || now - this.addrsAt > 5000) { this.addrs = broadcasts(); this.addrsAt = now; }
    const to = this.cfg.target ? this.cfg.target.split(', ') : this.addrs;
    if (!to.length) this.sendError = 'Keine Netzwerkverbindung gefunden.';
    for (const ip of to) this.sock.send(buf, this.cfg.port, ip, (e) => { this.sendError = e ? `Senden an ${ip} nicht möglich (${e.code || e.message}).` : ''; });
  }
  // Audio-Daten des Masters: klein, häufig, ohne Wiederholung (das nächste Paket folgt nach 20 ms)
  sendAudio(au) {
    if (!this.ready || !this.addrs) return;
    const buf = Buffer.from(JSON.stringify({ a: MAGIC, v: VERSION, id: this.id, r: 'm', au }));
    const to = this.cfg.target ? this.cfg.target.split(', ') : this.addrs;
    for (const ip of to) this.sock.send(buf, this.cfg.port, ip, () => {});
  }
  // sofort, mit Wiederholungen gegen Paketverlust
  urgent() {
    this.send();
    for (const ms of [15, 45]) setTimeout(() => this.send(), ms);
  }
  event(ev) {
    if (!this.ready) return;
    this.events.push({ i: ++this.evN, at: Date.now(), ev });
    if (this.events.length > 8) this.events.shift();
    this.urgent();
  }

  receive(buf, r) {
    if (buf.length > 8192) return;
    let m;
    try { m = JSON.parse(buf.toString('utf8')); } catch (_) { return; }
    if (!m || m.a !== MAGIC || typeof m.id !== 'string' || m.id.length > 40 || m.id === this.id) return;
    const now = Date.now();
    if (m.v !== VERSION) { this.mismatch = now; return; }
    if (m.au && typeof m.au === 'object') {
      const q = this.peers.get(m.id);
      if (q && this.cb.audio) this.cb.audio(q, m.au);
      return;
    }
    const role = m.r === 'm' ? 'master' : 'slave', surface = m.sf === 'ceiling' ? 'ceiling' : 'wall';
    let p = this.peers.get(m.id);
    if (!p) {
      // Partner neu gestartet: alten Eintrag derselben Maschine sofort ersetzen
      for (const [id, q] of this.peers) if (q.ip === r.address && q.role === role && q.surface === surface) this.peers.delete(id);
      if (this.peers.size >= MAX_PEERS) return;
      p = { id: m.id, ip: r.address, n: 0, done: new Set() };
      this.peers.set(m.id, p);
    }
    if (!(Number.isFinite(m.n) && m.n > p.n)) return;      // doppelt (mehrere Netzwerkkarten) oder überholt
    Object.assign(p, { n: m.n, seen: now, role, surface });
    this.cb.packet(p, m);
    for (const e of Array.isArray(m.ev) ? m.ev.slice(0, 8) : []) {
      if (!e || !Number.isInteger(e.i) || p.done.has(e.i)) continue;
      p.done.add(e.i);
      if (p.done.size > 64) p.done.delete(p.done.values().next().value);
      this.cb.event(e, Math.min(EVENT_MS * 2, Math.max(0, +e.t || 0)), p);
    }
  }

  online(now) {
    for (const [id, p] of this.peers) if (now - p.seen > 15000) this.peers.delete(id);
    return [...this.peers.values()].filter((p) => now - p.seen < LOST_MS);
  }
}

module.exports = { LanSync };
