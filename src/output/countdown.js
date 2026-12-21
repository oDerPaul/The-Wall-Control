// Countdown-Ebene (z. B. Silvester): Zahlen auf der Wand, Sekunden-Impulse und Lauflicht auf der Decke, Final Screen mit Funken.
// Liegt über Visuals, Logo und Clips und ignoriert Master-Dimmer und Filter, damit die Zahlen immer lesbar sind.
// Nur der Blackout ist stärker (der Aufrufer übergibt dafür die Deckkraft A).
// Zeitquelle: eigener Test → Countdown des LAN-Masters (nach dessen Uhr) → eigene Einstellungen.
(function () {
  const C = window.META.COUNTDOWN;
  const FONT = '"Arial Black", "Bahnschrift", "Segoe UI Black", "DejaVu Sans", Arial, sans-serif';
  const CEL = 6;                     // Sekunden Feier-Lauflicht auf der Decke
  const MAX_SPARKS = 1200;
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  const Z = {
    st: { phase: 'off', rem: NaN }, c: C.clean({}), master: false,
    vis: 0, big: 0, last: 'off', count: '', burstAt: 0, boom: false, sparks: [],
  };

  function source(set, N, now) {
    const own = C.clean(set.countdown), ts = +((set.master || {}).cdTest) || 0;
    if (C.testOn(ts, now)) return { c: own, st: C.state(own, NaN, now, ts), master: false };
    const n = N && N.sync && N.sync.cd;
    if (n && n.c) return { c: n.c, st: C.state(n.c, n.t, now + (+n.off || 0), n.ts), master: true };
    return { c: own, st: C.state(own, C.time(own.at), now, 0), master: false };
  }

  // Modus „Im Wechsel“: sichtbar, solange die Restzeit in einem Fenster von dur Sekunden je every Sekunden liegt.
  // An der Zielzeit ausgerichtet, damit alle Rechner gleich wechseln und die letzten Sekunden immer sichtbar sind.
  // Im Test sind die ersten 5 s (15 → 11) immer sichtbar.
  function cycleOn(c, st) {
    if (st.test && st.rem > 10) return 1;
    return st.rem % c.every < c.dur ? 1 : 0;
  }

  // pro Bild: Zustand und weiche Übergänge · Rückgabe: wie stark das Logo ausgeblendet wird (0…1)
  function update(real, set, N, now = Date.now()) {
    const src = source(set, N, now), st = src.st, c = src.c;
    Z.st = st; Z.c = c; Z.master = src.master;
    let vis = 0, big = 0;
    if (st.phase === 'count') {
      big = c.bigLast && st.rem <= 10 ? 1 : 0;
      vis = c.mode === 'cycle' && !big ? cycleOn(c, st) : 1;
      Z.count = C.clock(st.rem);
    } else if (st.phase === 'final') {
      big = 1;
      vis = st.since < st.hold - 1.2 ? 1 : 0;     // am Ende 1,2 s weich zurück zum Visual
      if (Z.last !== 'final') { Z.boom = true; Z.burstAt = 0.8; }
    }
    const slow = c.mode === 'cycle' && st.phase === 'count' && !big;
    Z.vis += (vis - Z.vis) * (1 - Math.exp(-real / (vis ? (slow ? 0.3 : 0.12) : 0.35)));
    if (Math.abs(vis - Z.vis) < 0.002) Z.vis = vis;
    Z.big += (big - Z.big) * (1 - Math.exp(-real / 0.12));
    if (Math.abs(big - Z.big) < 0.002) Z.big = big;
    Z.last = st.phase;
    return Z.vis * (c.mode === 'cycle' ? 1 : Z.big);
  }

  function burst(x, y, n, m, pal, white) {
    for (let i = 0; i < n && Z.sparks.length < MAX_SPARKS; i++) {
      const ang = Math.random() * Math.PI * 2, v = m * (0.25 + Math.random() * 0.85);
      Z.sparks.push({
        x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - m * 0.15,
        life: 1, dec: 1 / (1.1 + Math.random() * 0.9),
        col: white ? '#ffffff' : pal((Math.random() * 8) | 0),
      });
    }
  }

  function textAt(ctx, txt, x, y, fs, scale, halo, accent, A) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.font = `900 ${fs}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const base = fs * 0.36;          // Ziffern/Großbuchstaben optisch auf die Mitte
    ctx.lineJoin = 'round';
    if (halo > 0.01) {
      ctx.globalAlpha = A * Math.min(1, halo);
      ctx.lineWidth = fs * 0.16;
      ctx.strokeStyle = accent;
      ctx.strokeText(txt, 0, base);
    }
    ctx.globalAlpha = A;
    ctx.lineWidth = Math.max(1, fs * 0.07);
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(txt, 0, base);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(txt, 0, base);
    ctx.restore();
  }

  function capsule(ctx, x, y, w, h, A) {
    ctx.globalAlpha = A;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, h * 0.28);
    else ctx.rect(x - w / 2, y - h / 2, w, h);
    ctx.fill();
  }

  // LED-Wand · pal(i) = Palettenfarbe · a = Audio (für leichtes Mitpulsieren) · A = Deckkraft (Blackout)
  function drawWall(ctx, W, H, real, pal, a, A) {
    const st = Z.st, c = Z.c, m = Math.min(W, H), white = c.look === 'white';
    const accent = white ? '#ffffff' : pal(0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    if (Z.vis > 0.003 && A > 0.003) {
      const vis = Z.vis * A;
      const dark = lerp(c.mode === 'cycle' ? 0.72 : 0, 0.88, Z.big);
      if (dark > 0.003) { ctx.globalAlpha = vis * dark; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
      if (st.phase === 'final') {
        const s = st.since;
        if (s < 1.2) { ctx.globalAlpha = vis * 0.9 * Math.exp(-s * 4); ctx.fillStyle = accent; ctx.fillRect(0, 0, W, H); }
        // kurz die 0, dann die Nachricht
        const zeroA = s < 0.7 ? 1 : clamp(1 - (s - 0.7) / 0.25), msgA = clamp((s - 0.6) / 0.5);
        if (zeroA > 0.01) {
          ctx.font = `900 100px ${FONT}`;
          const fs = Math.min(H * 0.62, (W * 0.86) / (ctx.measureText('0').width / 100));
          textAt(ctx, '0', W / 2, H / 2, fs, 1 + 0.25 * Math.exp(-s * 6), Math.exp(-s * 3), accent, vis * zeroA);
        }
        const lines = c.text.split('\n').map((l) => l.trim()).filter(Boolean);
        if (msgA > 0.01 && lines.length) {
          ctx.font = `900 100px ${FONT}`;
          const wMax = Math.max(...lines.map((l) => ctx.measureText(l).width)) / 100;
          const n = lines.length, lh = 1.12;
          const fs = Math.min((H * 0.8) / (n * lh), (W * 0.88) / wMax);
          const beat = a ? a.beatEnv || 0 : 0;
          const sc = 1 + 0.03 * beat + 0.015 * Math.sin(s * 3);
          const top = H / 2 - (n * lh * fs) / 2;
          lines.forEach((l, i) => textAt(ctx, l, W / 2, top + lh * fs * (i + 0.5), fs, sc, 0.35 + 0.4 * beat, white ? '#ffffff' : pal(i), vis * msgA));
        }
      } else if (Z.count) {
        // zählt: am eingestellten Platz (fest oder im Wechsel), in den letzten 10 s ggf. groß in der Mitte
        const txt = Z.count;
        ctx.font = `900 100px ${FONT}`;
        const w1 = ctx.measureText(txt.replace(/\d/g, '0')).width / 100;    // Breite je px Schriftgröße, ohne Zappeln
        const fsS = Math.min(c.size * H * 0.78, (W * 0.9) / w1);
        const padX = fsS * 0.3, padY = fsS * 0.16;
        const bw = w1 * fsS + padX * 2, bh = fsS * 0.78 + padY * 2;
        const mg = m * 0.03;
        const sx = mg + bw / 2 + c.x * Math.max(0, W - bw - 2 * mg), sy = mg + bh / 2 + c.y * Math.max(0, H - bh - 2 * mg);
        const fsB = Math.min(H * 0.62, (W * 0.86) / w1);
        const k = Z.big, x = lerp(sx, W / 2, k), y = lerp(sy, H / 2, k), fs = lerp(fsS, fsB, k);
        const last10 = st.phase === 'count' && st.rem <= 10;
        const pulse = last10 ? Math.exp(-(Math.ceil(st.rem) - st.rem) * 5) : 0;
        if (c.backdrop && k < 0.999) capsule(ctx, x, y, lerp(bw, bw * (fsB / fsS), k), lerp(bh, bh * (fsB / fsS), k), vis * 0.62 * (1 - k));
        textAt(ctx, txt, x, y, fs, 1 + pulse * lerp(0.08, 0.2, k), pulse * 0.9, accent, vis);
      }
    }
    // Funken (laufen nach dem Final Screen noch kurz aus)
    if (st.phase === 'final' && A > 0.003) {
      if (Z.boom) { Z.boom = false; burst(W / 2, H / 2, 160, m, pal, white); }
      if (st.since >= Z.burstAt && st.since < st.hold - 2) {
        Z.burstAt = st.since + 0.6 + Math.random() * 0.5;
        burst(W * (0.15 + Math.random() * 0.7), H * (0.15 + Math.random() * 0.45), 70, m * 0.8, pal, white);
      }
    }
    if (Z.sparks.length) {
      const g = m * 0.55, sz = Math.max(1, m * 0.011);
      ctx.globalCompositeOperation = 'lighter';
      let j = 0;
      for (const p of Z.sparks) {
        p.life -= real * p.dec;
        if (p.life <= 0) continue;
        p.vy += g * real;
        p.vx *= 1 - 0.9 * real; p.vy *= 1 - 0.9 * real;
        p.x += p.vx * real; p.y += p.vy * real;
        Z.sparks[j++] = p;
        ctx.globalAlpha = A * Math.min(1, p.life * 1.4);
        ctx.fillStyle = p.col;
        const s = sz * (0.5 + p.life * 0.7);
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }
      Z.sparks.length = j;
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }

  // LED-Decke im Streifenraum (u = entlang 0…L, v = Streifen 0…N): Sekunden-Impuls, Lichtbalken von beiden Enden zur Mitte
  // in den letzten 10 s, bei 0 Flash + Lauflicht über alle Streifen
  function drawCeil(ctx, L, N, pal, A) {
    const st = Z.st, c = Z.c, white = c.look === 'white', accent = white ? '#ffffff' : pal(0);
    if (A < 0.003) return;
    ctx.globalCompositeOperation = 'source-over';
    if (st.phase === 'count') {
      const rem = st.rem, pulse = Math.exp(-(Math.ceil(rem) - rem) * 6);
      if (rem <= 10) {
        ctx.globalAlpha = A * 0.8; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, L, N);
        const half = (clamp((10 - rem) / 10) * L) / 2;
        ctx.globalAlpha = A * (0.5 + 0.5 * pulse);
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, half, N);
        ctx.fillRect(L - half, 0, half, N);
        // helle Kante an der Spitze der Balken
        const e = Math.max(1, L * 0.012);
        ctx.globalAlpha = A;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.max(0, half - e), 0, e, N);
        ctx.fillRect(L - half, 0, e, N);
      } else if (pulse > 0.01) {
        ctx.globalAlpha = A * 0.35 * pulse; ctx.fillStyle = accent; ctx.fillRect(0, 0, L, N);
      }
    } else if (st.phase === 'final' && st.since < CEL) {
      const s = st.since, out = clamp((CEL - s) / 1.2);
      ctx.globalAlpha = A * 0.7 * out; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, L, N);
      const bw = L * 0.1;
      for (let j = 0; j < N; j++) {
        for (let b = 0; b < 3; b++) {
          const ph = (s * 0.8 + b / 3 + (j % 2) / 6) % 1;
          const u = ph * (L + bw) - bw;
          ctx.globalAlpha = A * out;
          ctx.fillStyle = white ? '#ffffff' : pal(b + j);
          ctx.fillRect(u, j, bw, 1);
        }
      }
      if (s < 1.5) { ctx.globalAlpha = A * Math.exp(-s * 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, L, N); }
    }
    ctx.globalAlpha = 1;
  }

  function status() {
    const st = Z.st;
    return { ph: st.phase, rem: Number.isFinite(st.rem) ? st.rem : null, since: st.since || 0, test: !!st.test, master: Z.master, armed: !!Z.c.armed };
  }

  window.Countdown = { update, drawWall, drawCeil, status };
})();
