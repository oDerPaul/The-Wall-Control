// The Wall Control – Presets für die LED-Decke (Koordinaten und Regeln: siehe ceiling.js)
// © oDerPaul – MIT-Lizenz
//
// Jedes Preset: { create() → state, draw(R, st) }. R wie bei den Wand-Presets, zusätzlich:
// L/N = LEDs je Streifen / Streifenzahl · thk, trail = Linienstärke und Nachleuchten 0…1 · drop = Drop nach einem Break
// Jedes Bild beginnt schwarz. Gemischt wird nie: pro Pixel gewinnt eine Farbe, damit die LEDs rein bleiben.
(function () {
  const { rnd, clamp01, pick, rgb, streak, streakOut, VIVID, ASPECT } = window.Ceiling.kit;
  const impl = window.Ceiling.impl;
  const TAU = Math.PI * 2;
  const mod = (a, n) => ((a % n) + n) % n;
  const opt = (R, n) => Math.min(n - 1, Math.round(R.p1 * (n - 1)));   // Auswahl (p1opts) → Index
  const shuffle = (n) => Array.from({ length: n }, (_, i) => i).sort(() => rnd() - 0.5);
  // Knallbunt nur, solange keine festen Farben gewählt sind („Nur Rot“, eigene Farben …)
  const bright = (R, on) => on && !R.exclusive;
  const white = (R, i = 0) => (R.exclusive ? R.pal(i) : '#ffffff');

  // Bild in Streifenauflösung (n × N), wird nur entlang der Streifen gestreckt
  function field(st, n, N) {
    if (!st.img || st.img.width !== n || st.img.height !== N) {
      st.cv = document.createElement('canvas');
      st.cv.width = n; st.cv.height = N;
      st.cx = st.cv.getContext('2d');
      st.img = st.cx.createImageData(n, N);
    }
    return st.img.data;
  }
  function blit(R, st) {
    st.cx.putImageData(st.img, 0, 0);
    R.ctx.imageSmoothingEnabled = st.cv.width !== R.L;
    R.ctx.drawImage(st.cv, 0, 0, R.L, R.N);
  }
  // Zeichnen in echten Raumproportionen: Ursprung Deckenmitte, Einheit = Deckenlänge (x ±0,5 · y ±N·ASPECT/2)
  function room(R, fn) {
    const { ctx, L, N } = R;
    ctx.save();
    ctx.translate(L / 2, N / 2);
    ctx.scale(L, 1 / ASPECT);
    ctx.lineJoin = 'miter';
    fn(ctx);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  const lineW = (R) => ASPECT * (0.9 + R.thk * 2.2);      // mindestens knapp ein Streifen, sonst reißen Längslinien ab
  // Große Formen in ruhigen Passagen: 1 = normal … 0,4 = deutlich kleiner/dunkler (R.calm kommt aus output.js)
  const calmScale = (R) => 1 - 0.6 * clamp01(R.calm || 0);
  function polygon(ctx, n, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) ctx.lineTo(Math.cos(rot + i * TAU / n) * r, Math.sin(rot + i * TAU / n) * r);
    ctx.closePath();
  }

  // ============================================================ 1 · Klassiker & Beat-Action

  // Lauflicht / Meteor-Strahlen
  impl.comet = {
    create: () => ({ list: [], n: 0, idle: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const mode = opt(R, 4);                             // → · ← · Mitte→außen · wechselnd
      const launch = (count, shift) => {
        const dir = mode === 3 ? st.n % 3 : mode;
        for (const v of shuffle(N).slice(0, count)) {
          if (st.list.length >= 300) break;
          st.list.push({ v, dir, x: -rnd() * 0.12, k: 0.8 + rnd() * 0.4, c: st.n + shift + (v % 2) });
        }
      };
      if (a.beat) { st.n++; launch(Math.max(1, Math.round(N * (0.12 + R.density * 0.88))), 0); }
      else if (a.snare) launch(Math.max(1, Math.round(N * 0.25 * (0.3 + R.density))), 1);
      st.idle += a.beatEnv > 0.05 ? 0 : dt * 3;
      if (st.idle > 1) { st.idle = 0; launch(1, 0); }

      const speed = 0.5 + R.speed * 2.6;                  // Deckenlängen pro Sekunde
      const solid = 0.015 + R.thk * 0.08, tail = 0.05 + R.thk * 0.1 + R.trail * 0.45;
      st.list = st.list.filter((m) => {
        const step = dt * speed * m.k;
        m.x += step;
        if (m.x <= 0) return true;                        // startet leicht versetzt
        const s = Math.max(solid, step) * L, col = R.pal(m.c);
        if (m.dir === 2) streakOut(ctx, L, m.x * L, m.v, 1, s, tail * L, col);
        else if (m.dir === 1) streak(ctx, L - m.x * L, m.v, 1, s, tail * L, -1, col);
        else streak(ctx, m.x * L, m.v, 1, s, tail * L, 1, col);
        return m.x - solid - tail < (m.dir === 2 ? 0.5 : 1);
      });
    },
  };

  // Decken-Equalizer
  impl.eq = {
    create: () => ({ vals: null, peaks: null }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const sym = opt(R, 2) === 1;                        // Bass in der Mitte, Höhen außen
      const n = sym ? Math.ceil(N / 2) : N;
      const bands = R.audio.getBands(n);
      if (!st.vals || st.vals.length !== n) { st.vals = new Float32Array(n); st.peaks = new Float32Array(n); }
      const fall = 1 - Math.exp(-dt / (0.04 + R.trail * 0.4));
      const gain = 0.7 + R.density * 0.6;
      for (let i = 0; i < n; i++) {
        const t = clamp01(bands[i] * gain);
        st.vals[i] = t > st.vals[i] ? t : st.vals[i] + (t - st.vals[i]) * fall;
        st.peaks[i] = Math.max(st.vals[i], st.peaks[i] - dt * (0.2 + R.speed * 0.8));
      }
      const tick = Math.max(2, L * (0.004 + R.thk * 0.02));
      const span = R.mirror ? L / 2 : L;
      const bar = (from, to, v) => {                      // Abstand vom Ursprung → ein oder zwei Balken
        if (to <= from) return;
        if (R.mirror) { ctx.fillRect(L / 2 + from, v, to - from, 1); ctx.fillRect(L / 2 - to, v, to - from, 1); }
        else ctx.fillRect(from, v, to - from, 1);
      };
      for (let v = 0; v < N; v++) {
        const i = sym ? Math.min(n - 1, Math.floor(Math.abs(v - (N - 1) / 2))) : v;
        const len = st.vals[i] * span, hot = span * 0.65;
        ctx.globalAlpha = 0.8 + 0.2 * a.beatEnv;
        ctx.fillStyle = R.pal(0);
        bar(0, Math.min(len, hot), v);
        ctx.fillStyle = R.pal(1);
        bar(hot, len, v);
        if (st.peaks[i] > 0.03) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = R.pal(R.palN > 2 ? 2 : 1);
          const p = Math.min(span, st.peaks[i] * span + tick);
          bar(p - tick, p, v);
        }
      }
    },
  };

  // Quer-Wellen & Scanner
  impl.waves = {
    create: () => ({ ph: 0, shots: [], n: 0, lev: null, col: null }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const mode = opt(R, 4);                             // Pendeln · Durchlaufend · Mitte→außen · Sinus-Welle
      st.ph += dt * (0.12 + R.speed * 0.7) * (1 + a.bass * 0.8);
      const half = 0.5 + R.thk * N * 0.07;
      if (mode === 3) {                                   // geschwungene Wellenlinien über die ganze Decke
        const lines = 1 + Math.round(R.density * 3), cells = 80, w = L / cells;
        const amp = N * (0.2 + 0.22 * a.beatEnv);
        for (let i = 0; i < lines; i++) {
          ctx.fillStyle = R.pal(i);
          ctx.globalAlpha = 0.6 + 0.4 * a.beatEnv;
          for (let c = 0; c < cells; c++) {
            const y = N / 2 + Math.sin(c / cells * TAU * 1.5 + st.ph * TAU + i * TAU / lines) * amp;
            const top = Math.round(y - half);
            ctx.fillRect(c * w, top, w, Math.max(1, Math.round(half * 2)));
          }
        }
        ctx.globalAlpha = 1;
        return;
      }
      if (!st.lev || st.lev.length !== N) { st.lev = new Float32Array(N); st.col = new Array(N).fill(R.pal(0)); }
      const fall = Math.exp(-dt / (0.015 + R.trail * 0.2));
      for (let v = 0; v < N; v++) st.lev[v] *= fall;
      const put = (pos, col, k) => {                      // je Streifen gewinnt der hellste Balken
        for (let v = Math.max(0, Math.floor(pos - half - 1)); v <= Math.min(N - 1, Math.ceil(pos + half + 1)); v++) {
          const i = clamp01(half + 0.5 - Math.abs(v - pos)) * k;
          if (i > st.lev[v]) { st.lev[v] = i; st.col[v] = col; }
        }
      };
      const bars = 1 + Math.round(R.density * 2);
      const base = 0.5 + 0.5 * a.beatEnv;
      for (let i = 0; i < bars; i++) {
        const q = (st.ph + i / bars) % 1, col = R.pal(i);
        if (mode === 0) put((N - 1) * (0.5 - 0.5 * Math.cos(q * TAU)), col, base);
        else if (mode === 1) put(q * (N + 2 * half) - half, col, base);
        else { put((N - 1) / 2 + q * (N / 2 + half), col, base); put((N - 1) / 2 - q * (N / 2 + half), col, base); }
      }
      // jede Kick jagt einen hellen Extra-Balken quer über alle Streifen
      if (a.beat) { st.n++; if (st.shots.length < 12) st.shots.push({ x: 0, d: st.n % 2, c: st.n }); }
      st.shots = st.shots.filter((s) => {
        s.x += dt * (1.2 + R.speed * 2.2);
        put(s.d ? s.x * N - half : N - s.x * N + half, R.pal(s.c), 1);
        return s.x < 1.1 + half / N;
      });
      for (let v = 0; v < N; v++) {
        if (st.lev[v] < 0.2) continue;
        ctx.globalAlpha = st.lev[v] * st.lev[v];          // steiler Abfall: dunkle Streifen werden wirklich schwarz
        ctx.fillStyle = st.col[v];
        ctx.fillRect(0, v, L, 1);
      }
      ctx.globalAlpha = 1;
    },
  };

  // Decken-Radar
  impl.radar = {
    create: () => ({ ang: 0, targets: [], n: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const beams = 1 + opt(R, 4);
      if (!st.lut || st.lut.length !== L * N) {
        st.lut = new Float32Array(L * N);
        for (let v = 0; v < N; v++) {
          for (let u = 0; u < L; u++) st.lut[v * L + u] = mod(Math.atan2((v - (N - 1) / 2) * ASPECT, (u + 0.5) / L - 0.5), TAU);
        }
      }
      st.ang = (st.ang + dt * (0.6 + R.speed * 4.5) * (1 + a.bass * 0.5)) % TAU;
      const sector = TAU / beams;
      const head = 0.03 + R.thk * 0.12, tail = Math.min(sector - head, 0.15 + R.trail * 2.2);
      const d = field(st, L, N), c = rgb(R.pal(0));
      const full = 255 * (0.75 + 0.25 * a.beatEnv);
      for (let i = 0, p = 0; i < st.lut.length; i++, p += 4) {
        const back = (st.ang - st.lut[i] + TAU) % sector;
        let k = 1;
        if (back >= head) { k = 1 - (back - head) / tail; k = k > 0 ? k * k * 0.7 : 0; }
        d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = full * k;
      }
      blit(R, st);
      // Ziele leuchten dort auf, wo der Strahl gerade steht
      if (a.beat || a.snare) {
        st.n++;
        const count = a.beat ? 1 + Math.round(R.density * 5) : 1;
        for (let i = 0; i < count; i++) {
          const g = st.ang + (i % beams) * sector - rnd() * 0.25, r = 0.12 + rnd() * 0.36;
          const v = Math.round((N - 1) / 2 + Math.sin(g) * r / ASPECT);
          if (v >= 0 && v < N) st.targets.push({ u: 0.5 + Math.cos(g) * r, v, t: 0, c: 1 + st.n + i });
        }
      }
      st.targets = st.targets.filter((q) => {
        q.t += dt;
        const k = 1 - q.t / 0.9;
        if (k <= 0) return false;
        const w = L * (0.02 + R.thk * 0.05) * (1 + (1 - k) * 0.8);
        ctx.fillStyle = q.t < 0.05 ? white(R, q.c) : R.pal(q.c);
        ctx.globalAlpha = k * k;
        ctx.fillRect(q.u * L - w / 2, q.v - 1, w, 3);
        return true;
      });
      ctx.globalAlpha = 1;
    },
  };

  // Strip-Strobe / Gewitter
  impl.storm = {
    create: () => ({ list: [], n: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const mode = opt(R, 3);                             // zufällig · symmetrisch · Hälften im Wechsel
      const hit = (count, soft) => {
        for (let i = 0; i < count && st.list.length < 200; i++) {
          const len = rnd() < 0.4 ? 1 : 0.12 + R.thk * 0.5 * rnd() + rnd() * 0.15;
          const e = { t: -rnd() * 0.05, life: (0.05 + R.trail * 0.4) * (soft ? 0.6 : 1), u: rnd() * (1 - len), len, c: st.n + i, again: rnd() < 0.4 };
          if (mode === 2) st.list.push({ ...e, v: Math.floor((rnd() + (st.n % 2)) * N / 2) });
          else st.list.push({ ...e, v: Math.floor(rnd() * N) });
          const o = st.list[st.list.length - 1];
          if (mode === 1) st.list.push({ ...o, v: N - 1 - o.v, u: 1 - o.u - len });
        }
      };
      if (a.beat) { st.n++; hit(Math.max(1, Math.round(N * (0.1 + R.density * 0.5))), false); }
      else if (a.snare) { st.n++; hit(Math.max(1, Math.round(N * 0.15 * (0.4 + R.density))), true); }
      st.list = st.list.filter((e) => {
        e.t += dt * (0.6 + R.speed * 0.8);
        if (e.t < 0) return true;
        const k = 1 - e.t / e.life;
        if (k <= 0) {
          if (!e.again) return false;
          e.again = false; e.t = -0.03; e.life *= 0.6;    // kurzes Nachblitzen
          return true;
        }
        ctx.globalAlpha = k;
        ctx.fillStyle = e.t < 0.025 ? white(R, e.c) : R.pal(e.c);
        ctx.fillRect(e.u * L, e.v, e.len * L, 1);
        return true;
      });
      ctx.globalAlpha = 1;
    },
  };

  // ============================================================ 2 · Große Geometrie & Raum-Effekte

  // Rotierende Riesen-Dreiecke
  impl.triangles = {
    create: () => ({ rot: 0, dir: 1, c: 0, pump: 0, beats: 0 }),
    draw(R, st) {
      const { dt, a } = R;
      const sides = 3 + opt(R, 4);
      if (a.beat) { st.pump = 1; st.beats++; }
      if (R.drop || st.beats >= 32) { st.beats = 0; st.dir = -st.dir; st.c++; }
      st.pump *= Math.exp(-dt / 0.16);
      st.rot += st.dir * dt * (0.15 + R.speed * 1.8) * (1 + st.pump);
      const n = 1 + Math.round(R.density * 3);
      const q = calmScale(R);                             // ruhige Passage: kleiner und dunkler, die Kick holt sie zurück
      room(R, (ctx) => {
        for (let i = n - 1; i >= 0; i--) {
          const r = 0.46 * (i + 1) / n * (0.8 + 0.35 * st.pump) * (q + (1 - q) * st.pump);
          const rot = st.rot * (i % 2 ? -1 : 1) + i * 0.5;
          ctx.strokeStyle = R.pal(st.c + i);
          const echoes = Math.round(R.trail * 3 * q);     // Nachleuchten = Nachzieh-Kopien
          for (let e = echoes; e >= 0; e--) {
            ctx.globalAlpha = (e ? 0.22 * (1 - e / (echoes + 1)) : 0.65 * q + 0.35 * st.pump);
            ctx.lineWidth = lineW(R);
            polygon(ctx, sides, r, rot - e * 0.09 * st.dir * (i % 2 ? -1 : 1));
            ctx.stroke();
          }
        }
      });
    },
  };

  // Punkt-Kreis / Partikel-Tunnel
  impl.tunnel = {
    create: () => ({ ph: 0, rot: 0, pump: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const mode = opt(R, 3);                             // → · ← · gegenläufig
      if (a.beat) st.pump = 1;
      st.pump *= Math.exp(-dt / 0.2);
      st.ph += dt * (0.12 + R.speed * 0.7) * (1 + st.pump * 0.8);
      st.rot += dt * (0.4 + R.speed * 1.5);
      const rings = 1 + Math.round(R.density * 4), dots = 18;
      const cs = calmScale(R);
      const r = Math.min(0.3, N * ASPECT * 0.42) * (0.85 + 0.25 * st.pump) * (cs + (1 - cs) * st.pump);
      const w = L * (0.008 + R.thk * 0.022) * (1 + st.pump * 0.6), tail = L * R.trail * 0.1;
      for (let i = 0; i < rings; i++) {
        const rev = mode === 1 || (mode === 2 && i % 2 === 1);
        const q = mod(st.ph + i / rings, 1), x = q * (1 + 2 * r) - r;
        const rr = r * (0.55 + 0.45 * Math.sin(q * Math.PI));
        const col = R.pal(i);
        for (let k = 0; k < dots; k++) {
          const g = st.rot * (i % 2 ? -1 : 1) + k * TAU / dots;
          const v = Math.round((N - 1) / 2 + Math.sin(g) * rr / ASPECT);
          if (v < 0 || v >= N) continue;
          const u = (x + Math.cos(g) * rr) * L;
          const flare = st.pump > 0.75 && k % 3 === 0;
          streak(ctx, rev ? L - u : u, v, 1, w, tail, rev ? -1 : 1, flare ? white(R, i) : col);
        }
      }
    },
  };

  // Laser-Gitter / Matrix-Sweep
  impl.grid = {
    create: () => ({ step: 0, pos: [], pulses: [] }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const K = 2 + Math.round(R.density * 6);
      const every = 2 + opt(R, 5);                        // jeder 2. … 6. Streifen
      if (a.beat) {
        st.step++;
        for (let i = 0; i < 1 + Math.round(R.density * 4); i++) {
          if (st.pulses.length < 60) st.pulses.push({ v: Math.floor(rnd() * N), x: 0, d: rnd() < 0.5 ? 1 : -1 });
        }
      }
      st.pos.length = K;
      const ease = 1 - Math.exp(-dt * (5 + R.speed * 16));
      const w = Math.max(1.5, L * (0.004 + R.thk * 0.022));
      // Längslinien: ganze Streifen, springen pro Kick einen Streifen weiter
      ctx.fillStyle = R.pal(0);
      ctx.globalAlpha = 0.75 * a.beatEnv;
      for (let v = st.step % every; v < N; v += every) ctx.fillRect(0, v, L, 1);
      // Querlinien gleiten auf jede Kick zur nächsten Rasterposition
      ctx.fillStyle = R.pal(1);
      ctx.globalAlpha = 0.45 + 0.55 * a.beatEnv;
      for (let i = 0; i < K; i++) {
        const want = (i + 0.5) / K + (i % 2 ? 1 : -1) * st.step / K;
        if (st.pos[i] === undefined || Math.abs(want - st.pos[i]) > 3 / K) st.pos[i] = want;
        st.pos[i] += (want - st.pos[i]) * ease;
        ctx.fillRect(mod(st.pos[i], 1) * L - w / 2, 0, w, N);
      }
      ctx.globalAlpha = 1;
      const tail = 0.06 + R.trail * 0.3;
      st.pulses = st.pulses.filter((p) => {
        p.x += dt * (0.8 + R.speed * 2.4);
        streak(ctx, p.d > 0 ? p.x * L : L - p.x * L, p.v, 1, L * 0.03, L * tail, p.d, white(R));
        return p.x < 1.03 + tail;
      });
    },
  };

  // Pulsierende Rauten & Ringe
  impl.diamonds = {
    create: () => ({ list: [], n: 0, idle: 0 }),
    draw(R, st) {
      const { dt, a } = R;
      const mode = opt(R, 3);                             // Rauten · Ringe · im Wechsel
      const add = (soft) => {
        st.n++;
        st.idle = 0;
        if (st.list.length < 16) st.list.push({ r: 0.01, c: st.n, soft, ring: mode === 1 || (mode === 2 && st.n % 2 === 0) });
      };
      st.idle += dt;
      if (a.beat) add(false);
      else if ((a.snare && R.density > 0.35) || st.idle > 1.6) add(true);
      const echoes = 1 + Math.round(R.density * 2);
      const cs = calmScale(R);                            // ruhige Passage: Ringe bleiben kleiner und schwächer
      room(R, (ctx) => {
        st.list = st.list.filter((q) => {
          q.r += dt * (0.18 + R.speed * 0.9);
          const reach = 0.75 * (q.soft ? cs : 1), k = 1 - q.r / reach;
          if (k <= 0) return false;
          ctx.strokeStyle = R.pal(q.c);
          for (let e = 0; e < echoes; e++) {
            const r = q.r - e * (0.05 + R.trail * 0.05);
            if (r <= 0) break;
            ctx.globalAlpha = (q.soft ? 0.45 * cs : 1) * Math.min(1, k * 1.6) / (1 + e * 1.8);
            ctx.lineWidth = lineW(R) * (e ? 0.8 : 1);
            if (q.ring) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); } else polygon(ctx, 4, r * 1.25, 0);
            ctx.stroke();
          }
          return true;
        });
      });
    },
  };

  // Pfeil-Flug: V-Formen schießen durch den Raum
  impl.chevron = {
    create: () => ({ list: [], n: 0, idle: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const mode = opt(R, 3);                             // → · ← · abwechselnd
      st.idle += dt;
      if (a.beat || st.idle > 1.2) {
        st.n++; st.idle = 0;
        const pack = 1 + Math.round(R.density * 2);       // mehrere Pfeile dicht hintereinander
        for (let i = 0; i < pack && st.list.length < 30; i++) st.list.push({ x: -i * 0.13, d: mode === 1 || (mode === 2 && st.n % 2) ? -1 : 1, c: st.n + i });
      }
      const mid = (N - 1) / 2, slope = 0.3 / Math.max(1, mid);
      const solid = 0.02 + R.thk * 0.07, tail = 0.02 + R.trail * 0.3;
      st.list = st.list.filter((q) => {
        q.x += dt * (0.45 + R.speed * 1.9);
        const col = R.pal(q.c);
        for (let v = 0; v < N; v++) {
          const x = q.x - Math.abs(v - mid) * slope;
          if (x > 0 && x - solid - tail < 1) streak(ctx, q.d > 0 ? x * L : L - x * L, v, 1, solid * L, tail * L, q.d, col);
        }
        return q.x - 0.3 - solid - tail < 1;
      });
    },
  };

  // Reißverschluss: gerade und ungerade Bahnen prallen auf die Kick in der Mitte zusammen
  impl.zipper = {
    create: () => ({ x: 0, hit: 0, closing: false, n: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const tooth = 1 + opt(R, 4);                        // Bahnen je Zahn
      if (a.beat) { st.closing = true; st.n++; }
      if (st.closing) {
        st.x += dt * (4 + R.speed * 8);
        if (st.x >= 1) { st.x = 1; st.closing = false; st.hit = 1; }
      } else st.x *= Math.exp(-dt * (1.2 + R.speed * 3));
      st.hit *= Math.exp(-dt / (0.05 + R.trail * 0.25));
      const len = 0.06 + R.thk * 0.2, tail = 0.05 + R.trail * 0.3;
      const head = len + st.x * (0.5 - len);
      for (let v = 0; v < N; v++) {
        const odd = Math.floor(v / tooth) % 2;
        streak(ctx, odd ? L - head * L : head * L, v, 1, len * L, Math.min(tail, head - len) * L, odd ? -1 : 1, R.pal(odd + (st.n >> 3)));
      }
      if (st.hit > 0.03) {                                // Funkenschlag an der Nahtstelle
        const w = L * (0.03 + R.density * 0.25) * st.hit;
        ctx.globalAlpha = st.hit;
        ctx.fillStyle = white(R);
        for (let v = 0; v < N; v++) {
          const k = 0.35 + 0.65 * Math.abs(Math.sin(v * 12.9898 + st.n * 4.1));
          ctx.fillRect(L / 2 - w * k, v, w * k * 2, 1);
        }
        ctx.globalAlpha = 1;
      }
    },
  };

  // DNA-Helix: zwei verdrehte Lichtstränge mit Sprossen
  impl.helix = {
    create: () => ({ ph: 0, pump: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const turns = 1 + opt(R, 4) * 0.5;
      if (a.beat) st.pump = 1;
      st.pump *= Math.exp(-dt / 0.18);
      st.ph += dt * (0.6 + R.speed * 4) * (1 + st.pump);
      const cells = 96, w = L / cells, mid = (N - 1) / 2;
      const amp = mid * (0.7 + 0.3 * st.pump), h = 1 + Math.round(R.thk * 3);
      const rung = Math.max(3, Math.round(14 - R.density * 10));
      const pts = [];
      for (let c = 0; c < cells; c++) {
        const g = c / cells * TAU * turns + st.ph;
        pts.push([c, mid + Math.sin(g) * amp, Math.cos(g), 0], [c, mid - Math.sin(g) * amp, -Math.cos(g), 1]);
        if (c % rung === 0) {
          const y = Math.abs(Math.sin(g) * amp);
          ctx.globalAlpha = 0.12 + 0.6 * st.pump;
          ctx.fillStyle = R.pal(2);
          ctx.fillRect(c * w, Math.round(mid - y), w, Math.max(1, Math.round(y * 2)));
        }
      }
      pts.sort((p, q) => p[2] - q[2]);                    // hinteren Strang zuerst zeichnen
      for (const [c, y, z, i] of pts) {
        ctx.globalAlpha = (0.25 + R.trail * 0.2) + (0.75 - R.trail * 0.2) * (z * 0.5 + 0.5);
        ctx.fillStyle = R.pal(i);
        ctx.fillRect(c * w, Math.round(y - (h - 1) / 2), w, h);
      }
      ctx.globalAlpha = 1;
    },
  };

  // ============================================================ 3 · Autoscooter / RGB

  // Autoscooter-RGB-Chaser
  impl.chaser = {
    create: () => ({ ph: 0, push: 0, dir: 1, n: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const mode = opt(R, 3);                             // Regenbogen · Rot/Grün/Blau · Palette
      const set = bright(R, mode === 0) ? VIVID : bright(R, mode === 1) ? ['#ff0000', '#0000ff', '#ffffff'] : null;
      if (a.beat) { st.n++; st.push = 1; if (st.n % 8 === 0 || R.drop) st.dir = -st.dir; }
      const jump = st.push * (1 - Math.exp(-dt / 0.05));  // jede Kick rückt das Muster hart eine Stelle weiter
      st.push -= jump;
      st.ph += st.dir * (dt * (0.3 + R.speed * 3) + jump);
      const K = 2 + Math.round(R.density * 5), cell = L / K;
      const lit = cell * (0.16 + R.thk * 0.36), tail = Math.min(cell - lit, cell * R.trail * 0.35);
      for (let v = 0; v < N; v++) {
        const p = st.ph + (v % 6) / 6 + (R.mirror && v >= N / 2 ? 0.5 : 0);
        const shift = mod(p, 1), base = Math.floor(p);
        for (let i = -1; i <= K; i++) {
          const x = (i + shift) * cell, id = mod(i - base + v, 60);
          const col = set ? set[id % set.length] : R.pal(id);
          ctx.globalAlpha = 0.7 + 0.3 * a.beatEnv;
          if (st.dir > 0) streak(ctx, x + lit, v, 1, lit, tail, 1, col);
          else streak(ctx, x, v, 1, lit, tail, -1, col);
        }
      }
      ctx.globalAlpha = 1;
    },
  };

  // Bunte Farb-Blöcke (Color-Pop)
  impl.colorpop = {
    create: () => ({ list: [], n: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const vivid = bright(R, opt(R, 2) === 0);
      const rows = Math.max(1, Math.round(N / (3 + R.thk * 4))), cols = 4 + Math.round((1 - R.thk) * 6);
      const pop = (count) => {
        for (let i = 0; i < count && st.list.length < 60; i++) {
          const r = Math.floor(rnd() * rows), c = Math.floor(rnd() * cols);
          st.list = st.list.filter((b) => b.r !== r || b.c !== c || b.rows !== rows || b.cols !== cols);
          st.list.push({ r, c, rows, cols, t: 0, col: vivid ? pick(VIVID) : null, i: st.n + i });
        }
      };
      if (a.beat) { st.n++; pop(1 + Math.round(R.density * rows * cols * 0.35)); }
      else if (a.snare) pop(1 + Math.round(R.density * 4));
      const life = (0.3 + R.trail * 0.9) / (0.7 + R.speed * 0.5);
      st.list = st.list.filter((b) => {
        b.t += dt;
        const k = 1 - b.t / life;
        if (k <= 0) return false;
        const y0 = Math.floor(b.r * N / b.rows), y1 = Math.floor((b.r + 1) * N / b.rows);
        const w = L / b.cols, s = b.t < 0.05 ? 1 : 0.35 + 0.6 * k;    // ploppt voll auf und zieht sich zusammen
        ctx.globalAlpha = Math.min(1, k * 1.8);
        ctx.fillStyle = b.col || R.pal(b.i);
        ctx.fillRect((b.c + 0.5) * w - w * s / 2, y0, w * s, Math.max(1, y1 - y0 - (y1 - y0 > 2 ? 1 : 0)));
        return true;
      });
      ctx.globalAlpha = 1;
    },
  };

  // RGB-Plasma-Stripes
  impl.plasma = {
    create: () => ({ ph: rnd() * 40, tear: 0, off: [] }),
    draw(R, st) {
      const { N, dt, a } = R;
      const vivid = bright(R, opt(R, 2) === 0);
      const n = 160, d = field(st, n, N);
      st.ph += dt * (0.25 + R.speed * 1.6) * (1 + a.bass * 0.6);
      if (a.snare || R.drop) { st.tear = 1; st.off = Array.from({ length: N }, () => (rnd() - 0.5) * 0.7); }
      st.tear *= Math.exp(-dt / 0.09);
      const torn = st.tear > 0.25;                        // Snare: Wellen reißen scharf auseinander
      const t = st.ph, freq = 3 + R.density * 8, gate = 0.62 - R.thk * 0.4, top = 255 * (0.65 + 0.35 * a.beatEnv);
      const pal = Array.from({ length: Math.max(1, R.palN) }, (_, i) => rgb(R.pal(i)));
      for (let v = 0; v < N; v++) {
        const y = v / N, shift = torn ? st.off[v] || 0 : 0;
        for (let i = 0; i < n; i++) {
          const x = i / n + shift, p = (v * n + i) * 4;
          const w = 0.5 + 0.25 * Math.sin(x * freq + t * 1.7 + Math.sin(y * 5 + t)) + 0.25 * Math.sin(x * freq * 0.6 - t + y * 6);
          let k = clamp01((w - gate) / (1 - gate));
          k = torn ? (k > 0.25 ? 1 : 0) : Math.pow(k, 1.1 - R.trail * 0.5);
          const hue = mod(x * 0.8 + y * 0.6 + t * 0.12, 1);
          if (vivid) {                                    // voll gesättigtes Farbrad
            const h = hue * 6;
            d[p] = 255 * clamp01(Math.abs(h - 3) - 1);
            d[p + 1] = 255 * clamp01(2 - Math.abs(h - 2));
            d[p + 2] = 255 * clamp01(2 - Math.abs(h - 4));
          } else {
            const c = pal[Math.floor(hue * pal.length * 2) % pal.length];
            d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2];
          }
          d[p + 3] = top * k;
        }
      }
      blit(R, st);
    },
  };

  // ============================================================ 4 · Breaks & Retro

  // Decken-Tetris: Blöcke gleiten nach hinten, stapeln sich, volle Reihen blitzen weg
  const SHAPES = [
    [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]],
    [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 1], [1, 1], [2, 1], [2, 0]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 1], [1, 1], [1, 0], [2, 0]],
  ];
  const turn = (cells) => {                               // 90° drehen und an (0,0) ausrichten
    const r = cells.map(([x, y]) => [y, -x]);
    const mx = Math.min(...r.map((c) => c[0])), my = Math.min(...r.map((c) => c[1]));
    return r.map(([x, y]) => [x - mx, y - my]);
  };
  impl.tetris = {
    create: () => ({ board: null, cur: null, next: 0, flash: null, t: 0 }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const vivid = bright(R, opt(R, 2) === 1);
      const lanes = Math.min(N, Math.max(4, Math.round(N / 3))), cols = 12 + Math.round(R.fieldDensity * 14);
      if (!st.board || st.lanes !== lanes || st.cols !== cols) {
        Object.assign(st, { lanes, cols, cur: null, flash: null, board: Array.from({ length: cols }, () => new Array(lanes).fill(-1)) });
      }
      const B = st.board;                                 // B[x][y]: x = Richtung hinten, y = Bahnengruppe
      const free = (cells, x, y) => cells.every(([cx, cy]) => y + cy >= 0 && y + cy < lanes && x + cx < cols && (x + cx < 0 || B[x + cx][y + cy] < 0));
      const land = (cells, y) => { let x = -4; while (free(cells, x + 1, y)) x++; return x; };
      const spawnPiece = () => {
        // beste Ablage suchen: weit hinten, volle Reihen, keine Löcher
        const id = lanes < 4 ? 0 : st.next++ % 7 === 0 ? 0 : Math.floor(rnd() * 7);
        let cells = SHAPES[id], best = null;
        for (let r = 0; r < 4; r++, cells = turn(cells)) {
          for (let y = 0; y < lanes; y++) {
            if (!free(cells, -4, y)) continue;
            const x = land(cells, y);
            let score = cells.reduce((s, [cx]) => s + x + cx, 0) + rnd() * 0.5;
            for (const [cx, cy] of cells) {
              for (let b = x + cx + 1; b < cols && b > 0 && B[b][y + cy] < 0 && !cells.some((q) => q[0] + x === b && q[1] === cy); b++) score -= 5;
            }
            if (!best || score > best.score) best = { score, cells, y, to: x };
          }
        }
        if (best) st.cur = { ...best, x: -3, c: id };
      };
      const wipe = () => { st.flash = { rows: B.map((_, i) => i), t: 0 }; st.cur = null; };
      if (R.drop) wipe();
      if (st.flash) {
        st.flash.t += dt;
        if (st.flash.t > 0.28) {
          const keep = B.filter((_, i) => !st.flash.rows.includes(i));
          while (keep.length < cols) keep.unshift(new Array(lanes).fill(-1));
          st.board = keep;
          st.flash = null;
        }
      } else {
        if (!st.cur) spawnPiece();
        if (st.cur) {
          const p = st.cur;
          p.x = Math.min(p.to, p.x + dt * (2.5 + R.speed * 14) + (a.beat ? 1.5 : 0));   // Kick schiebt mit an
          if (p.x >= p.to) {
            for (const [cx, cy] of p.cells) if (p.to + cx >= 0) B[p.to + cx][p.y + cy] = p.c;
            st.cur = null;
            const rows = B.map((row, i) => (row.every((c) => c >= 0) ? i : -1)).filter((i) => i >= 0);
            if (B[1].some((c) => c >= 0)) wipe();         // Decke voll → alles blitzt weg
            else if (rows.length) st.flash = { rows, t: 0 };
          }
        }
      }
      const w = L / cols, gap = Math.max(1, w * (0.3 - R.thk * 0.25));
      const cell = (x, y, c, alpha, col) => {
        const y0 = Math.floor(y * N / lanes), y1 = Math.floor((y + 1) * N / lanes);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = col || (vivid ? VIVID[c % VIVID.length] : R.pal(c));
        ctx.fillRect(x * w + gap / 2, y0, w - gap, Math.max(1, y1 - y0 - (y1 - y0 > 2 ? 1 : 0)));
      };
      const rest = 0.35 + R.trail * 0.2 + 0.3 * a.beatEnv;
      st.board.forEach((row, x) => {
        const fl = st.flash && st.flash.rows.includes(x);
        row.forEach((c, y) => { if (c >= 0) cell(x, y, c, fl ? 1 : rest, fl && Math.floor(st.flash.t * 20) % 2 === 0 ? white(R, c) : null); });
      });
      if (st.cur) for (const [cx, cy] of st.cur.cells) cell(st.cur.x + cx, st.cur.y + cy, st.cur.c, 0.9);
      ctx.globalAlpha = 1;
    },
  };

  // Schneefall / Sternen-Drift
  impl.snow = {
    create: () => ({ p: [] }),
    draw(R, st) {
      const { ctx, L, N, dt, a } = R;
      const mode = opt(R, 3);                             // → · ← · kreuz und quer
      const count = Math.round(N * (0.8 + R.density * 5));
      while (st.p.length < count) st.p.push({ u: rnd(), v: Math.floor(rnd() * N), s: 0.4 + rnd() * 0.9, tw: rnd() * TAU, fl: 0, d: rnd() < 0.5 ? 1 : -1, c: rnd() < 0.8 ? 0 : 1 });
      st.p.length = count;
      const w = L * (0.003 + R.thk * 0.009), tail = L * R.trail * 0.06;
      for (const q of st.p) {
        const dir = mode === 0 ? 1 : mode === 1 ? -1 : q.d;
        q.u += dir * dt * q.s * (0.02 + R.speed * 0.16);
        if (q.u > 1.05 || q.u < -0.05) { q.u = dir > 0 ? -0.04 : 1.04; q.v = Math.floor(rnd() * N); }
        if (q.v >= N) q.v = Math.floor(rnd() * N);
        q.tw += dt * (0.8 + q.s);
        if (a.beat && rnd() < 0.18) q.fl = 1;
        q.fl *= Math.exp(-dt / 0.15);
        ctx.globalAlpha = Math.min(1, 0.2 + 0.25 * (0.5 + 0.5 * Math.sin(q.tw)) + q.fl);
        const grow = 1 + q.fl * 1.5;
        streak(ctx, q.u * L, q.v, 1, w * grow, tail, dir, q.fl > 0.5 ? white(R, q.c) : R.pal(q.c));
      }
      ctx.globalAlpha = 1;
    },
  };

  // Ruhiger Ambient-Flow
  impl.flow = {
    create: () => ({ ph: rnd() * 50 }),
    draw(R, st) {
      const { N, dt, a } = R;
      const n = 96, d = field(st, n, N);
      st.ph += dt * (0.15 + R.speed * 0.6);
      const A = rgb(R.pal(0)), B = rgb(R.pal(1));
      const sharp = 1.2 + (1 - R.thk) * 3, top = 255 * (0.4 + R.density * 0.45 + a.level * 0.15);
      const t = st.ph;
      for (let v = 0; v < N; v++) {
        const y = v / N;
        for (let i = 0; i < n; i++) {
          const x = i / n, p = (v * n + i) * 4;
          const w1 = 0.5 + 0.5 * Math.sin(x * 5 + y * 3.2 + t + Math.sin(t * 0.4 + y * 4));
          const w2 = 0.5 + 0.5 * Math.sin(x * 3.4 - y * 4.1 - t * 0.8 + Math.sin(t * 0.3 + x * 3) * 1.4);
          const c = w1 >= w2 ? A : B;                     // dominante Welle statt Mischfarbe
          d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2];
          d[p + 3] = Math.min(255, top * Math.abs(w1 - w2) * Math.pow(Math.max(w1, w2), sharp));
        }
      }
      blit(R, st);
    },
  };

  // Ruhe-Punkte: sehr wenige, schwache, stehende Punkte für Breaks. Ab und zu wandert einer langsam an einen neuen Platz.
  impl.dots = {
    create: () => ({ list: [] }),
    draw(R, st) {
      const { ctx, L, N, dt } = R;
      const want = Math.round(4 + R.density * 10);
      const place = (p) => Object.assign(p, { u: 0.04 + rnd() * 0.92, v: Math.floor(rnd() * N), life: 6 + rnd() * 10, a: 0 });
      if (st.list.length < want) st.list.push(place({ c: st.list.length }));     // einer pro Bild → weiches Einblenden
      if (st.list.length > want) st.list.length = want;
      const w = Math.max(1, L * (0.003 + R.thk * 0.008));
      for (const p of st.list) {
        p.life -= dt;
        p.a = p.life > 0 ? Math.min(1, p.a + dt / 1.5) : p.a - dt / 1.5;
        if (p.a <= 0 && p.life <= 0) place(p);
        if (p.v >= N) p.v = N - 1;
        ctx.globalAlpha = 0.3 * clamp01(p.a);
        ctx.fillStyle = R.pal(p.c);
        ctx.fillRect(p.u * L - w / 2, p.v, w, 1);
      }
      ctx.globalAlpha = 1;
    },
  };
})();
