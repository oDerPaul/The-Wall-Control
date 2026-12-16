// Weitere Presets (v6): Abstrakt + Retro-Pixel-Art + Video-Clips.
// Alle Figuren sind eigene Entwürfe; grobe Pixel → auf niedriger LED-Auflösung klar erkennbar.
// R.p1 = preset-spezifischer Regler (0…1, Standard 0,5), siehe META.PRESETS[].p1

// ---- Pixel-Helfer
function sprite(ctx, rows, x, y, cell, flipX) {
  const w = rows[0].length;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < w; c++) {
      if (row[flipX ? w - 1 - c : c] === '#') ctx.fillRect(Math.floor(x + c * cell), Math.floor(y + r * cell), Math.ceil(cell), Math.ceil(cell));
    }
  }
}

// Eigene Alien-Figuren (2 Animations-Frames)
const ALIEN = [[
  '#.........#',
  '.#..###..#.',
  '..#######..',
  '.##.###.##.',
  '###########',
  '..#######..',
  '.#.#...#.#.',
  '#.#.....#.#',
], [
  '...#...#...',
  '...#.#.#...',
  '..#######..',
  '.##.###.##.',
  '###########',
  '#.#######.#',
  '..#.#.#.#..',
  '.#.......#.',
]];
const ALIEN2 = [[
  '..#####..',
  '.#######.',
  '##.###.##',
  '#########',
  '.#.###.#.',
  '#.......#',
], [
  '..#####..',
  '.#######.',
  '##.###.##',
  '#########',
  '..#.#.#..',
  '.#.#.#.#.',
]];
// Pixel-Rakete (eigener Entwurf)
const ROCKET = [
  '..###.....',
  '.#####....',
  '##########',
  '#######.##',
  '##########',
  '.#####....',
  '..###.....',
];

