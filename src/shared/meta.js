// Gemeinsame Definitionen für Main-Prozess, Output- und Control-Fenster.
(function (root) {
  // ------------------------------------------------------------ LED-Decke (parallele Streifen)
  const num = (v, lo, hi, d) => (v !== null && v !== '' && Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
  const DIR2 = ['vorne → hinten', 'hinten → vorne'];
  const CEILING = {
    // Auswahl per id (nicht per Position) – die Liste darf später umsortiert werden. p1opts = Auswahl statt Regler
    PRESETS: [
      // Klassiker & Beat-Action
      { id: 'comet',     name: 'Meteor-Lauflicht',   p1: 'Richtung',        p1opts: [...DIR2, 'Mitte → außen', 'wechselnd'] },
      { id: 'eq',        name: 'Decken-Equalizer',   p1: 'Frequenzen',      p1opts: ['Bass → Höhen', 'Bass in der Mitte'] },
      { id: 'waves',     name: 'Quer-Scanner',       p1: 'Bewegung',        p1opts: ['Pendeln', 'Durchlaufend', 'Mitte → außen', 'Sinus-Welle'] },
      { id: 'radar',     name: 'Decken-Radar',       p1: 'Strahlen',        p1opts: ['1 Strahl', '2 Strahlen', '3 Strahlen', '4 Strahlen'] },
      { id: 'storm',     name: 'Strip-Gewitter',     p1: 'Verteilung',      p1opts: ['zufällig', 'symmetrisch', 'Hälften im Wechsel'] },
      // Große Geometrie & Raum
      { id: 'triangles', name: 'Riesen-Dreiecke',    p1: 'Form',            p1opts: ['Dreieck', 'Viereck', 'Fünfeck', 'Sechseck'] },
      { id: 'tunnel',    name: 'Punkt-Tunnel',       p1: 'Richtung',        p1opts: [...DIR2, 'gegenläufig'] },
      { id: 'grid',      name: 'Laser-Gitter',       p1: 'Streifen-Raster', p1opts: ['jeder 2.', 'jeder 3.', 'jeder 4.', 'jeder 5.', 'jeder 6.'] },
      { id: 'diamonds',  name: 'Rauten & Ringe',     p1: 'Form',            p1opts: ['Rauten', 'Ringe', 'im Wechsel'] },
      { id: 'chevron',   name: 'Pfeil-Flug',         p1: 'Richtung',        p1opts: [...DIR2, 'abwechselnd'] },
      { id: 'zipper',    name: 'Reißverschluss',     p1: 'Bahnen je Zahn',  p1opts: ['1', '2', '3', '4'] },
      { id: 'helix',     name: 'DNA-Helix',          p1: 'Windungen',       p1opts: ['1', '1,5', '2', '2,5'] },
      // Autoscooter / RGB (bei Einzel- und eigenen Farben gelten immer diese)
      { id: 'chaser',    name: 'Autoscooter-Chaser', p1: 'Farben',          p1opts: ['Club-Bunt', 'Rot · Blau · Weiß', 'Palette'] },
      { id: 'colorpop',  name: 'Color-Pop',          p1: 'Farben',          p1opts: ['Club-Bunt', 'Palette'] },
      { id: 'plasma',    name: 'RGB-Plasma',         p1: 'Farben',          p1opts: ['Club-Bunt', 'Palette'] },
      // Ruhig & Retro
      { id: 'tetris',    name: 'Decken-Tetris',      p1: 'Farben',          p1opts: ['Palette', 'Club-Bunt'] },
      { id: 'snow',      name: 'Schneefall',         p1: 'Richtung',        p1opts: [...DIR2, 'kreuz und quer'] },
      { id: 'flow',      name: 'Ambient-Flow' },
      { id: 'dots',      name: 'Ruhe-Punkte' },
    ],
    CALM: ['dots', 'flow', 'snow', 'tetris'],     // Presets, die in ruhigen Passagen übernehmen können
    // Auswahl „In ruhigen Passagen“: Preset-ID · 'black' = ganz dunkel · '' = Preset läuft gedrosselt weiter
    BREAK: [
      ['dots', 'Minimale statische Punkte'], ['black', 'Komplett dunkel (Blackout im Break)'],
      ['flow', 'Ambient-Flow'], ['snow', 'Schneefall'], ['tetris', 'Decken-Tetris'], ['', '– aus (Preset läuft gedrosselt weiter)'],
    ],
    SHOT_TYPES: [['beam', 'Balken-Schuss'], ['lightning', 'Gewitter'], ['strips', 'Einzelstreifen-Blitze'], ['strobe', 'Multi-Color-Burst']],
    SHOT_DIRS: [['fwd', 'vorne → hinten'], ['rev', 'hinten → vorne'], ['out', 'Mitte → außen']],
    SHOTS: [   // Werkseinstellung der 8 Flash-Slots: gleich verschiedene Farben auf den Pads
      { name: 'Beam vor',      type: 'beam',      dir: 'fwd', width: 0.25, speed: 0.5,  color: 'current', amount: 0.5, dur: 1 },
      { name: 'Beam Cyan',     type: 'beam',      dir: 'rev', width: 0.25, speed: 0.5,  color: '#00ffff', amount: 0.5, dur: 1 },
      { name: 'Beam Magenta',  type: 'beam',      dir: 'out', width: 0.2,  speed: 0.5,  color: '#ff00ff', amount: 0.5, dur: 1 },
      { name: 'Beam weiß',     type: 'beam',      dir: 'fwd', width: 0.12, speed: 0.75, color: 'white',   amount: 0.5, dur: 1 },
      { name: 'Beam Rot',      type: 'beam',      dir: 'rev', width: 0.25, speed: 0.6,  color: '#ff0000', amount: 0.5, dur: 1 },
      { name: 'Beam Orange',   type: 'beam',      dir: 'fwd', width: 0.25, speed: 0.6,  color: '#ff6000', amount: 0.5, dur: 1 },
      { name: 'Beam Blau',     type: 'beam',      dir: 'out', width: 0.3,  speed: 0.4,  color: '#0000ff', amount: 0.5, dur: 1 },
      { name: 'Gewitter',      type: 'lightning', dir: 'fwd', width: 0.25, speed: 0.5,  color: 'white',   amount: 0.5, dur: 1.2 },
    ],
    OLD_SHOTS: [   // Werkseinstellung bis 2.0.1: unveränderte Slots bekommen beim Update die neue Belegung
      { name: 'Beam vor',      type: 'beam',      dir: 'fwd', width: 0.25, speed: 0.5,  color: 'current', amount: 0.5, dur: 1 },
      { name: 'Beam zurück',   type: 'beam',      dir: 'rev', width: 0.25, speed: 0.5,  color: 'current', amount: 0.5, dur: 1 },
      { name: 'Beam Mitte',    type: 'beam',      dir: 'out', width: 0.2,  speed: 0.5,  color: 'current', amount: 0.5, dur: 1 },
      { name: 'Beam weiß',     type: 'beam',      dir: 'fwd', width: 0.12, speed: 0.75, color: 'white',   amount: 0.5, dur: 1 },
      { name: 'Gewitter',      type: 'lightning', dir: 'fwd', width: 0.25, speed: 0.5,  color: 'white',   amount: 0.5, dur: 1.2 },
      { name: 'Gewitter bunt', type: 'lightning', dir: 'fwd', width: 0.25, speed: 0.5,  color: 'multi',   amount: 0.5, dur: 1.2 },
      { name: 'Streifen bunt', type: 'strips',    dir: 'fwd', width: 0.25, speed: 0.5,  color: 'multi',   amount: 0.3, dur: 0.8 },
      { name: 'Color-Burst',   type: 'strobe',    dir: 'fwd', width: 0.25, speed: 0.5,  color: 'multi',   amount: 0.8, dur: 0.8 },
    ],
    // Regler 0…1 → Sekunden, die ein Balken über die ganze Decke braucht (2 s … 0,1 s)
    beamTime: (speed) => 2 * Math.pow(0.05, num(speed, 0, 1, 0.5)),
    cleanShot(s, i) {
      const d = CEILING.SHOTS[i];
      if (!s || typeof s !== 'object') return { ...d };
      const has = (list, v) => list.some(([k]) => k === v);
      return {
        name: String(s.name || d.name).slice(0, 24),
        type: has(CEILING.SHOT_TYPES, s.type) ? s.type : d.type,
        dir: has(CEILING.SHOT_DIRS, s.dir) ? s.dir : d.dir,
        width: num(s.width, 0, 1, d.width),
        speed: num(s.speed, 0, 1, d.speed),
        amount: num(s.amount, 0, 1, d.amount),
        dur: num(s.dur, 0.2, 5, d.dur),
        color: ['current', 'white', 'multi'].includes(s.color) || /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : d.color,
      };
    },
    // Maße: L = LEDs je Streifen, N = Streifen, w × h = Ausgabesignal (jeder Streifen 16 px breit, leicht zu mappen)
    size(c) {
      const L = Math.round(num(c && c.px, 16, 2048, 640)), N = Math.round(num(c && c.strips, 1, 64, 24));
      const vert = !!c && c.orient === 'v';
      return { L, N, vert, w: vert ? N * 16 : L, h: vert ? L : N * 16 };
    },
  };

  // ------------------------------------------------------------ Clip-/Meme-Overlays
  const CLIPS = {
    MODES: [['shot', 'One-Shot (läuft durch)'], ['hold', 'Halten'], ['toggle', 'An / Aus']],
    EXT: { video: ['mp4', 'webm', 'm4v', 'mov', 'ogv'], anim: ['gif', 'webp', 'apng'], image: ['png', 'jpg', 'jpeg', 'bmp', 'svg'] },
    kindOf(file) {
      const e = String(file).split('.').pop().toLowerCase();
      return Object.keys(CLIPS.EXT).find((k) => CLIPS.EXT[k].includes(e)) || 'image';
    },
    // alle Einstellungen eines Clips (ohne path/url), fehlende Werte aufgefüllt
    clean(c) {
      const k = c.key && typeof c.key === 'object' ? c.key : {};
      return {
        id: String(c.id),
        name: String(c.name || 'Clip').slice(0, 60),
        mode: CLIPS.MODES.some(([m]) => m === c.mode) ? c.mode : 'shot',
        loops: Math.round(num(c.loops, 1, 20, 1)),        // One-Shot: so oft abspielen (GIF/Video)
        dur: num(c.dur, 0.2, 30, 2),                      // One-Shot: Standzeit für Standbilder in Sekunden
        fit: c.fit === 'cover' ? 'cover' : 'contain',
        size: num(c.size, 0.05, 2, 1),
        x: num(c.x, -1, 1, 0),
        y: num(c.y, -1, 1, 0),
        key: { on: !!k.on, color: /^#[0-9a-f]{6}$/i.test(k.color || '') ? k.color : '#00ff00', tol: num(k.tol, 0, 1, 0.35), soft: num(k.soft, 0, 1, 0.2) },
        luma: !!c.luma,                                   // Schwarz → transparent
        tint: num(c.tint, 0, 1, 0),
        pixel: num(c.pixel, 0, 1, 0),
        bounce: num(c.bounce, 0, 1, 0.3),
      };
    },
  };

  // ------------------------------------------------------------ Netzwerk: LAN-Sync und Art-Net (nur Desktop)
  const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
  const ipList = (v) => String(v || '').split(/[\s,;]+/).filter((x) => /^(\d{1,3}\.){3}\d{1,3}$/.test(x) && x.split('.').every((n) => +n < 256));
  const NET = {
    LOST_MS: 3000,             // so lange ohne Daten → Signal gilt als verloren
    ROLES: [['off', 'Aus'], ['master', 'Master (gibt vor)'], ['slave', 'Slave (folgt)']],
    // DMX-Profil: 10 Kanäle ab der Startadresse
    CHANNELS: [
      ['Master-Dimmer', '0–255 = 0–100 %'],
      ['Farbe übernehmen', 'ab 128 = an'],
      ['Rot', '0–255'],
      ['Grün', '0–255'],
      ['Blau', '0–255'],
      ['Flash', '0 Aus · 51 White Strobe · 102 Color Strobe · 153 Beat-Flash · 204 Decken-Flash 1'],
      ['Blackout', 'ab 128 = schwarz'],
      ['Szene', '0–15 keine · ab 16 je 30 Werte: Szene 1–8'],
      ['Auto-Switch', '0–50 App entscheidet · 51–152 an · 153–255 Pause'],
      ['Logo-Helligkeit', '0 = aus · 255 = 100 %'],
    ],
    FLASHES: ['', 'strobeWhite', 'strobeColor', 'beatFlash', 'shot'],
    decode(c) {
      const hex = (v) => (v & 255).toString(16).padStart(2, '0');
      return {
        dim: c[0] / 255,
        color: c[1] > 127 ? '#' + hex(c[2]) + hex(c[3]) + hex(c[4]) : '',
        fx: NET.FLASHES[Math.min(4, Math.floor(c[5] / 51))],
        black: c[6] > 127,
        scene: c[7] < 16 ? 0 : 1 + Math.floor((c[7] - 16) / 30),
        auto: c[8] < 51 ? null : c[8] < 153,
        logo: c[9] / 255,
      };
    },
    cleanSync: (s) => ({
      role: NET.ROLES.some(([r]) => r === s.role) ? s.role : 'off',
      port: int(s.port, 1024, 65535, 6464),
      target: ipList(s.target).slice(0, 8).join(', '),
      colors: s.colors !== false, flashes: s.flashes !== false, genre: s.genre !== false, auto: !!s.auto, beat: !!s.beat,
      audio: !!s.audio,          // Slave: Pegel und Kicks komplett vom Master (für Rechner ohne eigenes Audiosignal)
      wash: s.wash !== false,    // Slave: Putzlicht und Dauerfarben des Masters übernehmen
      countdown: s.countdown !== false,   // Slave: Countdown (inkl. Test) läuft nach der Uhr des Masters
    }),
    cleanArtnet: (a) => ({
      on: !!a.on,
      net: int(a.net, 0, 127, 0), subnet: int(a.subnet, 0, 15, 0), universe: int(a.universe, 0, 15, 0),
      address: int(a.address, 1, 503, 1),
      source: ipList(a.source)[0] || '',
      forward: a.forward !== false,
    }),
  };

  // ------------------------------------------------------------ Art-Net-Ausgang für die LED-Decke (Pixel-Map, nur Desktop)
  // Jeder Controller hat Ports, jeder Port eine geordnete Liste von Segmenten: Bahn s (1…N), LED von → bis (1…L).
  // von > bis = rückwärts. Die Pixel eines Ports werden in dieser Reihenfolge auf die DMX-Universen verteilt.
  const ORDERS = ['RGB', 'GRB', 'BRG', 'BGR', 'RBG', 'GBR'];
  const PIXMAP = {
    ORDERS,
    FPS: [30, 33, 40, 44],
    MAX_CTRLS: 8, MAX_PORTS: 16, MAX_SEGS: 8,
    cleanSeg: (g) => ({ s: int(g && g.s, 1, 64, 1), a: int(g && g.a, 1, 4096, 1), b: int(g && g.b, 1, 4096, 1) }),
    cleanCtrl(c, i) {
      c = c && typeof c === 'object' ? c : {};
      const ports = Array.isArray(c.ports) ? c.ports.slice(0, PIXMAP.MAX_PORTS) : [];
      return {
        name: String(c.name || `Controller ${i + 1}`).slice(0, 32),
        on: c.on !== false,
        ip: ipList(c.ip)[0] || '',
        order: ORDERS.includes(c.order) ? c.order : 'GRB',
        net: int(c.net, 0, 127, 0), subnet: int(c.subnet, 0, 15, 0), universe: int(c.universe, 0, 15, 0),
        uniMode: c.uniMode === 'flow' ? 'flow' : 'port',   // 'port' = jeder Port beginnt ein neues Universum · 'flow' = fortlaufend
        perPort: int(c.perPort, 0, 64, 0),                 // feste Universen je Port (0 = so viele wie nötig)
        chans: +c.chans === 512 ? 512 : 510,               // 510 = 170 ganze Pixel je Universum · 512 = Kanäle lückenlos
        ports: ports.map((p) => ({ segs: (p && Array.isArray(p.segs) ? p.segs : []).slice(0, PIXMAP.MAX_SEGS).map(PIXMAP.cleanSeg) })),
      };
    },
    clean: (m) => {
      m = m && typeof m === 'object' ? m : {};
      return {
        on: !!m.on,
        fps: PIXMAP.FPS.includes(+m.fps) ? +m.fps : 40,
        ctrls: (Array.isArray(m.ctrls) ? m.ctrls : []).slice(0, PIXMAP.MAX_CTRLS).map(PIXMAP.cleanCtrl),
      };
    },
    // Vorlage „1,5 Bahnen je Port“: je 3 Bahnen auf 2 Ports, im Zickzack (vorne = LED 1)
    //   ungerader Port: Bahn A ganz (vorne → hinten), dann Bahn B hintere Hälfte (hinten → Mitte)
    //   gerader Port:   Bahn B vordere Hälfte (Mitte → vorne), dann Bahn C ganz (vorne → hinten)
    // keep: bisherige Controller – Name, IP, Universum und Farbreihenfolge bleiben erhalten
    template(N, L, nCtrls, keep) {
      const per = Math.ceil(N / nCtrls), half = Math.floor(L / 2);
      return Array.from({ length: nCtrls }, (_, c) => {
        const first = c * per, ports = [];
        for (let s = first; s < Math.min(N, first + per); s += 3) {
          const A = s + 1, B = s + 2, C = s + 3, end = Math.min(N, first + per);
          if (B > end) { ports.push({ segs: [{ s: A, a: 1, b: L }] }); break; }
          ports.push({ segs: [{ s: A, a: 1, b: L }, { s: B, a: L, b: half + 1 }] });
          ports.push({ segs: C > end ? [{ s: B, a: half, b: 1 }] : [{ s: B, a: half, b: 1 }, { s: C, a: 1, b: L }] });
        }
        return PIXMAP.cleanCtrl({ ...((keep && keep[c]) || {}), name: (keep && keep[c] && keep[c].name) || `Controller ${c + 1}`, ports }, c);
      });
    },
    segLen: (g) => Math.abs(g.b - g.a) + 1,
    addr: (c) => (c.net << 8) | (c.subnet << 4) | c.universe,
    uniName: (u) => `${u >> 8}.${(u >> 4) & 15}.${u & 15}`,
    // Aufteilung eines Controllers: je Port Pixel, erstes Universum, Startkanal, Anzahl Universen
    layout(c, L, N) {
      const base = PIXMAP.addr(c), ch = c.chans, ports = [], warn = [];
      let uni = 0, chan = 0;          // uni: nächstes freies Universum (je Port) · chan: nächster freier Kanal (fortlaufend)
      c.ports.forEach((p, k) => {
        const px = p.segs.reduce((n, g) => n + PIXMAP.segLen(g), 0);
        for (const g of p.segs) {
          if (g.s > N) warn.push(`Port ${k + 1}: Bahn ${g.s} gibt es nicht (nur ${N}).`);
          if (Math.max(g.a, g.b) > L) warn.push(`Port ${k + 1}: LED ${Math.max(g.a, g.b)} liegt hinter dem Bahn-Ende (${L} LEDs).`);
        }
        const start = c.uniMode === 'flow' ? { uni: Math.floor(chan / ch), off: chan % ch }
          : { uni: c.perPort ? k * c.perPort : uni, off: 0 };
        const count = px ? Math.ceil((start.off + px * 3) / ch) : 0;
        if (c.uniMode !== 'flow' && c.perPort && count > c.perPort) warn.push(`Port ${k + 1} braucht ${count} Universen, vorgesehen sind nur ${c.perPort}.`);
        ports.push({ px, uni: base + start.uni, off: start.off, count });
        if (c.uniMode === 'flow') chan = start.uni * ch + start.off + px * 3;
        else uni = Math.max(uni, start.uni + count);
      });
      const unis = new Set();
      for (const p of ports) for (let u = 0; u < p.count; u++) unis.add(p.uni + u);
      const list = [...unis].sort((a, b) => a - b);
      return { ports, list, first: list.length ? list[0] : base, last: list.length ? list[list.length - 1] : base, universes: list.length,
        px: ports.reduce((n, p) => n + p.px, 0), warn, over: list.length > 0 && list[list.length - 1] > 32767 };
    },
    // Universen, die zwei Controller an dieselbe IP schicken würden
    clashes(ctrls, L, N) {
      const seen = new Map(), pairs = new Map();
      ctrls.forEach((c, i) => {
        if (!c.on || !c.ip) return;
        for (const u of PIXMAP.layout(c, L, N).list) {
          const key = c.ip + '/' + u, j = seen.get(key);
          if (j !== undefined && j !== i) {
            const k = j + ':' + i, p = pairs.get(k) || { j, i, ip: c.ip, from: u, to: u, n: 0 };
            p.to = u; p.n++;
            pairs.set(k, p);
          }
          seen.set(key, i);
        }
      });
      return [...pairs.values()].map((p) => `${ctrls[p.j].name} und ${ctrls[p.i].name} senden beide ${p.n === 1 ? 'Universum ' + PIXMAP.uniName(p.from)
        : `${p.n} Universen (${PIXMAP.uniName(p.from)}–${PIXMAP.uniName(p.to)})`} an ${p.ip}. Start-Universum ändern.`);
    },
  };

  // ------------------------------------------------------------ Raum-Übergabe Wand ↔ Decke
  const ROOM = {
    TYPES: [['launch', 'Wand → Decke'], ['impact', 'Decke → Wand'], ['ping', 'Raum-Ping-Pong']],
    PING_ROUNDS: 4,
    // rev zählt Änderungen: Der Rechner mit dem höheren Stand gibt seine Einmessung an die anderen weiter
    clean: (r) => ({
      rev: int(r.rev, 0, 1e9, 0),
      edge: r.edge === 'back' ? 'back' : 'front',            // an welchem Ende der Streifen die Wand steht
      from: int(r.from, 1, 64, 1), to: int(r.to, 1, 64, 12),
      spread: r.spread === 'fan' ? 'fan' : 'straight',
      offset: int(r.offset, -100, 200, 0),                   // ms, die die Decke später (+) oder früher (−) kommt
      speed: num(r.speed, 0, 1, 0.5), width: num(r.width, 0, 1, 0.35), power: num(r.power, 0, 1, 0.8),
      drop: ['launch', 'impact', 'ping', 'random'].includes(r.drop) ? r.drop : '',
      shots: r.shots !== false,
    }),
    // Zeitplan in ms ab dem Auslösen. Der Versatz verschiebt immer die Decke gegenüber der Wand, weil er den
    // Laufzeitunterschied der beiden Signalwege ausgleicht – so passt ein Wert für beide Richtungen.
    plan(type, speed, offset, bpm) {
      const ceil = CEILING.beamTime(speed) * 1000, wall = Math.max(120, ceil * 0.4), beat = 60000 / (bpm > 0 ? num(bpm, 60, 220, 128) : 128);
      const later = Math.max(0, offset), early = Math.max(0, -offset);
      if (type === 'launch') return { ceil, wall, beat, wallAt: 0, ceilAt: Math.max(0, wall + offset) };
      if (type === 'impact') return { ceil, wall, beat, wallAt: ceil + early, ceilAt: later };
      return { ceil: beat, wall, beat, wallAt: early, ceilAt: later };
    },
  };

  // ------------------------------------------------------------ Putzlicht & Dauerfarben
  const WASH = {
    IDS: ['clean', 'c1', 'c2'],
    clean: (w) => {
      w = w && typeof w === 'object' ? w : {};
      const col = (c, d) => ({ name: String((c && c.name) || d.name).slice(0, 20), hex: /^#[0-9a-f]{6}$/i.test((c && c.hex) || '') ? c.hex.toLowerCase() : d.hex });
      const cs = Array.isArray(w.colors) ? w.colors : [];
      return {
        fade: num(w.fade, 0.5, 10, 4),          // Sekunden Ein- und Ausblenden
        level: num(w.level, 0.1, 1, 1),         // Helligkeit des Putzlichts (Netzteile!)
        colors: [col(cs[0], { name: 'Warmweiß', hex: '#ffb46b' }), col(cs[1], { name: 'Blau', hex: '#0000ff' })],
      };
    },
    // aktive Farbe: 'clean' = Weiß, 'c1'/'c2' = Dauerfarben
    hex: (id, w) => (id === 'clean' ? '#ffffff' : id === 'c1' ? w.colors[0].hex : id === 'c2' ? w.colors[1].hex : ''),
  };

  // ------------------------------------------------------------ Countdown (z. B. Silvester)
  // Zielzeit in Ortszeit des Rechners als 'JJJJ-MM-TTTHH:MM:SS'. Ablauf: aus → zählt (ab dem Anzeige-Fenster) → Final Screen
  // (Nachricht + Feier, hold Sekunden) → aus. Der Test zählt von 15 herunter (15–11 am gewählten Platz, dann wie echt) und
  // zeigt danach 6 s die Nachricht – ohne Zielzeit oder „scharf“ zu ändern.
  const pad2 = (n) => String(n).padStart(2, '0');
  const COUNTDOWN = {
    SHOW: [[10, 'die letzten 10 s'], [30, 'die letzten 30 s'], [60, 'die letzten 60 s'], [300, 'die letzten 5 min'], [600, 'die letzten 10 min'],
      [3600, 'die letzte Stunde'], [0, 'sofort (solange scharf)']],
    ANCHORS: [['tl', 'Oben links', 0, 0], ['tc', 'Oben Mitte', 0.5, 0], ['tr', 'Oben rechts', 1, 0], ['c', 'Mitte', 0.5, 0.5],
      ['bl', 'Unten links', 0, 1], ['bc', 'Unten Mitte', 0.5, 1], ['br', 'Unten rechts', 1, 1]],
    TEST_FROM: 15, TEST_HOLD: 6,
    // nächster Jahreswechsel ab jetzt
    newYear(now = Date.now()) { return `${new Date(now).getFullYear() + 1}-01-01T00:00:00`; },
    time(at) {
      const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?$/.exec(at || '');
      if (!m) return NaN;
      const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
      return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d.getTime() : NaN;
    },
    format(ms) {
      const d = new Date(ms);
      return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    },
    // Restzeit als Anzeige: 1:02:03 · 4:59 · 42
    clock(sec) {
      const s = Math.max(0, Math.ceil(sec - 1e-6));
      const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
      return h ? `${h}:${pad2(m)}:${pad2(r)}` : m ? `${m}:${pad2(r)}` : String(r);
    },
    clean(c) {
      c = c && typeof c === 'object' ? c : {};
      let at = typeof c.at === 'string' ? c.at.slice(0, 19) : '';
      if (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at)) at += ':00';
      if (!Number.isFinite(COUNTDOWN.time(at))) at = COUNTDOWN.newYear();
      const text = typeof c.text === 'string' ? c.text : 'HAPPY NEW YEAR\n' + at.slice(0, 4);
      return {
        armed: !!c.armed,
        at,
        show: COUNTDOWN.SHOW.some(([v]) => v === +c.show) ? +c.show : 60,
        text: text.replace(/\r/g, '').split('\n').slice(0, 4).map((l) => l.slice(0, 40)).join('\n'),
        hold: int(c.hold, 5, 120, 20),        // Sekunden Final Screen im Echtbetrieb
        look: c.look === 'white' ? 'white' : 'palette',
        // LED-Wand während des Zählens
        mode: c.mode === 'cycle' ? 'cycle' : 'fixed',
        size: num(c.size, 0.08, 1, 0.3),      // Anteil der Bildhöhe
        x: num(c.x, 0, 1, 0.5), y: num(c.y, 0, 1, 0),
        backdrop: c.backdrop !== false,
        every: int(c.every, 10, 300, 30), dur: int(c.dur, 2, 30, 6),
        bigLast: c.bigLast !== false,         // letzte 10 s groß in die Mitte
      };
    },
    testOn: (testAt, now) => testAt > 0 && now >= testAt && now - testAt < (COUNTDOWN.TEST_FROM + COUNTDOWN.TEST_HOLD) * 1000,
    // c = bereinigte Einstellungen, target/now/testAt in derselben Uhr (ms)
    state(c, target, now, testAt) {
      if (COUNTDOWN.testOn(testAt, now)) {
        const el = (now - testAt) / 1000, z = COUNTDOWN.TEST_FROM;
        return el < z ? { phase: 'count', rem: z - el, test: true } : { phase: 'final', since: el - z, hold: COUNTDOWN.TEST_HOLD, test: true };
      }
      if (!c.armed || !Number.isFinite(target)) return { phase: 'off', rem: NaN };
      const rem = (target - now) / 1000;
      if (rem > 0) return { phase: c.show === 0 || rem <= c.show ? 'count' : 'wait', rem };
      if (-rem < c.hold) return { phase: 'final', since: -rem, hold: c.hold, rem };
      return { phase: 'over', rem };
    },
  };

  const META = {
    CLIPS,
    NET,
    ROOM,
    CEILING,
    PIXMAP,
    WASH,
    COUNTDOWN,
    PRESETS: [
      { id: 'eq',         name: 'Balken-Equalizer' },
      { id: 'scanner',    name: 'Laser-Scanner' },
      { id: 'frames',     name: 'Pulsierende Rahmen' },
      { id: 'scope',      name: 'Oszilloskop' },
      { id: 'grid',       name: 'Pixel-Grid-Blitze' },
      { id: 'burst',      name: 'Strich-Explosion' },
      { id: 'rings',      name: 'Bass-Ringe' },
      { id: 'strobe',     name: 'Beat-Blitze' },
      { id: 'retro',      name: 'Retro-Grid-Tunnel' },
      { id: 'starfield',  name: 'Retro-Starfield' },
      { id: 'rain',       name: 'Digital-Rain' },
      { id: 'synthwave',  name: 'Synthwave-Sonne' },
      { id: 'blocks',     name: 'Arcade-Blocks' },
      { id: 'glitch',     name: 'RGB-Glitch-Linien' },
      { id: 'kaleido',    name: 'Kaleidoskop' },
      { id: 'dualeq',     name: 'Dual-Mirror-EQ' },
      { id: 'radar',      name: 'Radar-Sweep' },
      { id: 'wavetunnel', name: 'Waveform-Tunnel' },
      { id: 'cube',       name: 'Vektor-Würfel' },
      { id: 'laserfan',   name: 'Laser-Fächer' },
      { id: 'lissajous',  name: 'Lissajous' },
      { id: 'hexgrid',    name: 'Hex-Grid' },
      { id: 'dotmatrix',  name: 'Dot-Matrix' },
      // v6 – abstrakt (p1 = preset-eigener Regler)
      { id: 'fractal',    name: 'Fraktal-Linien',     p1: 'Anzahl Äste' },
      { id: 'vortex',     name: 'Vortex-Spirale',     p1: 'Spiralarme' },
      { id: 'circuit',    name: 'Cyber-Circuit',      p1: 'Neue Bahnen pro Kick' },
      { id: 'chaoslissa', name: 'Chaos-Lissajous',    p1: 'Form-Wechseltempo' },
      // v6 – Retro / Pixel-Art
      { id: 'bouncebox',  name: 'DVD-Bounce',         p1: 'Größe' },
      { id: 'smiley',     name: 'Acid-Smiley',        p1: 'Größe' },
      { id: 'aliens',     name: 'Arcade-Aliens',      p1: 'Reihen' },
      { id: 'chomper',    name: 'Beat-Chaser',        p1: 'Größe' },
      { id: 'raver',      name: 'Pixel-Raver',        p1: 'Größe' },
      { id: 'rainbow',    name: 'Rainbow-Rakete',     p1: 'Pixelgröße' },
      { id: 'video',      name: 'Video-Clips',        p1: 'Beat-Sprünge im Clip' },
      // v7 – Retro-Klassiker & Club
      { id: 'riddle',      name: 'Riddle-Runner',      p1: 'Größe' },
      { id: 'ravecross',   name: 'LED-Rave-Kreuz',     p1: 'Größe' },
      { id: 'plexus',      name: 'Sternen-Netz',       p1: 'Verbindungs-Reichweite' },
      { id: 'hypertunnel', name: 'Hyper-Tunnelflug',   p1: 'Ecken (runder Tunnel)' },
      { id: 'chompchase',  name: 'Chomp-Chase',        p1: 'Figurengröße' },
      { id: 'pong',        name: 'Beat-Pong',          p1: 'Paddle-Länge' },
      { id: 'snake',       name: 'Neon-Snake',         p1: 'Rasterfeinheit' },
      { id: 'breakout',    name: 'Block-Breaker',      p1: 'Block-Reihen' },
      { id: 'mystify',     name: 'Mystify-Polygone',   p1: 'Nachleucht-Kopien' },
      { id: 'rasterbars',  name: 'Raster-Bars',        p1: 'Balkenhöhe' },
    ],
    // Nur reine, voll gesättigte Farben – optimal für diskrete RGB-LEDs.
    // colors: null → dynamisch (cycle = Farbrad, custom = eigene Farbauswahl)
    // Nur harmonische Club-Kombinationen, nie Rot + Grün.
    PALETTES: [
      { id: 'clubred', name: 'Club Red/White',     colors: ['#ff0000', '#ffffff', '#ff0000'] },
      { id: 'cyber',   name: 'Cyber Cyan/Magenta', colors: ['#00ffff', '#ff00ff'] },
      { id: 'redblue', name: 'Blau/Rot',           colors: ['#0000ff', '#ff0000'] },
      { id: 'rbw',     name: 'Rot/Blau/Weiß',      colors: ['#ff0000', '#0000ff', '#ffffff'] },
      { id: 'orblue',  name: 'Orange/Blau',        colors: ['#ff6000', '#0000ff'] },
      { id: 'violet',  name: 'Magenta/Blau',       colors: ['#ff00ff', '#0000ff'] },
      { id: 'ice',     name: 'Ice Blue/Cyan',      colors: ['#0000ff', '#00ffff', '#ffffff'] },
      { id: 'fire',    name: 'Fire Red/Orange',    colors: ['#ff0000', '#ff6000'] },
      { id: 'mono',    name: 'Pure White',         colors: ['#ffffff'] },
      { id: 'red',     name: 'Nur Rot',            colors: ['#ff0000'] },
      { id: 'green',   name: 'Nur Grün',           colors: ['#00ff00'] },
      { id: 'blue',    name: 'Nur Blau',           colors: ['#0000ff'] },
      { id: 'cycle',   name: 'Auto-Color-Cycle',   colors: null },
      { id: 'custom',  name: 'Eigene Farben',      colors: null },
    ],
    // Schnellwahl-Kacheln für den „Eigene Farben“-Modus
    BASE_COLORS: [
      { hex: '#ff0000', name: 'Rot' },
      { hex: '#00ff00', name: 'Grün' },
      { hex: '#0000ff', name: 'Blau' },
      { hex: '#00ffff', name: 'Cyan' },
      { hex: '#ff00ff', name: 'Magenta' },
      { hex: '#ffff00', name: 'Gelb' },
      { hex: '#ff8000', name: 'Orange' },
      { hex: '#ff0080', name: 'Pink' },
      { hex: '#ffffff', name: 'Weiß' },
    ],
    SCENE_SLOTS: 8,

    // Genre-Profile: "audio" + "dyn" werden beim Profilwechsel gesetzt (danach frei nachregelbar),
    // "favorites" + "fav" beim Button „Genre-Favoriten laden“.
    GENRES: [
      {
        id: 'universal', name: 'Universal', bpm: [70, 180],
        audio: { attack: 0.7, smoothing: 0.5, bassRelease: 0.5, kickSens: 50, snareThreshold: 1.75, beatDecay: 160, minBeatMs: 220, snareWeight: 0.3 },
        dyn: { trails: 0.3, bounceSpeed: 0.5 },
        fav: { speed: 0.5, trails: 0.3, kickSens: 50 },
        favorites: null, // alle
      },
      {
        id: 'tekk', name: 'Tekk / Hardtekk', bpm: [140, 200],
        audio: { attack: 1.0, smoothing: 0.12, bassRelease: 0.08, kickSens: 55, snareThreshold: 2.3, beatDecay: 85, minBeatMs: 250, snareWeight: 0.15 },
        dyn: { trails: 0.06, bounceSpeed: 0.95 },
        fav: { speed: 0.75, trails: 0.06, kickSens: 55 },
        favorites: ['eq', 'strobe', 'grid', 'rings', 'burst', 'frames', 'blocks', 'glitch', 'scanner', 'cube', 'laserfan', 'dotmatrix'],
      },
      {
        id: 'techno', name: 'Techno', bpm: [118, 152],
        audio: { attack: 0.8, smoothing: 0.45, bassRelease: 0.4, kickSens: 50, snareThreshold: 2.0, beatDecay: 150, minBeatMs: 300, snareWeight: 0.2 },
        dyn: { trails: 0.35, bounceSpeed: 0.5 },
        fav: { speed: 0.42, trails: 0.38, kickSens: 50 },
        favorites: ['retro', 'frames', 'scope', 'rings', 'radar', 'wavetunnel', 'kaleido', 'synthwave', 'dualeq', 'scanner', 'cube', 'laserfan', 'lissajous', 'hexgrid'],
      },
      {
        id: 'dnb', name: 'Drum & Bass', bpm: [160, 185],
        audio: { attack: 0.95, smoothing: 0.22, bassRelease: 0.8, kickSens: 45, snareThreshold: 1.35, beatDecay: 110, minBeatMs: 180, snareWeight: 0.9 },
        dyn: { trails: 0.18, bounceSpeed: 0.75 },
        fav: { speed: 0.7, trails: 0.18, kickSens: 45 },
        favorites: ['glitch', 'scanner', 'rain', 'dualeq', 'strobe', 'scope', 'burst', 'starfield', 'kaleido', 'grid', 'lissajous', 'dotmatrix', 'hexgrid'],
      },
    ],
  };
  // ------------------------------------------------------------ Einstellungen älterer Versionen anheben
  // Bis 2.0.1 vorhandene Paletten → Ersatz (gilt für Einstellungen, Szenen und MIDI-Zuordnungen)
  META.PALETTE_ALIAS = { rgb: 'rbw', toxic: 'green', sunset: 'cyber' };
  META.paletteId = (id) => META.PALETTE_ALIAS[id] || id;
  META.SETTINGS_REV = 3;     // 1 = bis 2.0.1 · 2 = 2.0.2 · 3 = ab 2.1.0
  // s = schon mit DEFAULTS zusammengeführt, saved = die gespeicherte Datei davor (null = erster Start)
  META.upgrade = function (s, saved) {
    const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
    s.palette = META.paletteId(s.palette);
    if (Array.isArray(s.scenes)) for (const sc of s.scenes) if (isObj(sc) && sc.palette) sc.palette = META.paletteId(sc.palette);
    if (isObj(s.midi) && Array.isArray(s.midi.mappings)) for (const m of s.midi.mappings) if (isObj(m) && m.action === 'palette') m.arg = META.paletteId(m.arg);
    const rev = !isObj(saved) || !Object.keys(saved).length ? META.SETTINGS_REV : Number.isFinite(saved.rev) ? saved.rev : 1;
    if (rev < 2 && isObj(s.ceiling)) {
      // neue Werkseinstellung für ruhige Passagen; unveränderte Flash-Slots bekommen die bunte Belegung
      if (s.ceiling.breakPreset === 'flow') s.ceiling.breakPreset = 'dots';
      const same = (a, b) => isObj(a) && Object.keys(b).every((k) => a[k] === b[k]);
      if (Array.isArray(s.ceiling.shots)) s.ceiling.shots = s.ceiling.shots.map((x, i) => (CEILING.OLD_SHOTS[i] && same(x, CEILING.OLD_SHOTS[i]) ? { ...CEILING.SHOTS[i] } : x));
    }
    if (rev < 3 && isObj(s.audio)) {
      // neue Kick-Erkennung mit eigener Skala: Die alte Kick-Schwelle passt nicht mehr → Werkseinstellung des Genres
      const g = META.GENRES.find((x) => x.id === s.audio.genre) || META.GENRES[0];
      s.audio.kickSens = g.audio.kickSens;
      delete s.audio.beatThreshold;
    }
    s.rev = META.SETTINGS_REV;
    return s;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = META;
  else root.META = META;
})(typeof window !== 'undefined' ? window : globalThis);
