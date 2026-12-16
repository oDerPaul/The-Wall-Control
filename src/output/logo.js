// DJ-Logo-Overlay mit audio-reaktiven Effekten, weichen Logo-Wechseln, MIDI-Flash
// und einem „FX-Director“, der die Effekte passend zu Beat, Phrase, Break und Drop wechselt.

const LOGO_MAX = 768;   // maximale interne Logo-Kantenlänge
const LOGO_CACHE = 8;   // vorbereitete Logos im Speicher
const ANIM_BUDGET = 200e6;   // davon animierte Logos (Bytes)
const ANIM_LOW = /Android/i.test(navigator.userAgent);   // TV-Boxen haben wenig Speicher

// Akzent-Effekte, die der FX-Director rotiert. Zahl = Energie (0 = ruhig/Break … 3 = Drop).
// pump, tint und cutout sind Basis-Effekte und laufen dauerhaft, wenn angehakt.
const FX_ACCENT = {
  scan: 0, wobble: 0,
  flash: 1, echo: 1, outline: 1,
  bounce: 2, shake: 2, pixel: 2,
  strobe: 3, rgb: 3, flip: 3, slice: 3, split: 3,
};
const FX_ALL = ['pump', 'tint', 'cutout', ...Object.keys(FX_ACCENT)];

function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const rand = (a, b) => a + Math.random() * (b - a);

// Animiertes Logo mit derselben Schnittstelle wie prepare(): base/white/glow/shadow gehören immer zum aktuellen Bild.
// Silhouette, Glow und Schatten entstehen erst, wenn ein Effekt sie wirklich braucht.
class AnimLogo {
  constructor(an) {
    this.an = an; this.w = an.w; this.h = an.h; this.i = 0;
    this.pad = Math.round(Math.max(an.w, an.h) * 0.12);
    this.made = {};
  }
  step(ms) { this.i = AnimImage.at(this.an, ms); }
  get base() { return this.an.frames[this.i]; }
  layer(name, w, h, paint) {
    const m = this.made[name] || (this.made[name] = { i: -1, c: mkCanvas(w, h) });
    if (m.i !== this.i) {
      m.i = this.i;
      const x = m.c.getContext('2d');
      x.globalCompositeOperation = 'source-over';
      x.filter = 'none';
      x.clearRect(0, 0, w, h);
      paint(x);
    }
    return m.c;
  }
  get white() {
    return this.layer('white', this.w, this.h, (x) => {
      x.drawImage(this.base, 0, 0);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = '#fff';
      x.fillRect(0, 0, this.w, this.h);
    });
  }
  // weichgezeichnet in einem Drittel der Auflösung – sieht gleich aus und kostet pro Bild kaum etwas
  soft(name, div, color) {
    const q = 1 / 3, W = Math.ceil((this.w + this.pad * 2) * q), H = Math.ceil((this.h + this.pad * 2) * q);
    const white = this.white;
    return this.layer(name, W, H, (x) => {
      x.filter = `blur(${Math.max(1, this.pad / div * q)}px)`;
      for (let k = 0; k < 2; k++) x.drawImage(white, this.pad * q, this.pad * q, this.w * q, this.h * q);
      x.filter = 'none';
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = color;
      x.fillRect(0, 0, W, H);
    });
  }
  get glow() { return this.soft('glow', 3, '#fff'); }
  get shadow() { return this.soft('shadow', 2.5, '#000'); }
  get bytes() { return this.an.bytes; }
  close() { AnimImage.close(this.an); }
}

