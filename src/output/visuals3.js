// Weitere Presets (v7): Retro-Monitor- & Konsolen-Klassiker, Club-Visuals.
// Alle Figuren sind eigene Entwürfe. R.p1 = preset-eigener Regler (0…1).

// Beat-Uhr: misst das Kick-Intervall und liefert die Phase 0…1 bis zur nächsten erwarteten Kick
function beatClock(st, a, dt) {
  st.bcSince = (st.bcSince || 0) + dt;
  if (!st.bcIv) st.bcIv = a.bpm > 0 ? 60 / a.bpm : 0.5;
  if (a.beat) {
    const iv = st.bcSince;
    if (iv > 0.22 && iv < 1.2) st.bcIv += (iv - st.bcIv) * 0.35;
    else if (a.bpm > 0) st.bcIv = 60 / a.bpm;
    st.bcSince = 0;
  }
  return Math.min(1, st.bcSince / Math.max(0.2, st.bcIv));
}
// Drop-Erkennung: nach ≥ 2 s Ruhe wieder Energie
function dropCheck(st, a, dt) {
  const calm = a.calm || 0;
  st.dcT = calm > 0.5 ? (st.dcT || 0) + dt : 0;
  if (st.dcT >= 2) st.dcArmed = true;
  if (st.dcArmed && calm < 0.1) { st.dcArmed = false; return true; }
  return false;
}
const lerp = (a, b, k) => a + (b - a) * k;

