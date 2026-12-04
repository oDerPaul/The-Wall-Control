// Gemeinsame Definitionen für Main-Prozess, Output- und Control-Fenster.
(function (root) {
  const META = {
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
