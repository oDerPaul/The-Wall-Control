// Kurztest für den Art-Net-Ausgang der Decke: simulierter Controller auf diesem Rechner (UDP, Port 26454).
// Prüft Vorlage, Universen, Farbreihenfolge, Laufrichtung, Trennstelle, 512-Kanal-Modus und den Sende-Takt.
// Läuft im GitHub-Build unter Linux. Aufruf: node scripts/test-pixmap.js
const assert = require('assert');
const dgram = require('dgram');
const { PIXMAP } = require('../src/shared/meta.js');
const { PixOut } = require('../src/main/pixmap.js');

const PORT = 26454, L = 640, N = 24;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- Vorlage „1,5 Bahnen je Port“
const tpl = PIXMAP.template(N, L, 2);
assert.strictEqual(tpl.length, 2);
assert.strictEqual(tpl[0].ports.length, 8, 'Controller 1: 8 Ports');
assert.deepStrictEqual(tpl[0].ports[0].segs, [{ s: 1, a: 1, b: 640 }, { s: 2, a: 640, b: 321 }], 'Port 1: Bahn 1 ganz, Bahn 2 hinten → Mitte');
assert.deepStrictEqual(tpl[0].ports[1].segs, [{ s: 2, a: 320, b: 1 }, { s: 3, a: 1, b: 640 }], 'Port 2: Bahn 2 Mitte → vorne, Bahn 3 ganz');
assert.deepStrictEqual(tpl[1].ports[0].segs[0], { s: 13, a: 1, b: 640 }, 'Controller 2 beginnt mit Bahn 13');
assert.deepStrictEqual(tpl[1].ports[7].segs[1], { s: 24, a: 1, b: 640 }, 'Controller 2 endet mit Bahn 24');
// jede LED der Decke genau einmal
const seen = new Set();
for (const c of tpl) for (const p of c.ports) for (const g of p.segs) {
  for (let n = Math.min(g.a, g.b); n <= Math.max(g.a, g.b); n++) {
    const k = g.s + ':' + n;
    assert(!seen.has(k), 'doppelt belegt: ' + k);
    seen.add(k);
  }
}
assert.strictEqual(seen.size, N * L, 'alle LEDs belegt');

// ---------------------------------------------------------------- Universen
const lay = PIXMAP.layout(tpl[0], L, N);
assert.strictEqual(lay.universes, 48, '960 Pixel je Port = 6 Universen, 8 Ports = 48');
assert.deepStrictEqual(lay.ports.map((p) => p.uni), [0, 6, 12, 18, 24, 30, 36, 42]);
const flow = PIXMAP.layout({ ...tpl[0], uniMode: 'flow' }, L, N);
assert.strictEqual(flow.universes, 46, 'fortlaufend: 7680 Pixel = 46 Universen');
assert.deepStrictEqual([flow.ports[1].uni, flow.ports[1].off], [5, 330], 'Port 2 beginnt mitten in Universum 5');
const fixed = PIXMAP.layout({ ...tpl[0], perPort: 8 }, L, N);
assert.deepStrictEqual(fixed.ports.map((p) => p.uni), [0, 8, 16, 24, 32, 40, 48, 56], 'feste 8 Universen je Port');
assert.strictEqual(PIXMAP.layout({ ...tpl[0], perPort: 4 }, L, N).warn.length, 8, 'zu wenige Universen je Port → Warnung');
assert.strictEqual(PIXMAP.layout({ ...tpl[1], subnet: 3 }, L, N).first, 48, 'Start-Universum 0.3.0 = 48');
assert.strictEqual(PIXMAP.clashes([{ ...tpl[0], ip: '10.0.0.5' }, { ...tpl[1], ip: '10.0.0.5' }], L, N).length, 1, 'gleiche IP + gleiche Universen → Konflikt');
assert.deepStrictEqual(PIXMAP.clashes([{ ...tpl[0], ip: '10.0.0.5' }, { ...tpl[1], ip: '10.0.0.6' }], L, N), []);

// ---------------------------------------------------------------- Senden an einen simulierten Controller
// Testbild: Pixel (Bahn s, LED u) = R s, G u & 255, B u >> 8 → aus jedem empfangenen Wert lässt sich die Herkunft ablesen
const frame = new Uint8Array(L * N * 4);
for (let s = 0; s < N; s++) for (let u = 0; u < L; u++) { const i = (s * L + u) * 4; frame[i] = s; frame[i + 1] = u & 255; frame[i + 2] = u >> 8; frame[i + 3] = 255; }

function listen() {
  const sock = dgram.createSocket('udp4'), got = new Map(), times = [];
  sock.on('message', (b) => {
    if (b.toString('latin1', 0, 8) !== 'Art-Net\0' || b.readUInt16LE(8) !== 0x5000) return;
    const uni = b[14] | (b[15] << 8);
    got.set(uni, Buffer.from(b.subarray(18, 18 + b.readUInt16BE(16))));
    if (uni === 0) times.push(process.hrtime.bigint());
  });
  return new Promise((r) => sock.bind(PORT, '127.0.0.1', () => r({ sock, got, times })));
}

