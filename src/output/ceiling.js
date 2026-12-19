// The Wall Control – LED-Decke: Werkzeuge und One-Shot-Flashes für parallele LED-Streifen
// © oDerPaul – MIT-Lizenz
//
// Gezeichnet wird im „Streifenraum“: u = Position entlang des Streifens (0 … L LEDs, 0 = vorne),
// v = Streifennummer (0 … N-1). Eine Pixelzeile ist genau ein Streifen, daher nie über Streifengrenzen weichzeichnen.
// Ausrichtung und vorne/hinten-Tausch erledigt output.js über die Canvas-Transformation.
// Die Presets stehen in ceiling-presets.js.
(function () {
  const rnd = Math.random;
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  // „Club-Bunt“: nur Farben, die nebeneinander gut aussehen – kein Grün oder Gelb neben Rot
  const VIVID = ['#00ffff', '#ff00ff', '#0000ff', '#ff0000', '#ffffff'];
  const ASPECT = 0.03;          // Streifenabstand (30 cm) im Verhältnis zur Länge (10 m) → Kreise bleiben rund

  // beliebige Canvas-Farbe → [r, g, b]
  const probe = document.createElement('canvas').getContext('2d');
  const rgbCache = new Map();
  function rgb(col) {
    let c = rgbCache.get(col);
    if (!c) {
      probe.fillStyle = '#ffffff';
      probe.fillStyle = col;
      const n = parseInt(probe.fillStyle.slice(1), 16);
      c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      if (rgbCache.size > 400) rgbCache.clear();
      rgbCache.set(col, c);
    }
    return c;
  }

  // Lichtimpuls: voller Kopf, nach hinten auslaufender Schweif. dir = Flugrichtung (+1 / -1)
  function streak(ctx, head, v, h, solid, tail, dir, color) {
    const len = solid + tail;
    if (len <= 0) return;
    const c = rgb(color).join(','), k = solid / len;
    const g = ctx.createLinearGradient(head, 0, head - dir * len, 0);
    g.addColorStop(0, `rgba(${c},1)`);
    g.addColorStop(k, `rgba(${c},1)`);
    if (k < 1) {
      g.addColorStop(k + (1 - k) * 0.35, `rgba(${c},0.42)`);
      g.addColorStop(k + (1 - k) * 0.7, `rgba(${c},0.09)`);
      g.addColorStop(1, `rgba(${c},0)`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(dir > 0 ? head - len : head, v, len, h);
  }
  // Impuls von der Mitte nach außen (x = Abstand von der Mitte); der Schweif reicht nie über die Mitte hinaus
  function streakOut(ctx, L, x, v, h, solid, tail, color) {
    const s = Math.min(solid, x), t = Math.min(tail, x - s);
    streak(ctx, L / 2 + x, v, h, s, t, 1, color);
    streak(ctx, L / 2 - x, v, h, s, t, -1, color);
  }

  // Balken-Schuss mit Kontrast: dunkler Hof um den Balken (der Hintergrund tritt dort zurück),
  // darüber der Balken und vorne ein heller Kern. Bei festen Farben („Nur Rot“ …) bleibt der Kern in der Balkenfarbe.
  function beam(ctx, head, N, solid, tail, dir, color, pure) {
    const len = solid + tail;
    if (len <= 0) return;
    const pad = Math.max(3, solid * 0.6);
    const g = ctx.createLinearGradient(head + dir * pad, 0, head - dir * (len + pad), 0);
    const k = (v) => Math.min(1, Math.max(0, v / (len + 2 * pad)));
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(k(pad * 0.5), 'rgba(0,0,0,0.85)');
    g.addColorStop(k(pad + solid + tail * 0.5), 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(dir > 0 ? head - len - pad : head - pad, 0, len + 2 * pad, N);
    streak(ctx, head, 0, N, solid, tail, dir, color);
    // Kern auf ganze LEDs gerundet: keine halb weißen Mischpixel an den Kanten
    const core = Math.max(1, Math.round(Math.min(solid, Math.max(1.5, solid * 0.3))));
    if (!pure && rgb(color).join() !== '255,255,255') {
      const h = Math.round(head);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dir > 0 ? h - core : h, 0, core, N);
    }
  }

  // ============================================================ One-Shot-Flashes (polyphon)
  // Jeder Tastendruck legt eine eigene Instanz an. Sie läuft immer bis zum Ende – auch wenn weitere dazukommen.
  const MAX = 64;
  let shots = [];
  let count = 0;

  function spawn(cfg, pal) {
    if (!cfg || shots.length >= MAX) return '';
    count++;
    const fixed = cfg.color === 'white' ? '#ffffff' : cfg.color === 'current' ? pal(count) : cfg.color;
    const color = () => (cfg.color === 'multi' ? pick(VIVID) : fixed);
    const s = { type: cfg.type, dir: cfg.dir, t: 0, x: 0, width: cfg.width, speed: cfg.speed, dur: cfg.dur, amount: cfg.amount, tick: -1, color: color(), next: color };
    if (cfg.type === 'lightning') {
      // unregelmäßige Einschläge, teils mit kurzem Nachblitzen; der erste sofort
      s.ev = [];
      const n = Math.max(2, Math.round((6 + cfg.amount * 90) * cfg.dur));
      for (let i = 0; i < n; i++) {
        const full = rnd() < 0.35, len = full ? 1 : 0.08 + rnd() * 0.4;
        const e = { t: i ? Math.pow(rnd(), 1.4) * cfg.dur : 0, d: 0.025 + rnd() * 0.06, v: rnd(), h: pick([1, 1, 2, 3]), u: full ? 0 : rnd() * (1 - len), len, c: color() };
        s.ev.push(e);
        if (rnd() < 0.45) s.ev.push({ ...e, t: e.t + e.d + 0.03 + rnd() * 0.06, d: 0.03 });
      }
    }
    shots.push(s);
    return s.color;
  }

  // Die Faktoren mulW/mulS (Fader) wirken live auf alle fliegenden Balken
  function update(dt, mulW, mulS) {
    shots = shots.filter((s) => {
      if (s.type !== 'beam') { s.t += dt; return s.t < s.dur + 0.15; }
      s.step = dt * Math.max(0.05, mulS) / window.META.CEILING.beamTime(s.speed);
      s.x += s.step;
      s.w = Math.min(1, (0.01 + clamp01(s.width) * 0.25) * Math.max(0.05, mulW));
      s.tail = s.w * 1.2 + 0.04;
      return s.x - s.w - s.tail < (s.dir === 'out' ? 0.5 : 1);
    });
  }

  // pure = feste Farben aktiv (Einzelfarbe, eigene Farben, GrandMA-Farbe): dann kein weißer Kern
  function draw(ctx, L, N, rate, pure) {
    if (!shots.length) return;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';         // neuere Balken liegen oben, Farben mischen sich nie zu Weiß
    for (const s of shots) {
      if (s.type === 'beam') {
        if (!s.w) continue;
        const solid = Math.max(s.w, s.step) * L, tail = s.tail * L, x = s.x * L;
        if (s.dir === 'out') {                            // wie streakOut: der Schweif reicht nie über die Mitte
          const a = Math.min(solid, x), b = Math.min(tail, x - a);
          beam(ctx, L / 2 + x, N, a, b, 1, s.color, pure);
          beam(ctx, L / 2 - x, N, a, b, -1, s.color, pure);
        } else if (s.dir === 'rev') beam(ctx, L - x, N, solid, tail, -1, s.color, pure);
        else beam(ctx, x, N, solid, tail, 1, s.color, pure);
      } else if (s.type === 'lightning') {
        for (const e of s.ev) {
          if (s.t < e.t || s.t >= e.t + e.d) continue;
          ctx.fillStyle = e.c;
          ctx.fillRect(e.u * L, Math.floor(e.v * N), e.len * L, e.h);
        }
      } else if (s.t < s.dur) {
        const ph = s.t * rate, tick = Math.floor(ph);
        if (tick !== s.tick) {
          s.tick = tick;
          if (s.type === 'strips') {
            const k = Math.max(1, Math.round(N * (0.04 + s.amount * 0.5)));
            s.on = Array.from({ length: k }, () => [Math.floor(rnd() * N), 1, s.next()]);
          } else {
            const block = Math.max(1, Math.round(N * (1 - s.amount)));      // Dichte hoch = jeder Streifen eigene Farbe
            s.on = [];
            for (let v = 0; v < N; v += block) s.on.push([v, Math.min(block, N - v), s.next()]);
          }
        }
        if (ph - tick < 0.5) for (const [v, h, c] of s.on) { ctx.fillStyle = c; ctx.fillRect(0, v, L, h); }
      }
    }
  }

  window.Ceiling = {
    impl: {},
    kit: { rnd, clamp01, pick, rgb, streak, streakOut, VIVID, ASPECT },
    spawn, update, draw,
    clear: () => { shots = []; },
    get active() { return shots.length; },
    // 1, solange ein Flash läuft: output.js dunkelt dann den Decken-Hintergrund ab (Ducking)
    get beamLevel() { return shots.some((s) => (s.type === 'beam' ? s.w > 0 : s.t < s.dur)) ? 1 : 0; },
  };
})();
