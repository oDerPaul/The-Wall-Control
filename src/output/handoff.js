// The Wall Control – Raum-Übergabe: Effekte, die zwischen LED-Wand und LED-Decke wandern
// © oDerPaul – MIT-Lizenz
//
// Beide Rechner bekommen dasselbe Ereignis und zeichnen jeweils nur ihren Teil. Alles hängt an der Uhr statt an
// Einzelbildern, damit Wand und Decke auch bei verschiedener Bildrate zusammenpassen. Zeitplan: META.ROOM.plan().
// Die Oberkante der Wand stößt an die Decke.
(function () {
  const { rgb, streak, clamp01, rnd } = window.Ceiling.kit;
  const { plan, PING_ROUNDS } = window.META.ROOM;
  const MAX = 16;
  const HIT_MS = 1000;       // Dauer eines Einschlags auf der Wand
  const MARK_MS = 4000;      // „Streifen zeigen“
  let list = [];
  const css = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  function fire(ev, t0) {
    const P = plan(ev.type, ev.speed, ev.offset, ev.bpm);
    const e = { ...ev, ...P, t0, rgb: rgb(ev.color), hits: [], end: 0 };
    if (ev.type === 'launch') e.end = Math.max(P.wallAt + P.wall * 2.5, P.ceilAt + P.ceil * 3);
    else if (ev.type === 'impact') e.hits = [P.wallAt];
    else if (ev.type === 'hit') e.hits = [Math.max(0, ev.in - ev.offset)];
    else if (ev.type === 'ping') e.hits = Array.from({ length: PING_ROUNDS + 1 }, (_, i) => P.wallAt + i * 2 * P.beat);
    else if (ev.type === 'mark') e.end = MARK_MS;
    else return;
    if (e.hits.length) e.end = Math.max(e.hits[e.hits.length - 1] + HIT_MS, P.ceilAt + P.ceil * 2);
    // Funken je Einschlag: Startpunkt, Richtung, Tempo, Größe, Lebensdauer
    e.sparks = Array.from({ length: Math.round(14 + ev.power * 60) }, () => [rnd(), (rnd() - 0.5) * 0.9, 0.35 + rnd() * 1.3, 0.5 + rnd(), 0.4 + rnd() * 0.6]);
    if (ev.type === 'ping' || ev.type === 'mark') list = list.filter((x) => x.type !== ev.type);   // läuft neu an statt doppelt
    if (list.length >= MAX) list.shift();
    list.push(e);
  }
  const alive = (now) => { list = list.filter((e) => now - e.t0 < e.end); return list.length; };

  // ============================================================ Wand
  function drawWall(ctx, W, H, now) {
    if (!alive(now)) return;
    ctx.save();
    for (const e of list) {
      const t = now - e.t0;
      if (e.type === 'launch') {
        // Balken schießt von unten nach oben und erreicht die Oberkante genau zur Übergabe
        const h = H * (0.05 + e.width * 0.25), tail = h * 1.5 + H * 0.15;
        const top = H * (1 - (t - e.wallAt) / e.wall);
        if (t >= e.wallAt && top > -h - tail) {
          const g = ctx.createLinearGradient(0, top, 0, top + h + tail), k = h / (h + tail), a = 0.4 + 0.6 * e.power;
          g.addColorStop(0, css(e.rgb, a));
          g.addColorStop(k, css(e.rgb, a));
          g.addColorStop(k + (1 - k) * 0.4, css(e.rgb, a * 0.35));
          g.addColorStop(1, css(e.rgb, 0));
          ctx.fillStyle = g;
          ctx.fillRect(0, top, W, h + tail);
        }
      }
      for (const at of e.hits) if (t >= at && t < at + HIT_MS) drawHit(ctx, W, H, e, t - at, e.type === 'impact' ? 1 : 0.6);
    }
    ctx.restore();
  }

  // Einschlag von der Oberkante: Blitz, Druckwelle, Funken
  function drawHit(ctx, W, H, e, t, scale) {
    const S = Math.min(W, H), p = t / HIT_MS, pow = e.power * scale;
    const flash = Math.exp(-t / 110) * (0.35 + 0.65 * pow);
    if (flash > 0.02) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, css(e.rgb, flash));
      g.addColorStop(1, css(e.rgb, flash * (0.25 + 0.6 * pow)));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    const R = Math.hypot(W / 2, H) * 1.1;
    for (const [delay, w] of [[0, 1], [0.12, 0.5]]) {
      const q = clamp01((p - delay) / 0.7);
      if (q <= 0 || q >= 1) continue;
      ctx.strokeStyle = css(e.rgb, (1 - q) * (0.4 + 0.6 * pow));
      ctx.lineWidth = Math.max(1, S * (0.04 + 0.12 * pow) * w * (1 - q * 0.6));
      ctx.beginPath();
      ctx.arc(W / 2, 0, R * (1 - Math.pow(1 - q, 2)), 0, Math.PI);
      ctx.stroke();
    }
    const s = t / 1000, n = Math.round(e.sparks.length * scale);
    for (let i = 0; i < n; i++) {
      const [x, vx, vy, size, life] = e.sparks[i];
      const a = 1 - p / life;
      if (a <= 0) continue;
      const d = Math.max(1, S * 0.016 * size);
      ctx.fillStyle = css(e.rgb, a);
      ctx.fillRect(x * W + vx * W * s, H * (vy * s + 0.9 * s * s) - d, d, d * (1.5 + vy * 2));
    }
  }

  // ============================================================ Decke (Streifenraum: u entlang, v quer)
  function drawCeiling(ctx, L, N, room, now) {
    if (!alive(now)) return;
    const a = Math.min(N, Math.min(room.from, room.to)) - 1, b = Math.min(N, Math.max(room.from, room.to));   // Streifen a … b-1
    const fan = room.spread === 'fan';
    ctx.save();
    if (room.edge === 'back') { ctx.translate(L, 0); ctx.scale(-1, 1); }     // ab hier: u = 0 ist die Wandseite
    for (const e of list) {
      const t = now - e.t0 - e.ceilAt;
      if (e.type === 'mark') {
        // Übergabe-Bereich anzeigen: gewählte Streifen schwach, die Wandseite hell
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#404040';
        ctx.fillRect(0, a, L, b - a);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, a, L * 0.12, b - a);
        continue;
      }
      if (t < 0 || e.type === 'hit') continue;
      ctx.globalAlpha = 0.4 + 0.6 * e.power;
      const solid = (0.015 + e.width * 0.2) * L, tail = solid * 1.2 + 0.05 * L, x = t / e.ceil, color = e.color;
      const dist = (v) => (v < a ? a - v : v >= b ? v - b + 1 : 0) / N;
      // weg von der Wand (fächerförmig: äußere Streifen folgen später)
      const out = (h, v, n) => { if (h > 0) streak(ctx, h * L, v, n, Math.min(solid, h * L), Math.min(tail, Math.max(0, h * L - solid)), 1, color); };
      const away = (p) => {
        out(p, a, b - a);
        if (fan) for (let v = 0; v < N; v++) if (dist(v)) out(p - dist(v) * 0.6, v, 1);
      };
      // zur Wand hin (fächerförmig: äußere Streifen enden früher, der Strahl läuft auf die Wand zu)
      const toward = (p) => {
        const head = (1 - p) * L;
        streak(ctx, head, a, b - a, solid, tail, -1, color);
        if (fan) for (let v = 0; v < N; v++) {
          const stop = dist(v) * 0.9 * L;
          if (!stop || head + solid + tail <= stop) continue;
          ctx.save();
          ctx.beginPath();
          ctx.rect(stop, v, L, 1);
          ctx.clip();
          streak(ctx, head, v, 1, solid, tail, -1, color);
          ctx.restore();
        }
      };
      if (e.type === 'launch') away(x);
      else if (e.type === 'impact') toward(x);
      else if (x < PING_ROUNDS * 2) {
        const leg = Math.floor(x), p = x - leg;
        if (leg % 2) toward(p); else away(p);
        // kurzer Blitz am hinteren Ende, wenn der Impuls dort umkehrt
        if (Math.round(x) % 2 && Math.abs(x - Math.round(x)) * e.ceil < 70) {
          ctx.fillStyle = css(e.rgb, 1);
          ctx.fillRect(L * 0.94, fan ? 0 : a, L * 0.06, fan ? N : b - a);
        }
      }
    }
    ctx.restore();
  }

  window.Handoff = { fire, drawWall, drawCeiling, clear: () => { list = []; }, get active() { return list.length; } };
})();
