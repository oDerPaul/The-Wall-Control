// The Wall Control – Art-Net-Ausgang der LED-Decke (Main-Prozess, Windows + Linux, ersetzt Resolume)
// © oDerPaul – MIT-Lizenz
//
// Das Output-Fenster schickt sein fertiges Deckenbild (1 Pixel = 1 LED) etwa 40-mal pro Sekunde hierher. Ein eigener Takt
// sendet immer das neueste Bild als ArtDmx per Unicast an die Controller – gleichmäßig, auch wenn der Renderer kurz hakt.
// Die Zuordnung LED → Universum/Kanal wird bei jeder Änderung einmal vorberechnet; pro Bild bleibt nur Kopieren.
// Gesendet wird von einem eigenen Socket mit beliebigem Absender-Port: Der Art-Net-Empfang (GrandMA, Port 6454) bleibt frei.

const dgram = require('dgram');
const { PIXMAP, CEILING } = require('../shared/meta.js');

const PORT = 6454;
const HEAD = 18;                      // ArtDmx-Kopf
const TEST_MAX_MS = 10 * 60 * 1000;   // Testmuster schalten sich spätestens nach 10 min selbst ab
const STALE_MS = 1000;                // so lange ohne neues Bild → Hinweis (das letzte Bild wird weiter gesendet)
const TEST_LEVEL = 140;               // Testmuster mit gut halber Helligkeit (Netzteile)
const SEG_COLORS = [[0, 255, 0], [0, 0, 255], [255, 0, 255], [255, 255, 0], [0, 255, 255], [255, 96, 0], [255, 0, 0], [255, 255, 255]];

// Kopf eines ArtDmx-Pakets für ein Universum (15 Bit: Net · Subnet · Universum)
function header(buf, off, uni, len) {
  buf.write('Art-Net\0', off, 'latin1');
  buf.writeUInt16LE(0x5000, off + 8);    // OpDmx
  buf[off + 10] = 0; buf[off + 11] = 14; // Protokoll 14
  buf[off + 12] = 1;                     // Sequenz (wird pro Bild hochgezählt)
  buf[off + 13] = 0;                     // physischer Port
  buf[off + 14] = uni & 0xff;            // SubUni
  buf[off + 15] = (uni >> 8) & 0x7f;     // Net
  buf.writeUInt16BE(len, off + 16);
}

class PixOut {
  // opt.port: Zielport (Tests) · opt.info(d): Zustand für das Control-Fenster, einmal pro Sekunde
  constructor(opt = {}) {
    this.port = opt.port || PORT;
    this.onInfo = opt.info || (() => {});
    this.sock = null;
    this.timer = null;
    this.cfg = PIXMAP.clean({});
    this.size = CEILING.size({});
    this.surface = 'wall';
    this.ctrls = [];
    this.frame = null;        // letztes Bild vom Output: { data, at }
    this.test = null;         // { mode, arg, at }
    this.sent = 0; this.frames = 0; this.fps = 0; this.pps = 0;
    this.statAt = Date.now();
    this.build();
    this.infoTimer = setInterval(() => this.report(), 1000);
  }

  apply(cfg, ceiling, surface) {
    this.cfg = PIXMAP.clean(cfg);
    this.size = CEILING.size(ceiling);
    this.surface = surface;
    this.build();
    this.schedule();
    this.report();
  }

