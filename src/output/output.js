// Output-Fenster: Render-Loop, Übergänge, Compositing, Auto-Switch, Momentary-FX, Status an Control.

(async function () {
  const { PALETTES, GENRES, CEILING } = window.META;
  const S = await window.bridge.getSettings();

  const canvas = document.getElementById('out');
  const ctx = canvas.getContext('2d', { alpha: false });
  const glowC = document.createElement('canvas');
  const gctx = glowC.getContext('2d', { alpha: false });

  const audio = new AudioEngine();
  const logo = new LogoLayer();

  let W = 0, H = 0;
  let cur = null;        // aktive Ebene { idx, state, canvas, ctx }
  let prev = null;       // ausblendende Ebene (Crossfade)
  let trans = null;      // { mode:'cross'|'black', t, T, phase?, target?, hold? }
  const R = { audio, pal: (i) => colors[((i % colors.length) + colors.length) % colors.length] };   // Kontext für die Presets
  let autoT = 0, autoBeats = 0;
  let logoAutoT = 0, logoAutoBeats = 0;
  let blackoutEnv = S.master.blackout ? 1 : 0;
  let fps = 0, fpsFrames = 0, fpsT = performance.now();
  let lastStatus = 0;
  let colors = ['#ffffff'];
  const moms = new Map(); // Momentary-Aktionen: id → { type, arg }
  let strobeStart = 0, strobeN = 0, lastStrobeCycle = -1;
  let dropArmed = false;
  let calmTime = 0;
  let beatFlashEnv = 0, beatFlashHeld = false;
  let lastSwitchAt = performance.now();   // Zeitpunkt des letzten Preset-Wechsels (manuell oder automatisch)
  let lastCountedBeat = 0;
  let autoState = { holdLeft: 0, paused: false };
  let filt = 1;                           // Effekt-Filter, geglättet (MIDI-Fader haben nur 128 Stufen)
  let calmLayer = null, calmMix = 0;      // Decke: Ebene für ruhige Passagen
  let bright = null;                      // Master-Helligkeit, geglättet → MIDI-Fader dimmen ohne sichtbare Stufen
  let duck = 0;                           // Decke: Hintergrund tritt zurück, solange Balken-Schüsse laufen
  let cutAt = -1e9, cutHeld = false;      // Beat-Cut: Zeitpunkt der letzten Kick, solange der Effekt läuft
  const wash = { a: 0, rgb: [255, 255, 255] };   // Putzlicht / Dauerfarbe: Deckkraft 0…1 und aktuelle Farbe
  const CD = window.Countdown || null;            // Countdown-Ebene (countdown.js)
  let cdLogo = 0;                                 // Countdown blendet das Logo aus (0…1)
  let netAudio = null, netBeatN = null, netSnareN = null, netKick = false, netSnare = false;   // Audio vom LAN-Master
  let lastAudioSent = 0, lastPix = 0;

  // ------------------------------------------------------------ Helpers
  function setPath(o, p, v) {
    const ks = p.split('.');
    let x = o;
    for (let i = 0; i < ks.length - 1; i++) x = x[ks[i]] = x[ks[i]] || {};
    x[ks[ks.length - 1]] = v;
  }
  // LED-Wand oder LED-Decke: eigene Preset-Liste, eigene Maße (Decke: 1 Pixel = 1 LED)
  const Ceil = window.Ceiling;      // fehlt auf Android
  const Clips = window.Clips;       // fehlt auf Android
  const Room = window.Handoff;      // Raum-Übergabe, fehlt auf Android
  const clearFlashes = () => { moms.clear(); if (Ceil) Ceil.clear(); if (Clips) Clips.clear(); if (Room) Room.clear(); };
  // Ebene von LAN-Master und GrandMA: liegt über den Einstellungen, wird nie gespeichert (App < Master < GrandMA)
  let N = { sync: null, dmx: null };
  let netBeatAt = -1e9;
  const report = (d) => { if (window.bridge.onNet) window.bridge.status(d); };   // Ereignisse für die anderen Rechner
  const isBlack = () => !!(S.master.blackout || (N.sync && N.sync.black) || (N.dmx && N.dmx.black));
  const netMoms = () => [...(N.sync ? N.sync.moms : []), ...(N.dmx && N.dmx.fx && N.dmx.fx !== 'shot' ? [N.dmx.fx] : [])];
  // Genre vom Master, solange es vom eigenen abweicht (sonst gelten die selbst nachgeregelten Werte)
  const netGenre = () => (N.sync && N.sync.genre && N.sync.genre !== S.audio.genre ? GENRES.find((g) => g.id === N.sync.genre) : null);
  const follows = () => !!(N.sync && N.sync.auto);        // Preset-Wechsel kommen vom Master
  const autoOn = () => !follows() && (N.dmx && N.dmx.auto !== null ? N.dmx.auto : S.auto.enabled);
  let ceil = null;                  // Maße der Decke oder null = LED-Wand
  const readSurface = () => { ceil = Ceil && S.surface === 'ceiling' ? CEILING.size(S.ceiling) : null; };
  readSurface();
  const presets = () => (ceil ? CEILING.PRESETS : window.META.PRESETS);
  const presetIdx = () => (ceil ? Math.max(0, CEILING.PRESETS.findIndex((p) => p.id === S.ceiling.preset)) : S.visual.preset);
  const inAuto = (i) => (ceil ? (S.ceiling.auto || {})[CEILING.PRESETS[i].id] !== false : S.visual.favorites[i] === true);
  const syncPreset = (i) => (ceil ? setAndSync('ceiling.preset', CEILING.PRESETS[i].id) : setAndSync('visual.preset', i));
  const isVideo = (L) => !!L && L.def.id === 'video';
  // Streifenraum (u entlang, v quer) → Canvas
  function stripSpace(c) {
    const f = S.ceiling.flip;
    if (ceil.vert) c.setTransform(0, f ? -1 : 1, 1, 0, 0, f ? ceil.L : 0);
    else c.setTransform(f ? -1 : 1, 0, 0, 1, f ? ceil.L : 0, 0);
  }
  const genre = () => netGenre() || GENRES.find((g) => g.id === S.audio.genre) || GENRES[0];

  function makeLayer(idx) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d', { alpha: false });
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H);
    const def = presets()[idx], impl = (ceil ? Ceil.impl : PRESET_IMPL)[def.id];
    return { idx, def, impl, state: impl.create(), canvas: c, ctx: x };
  }

  function resize() {
    const sc = Math.min(1, Math.max(0.05, S.output.renderScale));
    const dpr = window.devicePixelRatio || 1;
    W = Math.max(16, Math.round(window.innerWidth * dpr * sc));
    H = Math.max(9, Math.round(window.innerHeight * dpr * sc));
    if (ceil) { W = ceil.vert ? ceil.N : ceil.L; H = ceil.vert ? ceil.L : ceil.N; }
    canvas.width = W;
    canvas.height = H;
    // Decke: nur entlang der Streifen verkleinern, sonst strahlt der Glow auf Nachbarstreifen
    glowC.width = ceil && ceil.vert ? W : Math.max(4, W >> 2);
    glowC.height = ceil && !ceil.vert ? H : Math.max(4, H >> 2);
    gctx.imageSmoothingQuality = 'low';   // 'medium' würde auch quer verkleinern
    canvas.style.imageRendering = ceil || S.output.pixelated ? 'pixelated' : 'auto';
    for (const L of [cur, prev]) {
      if (!L) continue;
      L.canvas.width = W; L.canvas.height = H;
      L.ctx.fillStyle = '#000';
      L.ctx.fillRect(0, 0, W, H);
    }
  }

  // Wand ↔ Decke oder andere Streifenmaße
  function applySurface() {
    readSurface();
    if (Ceil) Ceil.clear();
    if (Clips) Clips.clear();
    if (Room) Room.clear();
    prev = null; trans = null; calmLayer = null;
    resize();
    cur = makeLayer(presetIdx());
    autoT = 0; autoBeats = 0;
    lastSwitchAt = performance.now();
  }

  // ------------------------------------------------------------ Preset-Wechsel / Übergänge
  function selectPreset(i) {
    i = Math.max(0, Math.min(presets().length - 1, i | 0));
    autoT = 0; autoBeats = 0;
    lastSwitchAt = performance.now();
    const V = S.visual;
    const T = Math.max(0.05, V.transitionTime || 0.6);
    if (V.transition === 'crossfade') {
      if (cur && cur.idx === i && !trans) return;
      prev = cur;
      cur = makeLayer(i);
      trans = { mode: 'cross', t: 0, T };
    } else if (V.transition === 'fadeblack') {
      if (trans && trans.mode === 'black' && trans.phase !== 'in') { trans.target = i; return; }
      prev = null;
      trans = { mode: 'black', phase: 'out', t: 0, T, hold: Math.max(0, V.transitionHold || 0), target: i, startFade: trans ? currentFade() : 1 };
    } else {
      prev = null; trans = null;
      cur = makeLayer(i);
    }
  }

  function currentFade() {
    if (!trans || trans.mode !== 'black') return 1;
    if (trans.phase === 'out') return Math.max(0, trans.startFade - trans.t / (trans.T / 2));
    if (trans.phase === 'hold') return 0;
    return Math.min(1, trans.t / (trans.T / 2));
  }

  function setAndSync(path, value) {
    setPath(S, path, value);
    window.bridge.set(path, value);
  }

  // automatischer Wechsel: als Impuls auch an die anderen Rechner
  function autoSwitch() {
    nextAuto();
    report({ kind: 'switch' });
  }
  function nextAuto() {
    // NUR aktivierte Presets (★). Keins aktiviert → kein automatischer Wechsel.
    const pool = presets().map((_, i) => i).filter(inAuto);
    if (!pool.length) return;
    const now = trans && trans.target !== undefined ? trans.target : cur.idx;
    let next;
    if (pool.length === 1) next = pool[0];
    else if (S.auto.random) {
      const others = pool.filter((i) => i !== now);
      next = others[Math.floor(Math.random() * others.length)];
    } else {
      next = pool.find((i) => i > now);
      if (next === undefined) next = pool[0];
    }
    syncPreset(next);
    selectPreset(next);
    if (S.auto.switchPalette && S.palette !== 'cycle') {
      const others = autoPalettes().filter((p) => p.id !== S.palette);
      if (others.length) setAndSync('palette', others[Math.floor(Math.random() * others.length)].id);
    }
  }

  function stepPreset(dir) {
    // blättert durch die aktivierten Presets (keins aktiviert → durch alle)
    const n = presets().length;
    const any = presets().some((_, i) => inAuto(i));
    const base = trans && trans.target !== undefined ? trans.target : cur.idx;
    let next = base;
    for (let k = 0; k < n; k++) {
      next = (next + dir + n) % n;
      if (inAuto(next) || !any) break;
    }
    syncPreset(next);
    selectPreset(next);
  }

  // Rotation NUR: Basis-Logos + ausdrücklich zugeschaltete DJ-Logos. Gruppen-Filter gilt für beide.
  function inRotation(it) {
    if (!it) return false;
    const g = S.logo.activeGroup || 'all';
    const on = it.role === 'base' || (it.role === 'dj' && it.active === true);
    return on && (g === 'all' || it.group === g);
  }
  function nextLogo() {
    const items = S.logo.items;
    if (!items.length) return;
    const pool = items.map((_, i) => i).filter((i) => inRotation(items[i]));
    if (!pool.length) {
      // nichts in der Rotation → ein nicht freigegebenes Logo nicht stehen lassen
      if (S.logo.selected >= 0 && !inRotation(items[S.logo.selected])) setAndSync('logo.selected', -1);
      return;
    }
    let next = pool.find((i) => i > S.logo.selected);
    if (next === undefined) next = pool[0];
    if (next !== S.logo.selected) setAndSync('logo.selected', next);
  }

  // ------------------------------------------------------------ Farben
  // Nur die gewählten Farben verwenden (keine additiven Mischfarben): eigene Farben + Einzelfarb-Paletten
  const SOLO = new Set(['custom', 'red', 'green', 'blue', 'mono']);
  let excl = 0, appColors = colors, appExcl = 0;      // 0 = Palette, 1 = Einzelfarbe, 2 = eigene Farben
  const isExclusive = () => excl > 0;

  // Paletten, die für automatische Farbwechsel freigegeben sind
  function autoPalettes() {
    const A = S.paletteAuto || {};
    return PALETTES.filter((p) => p.id !== 'cycle' && A[p.id] === true);
  }
  const customColors = () => {
    const on = (S.customColors.list || []).filter((c) => c.on).map((c) => c.hex);
    return on.length ? on : ['#ffffff'];
  };
  let cycleIdx = 0, cycleBeats = 0;
  function updateColors(t, a) {
    pickColors(t, a);
    appColors = colors;
    const id = window.META.paletteId(S.palette);
    appExcl = excl = id === 'custom' ? 2 : SOLO.has(id) ? 1 : 0;
    if (N.sync && N.sync.colors) { colors = N.sync.colors; excl = N.sync.exclusive; }
    if (N.dmx && N.dmx.color) { colors = [N.dmx.color]; excl = 2; }
  }
  function pickColors(t, a) {
    if (S.palette === 'custom') { colors = customColors(); return; }
    const p = PALETTES.find((x) => x.id === window.META.paletteId(S.palette)) || PALETTES[0];
    if (p.colors) { colors = p.colors; return; }
    // Auto-Color-Cycle: wechselt im Takt durch die freigegebenen Paletten (keine freigegeben → Farbrad)
    const pool = autoPalettes();
    if (pool.length) {
      if (a.beat && ++cycleBeats >= Math.max(1, S.colorCycleBeats || 16)) { cycleBeats = 0; cycleIdx++; }
      const q = pool[cycleIdx % pool.length];
      colors = q.id === 'custom' ? customColors() : q.colors;
      return;
    }
    // Farbrad nur als Komplementär-Paar (Rot ↔ Cyan, Blau ↔ Orange …): so treffen Rot und Grün nie aufeinander
    const h = (t * 18 + a.beatCount * 9) % 360;
    colors = [`hsl(${h},100%,50%)`, `hsl(${(h + 180) % 360},100%,50%)`];
  }

  async function sendDevices() {
    let list = [];
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      list = devs.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications')
        .map((d) => ({ id: d.deviceId, label: d.label || 'Audio-Eingang' }));
    } catch (_) { /* ignore */ }
    window.bridge.status({ kind: 'devices', list });
  }

  // ------------------------------------------------------------ IPC
  window.bridge.onSettings((p, v) => {
    setPath(S, p, v);
    if (p === 'audio.deviceId') audio.start(v).then(sendDevices);
    else if (p.startsWith('output.renderScale') || p.startsWith('output.pixelated')) resize();
    else if (p === 'visual.preset') { if (!ceil) selectPreset(v); }
    else if (p === 'ceiling.preset') { if (ceil) selectPreset(presetIdx()); }
    else if (p === 'surface' || /^ceiling\.(strips|px|orient)$/.test(p)) applySurface();
    else if (p === 'master.blackout' && v) clearFlashes();   // Blackout = Not-Aus für alle Flashes
    else if (p.startsWith('videos')) VideoBank.sync();
    else if (p.startsWith('clips')) { if (Clips) Clips.sync(S.clips.items); }
    else if (p === 'auto.enabled' || p === 'auto.mode') { autoT = 0; autoBeats = 0; }
    else if (p.startsWith('logo.auto') || p === 'logo.selected') { logoAutoT = 0; logoAutoBeats = 0; }
    // Logo aus der Rotation genommen, während es läuft → bei aktivem Auto-Wechsel sofort weiter
    if ((p === 'logo.items' || p === 'logo.activeGroup') && S.logo.auto.enabled && S.logo.selected >= 0 && !inRotation(S.logo.items[S.logo.selected])) nextLogo();
  });

  if (window.bridge.onNet) window.bridge.onNet((d) => {
    const wasBlack = isBlack(), isStrobe = (ty) => ty.startsWith('strobe'), strobed = netMoms().some(isStrobe);
    N = d;
    if (!wasBlack && isBlack()) clearFlashes();
    if (!strobed && netMoms().some(isStrobe)) { strobeStart = performance.now(); lastStrobeCycle = -1; }
  });

  // Decken-Flash: jeder Aufruf ist eine eigene Instanz, laufende werden nie ersetzt
  function fireShot(i) {
    if (!ceil || isBlack()) return;
    const c = S.ceiling.shots[i];
    const col = Ceil.spawn(c && N.dmx && N.dmx.color ? { ...c, color: 'current' } : c, R.pal);
    // Balken in Richtung Wand: dort beim Eintreffen einen Einschlag auslösen
    if (col && c.type === 'beam' && c.dir === (S.room.edge === 'back' ? 'fwd' : 'rev') && S.room.shots && S.sync.role !== 'off') {
      report({ kind: 'room', type: 'hit', color: toHex(col), in: CEILING.beamTime(c.speed) * 1000 / Math.max(0.05, S.ceiling.beamSpeed) });
    }
  }
  const toHex = (c) => '#' + Ceil.kit.rgb(c).map((v) => v.toString(16).padStart(2, '0')).join('');

  window.bridge.onCmd((name, arg) => {
    if (name === 'anchor') document.body.classList.toggle('anchored', !!arg);   // verankert: keine Maus, kein Zieh-Bereich
    else if (name === 'tap') audio.tap();
    else if (name === 'next') stepPreset(1);
    else if (name === 'prev') stepPreset(-1);
    else if (name === 'reloadAudio') audio.start(S.audio.deviceId).then(sendDevices);
    else if (name === 'devices') sendDevices();
    else if (name === 'autoNow') nextAuto();
    else if (name === 'logoNext') nextLogo();
    else if (name === 'mom' && arg) {
      if (arg.on) {
        const isStrobe = (ty) => ty === 'strobe' || ty === 'strobeWhite' || ty === 'strobeColor';
        if (isStrobe(arg.type) && ![...moms.values()].some((m) => isStrobe(m.type))) {
          strobeStart = performance.now(); lastStrobeCycle = -1;
        }
        moms.delete(arg.id);
        const t = performance.now();
        moms.set(arg.id, { type: arg.type, arg: arg.arg, since: t, seen: t });
      } else {
        moms.delete(arg.id);
      }
    } else if (name === 'momAlive' && Array.isArray(arg)) {
      // Herzschlag vom Control-Fenster: alles, was dort nicht mehr gehalten wird, sofort aus
      const t = performance.now(), alive = new Set(arg);
      for (const [id, m] of moms) { if (alive.has(id)) m.seen = t; else moms.delete(id); }
    } else if (name === 'shot') {
      fireShot(arg | 0);
    } else if (name === 'clip') {
      if (Clips && !ceil && !isBlack()) Clips.fire(arg);      // One-Shot
    } else if (name === 'room') {
      if (Room && !isBlack()) Room.fire(arg, performance.now() - (arg.late || 0));
    } else if (name === 'netSwitch') {
      if (!trans && !(N.dmx && N.dmx.auto === false)) nextAuto();
    } else if (name === 'netBeat') { netBeatAt = performance.now(); audio.tapPending = true; }
    else if (name === 'netAudio' && arg) {
      // Kicks über den Zähler: Geht ein Paket verloren, zeigt das nächste den Sprung → die Kick kommt ~20 ms später, aber sie kommt
      if (netBeatN !== null && arg.bc !== netBeatN && (arg.lb | 0) < 250) netKick = true;
      if (netSnareN !== null && arg.sc !== netSnareN && (arg.ls | 0) < 250) netSnare = true;
      netBeatN = arg.bc; netSnareN = arg.sc;
      netAudio = { ...arg, at: performance.now() };
    }
    else if (name === 'momReset') clearFlashes();
  });

  navigator.mediaDevices.addEventListener('devicechange', sendDevices);
  window.addEventListener('resize', resize);

  // ------------------------------------------------------------ Video-Clips (eigene Dateien, stumm, Endlosschleife)
  const VideoBank = {
    el: null, idx: -1, url: '',
    list() { return (S.videos && S.videos.items || []).filter((v) => v.on !== false); },
    current() { return this.el && this.url ? this.el : null; },
    switchBeats() { return (S.videos && S.videos.switchBeats) | 0; },
    fit() { return (S.videos && S.videos.fit) || 'cover'; },
    next() {
      const l = this.list();
      if (!l.length) { this.stop(); return; }
      this.idx = l.length === 1 ? 0 : (this.idx + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length;
      this.play(l[this.idx].url);
    },
    play(url) {
      if (!this.el) {
        this.el = document.createElement('video');
        Object.assign(this.el, { muted: true, loop: true, playsInline: true, preload: 'auto' });
      }
      if (this.url === url) return;
      this.url = url;
      this.el.src = url;
      this.el.play().catch(() => {});
    },
    stop() { if (this.el) { this.el.pause(); this.el.removeAttribute('src'); this.el.load(); } this.url = ''; },
    sync() { if (!this.list().some((v) => v.url === this.url)) { this.url && this.stop(); if (isVideo(cur)) this.next(); } },
    tick() { // nur abspielen, solange das Video-Preset sichtbar ist (spart CPU)
      const vis = isVideo(cur) || isVideo(prev);
      if (!this.el || !this.url) return;
      if (vis && this.el.paused) this.el.play().catch(() => {});
      else if (!vis && !this.el.paused) this.el.pause();
    },
  };
  window.VideoBank = VideoBank;

  // ------------------------------------------------------------ Start
  resize();
  cur = makeLayer(presetIdx());
  if (Clips) Clips.sync(S.clips.items);
  await audio.start(S.audio.deviceId);
  sendDevices();

  // Das alte FPS-Limit zählte Restzeiten doppelt: alles lief rund 1,5× schneller als echt. Visuals und Hüllkurven sind
  // darauf abgestimmt und behalten dieses Tempo, jetzt aber unabhängig von FPS-Limit und Monitor.
  const PACE = 1.5;
  let last = performance.now(), lastFrame = last;

  // Effektive Regler eines Presets: globale Werte, überschrieben durch eigene Preset-Werte
  const CFG_KEYS = ['density', 'thickness', 'speed', 'trails', 'glow', 'p1'];
  function presetVals(def) {
    const V = S.visual;
    const G = netGenre();
    const o = ((ceil ? S.ceiling.presetCfg : V.presetCfg) || {})[def.id] || {};
    const r = {};
    for (const k of CFG_KEYS) r[k] = Number.isFinite(o[k]) ? o[k] : (k === 'p1' ? (def.p1opts ? 0 : 0.5) : G && k === 'trails' ? G.dyn.trails : V[k]);
    return r;
  }

  function renderLayer(L, base, calm) {
    const c = L.ctx;
    const P = presetVals(L.def);
    R.fieldDensity = P.density;      // ungefiltert – für Presets, die ihr Spielfeld bei neuer Dichte leeren würden
    if (filt < 0.999) {
      P.density *= Math.ceil(filt * 8) / 8;      // in Stufen: manche Presets bauen sich bei neuer Dichte frisch auf
      P.thickness *= 0.3 + 0.7 * filt;
    }
    const Smin = Math.min(W, H);
    R.density = P.density;
    R.p1 = P.p1;
    R.th = Math.max(1, Smin * (0.004 + P.thickness * 0.03));
    R.speed = P.speed * (1 - 0.6 * calm * S.audio.breakDim);
    const trailsEff = P.trails + (0.8 - P.trails) * Math.max(0, calm * S.audio.breakDim * 0.6);
    const decay = trailsEff <= 0.001 ? 1 : 1 - trailsEff * 0.85;
    // Decke: jedes Bild startet bei echtem Schwarz, Nachleuchten zeichnen die Presets selbst (kein Restglimmen)
    const decayA = ceil ? 1 : 1 - Math.pow(1 - decay, base.dt * 60);
    if (ceil) Object.assign(R, { L: ceil.L, N: ceil.N, thk: P.thickness, trail: trailsEff });
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.fillStyle = `rgba(0,0,0,${decayA})`;
    c.fillRect(0, 0, W, H);
    R.ctx = c;
    c.save();
    if (ceil) stripSpace(c);
    try {
      L.impl.draw(R, L.state);
    } catch (e) {
      console.error('Preset-Fehler', L.def.id, e);
    }
    c.restore();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const cap = S.output.fpsCap | 0;
    const elapsed = now - last;
    if (cap > 0) {
      const iv = 1000 / cap;
      if (elapsed < iv - 2) return;
      last = now - Math.min(elapsed >= iv ? elapsed % iv : 0, iv * 0.5);
    } else {
      last = now;
    }
    const real = Math.min(0.1, Math.max(0.001, (now - lastFrame) / 1000));   // echte Sekunden: Clips, Balken, Auto-Switch, Übergänge
    const dt = real * PACE;                                                  // gewohntes Tempo der Visuals
    lastFrame = now;
    const t = now / 1000;

    fpsFrames++;
    if (now - fpsT >= 1000) { fps = Math.round(fpsFrames * 1000 / (now - fpsT)); fpsFrames = 0; fpsT = now; }

    VideoBank.tick();
    audio.bpmRange = genre().bpm;
    const G = netGenre();
    let AS = G ? { ...S.audio, ...G.audio } : S.audio;
    if (now - netBeatAt < 3000) AS = { ...AS, noKick: true };     // Beats kommen vom Master
    // Slave mit „Audio vom Master“: Pegel und Kicks des Masters statt eigener Analyse (bis 0,5 s ohne Paket)
    const ext = netAudio && now - netAudio.at < 500
      ? { bass: netAudio.b, mid: netAudio.m, high: netAudio.h, calm: netAudio.c, bpm: netAudio.bpm, beat: netKick, snare: netSnare } : null;
    netKick = netSnare = false;
    const a = audio.update(dt, now, AS, ext);
    if (a.beat) report({ kind: 'beat' });
    // Master: kompakte Audio-Daten ~50× pro Sekunde an die anderen Rechner
    if (S.sync.role === 'master' && now - lastAudioSent >= 19) {
      lastAudioSent = now;
      const r3 = (v) => Math.round(v * 1000) / 1000;
      report({ kind: 'audio', b: r3(a.bass), m: r3(a.mid), h: r3(a.high), c: r3(a.calm), bpm: a.bpm, bc: a.beatCount, sc: a.snareCount,
        lb: Math.min(60000, Math.round(now - audio.lastBeat)), ls: Math.min(60000, Math.round(now - audio.lastSnare)) });
    }
    const LG = G ? { ...S.logo, bounceSpeed: G.dyn.bounceSpeed } : S.logo;
    updateColors(t, a);
    const fTarget = Math.max(0, Math.min(1, (S.master.filter != null ? S.master.filter : 1)));
    filt += (fTarget - filt) * (1 - Math.exp(-real / 0.03));
    if (Math.abs(fTarget - filt) < 0.002) filt = fTarget;
    const calm = a.calm;

    // ---- Auto-Switch mit harter Mindest-Haltezeit, Übergangs-Sperre, Beat-Entprellung, Break-Pause
    const minHold = Math.max(0, (S.auto.minHold != null ? S.auto.minHold : 15));
    const holdLeft = Math.max(0, minHold - (now - lastSwitchAt) / 1000);
    const breakPause = S.auto.pauseOnBreak !== false && calm > 0.5;
    const auto = autoOn();
    const canSwitch = auto && !trans && holdLeft <= 0;   // ← einzige Stelle, die Auto-Wechsel erlaubt

    // Drop erst „scharf“, wenn der Break wirklich ≥ 2 s anhielt (kein Flattern bei vereinzelten Kicks)
    calmTime = calm > 0.5 ? calmTime + dt : 0;
    if (calmTime >= 2) dropArmed = true;
    R.drop = dropArmed && calm < 0.1;
    if (R.drop) {
      dropArmed = false;
      if (canSwitch && S.auto.onDrop) autoSwitch();
      // Raum-Übergabe beim Drop (löst nur ein Rechner aus, der Slave folgt)
      if (Room && S.room.drop && !(N.sync && N.sync.on)) {
        const all = window.META.ROOM.TYPES.map(([k]) => k);
        report({ kind: 'room', type: S.room.drop === 'random' ? all[Math.floor(Math.random() * all.length)] : S.room.drop });
      }
    }

    let autoProgress = 0;
    if (auto && !trans && !breakPause) {
      autoT += real;
      // nur echte, entprellte Kicks zählen (≥ 280 ms Abstand, Mindestpegel)
      if (a.beat && a.bass > 0.25 && now - lastCountedBeat >= 280) { autoBeats++; lastCountedBeat = now; }
      if (S.auto.mode === 'beats') {
        autoProgress = autoBeats / Math.max(1, S.auto.beats);
        if (autoBeats >= S.auto.beats && canSwitch) autoSwitch();
      } else {
        const iv = Math.max(S.auto.seconds, minHold);
        autoProgress = autoT / Math.max(1, iv);
        if (autoT >= iv && canSwitch && (a.beat || autoT >= iv + 2)) autoSwitch();
      }
    }
    if (auto && holdLeft > 0) autoProgress = Math.min(autoProgress, 1 - holdLeft / Math.max(1, minHold));
    autoState = { holdLeft, paused: breakPause, inTrans: !!trans };
    // Auto-Logo-Wechsel
    let logoProgress = 0;
    const LA = S.logo.auto;
    if (!ceil && LA && LA.enabled && S.logo.items.length) {
      logoAutoT += real;
      if (a.beat) logoAutoBeats++;
      if (LA.mode === 'beats') {
        logoProgress = logoAutoBeats / Math.max(1, LA.beats);
        if (logoAutoBeats >= LA.beats) { logoAutoBeats = 0; logoAutoT = 0; nextLogo(); }
      } else {
        logoProgress = logoAutoT / Math.max(1, LA.seconds);
        if (logoAutoT >= LA.seconds && (a.beat || logoAutoT >= LA.seconds + 2)) { logoAutoBeats = 0; logoAutoT = 0; nextLogo(); }
      }
    }

    // Übergänge
    let fade = 1, crossP = 1;
    if (trans) {
      trans.t += real;
      if (trans.mode === 'cross') {
        crossP = Math.min(1, trans.t / trans.T);
        if (crossP >= 1) { trans = null; prev = null; }
      } else {
        const half = trans.T / 2;
        if (trans.phase === 'out' && trans.t >= half * trans.startFade) { trans.phase = 'hold'; trans.t = 0; }
        if (trans.phase === 'hold' && trans.t >= trans.hold) { cur = makeLayer(trans.target); trans.phase = 'in'; trans.t = 0; }
        fade = currentFade();
        if (trans.phase === 'in' && trans.t >= half) { trans = null; fade = 1; }
      }
    }

    // Sicherheitsnetz gegen „klebende“ Flashes: ohne Herzschlag (1,5 s) bzw. nach 60 s Dauer-Halten automatisch aus.
    // Eingerastete Pads (latch-…) sind gewollt dauerhaft und nur vom Herzschlag abhängig.
    for (const [id, m] of moms) {
      if (now - m.seen > 1500 || (!id.startsWith('latch-') && now - m.since > 60000)) moms.delete(id);
    }
    // Momentary-Zustände
    // strobeMode: 'setting' (Einstellung fx.strobeColor) | 'white' | 'color'
    let momStrobe = false, strobeMode = 'setting', momBlack = false, momLogo = null, momBeatFlash = false, momRgb = false, momCut = false;
    const heldClips = new Set();
    for (const m of [...moms.values(), ...netMoms().map((type) => ({ type }))]) {
      if (m.type === 'clip') heldClips.add(m.arg);
      else if (m.type === 'strobe') { momStrobe = true; }
      else if (m.type === 'strobeWhite') { momStrobe = true; strobeMode = 'white'; }
      else if (m.type === 'strobeColor') { momStrobe = true; strobeMode = 'color'; }
      else if (m.type === 'blackoutFlash') momBlack = true;
      else if (m.type === 'beatFlash') momBeatFlash = true;
      else if (m.type === 'beatCut') momCut = true;
      else if (m.type === 'rgbBurst') momRgb = true;
      else if (m.type === 'flashLogo' && S.logo.items[m.arg]) momLogo = S.logo.items[m.arg];
    }
    if (momBeatFlash) {
      if (!beatFlashHeld) beatFlashEnv = 1;          // sofortiger Blitz beim Drücken
      else if (a.beat) beatFlashEnv = 1;              // danach auf jeder Kick
    }
    beatFlashHeld = momBeatFlash;
    beatFlashEnv *= Math.exp(-dt / 0.07);
    // Beat-Cut: sofort beim Drücken, danach auf jeder Kick schwarz
    if (momCut && (!cutHeld || a.beat)) cutAt = now;
    cutHeld = momCut;
    // Putzlicht / Dauerfarbe: weich ein- und ausblenden, Farbwechsel gleiten in derselben Zeit
    updateWash(real);
    if (CD) cdLogo = CD.update(real, S, N);
    logo.forceRgb = momRgb;

    logo.update(LG, a, t, dt, now, AS.snareWeight);

    if (Clips) { Clips.hold(ceil ? new Set() : heldClips); Clips.update(real); }
    if (ceil) Ceil.update(real, S.ceiling.beamWidth, S.ceiling.beamSpeed);   // läuft auch während eines Blackout-Flashs weiter

    // Blackout-Hüllkurve
    const bTarget = isBlack() ? 1 : 0;
    blackoutEnv += (bTarget - blackoutEnv) * (1 - Math.exp(-dt / 0.05));
    if (blackoutEnv > 0.995 || momBlack) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      sendPixels(now);
      sendStatus(now, a, autoProgress, logoProgress);
      return;
    }

    // --- Szene(n) rendern. Im Break: langsamer, längeres Nachleuchten, sanftes „Atmen“.
    const V = S.visual;
    const breath = 0.5 + 0.5 * Math.sin(t * 1.3);
    const aView = calm > 0.01
      ? { ...a, bass: Math.max(a.bass, calm * 0.22 * breath), level: Math.max(a.level, calm * 0.15 * breath) }
      : { ...a };
    if (filt < 0.999) for (const k of ['bass', 'mid', 'high', 'level', 'beatEnv', 'snareEnv']) aView[k] *= 0.35 + 0.65 * filt;
    const Smin = Math.min(W, H);
    Object.assign(R, {
      W, H, S: Smin, cx: W / 2, cy: H / 2, t, dt, a: aView,
      palN: colors.length,
      exclusive: isExclusive(),
      mirror: V.mirror,
      calm: ceil ? calm : 0,        // Decke: große Effekte schrumpfen in ruhigen Passagen (ceiling-presets.js)
    });
    if (prev) renderLayer(prev, R, calm);
    renderLayer(cur, R, calm);
    // Decke: in ruhigen Passagen auf das gewählte Ruhe-Preset überblenden – oder ganz dunkel werden
    const brk = ceil ? S.ceiling.breakPreset : '';
    const calmId = CEILING.CALM.includes(brk) ? brk : '';
    const toBlack = brk === 'black';
    const wantCalm = ((calmId && cur.def.id !== calmId) || toBlack) && calm > 0.6 ? 1 : 0;
    calmMix += (wantCalm - calmMix) * (1 - Math.exp(-dt / (wantCalm ? 0.9 : 0.15)));
    const showCalm = !!calmId && calmMix > 0.01;
    if (showCalm) {
      if (!calmLayer || calmLayer.def.id !== calmId) calmLayer = makeLayer(CEILING.PRESETS.findIndex((p) => p.id === calmId));
      R.calm = 0;                   // das Ruhe-Preset selbst nicht noch einmal drosseln
      renderLayer(calmLayer, R, calm);
    }
    // Decke: laufende Balken-Schüsse drücken den Hintergrund kurz herunter (schnell runter, weich zurück)
    const duckTo = ceil ? Ceil.beamLevel : 0;
    duck += (duckTo - duck) * (1 - Math.exp(-real / (duckTo > duck ? 0.03 : 0.25)));
    const glowV = presetVals(cur.def).glow;

    // --- Composite
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    const bgB = Math.max(0, Math.min(1, (S.master.bgBrightness != null ? S.master.bgBrightness : 1)));
    const baseA = bgB * (0.15 + 0.85 * Math.pow(filt, 1.3)) * fade * (1 - 0.6 * duck);
    const softA = baseA * (1 - calm * S.audio.breakDim * 0.5 * (1 - 0.3 * breath));
    // Decke: laufende Effekte in ruhigen Passagen deutlich dunkler, damit sie erst mit Beat/Drop wieder präsent sind
    const ceilCalm = ceil && !CEILING.CALM.includes(cur.def.id);
    const fullA = ceilCalm ? baseA * (1 - calm * Math.min(0.9, S.audio.breakDim * 1.4)) : softA;
    const sceneA = showCalm || toBlack ? fullA * (1 - calmMix) : fullA;
    if (prev) {
      ctx.globalAlpha = sceneA * (1 - crossP);
      ctx.drawImage(prev.canvas, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = sceneA * crossP;
      ctx.drawImage(cur.canvas, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    } else {
      ctx.globalAlpha = sceneA;
      ctx.drawImage(cur.canvas, 0, 0);
    }
    if (showCalm) {
      ctx.globalCompositeOperation = 'lighten';
      ctx.globalAlpha = softA * calmMix;
      ctx.drawImage(calmLayer.canvas, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (glowV > 0.001) {
      gctx.globalCompositeOperation = 'copy';
      gctx.filter = ceil ? 'none' : 'blur(1.5px)';
      gctx.drawImage(canvas, 0, 0, glowC.width, glowC.height);
      gctx.filter = 'none';
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = Math.min(1, glowV * 1.2);   // Glow stammt aus der (bereits gedimmten) Szene
      ctx.drawImage(glowC, 0, 0, W, H);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const flashColor = isExclusive() ? colors[0] : '#ffffff';
    if (!ceil) logo.draw(ctx, W, H, a, t, LG, colors, flashColor, momLogo, calm * S.audio.breakDim, isExclusive(), ((S.master.logoBrightness != null ? S.master.logoBrightness : 1)) * (N.dmx ? N.dmx.logo : 1) * (1 - cdLogo));
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (Clips && !ceil) Clips.draw(ctx, W, H, a, colors[0]);
    if (ceil) {
      stripSpace(ctx);
      Ceil.draw(ctx, ceil.L, ceil.N, Math.max(1, S.fx.strobeRate || 12), isExclusive());
      if (Room) Room.drawCeiling(ctx, ceil.L, ceil.N, S.room, now);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } else if (Room) Room.drawWall(ctx, W, H, now);

    // --- Full-Strobe (Momentary)
    if (momStrobe) {
      const rate = Math.max(1, S.fx.strobeRate || 12);
      const ph = ((now - strobeStart) / 1000) * rate;
      const cycle = Math.floor(ph);
      if (cycle !== lastStrobeCycle) { lastStrobeCycle = cycle; strobeN++; }
      if (ph - cycle < 0.5) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        const useColor = strobeMode === 'color' || (strobeMode === 'setting' && S.fx.strobeColor === 'palette');
        ctx.fillStyle = useColor ? R.pal(strobeN)
          : strobeMode === 'white' ? '#ffffff' : (excl === 2 ? colors[0] : '#ffffff');
        ctx.fillRect(0, 0, W, H);
      }
    }
    // --- Beat-Flash (Momentary): kurzer Vollflächen-Blitz auf jeder Kick in der aktuellen Farbe
    if (beatFlashEnv > 0.02) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, beatFlashEnv);
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, W, H);
    }
    // --- RGB-Glitch-Burst (Momentary): Störstreifen über der ganzen Wand
    if (momRgb) {
      ctx.globalCompositeOperation = isExclusive() ? 'source-over' : 'lighter';
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = 0.6 + Math.random() * 0.4;
        ctx.fillStyle = R.pal(i);
        const h = Math.max(1, R.th * (0.5 + Math.random() * 2.5));
        const x0 = Math.random() * W * 0.5;
        ctx.fillRect(x0, Math.random() * H, W * (0.2 + Math.random() * 0.8), h);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // --- Beat-Cut (Momentary): auf jeder Kick kurz ganz schwarz, hart zurück oder weich wieder eingeblendet
    const cutMs = Math.max(30, +S.fx.cutMs || 120), cutT = now - cutAt;
    const cut = cutT < 0 || cutT > cutMs ? 0 : !S.fx.cutSoft ? 1 : cutT < cutMs * 0.35 ? 1 : 1 - (cutT - cutMs * 0.35) / (cutMs * 0.65);
    if (cut > 0.002) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, cut);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    // --- Master-Helligkeit & Blackout
    // Geglättet (~40 ms): ein MIDI-Fader hat nur 128 Stufen. Bei 0 landet der Wert exakt auf 0 → reines Schwarz.
    const briTo = Math.max(0, Math.min(1, +S.master.brightness || 0)) * (N.dmx ? N.dmx.dim : 1);
    if (bright === null) bright = briTo;
    bright += (briTo - bright) * (1 - Math.exp(-real / 0.04));
    if (Math.abs(briTo - bright) < 0.002) bright = briTo;
    const dim = 1 - bright * (1 - blackoutEnv);
    if (dim > 0.001) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(0,0,0,${dim})`;
      ctx.fillRect(0, 0, W, H);
    }
    // --- Putzlicht / Dauerfarbe: über allem und unabhängig vom Master-Dimmer – nur der Blackout gewinnt
    const washA = wash.a * wash.a * (3 - 2 * wash.a) * (1 - blackoutEnv);
    if (washA > 0.002) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, washA);
      ctx.fillStyle = `rgb(${wash.rgb.map(Math.round).join(',')})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    // --- Countdown: über allem inkl. Putzlicht, unabhängig von Dimmer und Filter – nur der Blackout gewinnt
    if (CD) {
      if (ceil) { stripSpace(ctx); CD.drawCeil(ctx, ceil.L, ceil.N, R.pal, 1 - blackoutEnv); ctx.setTransform(1, 0, 0, 1, 0, 0); }
      else CD.drawWall(ctx, W, H, real, R.pal, a, 1 - blackoutEnv);
    }

    sendPixels(now);
    sendStatus(now, a, autoProgress, logoProgress);
  }

  // Putzlicht / Dauerfarbe des Masters (LAN-Sync) gilt, solange hier selbst keins an ist
  function washTarget() {
    const W2 = window.META.WASH, w = W2.clean(S.wash), own = S.master.wash;
    if (own && W2.hex(own, w)) return { hex: W2.hex(own, w), level: own === 'clean' ? w.level : 1, fade: w.fade };
    const n = N.sync && N.sync.wash;
    return n ? { hex: n.hex, level: n.level, fade: n.fade } : { hex: '', level: 0, fade: w.fade };
  }
  function updateWash(real) {
    const t = washTarget(), step = real / Math.max(0.05, t.fade);
    if (t.hex) {
      const to = Ceil ? Ceil.kit.rgb(t.hex) : [255, 255, 255].map((v, i) => parseInt(t.hex.slice(1 + 2 * i, 3 + 2 * i), 16));
      const target = to.map((v) => v * t.level);
      // eingeblendet: Farbe gleitet · ausgeschaltet: Farbe sofort setzen
      if (wash.a < 0.002) wash.rgb = target;
      else wash.rgb = wash.rgb.map((v, i) => v + Math.max(-255 * step, Math.min(255 * step, target[i] - v)));
      wash.a = Math.min(1, wash.a + step);
    } else wash.a = Math.max(0, wash.a - step);
  }

  // Art-Net-Ausgang der Decke: fertiges Bild an den Main-Prozess, der es im festen Takt an die Controller schickt
  function sendPixels(now) {
    const P = S.pixmap;
    if (!ceil || !P || !P.on || !window.bridge.pixels) return;
    if (now - lastPix < 1000 / (P.fps || 40) - 4) return;
    lastPix = now;
    const img = ctx.getImageData(0, 0, W, H);
    window.bridge.pixels(img.data, W, H);
  }

  function sendStatus(now, a, autoProgress, logoProgress) {
    if (now - lastStatus < 66) return;
    lastStatus = now;
    window.bridge.status({
      kind: 'status',
      bass: a.bass, mid: a.mid, high: a.high,
      beatEnv: a.beatEnv, snareEnv: a.snareEnv, bpm: a.bpm, calm: a.calm,
      beatCount: a.beatCount,
      fps, preset: trans && trans.target !== undefined ? trans.target : cur.idx, res: `${W}×${H}`,
      surface: ceil ? 'ceiling' : 'wall', shots: ceil ? Ceil.active : 0,
      clips: Clips ? Clips.active : [], clipError: Clips ? Clips.error : '',
      audioState: audio.state, audioError: audio.error, audioLabel: audio.label,
      colors, appColors, exclusive: appExcl, autoOn: autoOn(), follows: follows(),
      autoProgress: Math.min(1, autoProgress), logoProgress: Math.min(1, logoProgress),
      logoError: logo.error,
      logoFx: logo.activeFx(S.logo),
      moms: [...moms.keys()],          // echter Zustand der Flashes → Pads im Control spiegeln ihn
      autoHold: autoState.holdLeft, autoPaused: autoState.paused, autoInTrans: autoState.inTrans,
      cd: CD ? CD.status() : null,
    });
  }

  requestAnimationFrame(frame);
})();