Object.assign(PRESET_IMPL, {
  // ------------------------------------------------------------ Fraktal-Vektor-Linien
  fractal: {
    create: () => ({ rot: 0, spread: 0.5 }),
    draw(R, st) {
      const { ctx, dt, a, th, cx, cy, S } = R;
      st.rot += dt * (0.1 + R.speed * 0.6) * (1 + a.bass);
      const tgt = 0.35 + 0.5 * a.mid + 0.25 * a.beatEnv;
      st.spread += (tgt - st.spread) * Math.min(1, dt * 6);
      const depth = Math.round(4 + R.density * 4);
      const arms = R.mirror ? 6 : 3 + Math.round(R.p1 * 5);
      const len0 = S * (0.13 + 0.05 * a.bass);
      ctx.lineCap = 'square';
      const branch = (x, y, ang, len, d) => {
        const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
        ctx.lineWidth = Math.max(1, th * (0.4 + d / depth));
        ctx.strokeStyle = R.pal(depth - d);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
        if (d > 1) {
          branch(x2, y2, ang - st.spread, len * 0.68, d - 1);
          branch(x2, y2, ang + st.spread, len * 0.68, d - 1);
        }
      };
      ctx.globalAlpha = 0.9;
      for (let i = 0; i < arms; i++) branch(cx, cy, st.rot + (i / arms) * Math.PI * 2, len0, depth);
    },
  },

  // ------------------------------------------------------------ Vortex / Lichtpunkt-Spirale
  vortex: {
    create: () => ({ ph: 0, pulse: 0 }),
    draw(R, st) {
      const { ctx, dt, a, th, cx, cy, W, H } = R;
      st.ph += dt * (0.4 + R.speed * 2.2) * (1 + a.bass * 1.5);
      if (a.beat) st.pulse = 1;
      st.pulse *= Math.exp(-dt / 0.18);
      const arms = 2 + Math.round(R.p1 * 5);
      const n = Math.round(30 + R.density * 90);
      const maxR = Math.hypot(W, H) * 0.55;
      for (let k = 0; k < arms; k++) {
        ctx.fillStyle = R.pal(k);
        for (let i = 0; i < n; i++) {
          const u = i / n;
          const r = maxR * Math.pow(u, 1.6) * (1 + 0.12 * st.pulse);
          const ang = st.ph * (1.2 - u * 0.8) + k * (Math.PI * 2 / arms) + u * 5.5;
          const sz = Math.max(1.5, th * (0.6 + u * 1.8) * (1 + 0.6 * st.pulse));
          const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
          ctx.globalAlpha = 0.35 + 0.65 * u;
          ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
          if (R.mirror) ctx.fillRect(2 * cx - x - sz / 2, y - sz / 2, sz, sz);
        }
      }
    },
  },

  // ------------------------------------------------------------ Cyber-Circuit (wachsende Leiterbahnen)
  circuit: {
    create: () => ({ traces: [], acc: 0 }),
    draw(R, st) {
      const { ctx, dt, a, th, W, H } = R;
      const cell = Math.max(4, Math.min(W, H) / (10 + R.density * 22));
      const spawn = () => {
        const side = Math.floor(Math.random() * 4);
        const gx = Math.floor(W / cell), gy = Math.floor(H / cell);
        let x, y, d;
        if (side === 0) { x = 0; y = Math.floor(Math.random() * gy); d = 0; }
        else if (side === 1) { x = gx; y = Math.floor(Math.random() * gy); d = 2; }
        else if (side === 2) { x = Math.floor(Math.random() * gx); y = 0; d = 1; }
        else { x = Math.floor(Math.random() * gx); y = gy; d = 3; }
        st.traces.push({ pts: [[x, y]], d, age: 0, col: Math.floor(Math.random() * 3), len: 8 + Math.floor(Math.random() * 20), done: false });
      };
      if (a.beat) { const k = 1 + Math.round(a.bass * 2 + R.p1 * 2); for (let i = 0; i < k; i++) spawn(); }
      if (st.traces.length < 2) spawn();
      st.acc += dt * (6 + R.speed * 30) * (1 + a.level);
      const steps = Math.floor(st.acc);
      st.acc -= steps;
      const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
      for (const tr of st.traces) {
        tr.age += dt;
        for (let s = 0; s < steps && !tr.done; s++) {
          if (Math.random() < 0.18) tr.d = (tr.d + (Math.random() < 0.5 ? 1 : 3)) % 4;
          const [px, py] = tr.pts[tr.pts.length - 1];
          tr.pts.push([px + DX[tr.d], py + DY[tr.d]]);
          if (tr.pts.length >= tr.len) { tr.done = true; tr.doneAt = tr.age; }
        }
      }
      st.traces = st.traces.filter((tr) => !tr.done || tr.age - tr.doneAt < 1.6).slice(-60);
      ctx.lineCap = 'square';
      ctx.lineJoin = 'miter';
      for (const tr of st.traces) {
        const fadeA = tr.done ? Math.max(0, 1 - (tr.age - tr.doneAt) / 1.6) : 1;
        ctx.globalAlpha = fadeA;
        ctx.strokeStyle = ctx.fillStyle = R.pal(tr.col);
        ctx.lineWidth = Math.max(1, th * 0.8);
        ctx.beginPath();
        tr.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * cell, y * cell) : ctx.moveTo(x * cell, y * cell)));
        ctx.stroke();
        const [ex, ey] = tr.pts[tr.pts.length - 1];
        const pad = cell * (tr.done ? 0.55 : 0.4) * (1 + a.beatEnv * 0.5);
        ctx.fillRect(ex * cell - pad / 2, ey * cell - pad / 2, pad, pad);
      }
    },
  },

  // ------------------------------------------------------------ Chaotische Lissajous-Kurven
  chaoslissa: {
    create: () => ({ t: 0, fa: 3.1, fb: 2.3, ta: 3.1, tb: 2.3, n: 0 }),
    draw(R, st) {
      const { ctx, dt, a, th, cx, cy, W, H } = R;
      st.t += dt * (0.2 + R.speed * 1.2);
      if (a.beat && ++st.n % 4 === 0) { st.ta = 1 + Math.random() * 5; st.tb = 1 + Math.random() * 5; }
      st.fa += (st.ta - st.fa) * Math.min(1, dt * (0.4 + R.p1 * 2));
      st.fb += (st.tb - st.fb) * Math.min(1, dt * (0.4 + R.p1 * 2));
      const n = Math.round(200 + R.density * 500);
      const curves = R.mirror ? 3 : 2;
      ctx.lineJoin = 'round';
      for (let k = 0; k < curves; k++) {
        ctx.strokeStyle = R.pal(k);
        ctx.lineWidth = Math.max(1, th * (k ? 0.6 : 1) * (1 + a.bass * 0.8));
        ctx.globalAlpha = k ? 0.6 : 1;
        const amp = (0.42 - k * 0.07) * (0.8 + 0.3 * a.level);
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const u = (i / n) * Math.PI * 2;
          const x = cx + Math.sin(st.fa * u + st.t * (1 + k * 0.3)) * W * amp;
          const y = cy + Math.sin(st.fb * u + st.t * 0.7 + k) * H * amp * (1 + 0.1 * Math.sin(u * 7 + st.t));
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    },
  },

  // ------------------------------------------------------------ Bounce-Box (Bildschirmschoner-Klassiker, eigener Look)
  bouncebox: {
    create: () => ({ x: 0.3, y: 0.3, vx: 1, vy: 0.7, col: 0, hit: 0 }),
    draw(R, st) {
      const { ctx, dt, a, W, H, S } = R;
      const bw = S * (0.42 + R.p1 * 0.4), bh = bw * 0.56;
      const sp = (0.08 + R.speed * 0.35) * (1 + a.bass * 0.8);
      st.x += st.vx * sp * dt * (W / Math.max(W, H));
      st.y += st.vy * sp * dt * (H / Math.max(W, H)) * 1.6;
      const mx = 1 - bw / W, my = 1 - bh / H;
      let hits = 0;
      if (st.x < 0) { st.x = 0; st.vx = Math.abs(st.vx); hits++; }
      if (st.x > mx) { st.x = mx; st.vx = -Math.abs(st.vx); hits++; }
      if (st.y < 0) { st.y = 0; st.vy = Math.abs(st.vy); hits++; }
      if (st.y > my) { st.y = my; st.vy = -Math.abs(st.vy); hits++; }
      if (hits || a.beat) { st.col++; st.hit = hits >= 2 ? 1.5 : hits ? 1 : 0.6; }
      st.hit *= Math.exp(-dt / 0.2);
      const x = st.x * W, y = st.y * H;
      const col = R.pal(st.col);
      const glow = 1 + st.hit * 0.08;
      ctx.save();
      ctx.translate(x + bw / 2, y + bh / 2);
      ctx.scale(glow, glow);
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      // breiter, leicht kursiver „DVD“-Schriftzug
      ctx.save();
      ctx.transform(1, 0, -0.18, 1, 0, 0);
      ctx.scale(1.55, 1);
      ctx.font = `900 ${Math.round(bh * 0.62)}px "Arial Black", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DVD', 0, -bh * 0.14);
      ctx.restore();
      // flaches Disc-Oval darunter (Ring mit Loch)
      const ry = bh * 0.13, rx = bw * 0.46, oy = bh * 0.33;
      ctx.beginPath();
      ctx.ellipse(0, oy, rx, ry, 0, 0, Math.PI * 2);
      ctx.ellipse(0, oy, rx * 0.14, ry * 0.42, 0, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    },
  },

  // ------------------------------------------------------------ Retro-Acid-Smiley
  smiley: {
    create: () => ({ wink: 0, glitch: 0, scale: 1, n: 0 }),
    draw(R, st) {
      const { ctx, dt, a, W, H, S } = R;
      if (a.snare) { st.wink = 0.25; st.glitch = 1; }
      st.wink -= dt;
      st.glitch *= Math.exp(-dt / 0.12);
      const tgt = 1 + a.bass * 0.25 + a.beatEnv * 0.12;
      st.scale += (tgt - st.scale) * Math.min(1, dt * 25);
      const count = 1 + Math.round(R.density * 3);
      const N = 16;
      const cell = (S * (0.55 + R.p1 * 0.4) / N) / Math.sqrt(count) * st.scale;
      const face = (ox, oy, k) => {
        const size = cell * N;
        const x0 = ox - size / 2, y0 = oy - size / 2;
        const winking = st.wink > 0 && k % 2 === 0;
        ctx.fillStyle = R.pal(k);
        for (let r = 0; r < N; r++) {
          const dx = st.glitch > 0.1 && Math.random() < 0.3 ? (Math.random() - 0.5) * cell * 4 * st.glitch : 0;
          for (let c = 0; c < N; c++) {
            const u = c - 7.5, v = r - 7.5;
            if (u * u + v * v > 7.6 * 7.6) continue;
            // Augen (rechts zwinkert bei Snare → nur Lidstrich)
            if ((c === 5 || c === 6 || c === 9 || c === 10) && r >= 4 && r <= 6) {
              if (!(winking && c >= 9) || r === 6) continue;
            }
            // Mund: Lächeln, öffnet sich bei viel Bass
            const dist = Math.abs(c - 7.5);
            if (dist <= 4.5) {
              const mr = dist > 3.5 ? 9 : dist > 2 ? 10 : 11;
              if (r === mr || (a.bass > 0.6 && dist <= 2 && r === 10)) continue;
            }
            ctx.fillRect(Math.floor(x0 + c * cell + dx), Math.floor(y0 + r * cell), Math.ceil(cell), Math.ceil(cell));
          }
        }
      };
      ctx.globalAlpha = 1;
      if (count === 1) face(W / 2, H / 2, 0);
      else for (let i = 0; i < count; i++) face(W * (i + 0.5) / count, H / 2 + Math.sin(R.t * 3 + i) * H * 0.05 * a.level, i);
    },
  },

  // ------------------------------------------------------------ Arcade-Aliens (marschieren im Takt)
  aliens: {
    create: () => ({ off: 0, dir: 1, row: 0, frame: 0, flash: 0, shots: [] }),
    draw(R, st) {
      const { ctx, dt, a, W, H } = R;
      const cols = 4 + Math.round(R.density * 6), rows = 2 + Math.round(R.p1 * 3);
      const cell = Math.min(W / (cols * 15), H / (rows * 12 + 14));
      const gw = 15 * cell, gh = 12 * cell;
      const totalW = cols * gw;
      const maxOff = Math.max(0, W - totalW - cell * 4);
      if (a.beat) {
        st.frame ^= 1; st.flash = 1;
        st.off += st.dir * cell * (2 + R.speed * 6);
        if (st.off > maxOff || st.off < 0) { st.dir = -st.dir; st.off = Math.max(0, Math.min(maxOff, st.off)); st.row = (st.row + 1) % 4; }
        if (Math.random() < 0.5) st.shots.push({ x: cell * 2 + st.off + (Math.floor(Math.random() * cols) + 0.5) * gw, y: rows * gh + st.row * cell * 2 });
      }
      st.flash *= Math.exp(-dt / 0.1);
      const top = cell * 2 + st.row * cell * 2;
      for (let r = 0; r < rows; r++) {
        const spr = (r % 2 ? ALIEN2 : ALIEN)[st.frame];
        ctx.fillStyle = R.pal(r);
        ctx.globalAlpha = 0.75 + 0.25 * st.flash;
        for (let c = 0; c < cols; c++) {
          const x = cell * 2 + st.off + c * gw + (gw - spr[0].length * cell) / 2;
          sprite(ctx, spr, x, top + r * gh, cell);
        }
      }
      // Schüsse = Bass-Strahlen
      ctx.globalAlpha = 1;
      ctx.fillStyle = R.pal(rows);
      for (const s of st.shots) { s.y += dt * H * (0.6 + R.speed); ctx.fillRect(s.x - cell / 2, s.y, cell, cell * 3); }
      st.shots = st.shots.filter((s) => s.y < H).slice(-20);
      // Boden-Linie pulsiert mit dem Bass
      ctx.fillStyle = R.pal(0);
      ctx.globalAlpha = 0.4 + 0.6 * a.bass;
      ctx.fillRect(0, H - cell * 1.5, W, cell);
    },
  },

  // ------------------------------------------------------------ Beat-Chaser (Pixel-Monster frisst Beat-Punkte)
  chomper: {
    create: () => ({ x: -0.1, jaw: 0, dots: [], lit: 0 }),
    draw(R, st) {
      const { ctx, dt, a, W, H } = R;
      const n = 10 + Math.round(R.density * 14);
      if (st.dots.length !== n) st.dots = Array.from({ length: n }, () => ({ on: 0, eaten: false }));
      const cell = Math.max(2, Math.min(W / (n * 4), H / 26) * (0.7 + R.p1 * 0.6));
      const y = H / 2;
      // im Takt leuchtet ein neuer Punkt auf
      if (a.beat) {
        const idle = st.dots.map((d, i) => i).filter((i) => !st.dots[i].eaten);
        if (idle.length) st.dots[idle[Math.floor(Math.random() * idle.length)]].on = 1;
      }
      st.x += dt * (0.05 + R.speed * 0.25) * (1 + a.bass);
      const size = cell * 9;
      if (st.x * W > W + size) { st.x = -size / W; st.dots.forEach((d) => { d.eaten = false; }); }
      st.jaw = 0.5 + 0.5 * Math.sin(R.t * (8 + a.bass * 10));
      // Punkte
      st.dots.forEach((d, i) => {
        const dx = (i + 0.5) * (W / n);
        if (!d.eaten && Math.abs(dx - st.x * W) < size * 0.25) d.eaten = true;
        d.on *= Math.exp(-dt / 0.6);
        if (d.eaten) return;
        const sz = cell * (1.5 + d.on * 2.5);
        ctx.globalAlpha = 0.45 + 0.55 * d.on;
        ctx.fillStyle = d.on > 0.2 ? R.pal(1) : R.pal(2);
        ctx.fillRect(dx - sz / 2, y - sz / 2, sz, sz);
      });
      // Monster: eckiger Körper, Kiefer klappen auf/zu, ein Auge, Zähne
      const cx = st.x * W, open = st.jaw * cell * 3;
      ctx.globalAlpha = 1;
      ctx.fillStyle = R.pal(0);
      const half = cell * 4;
      ctx.fillRect(cx - size / 2, y - half - open / 2 - cell, size, half);      // Oberkiefer
      ctx.fillRect(cx - size / 2, y + open / 2 + cell, size, half);             // Unterkiefer
      ctx.fillRect(cx - size / 2, y - half, cell * 3, half * 2);               // Rücken
      ctx.fillStyle = '#000';
      ctx.fillRect(cx + cell, y - half - open / 2 + cell * 0.2, cell * 1.5, cell * 1.5); // Auge
      ctx.fillStyle = R.pal(0);
      for (let k = 0; k < 3; k++) {                                            // Zähne
        ctx.fillRect(cx - size / 2 + cell * 3.5 + k * cell * 2, y - open / 2 - cell, cell, cell);
        ctx.fillRect(cx - size / 2 + cell * 4.5 + k * cell * 2, y + open / 2, cell, cell);
      }
    },
  },

  // ------------------------------------------------------------ Pixel-Raver (Strichfiguren feiern im Takt)
  raver: {
    create: () => ({ pose: 0, jump: 0 }),
    draw(R, st) {
      const { ctx, dt, a, W, H, th } = R;
      if (a.beat) { st.pose = (st.pose + 1) % 4; st.jump = 1; }
      st.jump *= Math.exp(-dt / 0.12);
      const n = 3 + Math.round(R.density * 6);
      const h = Math.min(H * 0.6, (W / n) * 1.6) * (0.7 + R.p1 * 0.5);
      const lw = Math.max(2, th * 1.3);
      ctx.lineWidth = lw;
      ctx.lineCap = 'square';
      ctx.globalAlpha = 1;
      for (let i = 0; i < n; i++) {
        const x = W * (i + 0.5) / n;
        const alt = (i + st.pose) % 2;
        const ground = H * 0.88;
        const jy = st.jump * h * 0.12 * (alt ? 1 : 0.6);
        const hip = ground - h * 0.45 - jy;
        const neck = hip - h * 0.33;
        const col = R.pal(i);
        ctx.strokeStyle = ctx.fillStyle = col;
        const head = h * 0.09;
        ctx.fillRect(x - head, neck - head * 2.2, head * 2, head * 2);    // eckiger Kopf
        const L = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
        L(x, neck, x, hip);
        // Arme: 4 Posen (hoch, Pump, Zeigen, seitlich)
        const p = (st.pose + i) % 4, aL = h * 0.24;
        const arms = [[-0.6, -1.3, 0.6, -1.3], [-0.9, -0.2, 0.9, -1.1], [-0.9, -0.9, 1.0, 0.1], [-1, 0, 1, 0]][p];
        const sy = neck + h * 0.04;
        L(x, sy, x + arms[0] * aL, sy + arms[1] * aL);
        L(x, sy, x + arms[2] * aL, sy + arms[3] * aL);
        // Beine (knicken bei der Kick)
        const k = st.jump * 0.5;
        L(x, hip, x - h * (0.12 + k * 0.08), ground - h * 0.22 * k);
        L(x - h * (0.12 + k * 0.08), ground - h * 0.22 * k, x - h * 0.14, ground);
        L(x, hip, x + h * (0.12 + k * 0.08), ground - h * 0.22 * k);
        L(x + h * (0.12 + k * 0.08), ground - h * 0.22 * k, x + h * 0.14, ground);
      }
      // Tanzfläche
      ctx.globalAlpha = 0.3 + 0.7 * a.beatEnv;
      ctx.fillStyle = R.pal(1);
      ctx.fillRect(0, H * 0.9, W, Math.max(2, th));
    },
  },

  // ------------------------------------------------------------ Rainbow-Rakete (Pixel-Regenbogen-Spur)
  rainbow: {
    create: () => ({ ph: 0, hist: [], stars: [] }),
    draw(R, st) {
      const { ctx, dt, a, W, H } = R;
      const cell = Math.max(2, Math.min(W, H) / (34 - R.p1 * 14));
      st.ph += dt * (1.5 + R.speed * 5);
      const rx = W * 0.62;
      const ry = H / 2 + Math.sin(st.ph) * H * 0.18 * (0.6 + a.level);
      // Spur: pro Pixel-Spalte die frühere Höhe
      st.hist.unshift(ry);
      const cols = Math.ceil(rx / cell);
      if (st.hist.length > cols * 2) st.hist.length = cols * 2;
      const RB = R.exclusive ? [0, 1, 2, 3, 4, 5].map((i) => R.pal(i)) : ['#ff0000', '#ff8000', '#ffff00', '#00ff00', '#0080ff', '#8000ff'];
      const bands = 6, bh = cell;
      for (let c = 0; c < cols; c++) {
        const yv = (st.hist.length ? st.hist[Math.min(st.hist.length - 1, c * 2)] : ry);
        const wave = (Math.floor(c / 2) % 2) * cell * 0.5;       // typische Treppen-Welle
        const x = rx - (c + 1) * cell;
        ctx.globalAlpha = Math.max(0, 1 - c / cols * 0.6);
        for (let b = 0; b < bands; b++) {
          ctx.fillStyle = RB[b];
          ctx.fillRect(Math.floor(x), Math.floor(yv - bands * bh / 2 + b * bh + wave), Math.ceil(cell), Math.ceil(bh));
        }
      }
      // Rakete
      ctx.globalAlpha = 1;
      ctx.fillStyle = R.pal(0);
      const pump = 1 + a.beatEnv * 0.15;
      sprite(ctx, ROCKET, rx - cell * 0.5, ry - ROCKET.length * cell * pump / 2, cell * pump);
      // Sterne funkeln auf der Kick
      if (a.beat) for (let i = 0; i < 2 + R.density * 6; i++) st.stars.push({ x: Math.random() * W, y: Math.random() * H, l: 1 });
      ctx.fillStyle = R.pal(1);
      for (const s of st.stars) {
        s.l -= dt * 1.5; s.x -= dt * W * 0.3;
        ctx.globalAlpha = Math.max(0, s.l);
        ctx.fillRect(s.x - cell / 2, s.y - cell * 1.5, cell, cell * 3);
        ctx.fillRect(s.x - cell * 1.5, s.y - cell / 2, cell * 3, cell);
      }
      st.stars = st.stars.filter((s) => s.l > 0).slice(-60);
    },
  },

  // ------------------------------------------------------------ Video-Clips (eigene MP4/WebM)
  video: {
    create: () => ({ zoom: 1, beats: 0, started: false }),
    draw(R, st) {
      const { ctx, dt, a, W, H } = R;
      const VB = window.VideoBank;
      if (!st.started) { st.started = true; VB && VB.next(); }
      const v = VB && VB.current();
      if (!v || v.readyState < 2 || !v.videoWidth) return;
      if (a.beat) {
        st.beats++;
        // p1 = Beat-Sprünge: bei hohem Wert springt der Clip auf Kicks an eine neue Stelle
        const every = R.p1 > 0.8 ? 4 : R.p1 > 0.55 ? 8 : R.p1 > 0.3 ? 16 : 0;
        if (every && st.beats % every === 0 && v.duration > 2) v.currentTime = Math.random() * (v.duration - 1);
        const sw = VB.switchBeats();
        if (sw && st.beats % sw === 0) VB.next();
      }
      const tgt = 1 + a.beatEnv * 0.06 + a.bass * 0.05;
      st.zoom += (tgt - st.zoom) * Math.min(1, dt * 20);
      const fit = VB.fit() === 'contain'
        ? Math.min(W / v.videoWidth, H / v.videoHeight)
        : Math.max(W / v.videoWidth, H / v.videoHeight);
      const s = fit * st.zoom;
      const w = v.videoWidth * s, h = v.videoHeight * s;
      ctx.globalAlpha = 1;
      ctx.filter = `contrast(${1.1 + R.density * 0.6}) saturate(${1.2 + R.density}) brightness(${0.75 + 0.35 * a.level + 0.15 * a.beatEnv})`;
      ctx.drawImage(v, (W - w) / 2, (H - h) / 2, w, h);
      ctx.filter = 'none';
    },
  },
});
