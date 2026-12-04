// Visual-Presets – optimiert für niedrigauflösende LED-Wände:
// schwarzer Hintergrund, reine Farben, dicke klare Formen.
//
// Jedes Preset: { id, create() → state, draw(R, st) }
// R = { ctx, W, H, S, cx, cy, t, dt, a, audio, pal(i), palN, th, density, speed, mirror }

const rnd = Math.random;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const PRESET_IMPL = {
  // ------------------------------------------------------------ 1 Balken-Equalizer
  eq: {
    create: () => ({ vals: null, peaks: null }),
    draw(R, st) {
      const { ctx, W, H, dt } = R;
      const n = Math.round(4 + R.density * 44);
      const bands = R.audio.getBands(n);
      if (!st.vals || st.vals.length !== n) { st.vals = new Float32Array(n); st.peaks = new Float32Array(n); }
      const segs = Math.round(8 + R.density * 10);
      const slotW = W / n;
      const barW = Math.max(1, slotW * 0.72);
      const fullH = R.mirror ? H * 0.47 : H * 0.94;
      const baseY = R.mirror ? H / 2 : H * 0.97;
      const segH = fullH / segs;
      const blockH = Math.max(1, segH * 0.68);
      const fall = 1 - Math.pow(0.8, dt * 60);
      const p0 = new Path2D(), p1 = new Path2D(), pk = new Path2D();
      const gap = segH - blockH;
      const addBlock = (path, x, s) => {
        if (R.mirror) {
          path.rect(x, baseY - gap / 2 - (s + 1) * segH + gap, barW, blockH);
          path.rect(x, baseY + gap / 2 + s * segH, barW, blockH);
        } else {
          path.rect(x, baseY - (s + 1) * segH + gap, barW, blockH);
        }
      };
      for (let i = 0; i < n; i++) {
        const v = bands[i];
        st.vals[i] = v > st.vals[i] ? v : st.vals[i] + (v - st.vals[i]) * fall;
        st.peaks[i] = st.vals[i] > st.peaks[i] ? st.vals[i] : Math.max(0, st.peaks[i] - dt * 0.45);
        const x = i * slotW + (slotW - barW) / 2;
        const lit = Math.round(st.vals[i] * segs);
        for (let s = 0; s < lit; s++) addBlock(s >= segs * 0.75 ? p1 : p0, x, s);
        const ps = Math.min(segs - 1, Math.round(st.peaks[i] * segs));
        if (ps >= lit && st.peaks[i] > 0.04) addBlock(pk, x, ps);
      }
      ctx.globalAlpha = 0.8 + 0.2 * R.a.beatEnv;
      ctx.fillStyle = R.pal(0); ctx.fill(p0);
      ctx.fillStyle = R.pal(1); ctx.fill(p1);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = R.pal(R.palN > 2 ? 2 : 1); ctx.fill(pk);
    },
  },

  // ------------------------------------------------------------ 2 Laser-Scanner
  scanner: {
    create: () => ({ phase: 0, phase2: 0, lines: [], sweeps: [], n: 0 }),
    draw(R, st) {
      const { ctx, W, H, dt, a, th } = R;
      st.phase += dt * (0.6 + R.speed * 1.8) * (1 + a.bass * 2);
      st.phase2 += dt * (0.4 + R.speed * 1.2) * (1 + a.mid);
      // Haupt-Scanner horizontal
      const y = (Math.sin(st.phase) * 0.5 + 0.5) * H;
      const hT = th * (1 + a.bass * 2.5);
      ctx.globalAlpha = 0.35 + 0.65 * clamp01(a.level * 1.5);
      ctx.fillStyle = R.pal(0);
      ctx.fillRect(0, y - hT / 2, W, hT);
      if (R.mirror) ctx.fillRect(0, H - y - hT / 2, W, hT);
      // vertikaler Scanner reagiert auf Höhen
      const x = (Math.sin(st.phase2) * 0.5 + 0.5) * W;
      const vT = th * (0.6 + a.high * 2);
      ctx.globalAlpha = 0.2 + 0.8 * a.high;
      ctx.fillStyle = R.pal(1);
      ctx.fillRect(x - vT / 2, 0, vT, H);
      // Kick → Laser-Linien auf Raster
      if (a.beat) {
        const k = 1 + Math.round(R.density * 3);
        const rows = 8;
        for (let i = 0; i < k; i++) st.lines.push({ y: (Math.floor(rnd() * rows) + 0.5) / rows * H, life: 1, c: st.n++ });
      }
      // Snare → vertikaler Sweep
      if (a.snare) {
        const dir = rnd() < 0.5 ? 1 : -1;
        st.sweeps.push({ x: dir > 0 ? 0 : W, dir, v: W * (1.5 + R.speed * 2.5), c: st.n++ });
      }
      for (const l of st.lines) {
        l.life -= dt * 3.2;
        if (l.life <= 0) continue;
        const t2 = th * 2 * (0.4 + l.life);
        ctx.globalAlpha = l.life;
        ctx.fillStyle = R.pal(l.c);
        ctx.fillRect(0, l.y - t2 / 2, W, t2);
      }
      st.lines = st.lines.filter((l) => l.life > 0);
      for (const s of st.sweeps) {
        s.x += s.dir * s.v * dt;
        ctx.globalAlpha = 1;
        ctx.fillStyle = R.pal(s.c);
        ctx.fillRect(s.x - th, 0, th * 2, H);
      }
      st.sweeps = st.sweeps.filter((s) => s.x > -th * 4 && s.x < W + th * 4);
    },
  },

  // ------------------------------------------------------------ 3 Pulsierende Rahmen
  frames: {
    create: () => ({ frames: [], amb: 0, n: 0 }),
    draw(R, st) {
      const { ctx, W, H, dt, a, th, cx, cy } = R;
      if (a.beat) st.frames.push({ s: 0.04, c: st.n++, w: 1 + a.bass, dim: 1, diamond: R.mirror && st.n % 4 === 0 });
      st.amb += dt * (0.4 + R.speed);
      if (st.amb > 1.6 - R.density * 1.2) { st.amb = 0; st.frames.push({ s: 0.04, c: st.n++, w: 0.5, dim: 0.35 }); }
      const grow = 1.0 + R.speed * 1.8;
      ctx.lineJoin = 'miter';
      for (const f of st.frames) {
        f.s *= Math.exp(dt * grow);
        const fw = W * f.s, fh = H * f.s;
        ctx.globalAlpha = f.dim * clamp01((1.35 - f.s) * 3);
        ctx.strokeStyle = R.pal(f.c);
        ctx.lineWidth = Math.max(1, th * f.w * (0.4 + f.s * 1.6));
        if (f.diamond) {
          ctx.beginPath();
          ctx.moveTo(cx, cy - fh * 0.7); ctx.lineTo(cx + fw * 0.7, cy);
          ctx.lineTo(cx, cy + fh * 0.7); ctx.lineTo(cx - fw * 0.7, cy);
          ctx.closePath(); ctx.stroke();
        } else {
          ctx.strokeRect(cx - fw / 2, cy - fh / 2, fw, fh);
        }
      }
      st.frames = st.frames.filter((f) => f.s < 1.35);
      // Zentrum pulsiert mit Bass
      const cs = 0.05 + a.bass * 0.1;
      ctx.globalAlpha = 0.5 + 0.5 * a.bass;
      ctx.strokeStyle = R.pal(1);
      ctx.lineWidth = th * 1.2;
      ctx.strokeRect(cx - W * cs / 2, cy - H * cs / 2, W * cs, H * cs);
    },
  },

  // ------------------------------------------------------------ 4 Oszilloskop
  scope: {
    create: () => ({}),
    draw(R) {
      const { ctx, W, H, a, th } = R;
      const n = Math.round(48 + R.density * 208);
      const w = R.audio.getWave(n);
      const amp = H * 0.4;
      const mx = W * 0.03;
      const step = (W - mx * 2) / (n - 1);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const path = (sign) => {
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const x = mx + i * step, y = H / 2 - sign * w[i] * amp;
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
      };
      if (R.mirror) {
        path(-1);
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = R.pal(1);
        ctx.lineWidth = th * (0.8 + a.mid);
        ctx.stroke();
      }
      path(1);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = R.pal(0);
      ctx.lineWidth = th * (1.4 + a.bass * 1.8);
      ctx.stroke();
    },
  },

  // ------------------------------------------------------------ 5 Pixel-Grid-Blitze
  grid: {
    create: () => ({ cols: 0, rows: 0, v: null, c: null, beatN: 0 }),
    draw(R, st) {
      const { ctx, W, H, dt, a } = R;
      const cols = Math.round(8 + R.density * 24);
      const rows = Math.max(3, Math.round(cols * H / W));
      const N = cols * rows;
      if (st.cols !== cols || st.rows !== rows) {
        st.cols = cols; st.rows = rows;
        st.v = new Float32Array(N); st.c = new Uint8Array(N);
      }
      const decay = Math.exp(-dt * (4 + R.speed * 6));
      for (let i = 0; i < N; i++) st.v[i] *= decay;
      const set = (cx, cy, val, col) => {
        if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
        const i = cy * cols + cx;
        if (val >= st.v[i]) { st.v[i] = val; st.c[i] = col; }
      };
      if (a.beat) {
        st.beatN++;
        const mc = cols >> 1, mr = rows >> 1;
        if (st.beatN % 8 === 0) {           // Rahmen
          for (let x = 0; x < cols; x++) { set(x, 0, 1, 1); set(x, rows - 1, 1, 1); }
          for (let y = 0; y < rows; y++) { set(0, y, 1, 1); set(cols - 1, y, 1, 1); }
        } else if (st.beatN % 4 === 0) {    // Kreuz
          for (let x = 0; x < cols; x++) set(x, mr, 1, 1);
          for (let y = 0; y < rows; y++) set(mc, y, 1, 1);
        } else if (st.beatN % 4 === 2 && R.mirror) { // Diagonalen
          for (let i = 0; i < Math.max(cols, rows); i++) {
            const y = Math.round(i * (rows - 1) / (cols - 1));
            set(i, y, 1, 0); set(cols - 1 - i, y, 1, 0);
          }
        } else {
          const k = Math.round(N * 0.05 * (0.6 + a.bass));
          for (let i = 0; i < k; i++) {
            const x = Math.floor(rnd() * cols), y = Math.floor(rnd() * rows);
            set(x, y, 1, 0);
            if (R.mirror) set(cols - 1 - x, y, 1, 0);
          }
        }
      }
      if (a.snare) {
        if (rnd() < 0.5) { const y = Math.floor(rnd() * rows); for (let x = 0; x < cols; x++) set(x, y, 0.8, 1); }
        else { const x = Math.floor(rnd() * cols); for (let y = 0; y < rows; y++) set(x, y, 0.8, 1); }
      }
      if (rnd() < a.high * 0.6) set(Math.floor(rnd() * cols), Math.floor(rnd() * rows), 0.5 + a.high * 0.5, 2);
      const cw = W / cols, ch = H / rows;
      const gap = Math.min(cw, ch) * 0.14;
      for (let i = 0; i < N; i++) {
        const v = st.v[i];
        if (v < 0.03) continue;
        ctx.globalAlpha = v;
        ctx.fillStyle = R.pal(st.c[i]);
        ctx.fillRect((i % cols) * cw + gap / 2, Math.floor(i / cols) * ch + gap / 2, cw - gap, ch - gap);
      }
    },
  },

  // ------------------------------------------------------------ 6 Strich-Explosion
  burst: {
    create: () => ({ rot: 0, bursts: [], n: 0 }),
    draw(R, st) {
      const { ctx, W, H, S, dt, a, th, cx, cy } = R;
      const n = 2 * Math.round(3 + R.density * 9);
      const R0 = Math.hypot(W, H) / 2;
      st.rot += dt * (0.1 + R.speed * 0.5) * (1 + a.mid);
      if (a.beat) st.bursts.push({ r: S * 0.06, v: R0 * (1.0 + R.speed * 1.6) * (0.7 + a.bass * 0.6), len: R0 * (0.12 + a.bass * 0.18), c: st.n++, w: 1 + a.bass, off: 0 });
      if (a.snare) st.bursts.push({ r: S * 0.06, v: R0 * (1.6 + R.speed * 2), len: R0 * 0.08, c: 1, w: 0.6, off: Math.PI / n });
      ctx.lineCap = 'butt';
      const rays = (r0, r1, off) => {
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const ang = st.rot + off + i * (Math.PI * 2 / n);
          const c = Math.cos(ang), s = Math.sin(ang);
          ctx.moveTo(cx + c * r0, cy + s * r0);
          ctx.lineTo(cx + c * r1, cy + s * r1);
        }
        ctx.stroke();
      };
      for (const b of st.bursts) {
        b.r += b.v * dt;
        ctx.globalAlpha = clamp01(1.15 - b.r / R0);
        ctx.strokeStyle = R.pal(b.c);
        ctx.lineWidth = th * b.w * (0.6 + b.r / R0);
        rays(b.r, b.r + b.len, b.off);
      }
      st.bursts = st.bursts.filter((b) => b.r < R0 * 1.1);
      // Basis-Strahlen im Zentrum
      ctx.globalAlpha = 0.4 + 0.6 * a.bass;
      ctx.strokeStyle = R.pal(0);
      ctx.lineWidth = th;
      rays(S * 0.03, S * (0.06 + a.bass * 0.25), Math.PI / n);
    },
  },

  // ------------------------------------------------------------ 7 Bass-Ringe
  rings: {
    create: () => ({ rings: [], n: 0 }),
    draw(R, st) {
      const { ctx, W, H, S, dt, a, th } = R;
      const Rmax = Math.hypot(W, H) / (R.mirror ? 2.5 : 2);
      const centers = R.mirror ? [[W * 0.27, H / 2], [W * 0.73, H / 2]] : [[W / 2, H / 2]];
      if (a.beat) {
        const k = 1 + Math.round(R.density * 2);
        const c = st.n++;
        for (let j = 0; j < k; j++) st.rings.push({ r: S * 0.05 - j * S * 0.07, v: S * (0.6 + R.speed * 1.0) * (0.8 + a.bass), w: (1.5 + a.bass * 2) * (1 - j * 0.25), c });
      }
      if (a.snare) st.rings.push({ r: S * 0.05, v: S * (1.2 + R.speed * 1.5), w: 0.7, c: 1 });
      for (const rg of st.rings) {
        rg.r += rg.v * dt;
        if (rg.r <= 0) continue;
        ctx.globalAlpha = clamp01(1 - rg.r / Rmax);
        ctx.strokeStyle = R.pal(rg.c);
        ctx.lineWidth = Math.max(1, th * rg.w);
        for (const [x, y] of centers) {
          ctx.beginPath(); ctx.arc(x, y, rg.r, 0, Math.PI * 2); ctx.stroke();
        }
      }
      st.rings = st.rings.filter((rg) => rg.r < Rmax);
      for (const [x, y] of centers) {
        ctx.globalAlpha = 0.5 + 0.5 * a.bass;
        ctx.strokeStyle = R.pal(0);
        ctx.lineWidth = th * 1.8;
        ctx.beginPath(); ctx.arc(x, y, S * (0.05 + a.bass * 0.1), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.6 + 0.4 * a.beatEnv;
        ctx.fillStyle = R.pal(1);
        ctx.beginPath(); ctx.arc(x, y, S * 0.018 * (1 + a.beatEnv), 0, Math.PI * 2); ctx.fill();
      }
    },
  },

  // ------------------------------------------------------------ 8 Beat-Blitze (Strobe-Segmente)
  strobe: {
    create: () => ({ fl: [], beatN: 0, pattern: 0, sparks: [] }),
    draw(R, st) {
      const { ctx, W, H, S, dt, a, th } = R;
      const segs = 3 + Math.round(R.density * 9);
      if (a.beat) {
        st.beatN++;
        if (st.beatN % 8 === 0) st.pattern = (st.pattern + 1) % 4;
        const c = st.beatN;
        if (st.pattern === 0 || st.pattern === 1) {
          const k = a.bass > 0.7 ? 2 : 1;
          for (let i = 0; i < k; i++) {
            const idx = Math.floor(rnd() * segs);
            st.fl.push({ type: st.pattern === 0 ? 'v' : 'h', i: idx, segs, life: 1, c });
            if (R.mirror) st.fl.push({ type: st.pattern === 0 ? 'v' : 'h', i: segs - 1 - idx, segs, life: 1, c });
          }
        } else if (st.pattern === 2) st.fl.push({ type: 'x', life: 1, c });
        else st.fl.push({ type: 'box', life: 1, c, k: st.beatN % 3 });
      }
      if (a.snare) st.fl.push({ type: 'line', y: (0.15 + rnd() * 0.7) * H, life: 1, c: 1 });
      if (a.high > 0.3 && rnd() < a.high) st.sparks.push({ x: rnd() * W, y: rnd() * H, life: 1 });

      for (const f of st.fl) {
        f.life -= dt * (5 + R.speed * 4);
        if (f.life <= 0) continue;
        ctx.globalAlpha = Math.pow(f.life, 1.5);
        ctx.fillStyle = ctx.strokeStyle = R.pal(f.c);
        if (f.type === 'v') {
          const sw = W / f.segs, w = sw * 0.45;
          ctx.fillRect((f.i + 0.5) * sw - w / 2, 0, w, H);
        } else if (f.type === 'h') {
          const sh = H / f.segs, h = sh * 0.45;
          ctx.fillRect(0, (f.i + 0.5) * sh - h / 2, W, h);
        } else if (f.type === 'x') {
          ctx.lineWidth = th * 3;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, H); ctx.moveTo(W, 0); ctx.lineTo(0, H); ctx.stroke();
        } else if (f.type === 'box') {
          ctx.lineWidth = th * 3;
          const m = [0.04, 0.2, 0.36][f.k];
          ctx.strokeRect(W * m, H * m, W * (1 - 2 * m), H * (1 - 2 * m));
        } else if (f.type === 'line') {
          ctx.fillRect(0, f.y - th, W, th * 2);
        }
      }
      st.fl = st.fl.filter((f) => f.life > 0);
      const ds = Math.max(2, S * 0.02);
      ctx.fillStyle = R.pal(2);
      for (const p of st.sparks) {
        p.life -= dt * 6;
        if (p.life <= 0) continue;
        ctx.globalAlpha = p.life;
        ctx.fillRect(p.x - ds / 2, p.y - ds / 2, ds, ds);
      }
      st.sparks = st.sparks.filter((p) => p.life > 0);
    },
  },

  // ------------------------------------------------------------ 9 Retro-Grid-Tunnel
  retro: {
    create: () => ({ z: 0 }),
    draw(R, st) {
      const { ctx, W, H, dt, a, th, cx } = R;
      st.z = (st.z + dt * (0.3 + R.speed * 1.4) * (0.6 + a.bass * 1.6)) % 1;
      const y0 = H / 2;
      const rows = 9;
      const bright = 0.55 + 0.45 * a.beatEnv;
      const yOff = (z) => (H / 2) / (1 + z * 0.65);
      // horizontale Linien (bewegen sich auf den Betrachter zu)
      ctx.fillStyle = R.pal(0);
      for (let i = 0; i < rows; i++) {
        const z = i + (1 - st.z);
        const off = yOff(z);
        const lw = Math.max(1, th * 1.4 / (1 + z * 0.35));
        ctx.globalAlpha = bright * clamp01(1.2 / (1 + z * 0.25));
        ctx.fillRect(0, y0 + off - lw / 2, W, lw);
        if (R.mirror) ctx.fillRect(0, y0 - off - lw / 2, W, lw);
      }
      // Fluchtlinien
      const nV = 2 * Math.round(3 + R.density * 8) + 1;
      const offEnd = yOff(rows);
      ctx.strokeStyle = R.pal(0);
      ctx.lineWidth = Math.max(1, th * 0.9);
      ctx.globalAlpha = bright * 0.8;
      ctx.beginPath();
      for (let j = 0; j < nV; j++) {
        const xb = cx + (j - (nV - 1) / 2) * (W * 2.4 / (nV - 1));
        const f = offEnd / (H / 2);
        const xt = cx + (xb - cx) * f;
        ctx.moveTo(xt, y0 + offEnd); ctx.lineTo(xb, H);
        if (R.mirror) { ctx.moveTo(xt, y0 - offEnd); ctx.lineTo(xb, 0); }
      }
      ctx.stroke();
      // Horizont
      const ht = th * (1 + a.bass * 2.5);
      ctx.globalAlpha = 0.6 + 0.4 * a.beatEnv;
      ctx.fillStyle = R.pal(1);
      ctx.fillRect(0, y0 - ht / 2, W, ht);
    },
  },
};

