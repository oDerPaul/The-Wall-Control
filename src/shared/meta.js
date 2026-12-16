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
      { id: 'chaser',    name: 'Autoscooter-Chaser', p1: 'Farben',          p1opts: ['Regenbogen', 'Rot · Grün · Blau', 'Palette'] },
      { id: 'colorpop',  name: 'Color-Pop',          p1: 'Farben',          p1opts: ['Knallbunt', 'Palette'] },
      { id: 'plasma',    name: 'RGB-Plasma',         p1: 'Farben',          p1opts: ['Regenbogen', 'Palette'] },
      // Ruhig & Retro
      { id: 'tetris',    name: 'Decken-Tetris',      p1: 'Farben',          p1opts: ['Palette', 'Knallbunt'] },
      { id: 'snow',      name: 'Schneefall',         p1: 'Richtung',        p1opts: [...DIR2, 'kreuz und quer'] },
      { id: 'flow',      name: 'Ambient-Flow' },
    ],
    CALM: ['flow', 'snow', 'tetris'],     // für ruhige Passagen wählbar
    SHOT_TYPES: [['beam', 'Balken-Schuss'], ['lightning', 'Gewitter'], ['strips', 'Einzelstreifen-Blitze'], ['strobe', 'Multi-Color-Burst']],
    SHOT_DIRS: [['fwd', 'vorne → hinten'], ['rev', 'hinten → vorne'], ['out', 'Mitte → außen']],
    SHOTS: [   // Werkseinstellung der 8 Flash-Slots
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

  const META = {
    CLIPS,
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
    PALETTES: [
      { id: 'clubred', name: 'Club Red/White',     colors: ['#ff0000', '#ffffff', '#ff0000'] },
      { id: 'cyber',   name: 'Cyber Cyan/Magenta', colors: ['#00ffff', '#ff00ff'] },
      { id: 'rgb',     name: 'Pure RGB',           colors: ['#ff0000', '#00ff00', '#0000ff'] },
      { id: 'fire',    name: 'Fire Red/Yellow',    colors: ['#ff0000', '#ffff00', '#ff6000'] },
      { id: 'toxic',   name: 'Toxic Green/Yellow', colors: ['#00ff00', '#ffff00'] },
      { id: 'ice',     name: 'Ice Blue/Cyan',      colors: ['#0000ff', '#00ffff', '#ffffff'] },
      { id: 'sunset',  name: 'Magenta/Yellow',     colors: ['#ff00ff', '#ffff00'] },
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
  if (typeof module !== 'undefined' && module.exports) module.exports = META;
  else root.META = META;
})(typeof window !== 'undefined' ? window : globalThis);