  // ------------------------------------------------------------ Zuordnung vorberechnen
  build() {
    const { L, N, vert } = this.size;
    const W = vert ? N : L;
    this.W = W; this.H = vert ? L : N;
    if (this.frame && this.frame.data.length !== this.W * this.H * 4) this.frame = null;
    this.testBuf = new Uint8Array(this.W * this.H * 4);
    this.ctrls = this.cfg.ctrls.map((c) => {
      const lay = PIXMAP.layout(c, L, N);
      const ch = c.chans, idx = new Map(lay.list.map((u, i) => [u, i]));
      const size = HEAD + ch, total = lay.list.length * size;
      const bufs = [Buffer.alloc(total), Buffer.alloc(total)];    // abwechselnd füllen: ein laufender Versand wird nie überschrieben
      for (const b of bufs) lay.list.forEach((u, i) => header(b, i * size, u, ch));
      const src = new Int32Array(lay.px), dst = new Int32Array(lay.px * 3);
      const perm = [...c.order].map((x) => 'RGB'.indexOf(x));
      const segOf = [];
      let j = 0;
      c.ports.forEach((p, k) => {
        const lp = lay.ports[k], start = j;
        segOf.push(p.segs);
        for (const g of p.segs) {
          const dir = g.b >= g.a ? 1 : -1;
          for (let n = g.a; ; n += dir) {
            // Quelle: Pixel im Deckenbild (oder -1 = außerhalb → schwarz)
            const s = g.s - 1, u = n - 1;
            src[j] = s < N && u < L ? (vert ? u * W + s : s * W + u) * 4 : -1;
            // Ziel: Pixel eines Ports liegen ab seinem Startkanal lückenlos hintereinander
            const q = j - start;
            for (let co = 0; co < 3; co++) {
              const chan = lp.off + q * 3 + co, uni = lp.uni + Math.floor(chan / ch);
              dst[j * 3 + co] = idx.get(uni) * size + HEAD + (chan % ch);
            }
            j++;
            if (n === g.b) break;
          }
        }
      });
      return { c, lay, size, bufs, flip: 0, src, dst, perm, segOf, seq: 0, err: '', errAt: 0, unis: lay.list.length };
    });
  }

  // Bild vom Output-Fenster (RGBA, Breite × Höhe wie das Deckenbild)
  setFrame(data, w, h) {
    if (w !== this.W || h !== this.H || !data || data.length < w * h * 4) return;
    this.frame = { data, at: Date.now() };
  }

  setTest(t) {
    this.test = t && t.mode ? { mode: String(t.mode), arg: t.arg, at: Date.now() } : null;
    this.schedule();
    this.report();
  }

  active() { return !!this.test || (this.cfg.on && this.surface === 'ceiling'); }
  targets() { return this.ctrls.filter((x) => x.c.on && x.c.ip && x.unis); }

  // ------------------------------------------------------------ Takt (nachgeführt, damit 40/44 Hz im Mittel exakt stimmen)
  schedule() {
    if (!this.active() || !this.targets().length) {
      clearTimeout(this.timer); this.timer = null;
      return;
    }
    if (!this.sock) {
      const s = dgram.createSocket('udp4');
      s.on('error', (e) => { for (const x of this.ctrls) { x.err = e.message; x.errAt = Date.now(); } });
      this.sock = s;
    }
    if (this.timer) return;
    let next = Date.now();
    const loop = () => {
      this.timer = null;
      if (!this.active() || !this.targets().length) return;
      this.tick();
      const now = Date.now(), iv = 1000 / this.cfg.fps;
      next += iv;
      if (next < now - iv) next = now;        // weit zurück (z. B. nach Standby): nicht nachholen
      this.timer = setTimeout(loop, Math.max(0, next - now));
    };
    this.timer = setTimeout(loop, 0);
  }

  tick() {
    const now = Date.now();
    if (this.test && now - this.test.at > TEST_MAX_MS) this.test = null;
    let rgba;
    if (this.test) rgba = this.renderTest(now);
    else if (this.frame) rgba = this.frame.data;
    else return;
    for (const x of this.targets()) this.send(x, rgba);
    this.frames++;
  }

  send(x, rgba) {
    x.flip ^= 1;
    const out = x.bufs[x.flip], { src, dst, perm } = x;
    const p0 = perm[0], p1 = perm[1], p2 = perm[2];
    for (let j = 0, d = 0; j < src.length; j++, d += 3) {
      const s = src[j];
      if (s < 0) { out[dst[d]] = 0; out[dst[d + 1]] = 0; out[dst[d + 2]] = 0; continue; }
      out[dst[d]] = rgba[s + p0]; out[dst[d + 1]] = rgba[s + p1]; out[dst[d + 2]] = rgba[s + p2];
    }
    x.seq = x.seq % 255 + 1;                  // 1…255 (0 hieße: Sequenz aus)
    for (let off = 0; off < out.length; off += x.size) {
      out[off + 12] = x.seq;
      this.sock.send(out, off, x.size, this.port, x.c.ip, (e) => {
        if (e) { x.err = `Senden an ${x.c.ip} nicht möglich (${e.code || e.message}).`; x.errAt = Date.now(); }
      });
      this.sent++;
    }
  }

