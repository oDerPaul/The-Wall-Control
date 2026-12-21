// Werkseinstellungen – Main-Prozess (require) und Browser/Android (window.DEFAULTS, meta.js vorher laden).
(function (root) {
const META = typeof module !== 'undefined' && module.exports ? require('./meta.js') : root.META;

const DEFAULTS = {
  rev: META.SETTINGS_REV,     // Stand der gespeicherten Einstellungen (META.upgrade)
  audio: {
    deviceId: '__loopback__', // '__loopback__' = Windows System-Sound, '__none__' = aus, sonst Geräte-ID
    gain: 0,                  // Empfindlichkeit in dB (-24 … +24)
    autoGain: true,
    kickSens: 50,             // Kick-Empfindlichkeit 0…100 (Anstieg im Kick-Band gegen den gleitenden Mittelwert)
    snareThreshold: 1.75,     // Mitten-Energie-Verhältnis für Snare-Erkennung
    attack: 0.7,              // 0 = weich, 1 = sofort
    smoothing: 0.5,           // Decay Mitten/Höhen (höher = länger)
    bassRelease: 0.5,         // Decay Bass (höher = träges Sub-Pulsieren)
    beatDecay: 160,           // Dauer Beat-Hüllkurve in ms (kürzer = schärfere Blitze)
    minBeatMs: 220,           // Mindestabstand zwischen zwei Kicks
    snareWeight: 0.3,         // wie stark Snares Logo-/Flash-Effekte auslösen
    genre: 'universal',
    breakDetect: true,        // ruhige Phasen erkennen → Ambient-/Flow-Modus
    breakDim: 0.6,            // wie stark im Break abgedunkelt/verlangsamt wird
    testBeat: false,          // interner 128-BPM-Testbeat
  },
  visual: {
    // Start-Visual bei der ersten Ausführung: „Beat-Blitze“
    preset: Math.max(0, META.PRESETS.findIndex((p) => p.id === 'strobe')),
    favorites: META.PRESETS.map(() => true),
    density: 0.5,
    thickness: 0.5,
    speed: 0.5,
    trails: 0.3,
    glow: 0.35,
    mirror: true,
    transition: 'crossfade',  // 'cut' | 'crossfade' | 'fadeblack'
    transitionTime: 0.6,      // Sekunden
    transitionHold: 0.3,      // Schwarz-Pause bei fadeblack (Sekunden)
    presetCfg: {},            // eigene Werte je Preset: { [presetId]: { density, thickness, speed, trails, glow, p1 } }
  },
  surface: 'wall',            // 'wall' = LED-Wand | 'ceiling' = LED-Decke aus parallelen Streifen (nur Desktop)
  ceiling: {
    strips: 24,               // Anzahl Streifen
    px: 640,                  // LEDs je Streifen
    orient: 'h',              // Streifen im Signal: 'h' waagerecht | 'v' senkrecht
    flip: false,              // vorne/hinten tauschen
    preset: 'comet',
    auto: { flow: false, snow: false, tetris: false, dots: false },   // Auto-Switch je Preset-ID (fehlt = an)
    presetCfg: {},            // eigene Werte je Preset wie visual.presetCfg
    breakPreset: 'dots',      // ruhige Passagen: Preset-ID, 'black' = ganz dunkel, '' = Preset läuft gedrosselt weiter (META.CEILING.BREAK)
    beamWidth: 1,             // Faktor auf die Stärke aller Balken-Schüsse (Fader)
    beamSpeed: 1,             // Faktor auf das Tempo aller Balken-Schüsse (Fader)
    shots: META.CEILING.SHOTS.map((s) => ({ ...s })),
  },
  videos: {
    items: [],                // [{ path, name, url, on }]
    switchBeats: 32,          // Clip-Wechsel alle N Beats (0 = nie)
    fit: 'cover',             // 'cover' (füllend) | 'contain' (ganz sichtbar)
  },
  clips: {
    items: [],                // Meme-/Clip-Overlays: [{ path, url, kind:'video'|'anim'|'image', …META.CLIPS.clean() }]
  },
  auto: {
    enabled: false,
    mode: 'time',   // 'time' | 'beats'
    seconds: 20,
    beats: 32,
    random: true,
    switchPalette: false,
    onDrop: true,   // nach einem Break beim Drop sofort wechseln
    minHold: 15,    // harte Mindest-Haltezeit seit dem letzten Wechsel (Sekunden)
    pauseOnBreak: true, // in ruhigen Phasen nicht wechseln
  },
  palette: 'cyber',
  // Paletten für automatische Farbwechsel („Auto-Color-Cycle“ und „Palette mitwechseln“): id → true/false
  paletteAuto: Object.fromEntries(META.PALETTES.filter((p) => p.id !== 'cycle').map((p) => [p.id, p.id !== 'custom'])),
  colorCycleBeats: 16,      // Auto-Color-Cycle: Palettenwechsel alle N Beats
  customColors: {
    // Eingebaute Kacheln + vom Nutzer hinzugefügte Hex-Farben
    list: META.BASE_COLORS.map((c) => ({ hex: c.hex, name: c.name, on: c.hex === '#ff0000' || c.hex === '#0000ff', builtin: true })),
    sets: [],       // gespeicherte Farb-Sets [{ id, name, colors: ['#ff0000', …] }]
  },
  ui: {
    pad: {          // Touch-Quick-Pad-Sidebar
      open: true,
      width: 380,
      blocks: { flashes: true, clips: true, room: true, latch: true, wash: true, colors: true, scenes: true, presets: true },
    },
    view: { zoom: 1, theme: 'blue', clock: false, cpu: true, lock: false },   // Ansicht des Control-Fensters
    layout: null,   // eigene Anordnung und Höhen der Bereiche (siehe src/control/layout.js)
    collapsed: {},  // eingeklappte Bereiche im Control-Fenster: { [bereich]: true }
  },
  logo: {
    // [{ path|type:'text', name, url, role:'base'|'dj', active, invert, scale, group,
    //    key:{ on, color, tol, soft }, fx:{ custom, list, boost, intro } }]
    // Werkseinstellung: nur ein Text-Logo „The Wall Control“ als aktives Basis-Logo (keine Bild-Logos)
    items: [{
      type: 'text', id: 'default-twc', name: 'The Wall Control',
      text1: 'The Wall Control', text2: '', font: 'impact', caps: true, spacing: 0.05, color: '#ffffff',
      role: 'base', active: true, invert: false, scale: 1, group: 'club',
      key: { on: false, color: '#000000', tol: 0.25, soft: 0.15 },
      fx: { custom: false, list: [], boost: 1, intro: 'none' },
    }],
    selected: 0,    // -1 = kein Logo
    groups: [{ id: 'club', name: 'Club/Standard' }],
    activeGroup: 'all', // 'all' oder Gruppen-ID – Auto-Logo-Wechsel nur innerhalb dieser Gruppe
    lumaKey: false, // Schwarz → transparent (für JPG-Logos auf schwarzem Grund)
    size: 0.45,
    x: 0,
    y: 0,
    opacity: 1,
    // Basis-Effekte (laufen dauerhaft, wenn angehakt)
    pump:   { on: true,  amount: 0.5 },
    tint:   { on: false, amount: 0.7 },
    cutout: { on: true,  amount: 0.8 },
    // Akzent-Effekte (werden vom FX-Director rotiert, wenn aktiv)
    bounce:  { on: true,  amount: 0.5 },
    flash:   { on: true,  amount: 0.6 },
    strobe:  { on: true,  amount: 0.7 },
    rgb:     { on: true,  amount: 0.6 },
    echo:    { on: true,  amount: 0.5 },
    scan:    { on: true,  amount: 0.45 },
    flip:    { on: true,  amount: 0.5 },
    wobble:  { on: true,  amount: 0.4 },
    shake:   { on: true,  amount: 0.5 },
    pixel:   { on: true,  amount: 0.5 },
    slice:   { on: true,  amount: 0.6 },
    outline: { on: true,  amount: 0.6 },
    split:   { on: true,  amount: 0.6 },
    fxAuto: {
      enabled: true,  // Effekte dynamisch wechseln statt alle gleichzeitig
      phrase: 16,     // Wechsel alle N Beats (immer auf einer Kick)
      maxActive: 2,   // gleichzeitig aktive Akzent-Effekte
    },
    auto: {
      enabled: false,
      mode: 'time',   // 'time' | 'beats'
      seconds: 30,
      beats: 64,
    },
    bounceSpeed: 0.5, // Federhärte des Elastic-Bounce (höher = schneller/knackiger)
    fadeTime: 0.3,    // Logo-Wechsel: Aus-/Einblendzeit
    hold: 0.2,        // Logo-Wechsel: Pause dazwischen
  },
  fx: {
    strobeRate: 12,         // Hz für Full-Strobe
    strobeColor: 'white',   // 'white' | 'palette'
    cutMs: 120,             // Beat-Cut: so lange ist das Bild nach jeder Kick schwarz (ms)
    cutSoft: false,         // Beat-Cut: false = hart zurück · true = weich wieder einblenden
  },
  midi: {
    input: 'all',     // 'all' oder Geräte-ID
    mappings: [],     // [{ id, action, arg, trigger: { kind:'note'|'cc', ch, num } }]
  },
  // Netzwerk (nur Desktop). Werte von Master oder GrandMA liegen über diesen Einstellungen und werden nie gespeichert.
  sync: META.NET.cleanSync({}),       // LAN-Sync: role 'off' | 'master' | 'slave'
  artnet: META.NET.cleanArtnet({}),   // Art-Net-Empfang (GrandMA2)
  room: META.ROOM.clean({}),          // Raum-Übergabe Wand ↔ Decke, gilt für beide Rechner
  pixmap: META.PIXMAP.clean({}),      // Art-Net-Ausgang der LED-Decke (Controller, Ports, Segmente)
  wash: META.WASH.clean({}),          // Putzlicht & Dauerfarben: Fade-Zeit, Helligkeit, Farben
  countdown: META.COUNTDOWN.clean({}), // Countdown (z. B. Silvester): Zielzeit, Nachricht, Darstellung
  scenes: Array.from({ length: META.SCENE_SLOTS }, () => null),
  master: {
    brightness: 0.85,       // Gesamtausgabe
    bgBrightness: 1,        // nur Visual-Hintergrund
    logoBrightness: 1,      // nur Logo
    filter: 1,              // Effekt-Filter wie am DJ-Mixer: 1 = offen, 0 = Visual ausgedünnt, schmal und dunkel
    blackout: false,
    wash: '',               // Putzlicht / Dauerfarbe: '' | 'clean' | 'c1' | 'c2' (wird nie gespeichert gestartet)
    cdTest: 0,              // Countdown-Test: Startzeit (ms) oder 0 (wird nie gespeichert gestartet)
  },
  output: {
    renderScale: 0.5,
    pixelated: true,
    fpsCap: 60,
    alwaysOnTop: false,
    bounds: null,   // { x, y, width, height }
    anchor: null,   // Monitor (Display-ID), auf dem das Output-Fenster verankert ist („Vollbild auf Monitor“), sonst null
    dnd: true,      // Linux: „Nicht stören“, solange verankert
    // Native Spout-Ausgabe für Resolume (nur Windows): ersetzt das sichtbare Output-Fenster
    spout: { enabled: false, name: 'The Wall Control', width: 1920, height: 1080, preview: true },
  },
};

if (typeof module !== 'undefined' && module.exports) module.exports = DEFAULTS;
else root.DEFAULTS = DEFAULTS;
})(typeof window !== 'undefined' ? window : globalThis);