class LogoLayer {
  constructor() {
    this.cache = new Map();    // key → assets | 'loading' | 'error'
    this.shownKey = '';
    this.targetKey = '';
    this.phase = 'show';       // show | out | hold | in
    this.fade = 1;
    this.holdT = 0;
    this.error = '';
    // Effekt-Hüllkurven
    this.flash = 0;
    this.strobeT = 0;
    this.rgbEnv = 0;
    this.rgbJit = 0;
    this.shakeEnv = 0;
    this.pixelEnv = 0;
    this.sliceEnv = 0;
    this.sliceSeed = [];
    this.splitEnv = 0;
    this.spring = 0;
    this.springV = 0;
    this.flipT = -1;
    this.flipType = 0;
    this.lastFlip = 0;
    this.wobbleSign = 1;
    this.hist = [];
    // FX-Director
    this.E = {};                                      // effektive Stärke je Effekt (0 = aus)
    this.w = Object.fromEntries(Object.keys(FX_ACCENT).map((k) => [k, 0]));
    this.target = new Set();
    this.mode = '';
    this.phraseBeats = 0;
    this.wasCalm = false;
    this.energy = 0;
    this.lastSetKey = '';
    // Arbeits-Canvases
    this.work = mkCanvas(1, 1);
    this.wctx = this.work.getContext('2d');
    this.sil = mkCanvas(1, 1);
    this.silctx = this.sil.getContext('2d');
    this.glowT = mkCanvas(1, 1);
    this.glowTctx = this.glowT.getContext('2d');
    this.pix = mkCanvas(1, 1);
    this.pixctx = this.pix.getContext('2d');
    this.pixOut = mkCanvas(1, 1);
    this.pixOutctx = this.pixOut.getContext('2d');
    this.ch = [0, 1, 2].map(() => mkCanvas(1, 1));
  }

  static key(item, luma) {
    if (!item) return '';
    const src = item.type === 'text' ? 'txt:' + TextLogo.key(item) : item.url;
    const k = item.key && item.key.on ? `|k${item.key.color}:${item.key.tol}:${item.key.soft}` : '';
    return src + '|' + (luma ? 1 : 0) + '|' + (item.invert ? 1 : 0) + k;
  }

  // Effekt aktiv? – eigene Effekte am Logo überschreiben die globale Auswahl (nur Akzent-Effekte)
  isOn(L, k) {
    const f = this.itemFx;
    if (f && f.custom && k in FX_ACCENT) return f.list.includes(k);
    return !!(L[k] && L[k].on);
  }

  // ------------------------------------------------------------ Laden & Vorbereiten
  ensure(item, luma) {
    if (!item) return null;
    const key = LogoLayer.key(item, luma);
    const c = this.cache.get(key);
    if (c && typeof c === 'object') { this.cache.delete(key); this.cache.set(key, c); return c; } // LRU
    if (c) return null;
    if (item.type === 'text') {
      // Text-Logo: synchron auf Canvas rendern, danach identische Pipeline wie ein Bild (Normalisierung, Effekte …)
      try {
        const A = this.prepare(TextLogo.render(item), luma, item);
        this.store(key, A);
        return A;
      } catch (e) {
        this.cache.set(key, 'error');
        this.error = 'Text-Logo konnte nicht erzeugt werden: ' + e.message;
        return null;
      }
    }
    this.cache.set(key, 'loading');
    const img = new Image();
    img.onload = () => {
      try { this.store(key, this.prepare(img, luma, item)); } catch (e) { this.cache.set(key, 'error'); this.error = e.message; }
    };
    img.onerror = () => { this.cache.set(key, 'error'); this.error = `Logo „${item.name}“ konnte nicht geladen werden`; };
    if (AnimImage.can(item.url)) {
      // GIF, WebP, APNG: alle Bilder vorbereiten. Nicht animiert oder nicht lesbar → normales Standbild
      const edit = this.editor(luma, item);
      AnimImage.load(item.url, { maxPx: ANIM_LOW ? 256 : 384, maxPixels: ANIM_LOW ? 6e6 : 24e6, edit })
        .then((an) => { if (an) this.store(key, new AnimLogo(an)); else img.src = item.url; })
        .catch((e) => { console.warn('Animation nicht lesbar, zeige Standbild:', item.name, e); img.src = item.url; });
    } else img.src = item.url;
    return null;
  }

  // Fertiges Logo ablegen und die am längsten ungenutzten verwerfen (nie das gezeigte oder das nächste)
  store(key, A) {
    this.cache.delete(key);
    this.cache.set(key, A);
    const bytes = () => [...this.cache.values()].reduce((n, v) => n + (v.bytes || 0), 0);
    for (const old of [...this.cache.keys()]) {
      if (this.cache.size <= LOGO_CACHE && bytes() <= ANIM_BUDGET) break;
      if (old === key || old === this.shownKey || old === this.targetKey) continue;
      const v = this.cache.get(old);
      if (v.close) v.close();
      this.cache.delete(old);
    }
  }