  // ------------------------------------------------------------ Testmuster (im Deckenraum, laufen durch dieselbe Zuordnung)
  renderTest(now) {
    const b = this.testBuf, { L, N, vert } = this.size, W = this.W, t = now - this.test.at;
    b.fill(0);
    const put = (s, u, c, k = 1) => {
      if (s < 0 || s >= N || u < 0 || u >= L) return;
      const i = (vert ? u * W + s : s * W + u) * 4;
      b[i] = c[0] * k; b[i + 1] = c[1] * k; b[i + 2] = c[2] * k;
    };
    const lv = TEST_LEVEL / 255;
    // Verlauf grün (LED 1, vorne) → rot (Bahn-Ende): zeigt Lage und Laufrichtung einer Bahn
    const strip = (s) => { for (let u = 0; u < L; u++) { const f = u / (L - 1 || 1); put(s, u, [255 * f, 255 * (1 - f), 0], lv); } };
    const { mode, arg } = this.test;
    if (mode === 'rgbw') {
      const c = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 255]][Math.floor(t / 1000) % 4];
      for (let s = 0; s < N; s++) for (let u = 0; u < L; u++) put(s, u, c, lv);
    } else if (mode === 'strips') {
      strip(Math.floor(t / 600) % N);
    } else if (mode === 'strip') {
      if (Math.floor(t / 500) % 2 === 0) strip((arg | 0) - 1);
    } else if (mode === 'port' && arg) {
      // Segmente eines Ports in eigenen Farben (1 grün, 2 blau, …), dazu ein weißer Lichtpunkt in Datenrichtung
      const x = this.ctrls[arg.c | 0], segs = x && x.segOf[arg.p | 0];
      if (segs && segs.length) {
        const total = segs.reduce((n, g) => n + PIXMAP.segLen(g), 0);
        const head = Math.floor(((t / 3000) % 1) * total);
        let q = 0;
        segs.forEach((g, i) => {
          const dir = g.b >= g.a ? 1 : -1;
          for (let n = g.a; ; n += dir, q++) {
            const d = head - q;
            if (d >= 0 && d < 12) put(g.s - 1, n - 1, [255, 255, 255], 1 - d / 12);
            else put(g.s - 1, n - 1, SEG_COLORS[i % SEG_COLORS.length], lv * 0.6);
            if (n === g.b) break;
          }
        });
      }
    }
    return b;
  }

  // ------------------------------------------------------------ Zustand fürs Control-Fenster
  info() {
    const now = Date.now(), list = this.ctrls.map((x) => ({
      name: x.c.name, ip: x.c.ip, on: x.c.on, unis: x.unis, px: x.lay.px,
      first: x.unis ? PIXMAP.uniName(x.lay.first) : '', last: x.unis ? PIXMAP.uniName(x.lay.last) : '',
      err: now - x.errAt < 3000 ? x.err : '',
    }));
    const targets = this.targets();
    let state = 'ok';
    if (!this.cfg.on && !this.test) state = 'off';
    else if (!this.test && this.surface !== 'ceiling') state = 'wall';
    else if (!targets.length) state = 'nocfg';
    else if (list.some((c) => c.err)) state = 'err';
    else if (!this.test && (!this.frame || now - this.frame.at > STALE_MS)) state = 'wait';
    return {
      state, fps: this.fps, pps: this.pps, test: this.test ? { mode: this.test.mode, arg: this.test.arg } : null,
      universes: targets.reduce((n, x) => n + x.unis, 0), ctrls: list,
    };
  }
  report() {
    const now = Date.now(), dt = (now - this.statAt) / 1000;
    if (dt >= 0.5) {
      this.fps = Math.round(this.frames / dt);
      this.pps = Math.round(this.sent / dt);
      this.frames = this.sent = 0;
      this.statAt = now;
    }
    this.onInfo(this.info());
  }

  close() {
    clearTimeout(this.timer); this.timer = null;
    clearInterval(this.infoTimer);
    if (this.sock) try { this.sock.close(); } catch (_) { /* schon zu */ }
    this.sock = null;
  }
}

module.exports = { PixOut, header };
