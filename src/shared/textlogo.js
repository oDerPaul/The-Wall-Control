// Text-Logos: rendert DJ-Namen auf ein transparentes Canvas.
// Wird im Output (als Logo-Quelle) und im Control-Fenster (Vorschau/Thumbnail) genutzt.
(function (root) {
  const FONTS = [
    { id: 'impact',    name: 'Ultra Bold (Impact)' },
    { id: 'wide',      name: 'Wide Techno' },
    { id: 'pixel',     name: 'Retro Pixel' },
    { id: 'outline',   name: 'Outlined / Hollow' },
    { id: 'condensed', name: 'Condensed' },
    { id: 'block',     name: 'Blockschrift (eingebaut)' },
    { id: 'bahn',      name: 'Bahnschrift Bold' },
    { id: 'bahncond',  name: 'Bahnschrift Condensed' },
  ];

  // ---- Eingebaute Blockschrift: 5×5-Raster, direkt im Code → immer verfügbar, perfekt für LED-Raster
  const BLOCK = {
    A: '.###.|#...#|#####|#...#|#...#', B: '####.|#...#|####.|#...#|####.', C: '.####|#....|#....|#....|.####',
    D: '####.|#...#|#...#|#...#|####.', E: '#####|#....|####.|#....|#####', F: '#####|#....|####.|#....|#....',
    G: '.####|#....|#..##|#...#|.####', H: '#...#|#...#|#####|#...#|#...#', I: '###|.#.|.#.|.#.|###',
    J: '..###|...#.|...#.|#..#.|.##..', K: '#...#|#..#.|###..|#..#.|#...#', L: '#....|#....|#....|#....|#####',
    M: '#...#|##.##|#.#.#|#...#|#...#', N: '#...#|##..#|#.#.#|#..##|#...#', O: '.###.|#...#|#...#|#...#|.###.',
    P: '####.|#...#|####.|#....|#....', Q: '.###.|#...#|#.#.#|#..#.|.##.#', R: '####.|#...#|####.|#..#.|#...#',
    S: '.####|#....|.###.|....#|####.', T: '#####|..#..|..#..|..#..|..#..', U: '#...#|#...#|#...#|#...#|.###.',
    V: '#...#|#...#|#...#|.#.#.|..#..', W: '#...#|#...#|#.#.#|##.##|#...#', X: '#...#|.#.#.|..#..|.#.#.|#...#',
    Y: '#...#|.#.#.|..#..|..#..|..#..', Z: '#####|...#.|..#..|.#...|#####',
    0: '.###.|#..##|#.#.#|##..#|.###.', 1: '.##|#.#|..#|..#|..#', 2: '####.|....#|.###.|#....|#####',
    3: '####.|....#|.###.|....#|####.', 4: '#...#|#...#|#####|....#|....#', 5: '#####|#....|####.|....#|####.',
    6: '.###.|#....|####.|#...#|.###.', 7: '#####|....#|...#.|..#..|..#..', 8: '.###.|#...#|.###.|#...#|.###.',
    9: '.###.|#...#|.####|....#|.###.',
    '-': '...|...|###|...|...', '.': '.|.|.|.|#', ',': '..|..|..|.#|#.', '!': '#|#|#|.|#', ':': '.|#|.|#|.',
    "'": '#|#|.|.|.', '?': '####.|....#|..##.|.....|..#..', '&': '.##..|#..#.|.##.#|#..#.|.##.#',
    '+': '...|.#.|###|.#.|...', '/': '....#|...#.|..#..|.#...|#....', '_': '.....|.....|.....|.....|#####',
    '#': '.#.#.|#####|.#.#.|#####|.#.#.', '*': '#.#|.#.|#.#|...|...', '(': '.#|#.|#.|#.|.#', ')': '#.|.#|.#|.#|#.',
  };
  const UML = { 'Ä': 'A', 'Ö': 'O', 'Ü': 'U', 'ä': 'A', 'ö': 'O', 'ü': 'U' };

  function blockLine(txt) {
    // → Liste von { rows, w, dots }
    const out = [];
    for (const raw of txt) {
      if (raw === ' ') { out.push({ rows: null, w: 3 }); continue; }
      if (raw === 'ß') { out.push(...blockLine('SS')); continue; }
      const base = UML[raw] || raw.toUpperCase();
      const g = BLOCK[base];
      if (!g) { out.push({ rows: null, w: 3 }); continue; }
      const rows = g.split('|');
      out.push({ rows, w: rows[0].length, dots: !!UML[raw] });
    }
    return out;
  }
  function blockRender(t, l1, l2) {
    const spacing = Math.max(0, Math.min(0.6, +t.spacing || 0));
    const L1 = blockLine(l1), L2 = l2 ? blockLine(l2) : [];
    const gapCells = 1 + spacing * 5;
    const widthCells = (L) => L.reduce((s, g, i) => s + g.w + (i ? gapCells : 0), 0);
    const c1 = 40, c2 = l2 ? 22 : 0;                       // Zellgröße Zeile 1 / Zeile 2
    const pad = 24, umlRoom = (L, c) => (L.some((g) => g.dots) ? c * 1.6 : 0);
    const w1 = widthCells(L1) * c1, w2 = widthCells(L2) * c2;
    const h1 = 5 * c1 + umlRoom(L1, c1), h2 = l2 ? 5 * c2 + umlRoom(L2, c2) + c1 * 1.2 : 0;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(Math.max(w1, w2) + pad * 2);
    cv.height = Math.ceil(h1 + h2 + pad * 2);
    const ctx = cv.getContext('2d');
    const draw = (L, cell, w, top) => {
      let x = pad + (cv.width - pad * 2 - w) / 2;
      const y0 = top + umlRoom(L, cell);
      ctx.fillStyle = t.color || '#ffffff';
      L.forEach((g, i) => {
        if (i) x += gapCells * cell;
        if (g.rows) {
          g.rows.forEach((row, ry) => {
            for (let rx = 0; rx < row.length; rx++) {
              if (row[rx] === '#') ctx.fillRect(Math.floor(x + rx * cell), Math.floor(y0 + ry * cell), Math.ceil(cell) + 1, Math.ceil(cell) + 1);
            }
          });
          if (g.dots) { // Umlaut-Punkte
            ctx.fillRect(Math.floor(x + cell), Math.floor(y0 - cell * 1.5), Math.ceil(cell), Math.ceil(cell));
            ctx.fillRect(Math.floor(x + (g.w - 2) * cell), Math.floor(y0 - cell * 1.5), Math.ceil(cell), Math.ceil(cell));
          }
        }
        x += g.w * cell;
      });
    };
    draw(L1, c1, w1, pad);
    if (l2) draw(L2, c2, w2, pad + h1 + c1 * 1.2);
    return cv;
  }
  // Nur Windows-Standardschriften → funktioniert offline auf jedem Club-Rechner
  const STYLE = {
    impact:    { family: 'Impact, "Arial Black", sans-serif', weight: '400', sx: 1 },
    wide:      { family: '"Arial Black", Arial, sans-serif', weight: '900', sx: 1.4 },
    pixel:     { family: '"Arial Black", Arial, sans-serif', weight: '900', sx: 1, pixel: true },
    outline:   { family: '"Arial Black", Arial, sans-serif', weight: '900', sx: 1, outline: true },
    condensed: { family: 'Impact, "Arial Black", sans-serif', weight: '400', sx: 0.72 },
    // Bahnschrift ist fester Bestandteil von Windows 10 (ab 1709) und 11 → auf jedem Ziel-PC vorhanden
    bahn:      { family: 'Bahnschrift, "Arial Black", sans-serif', weight: '700', sx: 1 },
    bahncond:  { family: 'Bahnschrift, Impact, sans-serif', weight: '700', sx: 1, stretch: 'condensed' },
  };

  const defaults = () => ({ text1: 'DJ NAME', text2: '', font: 'impact', caps: true, spacing: 0.05, color: '#ffffff' });

  function key(t) {
    return JSON.stringify([t.text1, t.text2, t.font, !!t.caps, +t.spacing || 0, t.color]);
  }

  function render(t) {
    const st = STYLE[t.font] || STYLE.impact;
    const tx = (s) => { s = String(s || '').trim(); return t.caps ? s.toUpperCase() : s; };
    const l1 = tx(t.text1) || ' ';
    const l2 = tx(t.text2);
    if (t.font === 'block') return blockRender(t, l1, l2);
    // Pixel-Look: winzig rendern, Kanten hart schalten, dann blockig hochskalieren
    const s1 = st.pixel ? 16 : 200, s2 = st.pixel ? 10 : 90;
    const spacing = Math.max(0, Math.min(0.6, +t.spacing || 0));
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d', { willReadFrequently: !!st.pixel });
    const font = (sz) => `${st.weight} ${sz}px ${st.family}`;
    const measure = (txt, sz) => {
      if (!txt) return 0;
      ctx.font = font(sz);
      if (st.stretch) ctx.fontStretch = st.stretch;
      ctx.letterSpacing = `${spacing * sz}px`;
      return ctx.measureText(txt).width + spacing * sz;
    };
    const w1 = measure(l1, s1), w2 = measure(l2, s2);
    const pad = Math.ceil(s1 * 0.25);
    const gap = s1 * 0.12;
    c.width = Math.ceil(Math.max(w1, w2) * st.sx + pad * 2);
    c.height = Math.ceil(s1 * 1.1 + (l2 ? gap + s2 * 1.1 : 0) + pad * 2);

    const line = (txt, sz, yMid) => {
      if (!txt) return;
      ctx.save();
      ctx.translate(c.width / 2, yMid);
      ctx.scale(st.sx, 1);
      ctx.font = font(sz);
      if (st.stretch) ctx.fontStretch = st.stretch;
      ctx.letterSpacing = `${spacing * sz}px`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // letterSpacing hängt auch hinter dem letzten Zeichen Abstand an → halb zurückschieben
      const x = (spacing * sz) / 2;
      if (st.outline) {
        ctx.lineWidth = Math.max(2, sz * 0.075);
        ctx.lineJoin = 'miter';
        ctx.strokeStyle = t.color || '#ffffff';
        ctx.strokeText(txt, x, 0);
      } else {
        ctx.fillStyle = t.color || '#ffffff';
        ctx.fillText(txt, x, 0);
      }
      ctx.restore();
    };
    line(l1, s1, pad + s1 * 0.55);
    if (l2) line(l2, s2, pad + s1 * 1.1 + gap + s2 * 0.55);

    if (!st.pixel) return c;
    // harte Pixelkanten + blockiges Hochskalieren
    const id = ctx.getImageData(0, 0, c.width, c.height);
    const d = id.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0;
    ctx.putImageData(id, 0, 0);
    const k = 14;
    const big = document.createElement('canvas');
    big.width = c.width * k;
    big.height = c.height * k;
    const bctx = big.getContext('2d');
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(c, 0, 0, big.width, big.height);
    return big;
  }

  const api = { FONTS, defaults, key, render };
  if (typeof module !== 'undefined' && module.exports) module.exports = { FONTS, defaults };
  else root.TextLogo = api;
})(typeof window !== 'undefined' ? window : globalThis);
