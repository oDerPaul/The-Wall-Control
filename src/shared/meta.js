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
    }),
    cleanArtnet: (a) => ({
      on: !!a.on,
      net: int(a.net, 0, 127, 0), subnet: int(a.subnet, 0, 15, 0), universe: int(a.universe, 0, 15, 0),
      address: int(a.address, 1, 503, 1),
      source: ipList(a.source)[0] || '',
      forward: a.forward !== false,
    }),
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

  const META = {
    CLIPS,
    NET,
    ROOM,
    CEILING,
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
        audio: { attack: 0.7, smoothing: 0.5, bassRelease: 0.5, beatThreshold: 1.6, snareThreshold: 1.75, beatDecay: 160, minBeatMs: 220, snareWeight: 0.3 },
        dyn: { trails: 0.3, bounceSpeed: 0.5 },
        fav: { speed: 0.5, trails: 0.3, beatThreshold: 1.6 },
        favorites: null, // alle
      },
      {
        id: 'tekk', name: 'Tekk / Hardtekk', bpm: [140, 200],
        audio: { attack: 1.0, smoothing: 0.12, bassRelease: 0.08, beatThreshold: 1.5, snareThreshold: 2.3, beatDecay: 85, minBeatMs: 250, snareWeight: 0.15 },
        dyn: { trails: 0.06, bounceSpeed: 0.95 },
        fav: { speed: 0.75, trails: 0.06, beatThreshold: 1.5 },
        favorites: ['eq', 'strobe', 'grid', 'rings', 'burst', 'frames', 'blocks', 'glitch', 'scanner', 'cube', 'laserfan', 'dotmatrix'],
      },
      {
        id: 'techno', name: 'Techno', bpm: [118, 152],
        audio: { attack: 0.8, smoothing: 0.45, bassRelease: 0.4, beatThreshold: 1.6, snareThreshold: 2.0, beatDecay: 150, minBeatMs: 300, snareWeight: 0.2 },
        dyn: { trails: 0.35, bounceSpeed: 0.5 },
        fav: { speed: 0.42, trails: 0.38, beatThreshold: 1.6 },
        favorites: ['retro', 'frames', 'scope', 'rings', 'radar', 'wavetunnel', 'kaleido', 'synthwave', 'dualeq', 'scanner', 'cube', 'laserfan', 'lissajous', 'hexgrid'],
      },
      {
        id: 'dnb', name: 'Drum & Bass', bpm: [160, 185],
        audio: { attack: 0.95, smoothing: 0.22, bassRelease: 0.8, beatThreshold: 1.75, snareThreshold: 1.35, beatDecay: 110, minBeatMs: 180, snareWeight: 0.9 },
        dyn: { trails: 0.18, bounceSpeed: 0.75 },
        fav: { speed: 0.7, trails: 0.18, beatThreshold: 1.75 },
        favorites: ['glitch', 'scanner', 'rain', 'dualeq', 'strobe', 'scope', 'burst', 'starfield', 'kaleido', 'grid', 'lissajous', 'dotmatrix', 'hexgrid'],
      },
    ],
  };
  // ------------------------------------------------------------ Einstellungen älterer Versionen anheben
  // Bis 2.0.1 vorhandene Paletten → Ersatz (gilt für Einstellungen, Szenen und MIDI-Zuordnungen)
  META.PALETTE_ALIAS = { rgb: 'rbw', toxic: 'green', sunset: 'cyber' };
  META.paletteId = (id) => META.PALETTE_ALIAS[id] || id;
  META.SETTINGS_REV = 2;     // 1 = bis 2.0.1 · 2 = ab 2.0.2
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
    s.rev = META.SETTINGS_REV;
    return s;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = META;
  else root.META = META;
})(typeof window !== 'undefined' ? window : globalThis);