Object.assign(PRESET_IMPL, {
  // ------------------------------------------------------------ Riddle-Runner (Strichmännchen läuft im Takt)
  riddle: {
    create: () => ({ ph: 0, jump: 0, jumpV: 0, arms: 0, scroll: 0, posts: [] }),
    draw(R, st) {
      const { ctx, dt, a, W, H, th } = R;
      const bp = beatClock(st, a, dt);
      // ein Schritt pro Beat: Beinphase = Beatzählung + Beatphase
      if (a.beat) st.steps = (st.steps || 0) + 1;
      const legPh = ((st.steps || 0) + bp) * Math.PI;
      const drop = dropCheck(st, a, dt);
      if ((a.beat && a.bass > 0.85) || drop) { st.jumpV = drop ? 1.6 : 1.1; st.arms = 1; }
      st.jumpV -= dt * 6;
      st.jump = Math.max(0, st.jump + st.jumpV * dt * 3);
      if (st.jump <= 0 && st.jumpV < 0) st.jumpV = 0;
      st.arms *= Math.exp(-dt / 0.35);
      const h = H * (0.42 + R.p1 * 0.35);
      const ground = H * 0.86;
      const lw = Math.max(2, th * 1.6);
      // Boden + vorbeiziehende Markierungen (Laufgefühl)
      const sp = (0.4 + R.speed * 1.2) * W * (1 + a.bass * 0.5);
      st.scroll = (st.scroll + dt * sp) % (W / 6);
      ctx.globalAlpha = 1;
      ctx.fillStyle = R.pal(1);
      ctx.fillRect(0, ground, W, Math.max(2, lw * 0.6));
      for (let x = -st.scroll; x < W; x += W / 6) ctx.fillRect(x, ground + lw * 1.6, W / 18, Math.max(2, lw * 0.6));
      if (a.beat && Math.random() < 0.25 + R.density * 0.5) st.posts.push({ x: W + 10, h: h * (0.3 + Math.random() * 0.7) });
      ctx.fillStyle = R.pal(2);
      for (const p of st.posts) { p.x -= dt * sp * 1.4; ctx.globalAlpha = 0.5; ctx.fillRect(p.x, ground - p.h, lw, p.h); }
      st.posts = st.posts.filter((p) => p.x > -20).slice(-12);
      // Figur
      const x = W * 0.45;
      const bob = Math.abs(Math.sin(legPh)) * h * 0.04;
      const hip = ground - h * 0.46 - st.jump * h * 0.35 - bob;
      const neck = hip - h * 0.34;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = ctx.fillStyle = R.pal(0);
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const seg = (pts) => { ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); };
      ctx.beginPath(); ctx.arc(x + h * 0.03, neck - h * 0.1, h * 0.085, 0, Math.PI * 2); ctx.fill();
      seg([[x + h * 0.03, neck], [x, hip]]);
      const leg = (s) => {
        const a1 = Math.sin(legPh + s) * 0.7;
        const kx = x + Math.sin(a1) * h * 0.24, ky = hip + Math.cos(a1) * h * 0.24;
        const bend = Math.max(0, -Math.sin(legPh + s)) * 0.9;
        const fx = kx + Math.sin(a1 - bend) * h * 0.24, fy = Math.min(ground, ky + Math.cos(a1 - bend) * h * 0.24);
        seg([[x, hip], [kx, ky], [fx, fy]]);
      };
      leg(0); leg(Math.PI);
      const arm = (s) => {
        const sw = Math.sin(legPh + s) * 0.8;
        const up = st.arms;
        const ang = lerp(Math.PI / 2 + sw, -Math.PI / 2 + (s ? 0.5 : -0.5), up);
        const ex = x + Math.cos(ang) * h * 0.18, ey = neck + h * 0.04 + Math.sin(ang) * h * 0.18;
        const ang2 = ang + lerp(-0.9 * Math.sign(sw || 1), 0, up);
        seg([[x + h * 0.02, neck + h * 0.04], [ex, ey], [ex + Math.cos(ang2) * h * 0.16, ey + Math.sin(ang2) * h * 0.16]]);
      };
      arm(Math.PI); arm(0);
    },
  },

  // ------------------------------------------------------------ LED-Rave-Kreuz (Apothekenkreuz-Look)
  ravecross: {
    create: () => ({ mode: 0, beats: 0, ring: 0, flap: 0, arrows: [] }),
    draw(R, st) {
      const { ctx, dt, a, W, H } = R;
      const N = 15, arm = 5;                          // Raster 15×15, Balkenbreite 5
      const cell = Math.min(H / (N + 2), W / (N + 12)) * (0.8 + R.p1 * 0.25);
      const ox = W / 2 - (N * cell) / 2, oy = H / 2 - (N * cell) / 2;
      const c0 = (N - arm) / 2, c1 = c0 + arm;
      const inCross = (c, r) => (c >= c0 && c < c1) || (r >= c0 && r < c1);
      if (a.beat) {
        st.beats++; st.ring = 0; st.flap = 1;
        if (st.beats % 8 === 0) st.mode = (st.mode + 1) % 4;
        st.arrows.push(0);
      }
      st.ring += dt * (6 + R.speed * 20);
      st.flap *= Math.exp(-dt / 0.18);
      const t = R.t;
      const gap = Math.max(1, cell * 0.14);
      const lit = (c, r) => {
        const dx = c - (N - 1) / 2, dy = r - (N - 1) / 2;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        switch (st.mode) {
          case 0: return Math.abs(d - st.ring) < 1.2 ? 1 : 0.25 + 0.5 * a.bass;          // Ringwelle von innen
          case 1: { const per = (c + r + Math.floor(t * (4 + R.speed * 10))) % 4; return per === 0 ? 1 : 0.2; } // Lauflicht
          case 2: return (Math.floor(d) % 2 === (st.beats % 2)) ? 1 : 0.15;                // Wechselringe auf jeder Kick
          default: return 0.3 + 0.7 * a.beatEnv;                                           // ganzes Kreuz pumpt
        }
      };
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (!inCross(c, r)) continue;
          const v = lit(c, r);
          ctx.globalAlpha = Math.min(1, v);
          ctx.fillStyle = v >= 0.99 ? R.pal(1) : R.pal(0);
          ctx.fillRect(ox + c * cell + gap / 2, oy + r * cell + gap / 2, cell - gap, cell - gap);
        }
      }
      // Flügel links/rechts schlagen auf die Kick
      const wingRows = 6;
      ctx.fillStyle = R.pal(2);
      for (const side of [-1, 1]) {
        for (let k = 0; k < wingRows; k++) {
          const len = Math.min(5, Math.round((wingRows - k) * (0.5 + 0.5 * st.flap)));
          for (let j = 0; j < len; j++) {
            const lift = Math.round(st.flap * (wingRows - k) * 0.5);   // Flügel schlagen nach oben
            const cx = side < 0 ? -2 - j : N + 1 + j;                  // außerhalb des Querbalkens
            const ry = c0 - 1 + k - lift;
            ctx.globalAlpha = 0.35 + 0.65 * st.flap;
            const x = ox + cx * cell;
            ctx.fillRect(x + gap / 2, oy + ry * cell + gap / 2, cell - gap, cell - gap);
          }
        }
      }
      // Pfeile fliegen aus den Armen nach außen
      ctx.fillStyle = R.pal(1);
      st.arrows = st.arrows.map((p) => p + dt * (2 + R.speed * 6)).filter((p) => p < 1).slice(-6);
      for (const p of st.arrows) {
        ctx.globalAlpha = 1 - p;
        const dist = (N / 2 + 1 + p * 6) * cell;
        for (const [dx, dy] of [[0, -1], [0, 1]]) {
          const x = W / 2 + dx * dist, y = H / 2 + dy * dist;
          for (let k = 0; k < 3; k++) ctx.fillRect(x - (k + 0.5) * cell * 0.6, y - dy * k * cell * 0.6, (2 * k + 1) * cell * 0.6, cell * 0.5);
        }
      }
    },
  },

  // ------------------------------------------------------------ Sternen-Netz (Plexus)
  plexus: {
    create: () => ({ pts: null, link: 0 }),
    draw(R, st) {
      const { ctx, dt, a, W, H, th, S } = R;
      const n = Math.round(24 + R.density * 66);
      if (!st.pts || st.pts.length !== n) {
        st.pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: Math.random() - 0.5, vy: Math.random() - 0.5, c: Math.floor(Math.random() * 3) }));
      }
      if (a.beat) st.link = 1;
      st.link *= Math.exp(-dt / 0.15);
      const sp = S * (0.03 + R.speed * 0.15) * (1 + a.bass * 1.5);
      for (const p of st.pts) {
        p.x += p.vx * sp * dt; p.y += p.vy * sp * dt;
        if (p.x < 0 || p.x > W) p.vx = -p.vx;
        if (p.y < 0 || p.y > H) p.vy = -p.vy;
        p.x = Math.max(0, Math.min(W, p.x)); p.y = Math.max(0, Math.min(H, p.y));
      }
      const dmax = S * (0.12 + R.p1 * 0.15) * (1 + st.link * 1.2);
      const d2 = dmax * dmax;
      ctx.lineWidth = Math.max(1, th * 0.5);
      for (let i = 0; i < n; i++) {
        const p = st.pts[i];
        for (let j = i + 1; j < n; j++) {
          const q = st.pts[j];
          const dx = p.x - q.x, dy = p.y - q.y, dd = dx * dx + dy * dy;
          if (dd > d2) continue;
          ctx.globalAlpha = (1 - dd / d2) * (0.45 + 0.55 * st.link);
          ctx.strokeStyle = R.pal(p.c);
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        }
      }
      const sz = Math.max(2, th * (1.2 + a.beatEnv));
      ctx.globalAlpha = 1;
      for (const p of st.pts) { ctx.fillStyle = R.pal(p.c); ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz); }
    },
  },

  // ------------------------------------------------------------ Hyper-Tunnelflug
  hypertunnel: {
    create: () => ({ z: 0, boost: 0, col: 0, square: true, beats: 0 }),
    draw(R, st) {
      const { ctx, dt, a, W, H, th, cx, cy } = R;
      if (dropCheck(st, a, dt)) { st.boost = 1; st.col++; st.square = !st.square; }
      if (a.beat && ++st.beats % 32 === 0) st.square = !st.square;
      st.boost *= Math.exp(-dt / 1.2);
      const speed = (0.6 + R.speed * 2.5) * (1 + a.bass * 1.2 + st.boost * 4) * (1 - 0.6 * (a.calm || 0));
      st.z = (st.z + dt * speed) % 1;
      const rings = Math.round(8 + R.density * 14);
      const sides = st.square ? 4 : Math.round(6 + R.p1 * 10);
      const pulse = 1 + a.beatEnv * 0.12;
      const t = R.t;
      const pts = [];
      for (let i = 0; i < rings; i++) {
        const z = rings - i - st.z;                // weit weg → nah
        const s = (1 / Math.max(0.15, z * 0.35)) * Math.min(W, H) * 0.28 * pulse;
        const wob = Math.sin(t * 0.7 + z * 0.3) * W * 0.05 / Math.max(1, z * 0.4);
        const ring = [];
        for (let k = 0; k < sides; k++) {
          const ang = (k / sides) * Math.PI * 2 + (st.square ? Math.PI / 4 : 0) + z * 0.04;
          ring.push([cx + wob + Math.cos(ang) * s * (st.square ? 1.25 : 1), cy + Math.sin(ang) * s * (st.square ? 0.95 : 1)]);
        }
        pts.push({ ring, z });
      }
      ctx.lineJoin = 'miter';
      for (let i = 0; i < pts.length; i++) {
        const { ring, z } = pts[i];
        const near = 1 - Math.min(1, z / rings);
        ctx.globalAlpha = Math.min(1, 0.15 + near * 1.1);
        ctx.strokeStyle = R.pal(st.col + (i % 2));
        ctx.lineWidth = Math.max(1, th * (0.3 + near * 1.4));
        ctx.beginPath();
        ring.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.stroke();
        if (i > 0) {   // Längslinien
          const prev = pts[i - 1].ring;
          ctx.lineWidth = Math.max(1, th * 0.4);
          ctx.beginPath();
          for (let k = 0; k < sides; k += st.square ? 1 : 2) { ctx.moveTo(prev[k][0], prev[k][1]); ctx.lineTo(ring[k][0], ring[k][1]); }
          ctx.stroke();
        }
      }
    },
  },

  // ------------------------------------------------------------ Chomp-Chase (eigene Figuren, Neon-Spur)
  chompchase: {
    create: () => ({ s: 0, dots: [], scared: 0, hunters: [-0.12, -0.2, -0.28] }),
    draw(R, st) {
      const { ctx, dt, a, W, H, th } = R;
      const m = Math.min(W, H) * 0.14;
      const x0 = m, y0 = m, x1 = W - m, y1 = H - m;
      const per = 2 * (x1 - x0 + y1 - y0);
      const posAt = (u) => {                       // u 0…1 entlang der Rechteck-Spur
        let d = ((u % 1) + 1) % 1 * per;
        const w = x1 - x0, h = y1 - y0;
        if (d < w) return [x0 + d, y0, 0];
        d -= w; if (d < h) return [x1, y0 + d, 1];
        d -= h; if (d < w) return [x1 - d, y1, 2];
        d -= w; return [x0, y1 - d, 3];
      };
      const nd = Math.round(16 + R.density * 32);
      if (st.dots.length !== nd) st.dots = Array.from({ length: nd }, (_, i) => ({ u: i / nd, on: 0, eaten: false }));
      if (a.beat) { const idle = st.dots.filter((d) => !d.eaten); if (idle.length) idle[Math.floor(Math.random() * idle.length)].on = 1; }
      if (a.snare || (a.beat && a.bass > 0.9)) st.scared = 1.8;
      st.scared = Math.max(0, st.scared - dt);
      const v = (0.05 + R.speed * 0.15) * (1 + a.bass * 0.6);
      st.s += dt * v;
      // Spur
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = R.pal(2);
      ctx.lineWidth = Math.max(1, th * 0.5);
      const pad = m * 0.35;
      ctx.strokeRect(x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2);
      ctx.strokeRect(x0 + pad, y0 + pad, x1 - x0 - pad * 2, y1 - y0 - pad * 2);
      // Punkte
      for (const d of st.dots) {
        const rel = ((st.s - d.u) % 1 + 1) % 1;
        if (!d.eaten && rel < 0.01) d.eaten = true;
        if (d.eaten && rel > 0.5) d.eaten = false;                 // halbe Runde später wieder da
        d.on *= Math.exp(-dt / 0.7);
        if (d.eaten) continue;
        const [x, y] = posAt(d.u);
        const sz = Math.max(2, th * (1 + d.on * 2.5));
        ctx.globalAlpha = 0.5 + 0.5 * d.on;
        ctx.fillStyle = d.on > 0.2 ? R.pal(1) : R.pal(2);
        ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      }
      // Chomper (eckig, klappt auf/zu)
      const [px, py, side] = posAt(st.s);
      const r = m * (0.4 + R.p1 * 0.35);
      const open = (0.5 + 0.5 * Math.sin(R.t * 14)) * 0.9;
      const rot = [0, Math.PI / 2, Math.PI, -Math.PI / 2][side];
      ctx.save();
      ctx.translate(px, py); ctx.rotate(rot);
      ctx.globalAlpha = 1;
      ctx.fillStyle = R.pal(0);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r * Math.cos(open * 0.6), -r * Math.sin(open * 0.6));
      ctx.lineTo(r * 0.2, -r); ctx.lineTo(-r, -r); ctx.lineTo(-r, r); ctx.lineTo(r * 0.2, r);
      ctx.lineTo(r * Math.cos(open * 0.6), r * Math.sin(open * 0.6));
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#000';
      ctx.fillRect(-r * 0.3, -r * 0.7, r * 0.3, r * 0.3);
      ctx.restore();
      // Jäger (eigene Rauten-Drohnen): folgen; bei Snare „verwundbar“ (blinken) und kehren um
      st.hunters = st.hunters.map((h, i) => {
        if (st.scared > 0) return h - dt * v * 0.6;                 // verwundbar → drehen um und fliehen
        const target = st.s - 0.08 * (i + 1);
        return h + dt * v * 0.95 + (target - h) * Math.min(1, dt * 0.5);
      });
      st.hunters.forEach((h, i) => {
        const [hx, hy] = posAt(h);
        const blink = st.scared > 0 && Math.floor(R.t * 10) % 2 === 0;
        ctx.globalAlpha = 1;
        ctx.fillStyle = st.scared > 0 ? (blink ? '#ffffff' : R.pal(2)) : R.pal(1 + i);
        const q = r * 0.85;
        ctx.beginPath(); ctx.moveTo(hx, hy - q); ctx.lineTo(hx + q, hy); ctx.lineTo(hx, hy + q); ctx.lineTo(hx - q, hy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#000';
        ctx.fillRect(hx - q * 0.45, hy - q * 0.2, q * 0.3, q * 0.3);
        ctx.fillRect(hx + q * 0.15, hy - q * 0.2, q * 0.3, q * 0.3);
      });
    },
  },

  // ------------------------------------------------------------ Beat-Pong (Ball trifft im Takt)
  pong: {
    create: () => ({ side: 1, y: 0.5, vy: 0.6, trail: [], ly: 0.5, ry: 0.5, hit: 0 }),
    draw(R, st) {
      const { ctx, dt, a, W, H, th } = R;
      const bp = beatClock(st, a, dt);
      if (a.beat) { st.side = -st.side; st.hit = 1; st.vy = (Math.random() - 0.5) * 2.4; }
      st.hit *= Math.exp(-dt / 0.15);
      const pw = Math.max(3, W * 0.018), ph = H * (0.16 + R.p1 * 0.18);
      const xl = W * 0.06, xr = W * 0.94 - pw;
      // Ball fliegt in genau einem Beat von Paddle zu Paddle
      const from = st.side > 0 ? xl + pw : xr, to = st.side > 0 ? xr : xl + pw;
      const bx = lerp(from, to, bp);
      st.y += st.vy * dt * (0.5 + R.speed);
      if (st.y < 0.06 || st.y > 0.94) { st.vy = -st.vy; st.y = Math.max(0.06, Math.min(0.94, st.y)); }
      const by = st.y * H;
      st.ly += (st.y - st.ly) * Math.min(1, dt * (st.side < 0 ? 9 : 2));
      st.ry += (st.y - st.ry) * Math.min(1, dt * (st.side > 0 ? 9 : 2));
      st.trail.unshift([bx, by]);
      if (st.trail.length > 6 + Math.round(R.density * 10)) st.trail.length = 6 + Math.round(R.density * 10);
      // Mittellinie
      ctx.fillStyle = R.pal(2);
      ctx.globalAlpha = 0.35;
      for (let y = 0; y < H; y += H / 14) ctx.fillRect(W / 2 - pw / 4, y, pw / 2, H / 28);
      // Paddles
      ctx.globalAlpha = 1;
      ctx.fillStyle = R.pal(0);
      ctx.fillRect(xl, st.ly * H - ph / 2, pw, ph);
      ctx.fillStyle = R.pal(1);
      ctx.fillRect(xr, st.ry * H - ph / 2, pw, ph);
      // Ball + Spur
      const bs = Math.max(4, Math.min(W, H) * 0.035) * (1 + st.hit * 0.5);
      st.trail.forEach(([x, y], i) => {
        ctx.globalAlpha = (1 - i / st.trail.length) * 0.6;
        ctx.fillStyle = R.pal(i % 2);
        const s = bs * (1 - i / st.trail.length * 0.5);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      if (R.exclusive) ctx.fillStyle = R.pal(0);
      ctx.fillRect(bx - bs / 2, by - bs / 2, bs, bs);
    },
  },

  // ------------------------------------------------------------ Neon-Snake
  snake: {
    create: () => ({ body: null, dir: 0, acc: 0, food: null, grow: 0 }),
    draw(R, st) {
      const { ctx, dt, a, W, H } = R;
      const cols = Math.round(16 + R.p1 * 24), cell = W / cols, rows = Math.max(6, Math.floor(H / cell));
      if (!st.body) { st.body = Array.from({ length: 12 }, (_, i) => [Math.floor(cols / 2) - i, Math.floor(rows / 2)]); }
      if (!st.food) st.food = [Math.floor(Math.random() * cols), Math.floor(Math.random() * rows)];
      if (a.beat || a.snare) st.dir = (st.dir + (Math.random() < 0.5 ? 1 : 3)) % 4;
      st.acc += dt * (5 + R.speed * 18) * (1 + a.bass * 0.6);
      const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
      while (st.acc >= 1) {
        st.acc -= 1;
        // leicht zur Futter-Position lenken, wenn es passt
        const [hx, hy] = st.body[0];
        if (Math.random() < 0.15) {
          const want = Math.abs(st.food[0] - hx) > Math.abs(st.food[1] - hy) ? (st.food[0] > hx ? 0 : 2) : (st.food[1] > hy ? 1 : 3);
          if ((want + 2) % 4 !== st.dir) st.dir = want;
        }
        const nx = (hx + DX[st.dir] + cols) % cols, ny = (hy + DY[st.dir] + rows) % rows;
        st.body.unshift([nx, ny]);
        if (nx === st.food[0] && ny === st.food[1]) { st.grow += 4; st.food = null; }
        if (st.grow > 0) st.grow--; else st.body.pop();
        const maxLen = 8 + Math.round(R.density * 40);
        if (st.body.length > maxLen) st.body.length = maxLen;
        if (!st.food) st.food = [Math.floor(Math.random() * cols), Math.floor(Math.random() * rows)];
      }
      const oy = (H - rows * cell) / 2, g = Math.max(1, cell * 0.12);
      st.body.forEach(([x, y], i) => {
        ctx.globalAlpha = i === 0 ? 1 : 0.55 + 0.45 * (1 - i / st.body.length);
        ctx.fillStyle = i === 0 ? R.pal(1) : R.pal(0);
        ctx.fillRect(x * cell + g / 2, oy + y * cell + g / 2, cell - g, cell - g);
      });
      if (st.food) {
        ctx.globalAlpha = 0.5 + 0.5 * a.beatEnv;
        ctx.fillStyle = R.pal(2);
        const s = cell * (0.6 + 0.4 * a.beatEnv);
        ctx.fillRect(st.food[0] * cell + (cell - s) / 2, oy + st.food[1] * cell + (cell - s) / 2, s, s);
      }
    },
  },

  // ------------------------------------------------------------ Breakout (Blöcke zersplittern auf Kicks, wachsen nach)
  breakout: {
    create: () => ({ bricks: null, bx: 0.5, by: 0.7, vx: 0.45, vy: -0.6, px: 0.5, parts: [] }),
    draw(R, st) {
      const { ctx, dt, a, W, H, th } = R;
      const cols = 8 + Math.round(R.density * 8), rows = 3 + Math.round(R.p1 * 4);
      if (!st.bricks || st.bricks.length !== cols * rows) st.bricks = Array.from({ length: cols * rows }, () => 1);
      const bw = W / cols, bh = H * 0.05, top = H * 0.08;
      const kill = (i) => {
        if (st.bricks[i] < 1) return;
        st.bricks[i] = 0;
        const c = i % cols, r = Math.floor(i / cols);
        for (let k = 0; k < 6; k++) st.parts.push({ x: (c + 0.5) * bw, y: top + (r + 0.5) * bh, vx: (Math.random() - 0.5) * W * 0.6, vy: (Math.random() - 0.7) * H * 0.6, l: 1, c: r });
      };
      if (a.beat) { const n = 1 + Math.round(a.bass * 3); for (let k = 0; k < n; k++) kill(Math.floor(Math.random() * st.bricks.length)); }
      // nachwachsen
      for (let i = 0; i < st.bricks.length; i++) if (st.bricks[i] < 1) st.bricks[i] = Math.min(1, st.bricks[i] + dt * (0.08 + R.speed * 0.2));
      // Ball
      const sp = (0.6 + R.speed * 1.2) * (1 + a.bass * 0.4);
      st.bx += st.vx * dt * sp; st.by += st.vy * dt * sp;
      if (st.bx < 0.02 || st.bx > 0.98) { st.vx = -st.vx; st.bx = Math.max(0.02, Math.min(0.98, st.bx)); }
      if (st.by < 0.02) st.vy = Math.abs(st.vy);
      if (st.by > 0.9) { st.vy = -Math.abs(st.vy); st.vx += (st.bx - st.px) * 1.5; st.vx = Math.max(-0.9, Math.min(0.9, st.vx)); }
      const cy = (st.by * H - top) / bh, cx = st.bx * W / bw;
      if (cy >= 0 && cy < rows) {
        const i = Math.floor(cy) * cols + Math.floor(cx);
        if (st.bricks[i] >= 1) { kill(i); st.vy = -st.vy; }
      }
      st.px += (st.bx - st.px) * Math.min(1, dt * 6);
      // Zeichnen
      const g = Math.max(1, bw * 0.08);
      for (let i = 0; i < st.bricks.length; i++) {
        const v = st.bricks[i];
        if (v <= 0.02) continue;
        const c = i % cols, r = Math.floor(i / cols);
        ctx.globalAlpha = v >= 1 ? 1 : v * 0.4;
        ctx.fillStyle = R.pal(r);
        ctx.fillRect(c * bw + g / 2, top + r * bh + g / 2, bw - g, bh - g);
      }
      for (const p of st.parts) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += H * 1.2 * dt; p.l -= dt * 1.4;
        ctx.globalAlpha = Math.max(0, p.l);
        ctx.fillStyle = R.pal(p.c);
        ctx.fillRect(p.x, p.y, bw * 0.18, bh * 0.4);
      }
      st.parts = st.parts.filter((p) => p.l > 0 && p.y < H).slice(-120);
      ctx.globalAlpha = 1;
      ctx.fillStyle = R.pal(0);
      ctx.fillRect(st.px * W - W * 0.07, H * 0.92, W * 0.14, Math.max(3, th));
      const s = Math.max(4, Math.min(W, H) * 0.028);
      ctx.fillStyle = R.exclusive ? R.pal(1) : '#ffffff';
      ctx.fillRect(st.bx * W - s / 2, st.by * H - s / 2, s, s);
    },
  },

  // ------------------------------------------------------------ Mystify (Bildschirmschoner-Polygone)
  mystify: {
    create: () => ({ polys: null, hist: [] }),
    draw(R, st) {
      const { ctx, dt, a, W, H, th } = R;
      const np = 2, nv = 4;
      if (!st.polys) st.polys = Array.from({ length: np }, () => Array.from({ length: nv }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5 })));
      const sp = (0.4 + R.speed * 1.6) * (1 + a.bass * 1.2);
      for (const P of st.polys) for (const v of P) {
        v.x += v.vx * dt * sp; v.y += v.vy * dt * sp;
        if (v.x < 0 || v.x > 1) { v.vx = -v.vx; v.x = Math.max(0, Math.min(1, v.x)); }
        if (v.y < 0 || v.y > 1) { v.vy = -v.vy; v.y = Math.max(0, Math.min(1, v.y)); }
      }
      st.hist.unshift(st.polys.map((P) => P.map((v) => [v.x * W, v.y * H])));
      const copies = 3 + Math.round(R.p1 * 6), stepK = 3;
      if (st.hist.length > copies * stepK) st.hist.length = copies * stepK;
      ctx.lineJoin = 'miter';
      for (let c = copies - 1; c >= 0; c--) {
        const snap = st.hist[c * stepK];
        if (!snap) continue;
        snap.forEach((P, pi) => {
          ctx.globalAlpha = c === 0 ? 1 : 0.6 * (1 - c / copies);
          ctx.strokeStyle = R.pal(pi);
          ctx.lineWidth = Math.max(1, th * (c === 0 ? 1 + a.beatEnv : 0.6));
          ctx.beginPath();
          P.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.closePath();
          ctx.stroke();
        });
      }
    },
  },

  // ------------------------------------------------------------ C64 / Amiga Raster-Bars
  rasterbars: {
    create: () => ({ ph: 0 }),
    draw(R, st) {
      const { ctx, dt, a, W, H } = R;
      st.ph += dt * (1 + R.speed * 4) * (1 + a.bass * 0.8);
      const n = 4 + Math.round(R.density * 8);
      const bh = H * (0.04 + R.p1 * 0.06) * (1 + a.beatEnv * 0.4);
      const amp = H * 0.36 * (0.7 + 0.5 * a.level);
      // Balken mit klassischer Abstufung: dunkel – hell – dunkel (in reiner Farbe)
      const shades = [0.25, 0.55, 1, 0.55, 0.25];
      const order = Array.from({ length: n }, (_, i) => i)
        .map((i) => ({ i, z: Math.cos(st.ph + i * 0.55), y: H / 2 + Math.sin(st.ph + i * 0.55) * amp }))
        .sort((p, q) => p.z - q.z);                 // hintere Balken zuerst
      for (const { i, y } of order) {
        const col = R.pal(i);
        const sh = bh / shades.length;
        shades.forEach((s, k) => {
          ctx.globalAlpha = s;
          ctx.fillStyle = col;
          ctx.fillRect(0, y - bh / 2 + k * sh, W, Math.ceil(sh) + 0.5);
        });
      }
      ctx.globalAlpha = 1;
    },
  },
});