  // Liefert (data, w, h) → Grenzen des sichtbaren Inhalts [x0, y0, x1, y1] oder null. Feste Reihenfolge:
  //   1. Chroma-Key / Luma-Key → Hintergrund transparent   2. Invertieren (nur RGB, Alpha bleibt)   3. Inhalt vermessen
  editor(lumaKey, item) {
    const invert = !!(item && item.invert);
    const K = item && item.key && item.key.on ? item.key : null;
    let kr = 0, kg = 0, kb = 0, kTh = 0, kSoft = 1;
    if (K) {
      const hex = parseInt(K.color.slice(1), 16);
      kr = (hex >> 16) & 255; kg = (hex >> 8) & 255; kb = hex & 255;
      kTh = Math.max(0, Math.min(1, K.tol)) * 0.75;          // Toleranz → Farbabstand (0…0,75)
      kSoft = Math.max(0.004, Math.max(0, Math.min(1, K.soft)) * 0.35);
    }
    const INV_DIST = 1 / 441.673;
    return (d, w0, h0) => {
      let x0 = w0, y0 = h0, x1 = -1, y1 = -1;
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        if (K && d[i + 3] > 0) {
          const dr = d[i] - kr, dg = d[i + 1] - kg, db = d[i + 2] - kb;
          const dist = Math.sqrt(dr * dr + dg * dg + db * db) * INV_DIST;
          const f = (dist - kTh) / kSoft;
          if (f < 1) d[i + 3] = f <= 0 ? 0 : Math.round(d[i + 3] * f * f * (3 - 2 * f));
        }
        if (lumaKey) {
          const m = Math.max(d[i], d[i + 1], d[i + 2]);
          d[i + 3] = Math.min(d[i + 3], m < 24 ? 0 : Math.min(255, (m - 24) * 1.6));
        }
        if (invert && d[i + 3] > 0) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }
        if (d[i + 3] > 10) {
          const x = p % w0, y = (p / w0) | 0;
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      return x1 < x0 ? null : [x0, y0, x1, y1];
    };
  }

  prepare(img, lumaKey, item) {
    const iw = img.naturalWidth || img.width || 512;
    const ih = img.naturalHeight || img.height || 512;
    const sc = Math.min(1, LOGO_MAX / Math.max(iw, ih));
    const w0 = Math.max(1, Math.round(iw * sc)), h0 = Math.max(1, Math.round(ih * sc));

    const raw = mkCanvas(w0, h0);
    const rctx = raw.getContext('2d', { willReadFrequently: true });
    rctx.drawImage(img, 0, 0, w0, h0);
    const id = rctx.getImageData(0, 0, w0, h0);
    const box = this.editor(lumaKey, item)(id.data, w0, h0);
    rctx.putImageData(id, 0, 0);
    // Normalisierung: transparente Ränder abschneiden → alle Logos haben dieselbe Bezugsgröße
    const [x0, y0, x1, y1] = box || [0, 0, w0 - 1, h0 - 1];
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const base = mkCanvas(w, h);
    base.getContext('2d').drawImage(raw, -x0, -y0);

    const white = mkCanvas(w, h);
    const wctx = white.getContext('2d');
    wctx.drawImage(base, 0, 0);
    wctx.globalCompositeOperation = 'source-in';
    wctx.fillStyle = '#fff';
    wctx.fillRect(0, 0, w, h);

    const pad = Math.round(Math.max(w, h) * 0.12);
    const glow = mkCanvas(w + pad * 2, h + pad * 2);
    const gctx = glow.getContext('2d');
    gctx.filter = `blur(${Math.max(2, pad / 3)}px)`;
    gctx.drawImage(white, pad, pad);
    gctx.drawImage(white, pad, pad);

    const shadow = mkCanvas(w + pad * 2, h + pad * 2);
    const sctx = shadow.getContext('2d');
    sctx.filter = `blur(${Math.max(2, pad / 2.5)}px)`;
    sctx.drawImage(white, pad, pad);
    sctx.drawImage(white, pad, pad);
    sctx.filter = 'none';
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = '#000';
    sctx.fillRect(0, 0, shadow.width, shadow.height);
    return { base, white, glow, shadow, pad, w, h };
  }