// =====================================================================
// Erweiterung v2: Retro- & Arcade-Presets
// =====================================================================

// Generische Polyomino-Formen (4 Blöcke)
const BLOCK_SHAPES = [
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [1, 1], [2, 1]],
  [[2, 0], [0, 1], [1, 1], [2, 1]],
  [[1, 0], [0, 1], [1, 1], [2, 1]],
  [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
];

Object.assign(PRESET_IMPL, {
  // ------------------------------------------------------------ 10 Retro-Starfield
  starfield: {
    create: () => ({ stars: [] }),
    draw(R, st) {
      const { ctx, W, H, dt, a, th, cx, cy } = R;
      const n = Math.round(60 + R.density * 340);
      const mk = (anyZ) => ({ x: rnd() * 2 - 1, y: rnd() * 2 - 1, z: anyZ ? 0.05 + rnd() * 0.95 : 1, c: Math.floor(rnd() * 3) });
      while (st.stars.length < n) st.stars.push(mk(true));
      if (st.stars.length > n) st.stars.length = n;
      const v = (0.12 + R.speed * 0.5) * (1 + a.bass * 4 + a.beatEnv * 2);
      const proj = (s, z) => [cx + (s.x * 0.22 / z) * W, cy + (s.y * 0.22 / z) * H];
      ctx.lineCap = 'butt';
      for (const s of st.stars) {
        const pz = s.z;
        s.z -= v * dt * 0.5;
        if (s.z <= 0.03) { Object.assign(s, mk(false)); continue; }
        const [x, y] = proj(s, s.z);
        if (x < -20 || y < -20 || x > W + 20 || y > H + 20) { Object.assign(s, mk(false)); continue; }
        const size = Math.min(th * 2.2, Math.max(1, th * 0.12 / s.z));
        ctx.globalAlpha = clamp01((1 - s.z) * 1.6);
        if (R.mirror) { // Warp-Striche
          const [px, py] = proj(s, Math.min(1, pz + v * 0.05));
          ctx.strokeStyle = R.pal(s.c);
          ctx.lineWidth = size;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
        } else {
          ctx.fillStyle = R.pal(s.c);
          ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
    },
  },

  // ------------------------------------------------------------ 11 Digital-Rain
  rain: {
    create: () => ({ drops: [], acc: 0 }),
    draw(R, st) {
      const { ctx, W, H, dt, a } = R;
      const cols = Math.round(12 + R.density * 36);
      const cw = W / cols;
      const rows = Math.ceil(H / cw);
      const spawn = (fast) => {
        if (st.drops.length > cols * 3) return;
        st.drops.push({
          col: Math.floor(rnd() * cols), y: -1, len: 3 + Math.floor(rnd() * 8),
          v: (6 + rnd() * 10) * (fast ? 2 : 1), c: Math.floor(rnd() * 3), up: R.mirror && rnd() < 0.5,
        });
      };
      st.acc += dt * (1.5 + a.mid * 18) * (0.4 + R.density);
      while (st.acc >= 1) { st.acc -= 1; spawn(false); }
      if (a.beat) for (let i = 0, k = 3 + Math.round(a.bass * 6); i < k; i++) spawn(false);
      if (a.snare) for (let i = 0; i < 4; i++) spawn(true);
      const gap = cw * 0.16;
      const vMul = (0.5 + R.speed * 1.5) * (1 + a.bass * 1.5);
      for (const d of st.drops) {
        d.y += d.v * dt * vMul;
        const head = Math.floor(d.y);
        for (let k = 0; k <= d.len; k++) {
          const row = head - k;
          if (row < 0 || row >= rows) continue;
          const yy = d.up ? H - (row + 1) * cw : row * cw;
          ctx.globalAlpha = k === 0 ? 1 : (1 - k / (d.len + 1)) * 0.75;
          ctx.fillStyle = R.pal(k === 0 ? d.c + 1 : d.c);
          ctx.fillRect(d.col * cw + gap / 2, yy + gap / 2, cw - gap, cw - gap);
        }
      }
      st.drops = st.drops.filter((d) => Math.floor(d.y) - d.len < rows);
    },
  },

  // ------------------------------------------------------------ 12 Synthwave-Sonne
  synthwave: {
    create: () => ({ z: 0 }),
    draw(R, st) {
      const { ctx, W, H, S, dt, a, th, cx } = R;
      const hy = H * 0.6;
      st.z = (st.z + dt * (0.3 + R.speed * 1.2) * (0.6 + a.bass * 1.4)) % 1;
      // Sonne aus horizontalen Linien (nach unten dünner)
      const r = S * (0.3 + a.bass * 0.04 + a.beatEnv * 0.03);
      const scy = hy - r * 0.3;
      const m = 7 + Math.round(R.density * 8);
      const top = scy - r, sp = (hy - top) / m;
      const sunLines = (mirrorY, alphaMul) => {
        ctx.fillStyle = R.pal(1);
        for (let i = 0; i < m; i++) {
          const y = top + (i + 0.5) * sp;
          const dy = y - scy;
          if (Math.abs(dy) >= r) continue;
          const hw = Math.sqrt(r * r - dy * dy);
          const lw = Math.max(1, sp * (0.75 - 0.55 * i / m));
          ctx.globalAlpha = alphaMul * (0.55 + 0.45 * a.bass);
          const yy = mirrorY ? 2 * hy - y : y;
          ctx.fillRect(cx - hw, yy - lw / 2, hw * 2, lw);
        }
      };
      sunLines(false, 1);
      if (R.mirror) sunLines(true, 0.25); // Spiegelung im „Wasser“
      // Berge: schwarz füllen (verdecken Sonne), Kontur zeichnen
      const pk = 14;
      ctx.beginPath();
      ctx.moveTo(0, hy);
      for (let i = 0; i <= pk; i++) {
        const h = H * 0.1 * (0.25 + 0.75 * Math.abs(Math.sin(i * 2.37) * Math.cos(i * 0.71)));
        ctx.lineTo((i / pk) * W, hy - (i % 2 ? h : h * 0.3));
      }
      ctx.lineTo(W, hy);
      ctx.closePath();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.strokeStyle = R.pal(0);
      ctx.lineWidth = Math.max(1, th * 0.8);
      ctx.lineJoin = 'miter';
      ctx.globalAlpha = 0.8;
      ctx.stroke();
      // Boden-Gitter
      if (!R.mirror) {
        const rows = 8;
        const yOff = (z) => (H - hy) / (1 + z * 0.7);
        ctx.fillStyle = R.pal(0);
        for (let i = 0; i < rows; i++) {
          const z = i + (1 - st.z);
          const lw = Math.max(1, th * 1.2 / (1 + z * 0.4));
          ctx.globalAlpha = (0.5 + 0.5 * a.beatEnv) * clamp01(1.2 / (1 + z * 0.3));
          ctx.fillRect(0, hy + yOff(z) - lw / 2, W, lw);
        }
        const nV = 2 * Math.round(3 + R.density * 6) + 1;
        ctx.strokeStyle = R.pal(0);
        ctx.lineWidth = Math.max(1, th * 0.8);
        ctx.globalAlpha = 0.5 + 0.4 * a.beatEnv;
        ctx.beginPath();
        for (let j = 0; j < nV; j++) {
          const xb = cx + (j - (nV - 1) / 2) * (W * 2.6 / (nV - 1));
          ctx.moveTo(cx + (xb - cx) * 0.08, hy); ctx.lineTo(xb, H);
        }
        ctx.stroke();
      }
      // Horizont
      const ht = th * (0.8 + a.bass * 2);
      ctx.globalAlpha = 0.7 + 0.3 * a.beatEnv;
      ctx.fillStyle = R.pal(0);
      ctx.fillRect(0, hy - ht / 2, W, ht);
    },
  },

  // ------------------------------------------------------------ 13 Arcade-Blocks
  blocks: {
    create: () => ({ cols: 0, rows: 0, grid: null, pieces: [], stepT: 0, idleT: 0, lines: [], clearFx: 0 }),
    draw(R, st) {
      const { ctx, W, H, dt, a } = R;
      const cols = Math.round(10 + R.density * 14);
      const rows = Math.max(6, Math.round(cols * H / W));
      if (st.cols !== cols || st.rows !== rows) {
        Object.assign(st, { cols, rows, grid: new Uint8Array(cols * rows), pieces: [] });
      }
      const g = st.grid;
      const free = (x, y) => x >= 0 && x < cols && y < rows && (y < 0 || g[y * cols + x] === 0);
      const fits = (p, dx, dy, shape = p.shape) => shape.every(([sx, sy]) => free(p.x + sx + dx, p.y + sy + dy));
      const spawn = () => {
        if (st.pieces.length >= 4) return;
        const shape = BLOCK_SHAPES[Math.floor(rnd() * BLOCK_SHAPES.length)];
        const w = Math.max(...shape.map((c) => c[0])) + 1;
        st.pieces.push({ shape, x: Math.floor(rnd() * (cols - w + 1)), y: -2, c: Math.floor(rnd() * 3), flash: 0 });
      };
      if (a.beat) spawn();
      st.idleT += dt;
      if (!st.pieces.length && st.idleT > 1.2) { spawn(); st.idleT = 0; }
      if (a.snare) { // drehen
        for (const p of st.pieces) {
          const rot = p.shape.map(([x, y]) => [1 - y + 1, x]);
          if (fits(p, 0, 0, rot)) p.shape = rot;
        }
      }
      st.stepT += dt;
      const iv = 0.1 - R.speed * 0.07;
      while (st.stepT >= iv) {
        st.stepT -= iv;
        for (const p of st.pieces) {
          if (fits(p, 0, 1)) { p.y++; continue; }
          // einrasten
          for (const [sx, sy] of p.shape) {
            const y = p.y + sy;
            if (y >= 0) g[y * cols + p.x + sx] = p.c + 1;
          }
          p.locked = true;
          st.lines.push({ cells: p.shape.map(([sx, sy]) => [p.x + sx, p.y + sy]), life: 1, c: p.c });
        }
        st.pieces = st.pieces.filter((p) => !p.locked);
        // volle Reihen löschen
        for (let y = rows - 1; y >= 0; y--) {
          let full = true;
          for (let x = 0; x < cols; x++) if (!g[y * cols + x]) { full = false; break; }
          if (full) {
            g.copyWithin(cols, 0, y * cols);
            g.fill(0, 0, cols);
            st.lines.push({ row: y, life: 1, c: 1 });
            y++;
          }
        }
        // Überlauf → alles abräumen
        for (let x = 0; x < cols; x++) if (g[2 * cols + x]) { st.clearFx = 1; break; }
        if (st.clearFx === 1) { g.fill(0); st.pieces = []; st.clearFx = 0.99; }
      }
      const cell = Math.min(W / cols, H / rows);
      const x0 = (W - cell * cols) / 2, y0 = (H - cell * rows) / 2;
      const lw = Math.max(1, cell * 0.12);
      ctx.lineWidth = lw;
      const block = (x, y, c, alpha) => {
        for (const xx of R.mirror && cols - 1 - x !== x ? [x, cols - 1 - x] : [x]) {
          const px = x0 + xx * cell, py = y0 + y * cell;
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = ctx.fillStyle = R.pal(c);
          ctx.strokeRect(px + lw, py + lw, cell - lw * 2, cell - lw * 2);
          ctx.globalAlpha = alpha * 0.6;
          ctx.fillRect(px + cell * 0.32, py + cell * 0.32, cell * 0.36, cell * 0.36);
        }
      };
      const lockA = 0.45 + 0.45 * a.beatEnv;
      for (let i = 0; i < g.length; i++) if (g[i]) block(i % cols, Math.floor(i / cols), g[i] - 1, lockA);
      for (const p of st.pieces) for (const [sx, sy] of p.shape) if (p.y + sy >= 0) block(p.x + sx, p.y + sy, p.c, 1);
      for (const l of st.lines) {
        l.life -= dt * 4;
        if (l.life <= 0) continue;
        if (l.cells) { for (const [x, y] of l.cells) if (y >= 0) block(x, y, 2, l.life); }
        else {
          ctx.globalAlpha = l.life;
          ctx.fillStyle = R.pal(l.c);
          ctx.fillRect(0, y0 + l.row * cell + cell * 0.3, W, cell * 0.4);
        }
      }
      st.lines = st.lines.filter((l) => l.life > 0);
      if (st.clearFx > 0 && st.clearFx < 1) {
        st.clearFx = Math.max(0, st.clearFx - dt * 2.5);
        ctx.globalAlpha = st.clearFx;
        ctx.strokeStyle = R.pal(1);
        ctx.lineWidth = lw * 3;
        ctx.strokeRect(x0, y0, cell * cols, cell * rows);
      }
    },
  },

  // ------------------------------------------------------------ 14 RGB-Glitch-Linien
  glitch: {
    create: () => ({ bands: [], roll: 0 }),
    draw(R, st) {
      const { ctx, W, H, dt, a, th } = R;
      const add = (big) => {
        const segs = [];
        const ns = big ? 1 : 1 + Math.floor(rnd() * 3);
        for (let i = 0; i < ns; i++) {
          const x0 = big ? 0 : rnd() * W * 0.8;
          segs.push([x0, big ? W : x0 + W * (0.1 + rnd() * 0.5)]);
        }
        st.bands.push({
          y: rnd() * H, h: th * (big ? 3.5 : 0.6 + rnd() * 2.2), segs,
          dx: W * (0.01 + rnd() * 0.04) * (0.5 + a.bass) * (big ? 2 : 1), life: 1,
        });
      };
      if (a.beat) for (let i = 0, k = 2 + Math.round(R.density * 4); i < k; i++) add(false);
      if (a.snare) add(true);
      if (rnd() < a.high * 0.4) add(false);
      // Im „Eigene Farben“-Modus nicht additiv mischen (sonst entstehen Mischfarben)
      ctx.globalCompositeOperation = R.exclusive ? 'source-over' : 'lighter';
      for (const b of st.bands) {
        b.life -= dt * (4 + R.speed * 5);
        if (b.life <= 0) continue;
        ctx.globalAlpha = Math.pow(b.life, 1.3);
        for (let ch = 0; ch < 3; ch++) {
          const off = (ch - 1) * b.dx * (0.4 + b.life);
          ctx.fillStyle = R.pal(ch);
          for (const [x0, x1] of b.segs) {
            ctx.fillRect(x0 + off, b.y + (ch - 1) * b.h * 0.2, x1 - x0, b.h);
            if (R.mirror) ctx.fillRect(W - x1 - off, H - b.y - (ch - 1) * b.h * 0.2, x1 - x0, b.h);
          }
        }
      }
      st.bands = st.bands.filter((b) => b.life > 0);
      ctx.globalCompositeOperation = 'source-over';
      // rollender Röhren-Balken
      st.roll = (st.roll + dt * (0.1 + R.speed * 0.4)) % 1;
      ctx.globalAlpha = 0.18 + 0.3 * a.level;
      ctx.fillStyle = R.pal(0);
      ctx.fillRect(0, st.roll * H, W, Math.max(1, th * 0.5));
    },
  },

  // ------------------------------------------------------------ 15 Kaleidoskop
  kaleido: {
    create: () => ({ rot: 0, ph: 0, seed: [rnd(), rnd(), rnd(), rnd()] }),
    draw(R, st) {
      const { ctx, S, dt, a, th, cx, cy } = R;
      const n = 3 + Math.round(R.density * 5);  // Anzahl Keile (×2 mit Spiegelung)
      st.rot += dt * (0.1 + R.speed * 0.6) * (1 + a.mid);
      st.ph += dt * (0.4 + R.speed * 1.4) * (1 + a.bass);
      if (a.beat && rnd() < 0.35) st.seed[Math.floor(rnd() * 4)] = rnd();
      const wedge = Math.PI * 2 / n;
      const pts = st.seed.map((sd, k) => {
        const r = S * (0.08 + 0.4 * (0.5 + 0.5 * Math.sin(st.ph * (0.6 + sd) + k * 1.3))) * (1 + a.bass * 0.25);
        const ang = (wedge / 2) * (0.5 + 0.5 * Math.sin(st.ph * 0.5 * (1 + sd) + k));
        return [r, ang];
      });
      const paths = [new Path2D(), new Path2D()];
      for (let i = 0; i < n; i++) {
        const base = st.rot + i * wedge;
        for (const sign of R.mirror ? [1, -1] : [1]) {
          const P = pts.map(([r, ang]) => [cx + Math.cos(base + sign * ang) * r, cy + Math.sin(base + sign * ang) * r]);
          paths[0].moveTo(P[0][0], P[0][1]);
          for (let k = 1; k < P.length; k++) paths[0].lineTo(P[k][0], P[k][1]);
          paths[1].moveTo(cx + Math.cos(base) * S * 0.04, cy + Math.sin(base) * S * 0.04);
          paths[1].lineTo(P[0][0], P[0][1]);
        }
      }
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'butt';
      ctx.globalAlpha = 0.85 + 0.15 * a.beatEnv;
      ctx.strokeStyle = R.pal(0);
      ctx.lineWidth = th * (1 + a.bass);
      ctx.stroke(paths[0]);
      ctx.globalAlpha = 0.5 + 0.5 * a.mid;
      ctx.strokeStyle = R.pal(1);
      ctx.lineWidth = th * 0.7;
      ctx.stroke(paths[1]);
    },
  },

  // ------------------------------------------------------------ 16 Dual-Mirror-EQ
  dualeq: {
    create: () => ({ vals: null, peaks: null, beatN: 0, vertical: false }),
    draw(R, st) {
      const { ctx, W, H, dt, a, th } = R;
      const n = Math.round(6 + R.density * 26);
      const bands = R.audio.getBands(n);
      if (!st.vals || st.vals.length !== n) { st.vals = new Float32Array(n); st.peaks = new Float32Array(n); }
      if (a.beat && ++st.beatN % 16 === 0) st.vertical = !st.vertical;
      const fall = 1 - Math.pow(0.8, dt * 60);
      const V = st.vertical;
      const L = V ? H : W;          // Achse der Frequenzen
      const D = V ? W : H;          // Ausschlag-Richtung
      const slots = R.mirror ? n * 2 : n;
      const sw = L / slots, bw = Math.max(1, sw * 0.55);
      const cap = Math.max(2, th * 0.6);
      const rect = (p, q, lp, lq) => (V ? ctx.fillRect(q, p, lq, lp) : ctx.fillRect(p, q, lp, lq));
      for (let i = 0; i < n; i++) {
        const v = bands[i];
        st.vals[i] = v > st.vals[i] ? v : st.vals[i] + (v - st.vals[i]) * fall;
        st.peaks[i] = st.vals[i] > st.peaks[i] ? st.vals[i] : Math.max(0, st.peaks[i] - dt * 0.4);
        const h = st.vals[i] * D * 0.46, pk = st.peaks[i] * D * 0.46;
        const pos = R.mirror ? [L / 2 + (i + 0.5) * sw, L / 2 - (i + 0.5) * sw] : [(i + 0.5) * sw];
        for (const p of pos) {
          ctx.globalAlpha = 0.75 + 0.25 * a.beatEnv;
          ctx.fillStyle = R.pal(0);
          rect(p - bw / 2, D / 2 - h, bw, h * 2);
          ctx.globalAlpha = 0.95;
          ctx.fillStyle = R.pal(1);
          rect(p - bw / 2, D / 2 - pk - cap, bw, cap);
          rect(p - bw / 2, D / 2 + pk, bw, cap);
        }
      }
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = R.pal(1);
      rect(0, D / 2 - 0.5, L, Math.max(1, th * 0.25));
    },
  },

  // ------------------------------------------------------------ 17 Radar-Sweep
  radar: {
    create: () => ({ ang: 0, blips: [] }),
    draw(R, st) {
      const { ctx, S, dt, a, th, cx, cy } = R;
      const Rr = S * 0.47;
      st.ang += dt * (0.8 + R.speed * 3) * (1 + a.bass * 0.8);
      // Raster
      ctx.strokeStyle = R.pal(0);
      ctx.lineWidth = Math.max(1, th * 0.4);
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      for (const f of [0.33, 0.66]) { ctx.moveTo(cx + Rr * f, cy); ctx.arc(cx, cy, Rr * f, 0, Math.PI * 2); }
      ctx.moveTo(cx - Rr, cy); ctx.lineTo(cx + Rr, cy);
      ctx.moveTo(cx, cy - Rr); ctx.lineTo(cx, cy + Rr);
      ctx.stroke();
      ctx.globalAlpha = 0.4 + 0.6 * a.bass;
      ctx.lineWidth = th * 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, Rr, 0, Math.PI * 2); ctx.stroke();
      // Strahl mit Nachzieher
      const beams = R.mirror ? [st.ang, st.ang + Math.PI] : [st.ang];
      ctx.lineCap = 'butt';
      for (const b of beams) {
        for (let k = 5; k >= 0; k--) {
          const an = b - k * 0.07;
          ctx.globalAlpha = (1 - k / 6) * (0.5 + 0.5 * clamp01(a.level * 2));
          ctx.lineWidth = th * (k === 0 ? 1.6 : 1);
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(an) * Rr, cy + Math.sin(an) * Rr); ctx.stroke();
        }
      }
      // Blips
      if (a.beat) {
        for (let i = 0, k = 1 + Math.round(R.density * 3); i < k; i++) {
          const b = beams[i % beams.length] - rnd() * 0.5;
          const r = Rr * (0.15 + rnd() * 0.8);
          st.blips.push({ x: cx + Math.cos(b) * r, y: cy + Math.sin(b) * r, life: 1, c: 1 });
        }
      }
      if (a.snare) {
        const b = rnd() * Math.PI * 2, r = Rr * (0.2 + rnd() * 0.75);
        st.blips.push({ x: cx + Math.cos(b) * r, y: cy + Math.sin(b) * r, life: 1, c: 2 });
      }
      for (const p of st.blips) {
        p.life -= dt * (0.6 + R.speed * 0.6);
        if (p.life <= 0) continue;
        const s = th * 2 * (0.7 + p.life * 0.6);
        ctx.globalAlpha = p.life;
        ctx.fillStyle = ctx.strokeStyle = R.pal(p.c);
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        ctx.globalAlpha = p.life * 0.6;
        ctx.lineWidth = Math.max(1, th * 0.5);
        ctx.beginPath(); ctx.arc(p.x, p.y, th * (1.5 + (1 - p.life) * 6), 0, Math.PI * 2); ctx.stroke();
      }
      st.blips = st.blips.filter((p) => p.life > 0);
    },
  },

  // ------------------------------------------------------------ 18 Waveform-Tunnel
  wavetunnel: {
    create: () => ({ hist: [], acc: 0, n: 0 }),
    draw(R, st) {
      const { ctx, W, H, dt, a, th, cx, cy } = R;
      const M = 6 + Math.round(R.density * 10);
      const pts = 64;
      st.acc += dt * (5 + R.speed * 20);
      while (st.acc >= 1) {
        st.acc -= 1;
        st.hist.unshift({ w: Float32Array.from(R.audio.getWave(pts)), c: st.n++ });
      }
      if (st.hist.length > M + 1) st.hist.length = M + 1;
      ctx.lineJoin = 'round';
      for (let k = st.hist.length - 1; k >= 0; k--) {
        const d = k + st.acc;
        const s = 1 / (1 + d * 0.3);
        const w = W * 0.98 * s, amp = H * 0.22 * s;
        const x0 = cx - w / 2, step = w / (pts - 1);
        const lay = st.hist[k];
        ctx.globalAlpha = clamp01(1.1 - d / M) * (k === 0 ? 1 : 0.85);
        ctx.strokeStyle = R.pal(lay.c);
        ctx.lineWidth = Math.max(1, th * 1.4 * s * (k === 0 ? 1 + a.bass : 1));
        for (const sign of R.mirror ? [1, -1] : [1]) {
          const yb = cy + sign * H * 0.3 * s;
          ctx.beginPath();
          for (let i = 0; i < pts; i++) {
            const x = x0 + i * step, y = yb - sign * lay.w[i] * amp;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
      }
    },
  },

  // ------------------------------------------------------------ 19 Vektor-Würfel
  cube: {
    create: () => ({ rx: 0.4, ry: 0, rz: 0, spin: 0, beatN: 0, oct: false }),
    draw(R, st) {
      const { ctx, W, H, S, dt, a, th } = R;
      if (a.beat) { st.spin += 0.5 + a.bass; if (++st.beatN % 8 === 0) st.oct = !st.oct; }
      st.spin *= Math.exp(-dt * 4);
      st.ry += dt * (0.4 + R.speed * 1.2 + st.spin * 3) * (1 + a.bass * 0.5);
      st.rx += dt * (0.25 + R.speed * 0.5);
      st.rz += dt * st.spin;
      const CUBE_V = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
      const CUBE_E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      const OCT_V = [[1.4, 0, 0], [-1.4, 0, 0], [0, 1.4, 0], [0, -1.4, 0], [0, 0, 1.4], [0, 0, -1.4]];
      const OCT_E = [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5]];
      const [Vt, Ed] = st.oct ? [OCT_V, OCT_E] : [CUBE_V, CUBE_E];
      const nested = 1 + Math.round(R.density * 2);
      const centers = R.mirror ? [[W * 0.28, H / 2], [W * 0.72, H / 2]] : [[W / 2, H / 2]];
      const scaleBase = S * (R.mirror ? 0.16 : 0.22) * (1 + a.bass * 0.35 + a.beatEnv * 0.1);
      ctx.lineCap = 'round';
      for (let j = 0; j < nested; j++) {
        const sz = scaleBase * [1, 0.55, 1.6][j];
        const dir = j === 1 ? -1 : 1;
        const cxr = Math.cos(st.rx * dir), sxr = Math.sin(st.rx * dir);
        const cyr = Math.cos(st.ry * dir), syr = Math.sin(st.ry * dir);
        const czr = Math.cos(st.rz), szr = Math.sin(st.rz);
        const P = Vt.map(([x, y, z]) => {
          let y1 = y * cxr - z * sxr, z1 = y * sxr + z * cxr;
          let x2 = x * cyr + z1 * syr, z2 = -x * syr + z1 * cyr;
          let x3 = x2 * czr - y1 * szr, y3 = x2 * szr + y1 * czr;
          const f = 3.5 / (z2 + 4.5);
          return [x3 * f, y3 * f];
        });
        ctx.globalAlpha = j === 2 ? 0.35 : 1;
        ctx.strokeStyle = R.pal(j);
        ctx.lineWidth = th * (j === 0 ? 1.3 : 0.9);
        ctx.beginPath();
        for (const [ox, oy] of centers) {
          for (const [p, q] of Ed) {
            ctx.moveTo(ox + P[p][0] * sz, oy + P[p][1] * sz);
            ctx.lineTo(ox + P[q][0] * sz, oy + P[q][1] * sz);
          }
        }
        ctx.stroke();
      }
    },
  },
});

// =====================================================================
// Erweiterung v3
// =====================================================================
const LISSA = [[1, 2], [2, 3], [3, 4], [3, 2], [5, 4], [1, 3], [4, 3], [2, 5]];

Object.assign(PRESET_IMPL, {
  // ------------------------------------------------------------ 20 Laser-Fächer
  laserfan: {
    create: () => ({ ph: 0, kick: 0, dir: 1 }),
    draw(R, st) {
      const { ctx, W, H, dt, a, th } = R;
      const n = 4 + Math.round(R.density * 12);
      if (a.beat) { st.kick = 1; if (Math.random() < 0.3) st.dir = -st.dir; }
      st.kick *= Math.exp(-dt / 0.25);
      st.ph += dt * (0.4 + R.speed * 2) * (1 + a.mid) * st.dir;
      const origins = R.mirror ? [[W * 0.15, H], [W * 0.85, H]] : [[W / 2, H]];
      const len = Math.hypot(W, H);
      const fan = 0.9 + a.bass * 0.9 + st.kick * 0.4;
      ctx.lineCap = 'butt';
      origins.forEach(([ox, oy], o) => {
        const swing = Math.sin(st.ph + o * Math.PI) * 0.45 * (o ? -1 : 1);
        for (let c = 0; c < 2; c++) {
          ctx.beginPath();
          for (let i = c; i < n; i += 2) {
            const ang = -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * fan + swing;
            ctx.moveTo(ox, oy);
            ctx.lineTo(ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
          }
          ctx.strokeStyle = R.pal(c);
          ctx.globalAlpha = 0.45 + 0.55 * Math.max(a.beatEnv, c ? a.snareEnv : 0);
          ctx.lineWidth = Math.max(1, th * (0.6 + a.bass * 0.6));
          ctx.stroke();
        }
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = R.pal(1);
        ctx.fillRect(ox - th * 1.5, oy - th * 1.5, th * 3, th * 3);
      });
    },
  },

  // ------------------------------------------------------------ 21 Lissajous
  lissajous: {
    create: () => ({ ph: 0, ratio: LISSA[0], beatN: 0 }),
    draw(R, st) {
      const { ctx, W, H, dt, a, th, cx, cy } = R;
      if (a.beat && ++st.beatN % 8 === 0) st.ratio = LISSA[Math.floor(Math.random() * LISSA.length)];
      st.ph += dt * (0.3 + R.speed * 1.5) * (1 + a.bass);
      const n = Math.round(160 + R.density * 340);
      const amp = 0.6 + 0.3 * a.level + 0.12 * a.beatEnv;
      const curve = (p, q, sx, sy) => {
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const u = (i / n) * Math.PI * 2;
          const x = cx + Math.sin(p * u + st.ph) * W * 0.44 * sx * amp;
          const y = cy + Math.sin(q * u) * H * 0.44 * sy * amp;
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
      };
      ctx.lineJoin = 'round';
      const [p, q] = st.ratio;
      if (R.mirror) {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = R.pal(1);
        ctx.lineWidth = th * 0.7;
        curve(q, p, 0.8, 0.8);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = R.pal(0);
      ctx.lineWidth = th * (1 + a.bass);
      curve(p, q, 1, 1);
    },
  },

  // ------------------------------------------------------------ 22 Hex-Grid
  hexgrid: {
    create: () => ({ cells: null, key: '', beatN: 0 }),
    draw(R, st) {
      const { ctx, W, H, S, dt, a, th, cx, cy } = R;
      const r = S * (0.13 - R.density * 0.08);
      const dx = Math.sqrt(3) * r, dy = 1.5 * r;
      const key = `${W}x${H}x${r.toFixed(1)}`;
      if (st.key !== key) {
        st.key = key;
        st.cells = [];
        const rows = Math.ceil(H / dy / 2) + 1, cols = Math.ceil(W / dx / 2) + 1;
        for (let j = -rows; j <= rows; j++) {
          for (let i = -cols; i <= cols; i++) {
            const x = cx + i * dx + (j & 1 ? dx / 2 : 0), y = cy + j * dy;
            const dist = Math.round(Math.hypot(x - cx, y - cy) / dx);
            st.cells.push({ x, y, dist, v: 0 });
          }
        }
        st.maxD = Math.max(...st.cells.map((c) => c.dist));
      }
      const bands = R.audio.getBands(st.maxD + 1);
      if (a.beat) {
        const ring = st.beatN++ % (st.maxD + 1);
        for (const c of st.cells) if (c.dist === ring) c.v = 1;
      }
      if (a.snare) {
        const pick = st.cells[Math.floor(Math.random() * st.cells.length)];
        for (const c of st.cells) if (Math.hypot(c.x - pick.x, c.y - pick.y) < dx * 1.6) c.v = Math.max(c.v, 0.9);
      }
      const decay = Math.exp(-dt * (3 + R.speed * 5));
      ctx.lineWidth = Math.max(1, th * 0.6);
      ctx.lineJoin = 'miter';
      const rr = r * 0.88;
      for (const c of st.cells) {
        c.v *= decay;
        const lvl = Math.max(c.v, (R.mirror ? bands[c.dist] : 0) * 0.5);
        if (lvl < 0.04) continue;
        ctx.globalAlpha = lvl;
        ctx.strokeStyle = R.pal(c.dist);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const an = Math.PI / 6 + k * Math.PI / 3;
          const x = c.x + Math.cos(an) * rr, y = c.y + Math.sin(an) * rr;
          if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }
    },
  },

  // ------------------------------------------------------------ 23 Dot-Matrix
  dotmatrix: {
    create: () => ({ peaks: null, vals: null }),
    draw(R, st) {
      const { ctx, W, H, dt, a } = R;
      const cols = Math.round(14 + R.density * 26);
      const rows = Math.max(6, Math.round(cols * H / W));
      const bands = R.audio.getBands(cols);
      if (!st.vals || st.vals.length !== cols) { st.vals = new Float32Array(cols); st.peaks = new Float32Array(cols); }
      const cw = W / cols, ch = H / rows;
      const rad = Math.min(cw, ch) * 0.34;
      const fall = 1 - Math.pow(0.8, dt * 60);
      const p0 = new Path2D(), p1 = new Path2D(), pk = new Path2D(), off = new Path2D();
      const dot = (p, x, y) => { p.moveTo(x + rad, y); p.arc(x, y, rad, 0, Math.PI * 2); };
      for (let i = 0; i < cols; i++) {
        const v = bands[i];
        st.vals[i] = v > st.vals[i] ? v : st.vals[i] + (v - st.vals[i]) * fall;
        st.peaks[i] = st.vals[i] > st.peaks[i] ? st.vals[i] : Math.max(0, st.peaks[i] - dt * 0.4);
        const x = (i + 0.5) * cw;
        if (R.mirror) {
          const half = rows / 2;
          const lit = Math.round(st.vals[i] * half);
          for (let k = 0; k < Math.ceil(half); k++) {
            const tgt = k < lit ? (k >= half * 0.7 ? p1 : p0) : off;
            dot(tgt, x, H / 2 - (k + 0.5) * ch);
            dot(tgt, x, H / 2 + (k + 0.5) * ch);
          }
        } else {
          const lit = Math.round(st.vals[i] * rows);
          const pr = Math.min(rows - 1, Math.round(st.peaks[i] * rows));
          for (let k = 0; k < rows; k++) {
            const y = H - (k + 0.5) * ch;
            if (k < lit) dot(k >= rows * 0.75 ? p1 : p0, x, y);
            else if (k === pr && st.peaks[i] > 0.05) dot(pk, x, y);
            else dot(off, x, y);
          }
        }
      }
      ctx.globalAlpha = 0.07;              // dunkle „ausgeschaltete“ LEDs
      ctx.fillStyle = R.pal(0); ctx.fill(off);
      ctx.globalAlpha = 0.8 + 0.2 * a.beatEnv;
      ctx.fillStyle = R.pal(0); ctx.fill(p0);
      ctx.fillStyle = R.pal(1); ctx.fill(p1);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = R.pal(2); ctx.fill(pk);
    },
  },
});

window.PRESET_IMPL = PRESET_IMPL;
