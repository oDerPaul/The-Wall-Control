// The Wall Control – Art-Net-Empfänger für GrandMA2 & Co. (Main-Prozess, Windows + Linux)
// © oDerPaul – MIT-Lizenz
//
// Lauscht auf UDP 6454 und reicht die 10 Kanäle ab der Startadresse weiter. Der Port wird immer geteilt geöffnet:
// Exklusiv geöffnet könnte ein später gestartetes Resolume ihn nicht mehr nutzen (LED-Ausgabe!). Beim Teilen erhalten beide
// Programme Broadcast-Pakete, direkt adressierte aber nur das zuerst gestartete. Deshalb lassen wir anderen den Vortritt.
// Hält ein Programm den Port exklusiv, wird das gemeldet und regelmäßig neu versucht.

const dgram = require('dgram');
const { execFile } = require('child_process');
const { CHANNELS, LOST_MS } = require('../shared/meta.js').NET;

const PORT = 6454;
const RETRY_MS = 5000;
const CHECK_MS = 15000;    // so oft nachsehen, ob inzwischen ein anderes Programm den Port nutzt (nur Windows)
const COUNT = CHANNELS.length;

// ArtDmx-Paket → { uni: 15-Bit-Portadresse, data } oder null
function parse(buf) {
  if (buf.length < 20 || buf.toString('latin1', 0, 8) !== 'Art-Net\0' || buf.readUInt16LE(8) !== 0x5000) return null;
  const len = Math.min(buf.readUInt16BE(16), buf.length - 18, 512);
  return { uni: buf[14] | ((buf[15] & 0x7f) << 8), data: buf.subarray(18, 18 + len) };
}
const uniName = (u) => `${u >> 8}.${(u >> 4) & 15}.${u & 15}`;   // Net.Subnet.Universum

// Name eines ANDEREN Programms, das den Port nutzt (nur Windows, sonst '')
function portUser(port, cb) {
  if (process.platform !== 'win32') { cb(''); return; }
  const opt = { windowsHide: true, timeout: 5000 };
  execFile('netstat', ['-ano', '-p', 'UDP'], opt, (err, out) => {
    const pid = err ? '' : out.split('\n').map((l) => l.trim().split(/\s+/))
      .filter((c) => c[0] === 'UDP' && c[1] && c[1].endsWith(':' + port)).map((c) => c[c.length - 1])
      .find((p) => /^\d+$/.test(p) && +p !== process.pid);
    if (!pid) { cb(''); return; }
    execFile('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], opt, (e2, o2) => {
      const m = !e2 && /^"([^"]+)"/m.exec(o2);
      cb(m ? m[1] : 'ein anderes Programm');
    });
  });
}

class ArtNet {
  // onData(Uint8Array mit 10 Werten)
  constructor(onData) {
    this.onData = onData;
    this.sock = null;
    this.retry = null;
    this.check = null;
    this.cfg = null;
    this.free();
    this.clear();
  }

  free() { this.error = ''; this.busy = false; this.owner = ''; }
  clear() {
    this.ch = null;           // letzte 10 Werte
    this.from = '';           // Absender, auf den wir eingerastet sind
    this.seen = 0;            // Zeitpunkt des letzten passenden Pakets
    this.short = false;       // Paket zu kurz für die Startadresse
    this.others = new Map();  // „Universum von IP“ → Zeitpunkt: Daten, die nicht zur Einstellung passen
  }

  apply(cfg) {
    const was = this.cfg;
    this.cfg = { ...cfg, uni: (cfg.net << 8) | (cfg.subnet << 4) | cfg.universe };
    if (was && ['uni', 'address', 'source'].some((k) => was[k] !== this.cfg[k])) this.clear();
    if (!cfg.on) this.close();
    else if (!this.sock && !this.retry) this.open();
  }

  open() {
    clearTimeout(this.retry);
    this.retry = null;
    const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    this.sock = s;
    s.on('message', (buf, r) => { if (this.sock === s) this.receive(buf, r); });
    s.on('error', (e) => {
      if (this.sock !== s) return;
      this.sock = null;
      try { s.close(); } catch (_) { /* schon zu */ }
      this.busy = e.code === 'EADDRINUSE' || e.code === 'EACCES';
      this.error = this.busy ? '' : e.message;
      if (this.busy) portUser(PORT, (name) => { this.owner = name; });
      this.retry = setTimeout(() => { if (this.cfg.on) this.open(); }, RETRY_MS);
    });
    s.bind(PORT, '0.0.0.0', () => {
      if (this.sock !== s) return;
      this.free();
      this.watch(s, true);
    });
  }

  // Teilt sich inzwischen jemand den Port mit uns? Dann neu öffnen, damit direkte Pakete bei ihm ankommen
  watch(s, first) {
    clearTimeout(this.check);
    portUser(PORT, (name) => {
      if (this.sock !== s) return;
      const fresh = name && !this.owner && !first;
      this.owner = name;
      if (fresh) {
        this.sock = null;
        s.close(() => { if (this.cfg.on && !this.sock) this.open(); });
        return;
      }
      if (process.platform === 'win32') this.check = setTimeout(() => this.watch(s, false), CHECK_MS);
    });
  }

  close() {
    clearTimeout(this.check);
    clearTimeout(this.retry);
    this.retry = null;
    const s = this.sock;
    this.sock = null;
    if (s) try { s.close(); } catch (_) { /* schon zu */ }
    this.free();
    this.clear();
  }

  receive(buf, r) {
    const p = parse(buf), now = Date.now();
    if (!p) return;
    const c = this.cfg;
    const wrongIp = c.source && r.address !== c.source;
    const second = this.from && this.from !== r.address && now - this.seen < LOST_MS;   // zweites Pult: beim ersten bleiben
    if (p.uni !== c.uni || wrongIp || second) {
      const k = `${uniName(p.uni)} von ${r.address}`;
      if (this.others.size < 24 || this.others.has(k)) this.others.set(k, now);
      return;
    }
    this.short = p.data.length < c.address - 1 + COUNT;
    if (this.short) return;
    this.from = r.address;
    this.seen = now;
    this.ch = Uint8Array.from(p.data.subarray(c.address - 1, c.address - 1 + COUNT));
    this.onData(this.ch);
  }

  // gültige Werte oder null (Signal weg)
  live(now) { return this.ch && now - this.seen < LOST_MS ? this.ch : null; }

  info(now) {
    for (const [k, t] of this.others) if (now - t > 5000) this.others.delete(k);
    const on = !!(this.cfg && this.cfg.on);
    return {
      state: !on ? 'off' : this.busy ? 'busy' : this.error ? 'error' : this.live(now) ? 'ok' : this.seen ? 'lost' : 'wait',
      owner: this.owner, error: this.error, from: this.from, short: this.short,
      others: [...this.others.keys()].slice(0, 4),
    };
  }
}

module.exports = { ArtNet };