  fit(c, w, h) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }

  silhouette(A, color) {
    this.fit(this.sil, A.w, A.h);
    const c = this.silctx;
    c.globalCompositeOperation = 'copy';
    c.globalAlpha = 1;
    c.drawImage(A.white, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, A.w, A.h);
    return this.sil;
  }

  // ------------------------------------------------------------ FX-Director
  pickSet(L, minE, maxE, n) {
    const enabled = Object.keys(FX_ACCENT).filter((k) => this.isOn(L, k));
    let pool = enabled.filter((k) => FX_ACCENT[k] >= minE && FX_ACCENT[k] <= maxE);
    if (!pool.length) pool = enabled;
    n = Math.max(1, Math.min(n, pool.length));
    let best = null;
    for (let tries = 0; tries < 5; tries++) {
      const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, n);
      const key = [...shuffled].sort().join(',');
      best = shuffled;
      if (key !== this.lastSetKey || pool.length <= n) break;   // nicht zweimal dasselbe Set
    }
    this.lastSetKey = [...best].sort().join(',');
    this.target = new Set(best);
  }

  direct(L, a, dt) {
    const FA = L.fxAuto || {};
    const maxA = Math.max(1, FA.maxActive || 2);
    this.energy += (a.level - this.energy) * (1 - Math.exp(-dt / 4));
    const calm = a.calm || 0;

    if (calm > 0.6 && this.mode !== 'calm') {
      this.mode = 'calm';
      this.pickSet(L, 0, 1, Math.min(2, maxA));                 // Break: ruhige Effekte
    } else if (this.wasCalm && calm < 0.1) {
      this.mode = 'drop';
      this.phraseBeats = 0;
      this.pickSet(L, 2, 3, maxA + 1);                          // Drop: sofort volle Energie
    } else if (!this.mode) {
      this.mode = 'groove';
      this.pickSet(L, 0, 3, maxA);
    } else if (a.beat && this.mode !== 'calm') {
      this.phraseBeats++;
      if (this.phraseBeats >= Math.max(4, FA.phrase || 16)) {   // Phrasenwechsel immer auf einer Kick
        this.phraseBeats = 0;
        this.mode = 'groove';
        const hot = this.energy > 0.45;
        this.pickSet(L, hot ? 1 : 0, 3, 1 + Math.floor(Math.random() * maxA));
      }
    }
    // Drop nur nach einem echten Break (≥ 2 s ruhig), sonst flattert das Set bei vereinzelten Kicks
    this.calmT = calm > 0.5 ? (this.calmT || 0) + dt : 0;
    if (this.calmT >= 2) this.wasCalm = true; else if (calm < 0.1) this.wasCalm = false;

    // Gewichte weich nachführen (Ein-/Ausblenden der Effekte)
    const k = 1 - Math.exp(-dt / 0.18);
    for (const key of Object.keys(this.w)) {
      const tgt = this.target.has(key) ? 1 : 0;
      this.w[key] += (tgt - this.w[key]) * k;
    }
  }

  onLogoIn(item) {
    const intro = item && item.fx ? item.fx.intro : 'none';
    if (!intro || intro === 'none') { this.introT = 0; return; }
    this.introFx = intro;
    this.introT = 0.9;
    if (intro === 'flash') this.flash = 1;
    else if (intro === 'rgb') { this.rgbEnv = 1; this.rgbJit = rand(-1, 1); }
    else if (intro === 'bounce') this.springV += 9;
    else if (intro === 'flip') { this.flipT = 0; this.flipType = Math.floor(Math.random() * 2); }
    else if (intro === 'strobe') this.strobeT = 0.35;
    else if (intro === 'pixel') this.pixelEnv = 1;
  }

  // gerade laufende Akzent-Effekte (für die Live-Anzeige im Control-Fenster)
  activeFx(L) {
    const auto = L.fxAuto && L.fxAuto.enabled;
    return Object.keys(FX_ACCENT).filter((k) => this.isOn(L, k) && (!auto || this.w[k] > 0.5));
  }

  // ------------------------------------------------------------ Update pro Frame
  update(L, a, t, dt, now, snareWeight) {
    // Ziel-Logo / weiche Logo-Wechsel
    const item = L.items[L.selected];
    this.targetKey = LogoLayer.key(item, L.lumaKey);
    const targetAssets = this.ensure(item, L.lumaKey);
    const tState = this.cache.get(this.targetKey);
    const targetReady = !item || targetAssets || tState === 'error';
    const ft = Math.max(0.01, L.fadeTime || 0.3);
    if (this.targetKey !== this.shownKey) {
      if (this.phase === 'show' || this.phase === 'in') this.phase = this.shownKey ? 'out' : 'hold';
      if (this.phase === 'out') {
        this.fade -= dt / ft;
        if (this.fade <= 0) { this.fade = 0; this.phase = 'hold'; this.holdT = 0; }
      }
      if (this.phase === 'hold') {
        this.holdT += dt;
        if ((this.holdT >= (L.hold || 0) || !this.shownKey) && targetReady) {
          this.shownKey = this.targetKey;
          this.phase = 'in';
          this.fade = 0;
          this.hist.length = 0;
          this.onLogoIn(item);
        }
      }
    } else if (this.phase !== 'show') {
      this.phase = 'in';
      this.fade += dt / ft;
      if (this.fade >= 1) { this.fade = 1; this.phase = 'show'; }
    }
    if (tState !== 'error' && item) this.error = '';

    // Effekt-Einstellungen des gerade gezeigten Logos
    const shown = L.items.find((it) => LogoLayer.key(it, L.lumaKey) === this.shownKey) || null;
    const fxKey = shown && shown.fx ? JSON.stringify(shown.fx) : '';
    if (fxKey !== this.fxKey) { this.fxKey = fxKey; this.mode = ''; }  // neues Logo mit eigenen Effekten → Set neu wählen
    this.itemFx = shown && shown.fx ? shown.fx : null;
    const boost = this.itemFx ? this.itemFx.boost || 1 : 1;

    // FX-Director → effektive Stärken
    const auto = L.fxAuto && L.fxAuto.enabled;
    if (auto) this.direct(L, a, dt);
    for (const k of FX_ALL) {
      const fx = L[k];
      const isAcc = k in FX_ACCENT;
      const base = this.isOn(L, k) ? Math.min(1.5, (fx ? fx.amount : 0.6) * (isAcc ? boost : 1)) : 0;
      this.E[k] = auto && isAcc ? base * this.w[k] : base;
    }
    const E = this.E;
    // Auftritts-Effekt des Logos (z. B. erscheint immer mit RGB-Glitch)
    if (this.introT > 0) {
      this.introT -= dt;
      const f = this.introFx;
      if (f && f in E) E[f] = Math.max(E[f], Math.min(1, this.introT * 1.5 + 0.3));
      if (f === 'rgb' && this.introT > 0.4) { this.rgbEnv = 1; this.rgbJit = rand(-1, 1); }
      if (f === 'pixel' && this.introT > 0.3) this.pixelEnv = 1;
    }
    // RGB-Glitch-Burst (Live-Pad): erzwingt vollen Glitch, solange gehalten
    if (this.forceRgb) { E.rgb = 1; this.rgbEnv = 1; this.rgbJit = rand(-1, 1); }

    // Hüllkurven
    const sw = snareWeight || 0;
    if (a.beat) {
      this.flash = 1; this.wobbleSign = -this.wobbleSign; this.strobeT = 0.07; this.shakeEnv = 1;
      if (a.bass > 0.55) this.splitEnv = 1;
      this.pixelEnv = Math.max(this.pixelEnv, 0.6);
    } else if (a.snare && sw > 0.5) {
      this.flash = Math.max(this.flash, sw); this.strobeT = Math.max(this.strobeT, 0.05 * sw);
    } else this.flash *= Math.exp(-dt / 0.13);
    this.strobeT -= dt;
    if (a.snare) {
      this.rgbEnv = 1; this.rgbJit = rand(-1, 1); this.pixelEnv = 1;
      this.sliceEnv = 1; this.sliceSeed = Array.from({ length: 9 }, () => rand(-1, 1));
    } else if (a.beat) { this.rgbEnv = Math.max(this.rgbEnv, 0.7); this.rgbJit = rand(-1, 1); }
    else if (!this.forceRgb) this.rgbEnv *= Math.exp(-dt / 0.1);
    this.shakeEnv *= Math.exp(-dt / 0.1);
    this.pixelEnv *= Math.exp(-dt / 0.22);
    this.sliceEnv *= Math.exp(-dt / 0.14);
    this.splitEnv *= Math.exp(-dt / 0.3);

    // Elastic-Bounce: gedämpfte Feder, Impuls auf jede Kick (+ Snare je nach Genre)
    if (E.bounce > 0) {
      const imp = a.beat ? (0.5 + a.bass) : (a.snare ? sw * 0.6 : 0);
      if (imp) this.springV += E.bounce * 7 * imp;
      const stiff = 120 + ((L.bounceSpeed != null ? L.bounceSpeed : 0.5)) * 420;
      const damp = 2 * Math.sqrt(stiff) * 0.22;   // unterdämpft → Nachfedern
      let rest = Math.min(dt, 0.1);
      while (rest > 0) {
        const h = Math.min(rest, 1 / 240);
        this.springV += (-stiff * this.spring - damp * this.springV) * h;
        this.spring += this.springV * h;
        rest -= h;
      }
      this.spring = Math.max(-0.35, Math.min(0.9, this.spring));
    } else {
      this.spring *= Math.exp(-dt / 0.1);
      this.springV = 0;
    }

    // 3D-Flip bei starken Beats
    if (E.flip > 0.05 && this.flipT < 0 && a.beat && a.bass > 0.9 - E.flip * 0.5 && now - this.lastFlip > (3.2 - E.flip * 2.4) * 1000) {
      this.flipT = 0;
      this.flipType = Math.floor(Math.random() * 3);
      this.lastFlip = now;
    }
    if (this.flipT >= 0) { this.flipT += dt / 0.5; if (this.flipT >= 1) this.flipT = -1; }
  }

  // ------------------------------------------------------------ Zeichnen
  draw(ctx, W, H, a, t, L, colors, flashColor, overrideItem, calm, exclusive, bright = 1) {
    let A = null, alpha, item = null;
    if (overrideItem) {
      A = this.ensure(overrideItem, L.lumaKey);
      alpha = 1;
      item = overrideItem;
    }
    if (!A) {
      const c = this.cache.get(this.shownKey);
      A = c && typeof c === 'object' ? c : null;
      alpha = L.opacity * this.fade;
      item = L.items.find((it) => LogoLayer.key(it, L.lumaKey) === this.shownKey) || null;
    }
    if (!A || alpha <= 0.002 || bright <= 0.002) return;
    if (A.step) A.step(t * 1000);
    const E = this.E;
    const { w: bw, h: bh, pad } = A;

    // Transformation – einheitliche Bezugsbox (Höhe = size, Breite max. 2,4 × Höhe) × Einzelgröße
    const box = H * L.size * (item && Number.isFinite(item.scale) ? item.scale : 1);
    let s = Math.min(box / bh, (box * 2.4) / bw, (W * 0.98) / bw);
    if (E.pump > 0) s *= 1 + E.pump * (0.28 * a.bass + 0.06 * a.beatEnv);
    s *= 1 + this.spring * 0.45;
    if (calm > 0.01) s *= 1 + calm * 0.035 * Math.sin(t * 1.4); // sanftes Atmen im Break
    let rot = 0, ox = 0, oy = 0, sx = 1, sy = 1;
    if (E.wobble > 0) {
      const am = E.wobble;
      rot = am * (0.05 * Math.sin(t * 1.7) + 0.09 * a.beatEnv * this.wobbleSign);
      ox = am * W * 0.006 * Math.sin(t * 2.3);
      oy = am * H * 0.008 * Math.sin(t * 1.9) - am * H * 0.012 * a.snareEnv;
    }
    if (E.shake > 0 && this.shakeEnv > 0.02) {
      const m = E.shake * this.shakeEnv;
      ox += rand(-1, 1) * W * 0.018 * m;
      oy += rand(-1, 1) * H * 0.025 * m;
      rot += rand(-1, 1) * 0.03 * m;
    }
    if (this.flipT >= 0) {
      const e = this.flipT < 0.5 ? 2 * this.flipT * this.flipT : 1 - Math.pow(-2 * this.flipT + 2, 2) / 2;
      if (this.flipType === 0) sx = Math.cos(e * Math.PI * 2);
      else if (this.flipType === 1) sy = Math.cos(e * Math.PI * 2);
      else rot += e * Math.PI * 2 * (E.flip > 0.5 ? 1 : 0.25) * this.wobbleSign;
    }
    const cx = W / 2 + L.x * W / 2 + ox;
    const cy = H / 2 - L.y * H / 2 + oy;

    this.hist.unshift([cx, cy, s, rot, sx, sy]);
    if (this.hist.length > 24) this.hist.length = 24;

    const apply = (T) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.translate(T[0], T[1]);
      if (T[3]) ctx.rotate(T[3]);
      ctx.scale(T[2] * T[4], T[2] * T[5]);
    };
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if (bright < 0.999) ctx.filter = `brightness(${Math.max(0, bright).toFixed(3)})`;
    const cur = this.hist[0];
    apply(cur);

    // Freistellung
    if (E.cutout > 0) {
      ctx.globalAlpha = alpha * E.cutout;
      const k = 1.08;
      ctx.drawImage(A.shadow, (-bw / 2 - pad) * k, (-bh / 2 - pad) * k, (bw + pad * 2) * k, (bh + pad * 2) * k);
    }

    // Echo / Ghost-Trails (in Palettenfarbe)
    if (E.echo > 0.02 && this.hist.length > 4) {
      const ghost = this.silhouette(A, colors[1 % colors.length]);
      const n = 2 + Math.round(E.echo * 3);
      for (let g = n; g >= 1; g--) {
        const T = this.hist[Math.min(this.hist.length - 1, g * 4)];
        const moved = Math.abs(T[2] - cur[2]) / cur[2] + Math.abs(T[3] - cur[3]) + Math.abs(T[4] - cur[4]) + Math.abs(T[5] - cur[5])
          + (Math.abs(T[0] - cur[0]) + Math.abs(T[1] - cur[1])) / W;
        if (moved < 0.01) continue;
        apply(T);
        ctx.globalAlpha = alpha * E.echo * 0.45 * (1 - g / (n + 1)) * Math.min(1, moved * 8);
        ctx.drawImage(ghost, -bw / 2, -bh / 2);
      }
      apply(cur);
    }

    // Neon-Outline: farbiger Glow-Kranz, pulsiert mit dem Bass
    if (E.outline > 0.02) {
      this.fit(this.glowT, A.glow.width, A.glow.height);
      const gc = this.glowTctx;
      gc.globalCompositeOperation = 'copy';
      gc.globalAlpha = 1;
      gc.drawImage(A.glow, 0, 0);
      gc.globalCompositeOperation = 'source-in';
      gc.fillStyle = colors[0];
      gc.fillRect(0, 0, A.glow.width, A.glow.height);
      ctx.globalCompositeOperation = exclusive ? 'source-over' : 'lighter';
      ctx.globalAlpha = Math.min(1, alpha * E.outline * (0.35 + 0.65 * a.bass));
      const k = 1.06 + 0.08 * a.bass;
      ctx.drawImage(this.glowT, (-bw / 2 - pad) * k, (-bh / 2 - pad) * k, (bw + pad * 2) * k, (bh + pad * 2) * k);
      ctx.globalCompositeOperation = 'source-over';
    }

    // Twin-Split: zwei Kopien fliegen bei starken Kicks seitlich heraus
    if (E.split > 0.02 && this.splitEnv > 0.03) {
      const off = bw * 0.6 * (1 - this.splitEnv) + bw * 0.08;
      ctx.globalAlpha = alpha * E.split * this.splitEnv * 0.7;
      const ghost = this.silhouette(A, colors[0]);
      for (const dir of [-1, 1]) ctx.drawImage(ghost, -bw / 2 * 0.85 + dir * off, -bh / 2 * 0.85, bw * 0.85, bh * 0.85);
    }

    // Logo-Bild zusammensetzen (Tint / Scanlines / Pixel-Mosaik)
    let src = A.base;
    if (E.tint > 0 || E.scan > 0.02) {
      this.fit(this.work, bw, bh);
      const c = this.wctx;
      c.globalCompositeOperation = 'copy';
      c.globalAlpha = 1;
      c.drawImage(A.base, 0, 0);
      if (E.tint > 0) {
        c.globalCompositeOperation = 'source-atop';
        c.globalAlpha = E.tint;
        c.fillStyle = colors[0];
        c.fillRect(0, 0, bw, bh);
      }
      if (E.scan > 0.02) {
        const sp = Math.max(2, 3 / Math.max(0.05, s));
        const lh = sp * (0.35 + 0.4 * E.scan);
        c.globalCompositeOperation = 'destination-out';
        c.globalAlpha = Math.min(1, 0.4 + E.scan * 0.6);
        c.fillStyle = '#000';
        const off = (t * sp * 2) % sp;
        for (let y = off - sp; y < bh; y += sp) c.fillRect(0, y, bw, lh);
      }
      src = this.work;
    }
    const block = Math.round(1 + E.pixel * this.pixelEnv * 28);
    if (E.pixel > 0.02 && block >= 3) {
      const pw = Math.max(1, Math.round(bw / block)), ph = Math.max(1, Math.round(bh / block));
      this.fit(this.pix, pw, ph);
      this.fit(this.pixOut, bw, bh);
      this.pixctx.globalCompositeOperation = 'copy';
      this.pixctx.imageSmoothingEnabled = true;
      this.pixctx.drawImage(src, 0, 0, pw, ph);
      this.pixOutctx.globalCompositeOperation = 'copy';
      this.pixOutctx.imageSmoothingEnabled = false;
      this.pixOutctx.drawImage(this.pix, 0, 0, bw, bh);
      src = this.pixOut;
    }

    // Hauptzeichnung: RGB-Split / Slice-Glitch / normal
    const rgbA = E.rgb * this.rgbEnv;
    const sliceA = E.slice * this.sliceEnv;
    if (rgbA > 0.03 && exclusive) {
      const dx = bw * 0.07 * rgbA, jy = bh * 0.04 * rgbA * this.rgbJit;
      ctx.globalAlpha = alpha;
      ctx.drawImage(this.silhouette(A, colors[0]), -bw / 2 - dx, -bh / 2 + jy);
      ctx.drawImage(this.silhouette(A, colors[1 % colors.length]), -bw / 2 + dx, -bh / 2 - jy);
      ctx.drawImage(src, -bw / 2, -bh / 2);
    } else if (rgbA > 0.03) {
      const dx = bw * 0.07 * rgbA, jy = bh * 0.04 * rgbA * this.rgbJit;
      ['#ff0000', '#00ff00', '#0000ff'].forEach((col, i) => {
        const cc = this.ch[i];
        this.fit(cc, bw, bh);
        const c = cc.getContext('2d');
        c.globalCompositeOperation = 'copy';
        c.globalAlpha = 1;
        c.drawImage(src, 0, 0);
        c.globalCompositeOperation = 'multiply';
        c.fillStyle = col;
        c.fillRect(0, 0, bw, bh);
        c.globalCompositeOperation = 'destination-in';
        c.drawImage(src, 0, 0);
      });
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.ch[1], -bw / 2, -bh / 2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.ch[0], -bw / 2 - dx, -bh / 2 + jy);
      ctx.drawImage(this.ch[2], -bw / 2 + dx, -bh / 2 - jy);
      ctx.globalCompositeOperation = 'source-over';
    } else if (sliceA > 0.03 && this.sliceSeed.length) {
      // horizontale Streifen seitlich versetzt
      const n = this.sliceSeed.length, sh = bh / n;
      ctx.globalAlpha = alpha;
      for (let i = 0; i < n; i++) {
        const dx = this.sliceSeed[i] * bw * 0.16 * sliceA;
        ctx.drawImage(src, 0, i * sh, bw, sh, -bw / 2 + dx, -bh / 2 + i * sh, bw, sh);
      }
    } else {
      ctx.globalAlpha = alpha;
      ctx.drawImage(src, -bw / 2, -bh / 2);
    }

    // Beat-Glow: weiches Glühen + Aufhellen
    if (E.flash > 0.02 && this.flash > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      const f = this.flash * E.flash * alpha * (1 - calm * 0.6);
      ctx.globalAlpha = Math.min(1, f);
      ctx.drawImage(A.glow, -bw / 2 - pad, -bh / 2 - pad, bw + pad * 2, bh + pad * 2);
      ctx.globalAlpha = Math.min(1, f * 0.7);
      ctx.drawImage(A.white, -bw / 2, -bh / 2);
      ctx.globalCompositeOperation = 'source-over';
    }
    // Beat-Strobe: kurzes hartes Aufblitzen
    if (E.strobe > 0.05 && this.strobeT > 0) {
      ctx.globalAlpha = Math.min(1, E.strobe * alpha);
      ctx.drawImage(this.silhouette(A, flashColor), -bw / 2, -bh / 2);
    }
    ctx.restore();
  }
}

window.LogoLayer = LogoLayer;
window.FX_ACCENT = FX_ACCENT;