(async () => {
  const rx = await listen();
  const out = new PixOut({ port: PORT });
  const ctrls = [
    { ...tpl[0], ip: '127.0.0.1', order: 'GRB' },
    { ...tpl[1], ip: '127.0.0.1', order: 'BGR', subnet: 4, chans: 512 },     // eigener Bereich ab 0.4.0, 512 Kanäle lückenlos
  ];
  out.apply({ on: true, fps: 44, ctrls }, { strips: N, px: L, orient: 'h' }, 'ceiling');
  // wie das Output-Fenster: neues Bild alle 25 ms
  const feed = setInterval(() => out.setFrame(frame, L, N), 25);
  out.setFrame(frame, L, N);
  await wait(300);
  rx.times.length = 0;
  await wait(2000);
  clearInterval(feed);
  out.report();
  const info = out.info();

  // Pixel i ab Universum base lesen (Kanäle laufen über Universumsgrenzen weiter)
  const px = (base, chans, i) => {
    const at = (c) => rx.got.get(base + Math.floor(c / chans))[c % chans];
    return [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)];
  };
  const dec = ([r, g, b]) => ({ s: r + 1, led: (g | (b << 8)) + 1 });
  const grb = (v) => dec([v[1], v[0], v[2]]);
  // Controller 1, GRB
  assert.deepStrictEqual(grb(px(0, 510, 0)), { s: 1, led: 1 });
  assert.deepStrictEqual(grb(px(0, 510, 639)), { s: 1, led: 640 });
  assert.deepStrictEqual(grb(px(0, 510, 640)), { s: 2, led: 640 }, 'Port 1: nach Bahn 1 hinten weiter auf Bahn 2');
  assert.deepStrictEqual(grb(px(0, 510, 959)), { s: 2, led: 321 }, 'Port 1 endet in der Mitte von Bahn 2');
  assert.deepStrictEqual(grb(px(6, 510, 0)), { s: 2, led: 320 }, 'Port 2 beginnt in der Mitte von Bahn 2 (Universum 6)');
  assert.deepStrictEqual(grb(px(6, 510, 319)), { s: 2, led: 1 });
  assert.deepStrictEqual(grb(px(6, 510, 320)), { s: 3, led: 1 });
  assert.deepStrictEqual(grb(px(42, 510, 959)), { s: 12, led: 640 }, 'letzter Port: Bahn 12 bis zum Ende');
  // Controller 2, BGR, 512 Kanäle: Pixel 170 liegt über der Universumsgrenze
  const bgr = (v) => dec([v[2], v[1], v[0]]);
  const ports2 = PIXMAP.layout(ctrls[1], L, N).ports;
  assert.deepStrictEqual(bgr(px(64, 512, 0)), { s: 13, led: 1 });
  assert.deepStrictEqual(bgr(px(64, 512, 170)), { s: 13, led: 171 }, 'Pixel über der Universumsgrenze');
  assert.deepStrictEqual(bgr(px(ports2[1].uni, 512, 0)), { s: 14, led: 320 });
  assert.strictEqual(rx.got.size, 48 + 48, 'Universen beider Controller angekommen');
  assert.strictEqual(info.universes, 96);
  assert.strictEqual(info.state, 'ok');

  // Takt: 44 Bilder pro Sekunde, gleichmäßig
  const iv = rx.times.slice(1).map((t, i) => Number(t - rx.times[i]) / 1e6);
  const fps = iv.length / (iv.reduce((a, b) => a + b, 0) / 1000);
  const worst = Math.max(...iv.map((v) => Math.abs(v - 1000 / 44)));
  console.log(`Takt: ${fps.toFixed(1)} Bilder/s · größte Abweichung ${worst.toFixed(1)} ms · ${info.pps} Pakete/s`);
  assert(Math.abs(fps - 44) < 1.5, 'Bildrate weicht ab: ' + fps);
  assert(worst < 20, 'Takt schwankt zu stark: ' + worst);

  // Testmuster „Port 1 von Controller 1“: nur Bahn 1 + hintere Hälfte Bahn 2 leuchten, Port 2 bleibt dunkel
  out.setTest({ mode: 'port', arg: { c: 0, p: 0 } });
  await wait(200);
  const lit = (base, chans, i) => px(base, chans, i).some((v) => v > 0);
  assert(lit(0, 510, 100) && lit(0, 510, 800), 'Port-Test: Port 1 leuchtet');
  assert(!lit(6, 510, 100), 'Port-Test: Port 2 bleibt dunkel');
  const seg2 = grb(px(0, 510, 900)), raw2 = px(0, 510, 900);
  assert(raw2[2] > 0 && raw2[0] === 0 && raw2[1] === 0, 'Port-Test: Segment 2 ist blau ' + JSON.stringify(seg2));
  out.setTest(null);

  out.close();
  rx.sock.close();
  console.log('Art-Net-Ausgang OK');
})().catch((e) => { console.error(e); process.exit(1); });
