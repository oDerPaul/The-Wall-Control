// Control-Fenster: bindet alle Regler an die Settings, zeigt Live-Status, MIDI & Szenen.

(async function () {
  const { PRESETS, PALETTES, GENRES, SCENE_SLOTS, CEILING, CLIPS, NET, ROOM } = window.META;
  const bridge = window.bridge;
  // Plattform: win32 / linux (Electron) · android (TV-App) · remote (Browser im WLAN)
  const PLATFORM = bridge.platform || 'win32';
  const IS_WEB = PLATFORM === 'android' || PLATFORM === 'remote';
  document.documentElement.classList.toggle('not-linux', PLATFORM !== 'linux');   // .linux-only wird ausgeblendet
  document.documentElement.classList.toggle('no-spout', PLATFORM !== 'win32');   // .win-only wird ausgeblendet
  document.documentElement.classList.toggle('web', IS_WEB);   // .electron-only wird ausgeblendet
  const S = await bridge.getSettings();
  const $ = (id) => document.getElementById(id);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // LED-Wand und LED-Decke haben getrennte Presets. Diese Helfer liefern immer die gerade aktive Liste.
  const isCeil = () => !IS_WEB && S.surface === 'ceiling';
  const presetDefs = () => (isCeil() ? CEILING.PRESETS : PRESETS);
  const presetIdx = () => (isCeil() ? Math.max(0, CEILING.PRESETS.findIndex((p) => p.id === S.ceiling.preset)) : S.visual.preset);
  const pickPreset = (i) => { if (presetDefs()[i]) { if (isCeil()) set('ceiling.preset', CEILING.PRESETS[i].id); else set('visual.preset', i); } };
  const favList = () => (isCeil() ? CEILING.PRESETS.map((p) => S.ceiling.auto[p.id] !== false) : S.visual.favorites);
  const setFavs = (f) => (isCeil() ? set('ceiling.auto', Object.fromEntries(CEILING.PRESETS.map((p, i) => [p.id, !!f[i]]))) : set('visual.favorites', f));
  const cfgPath = () => (isCeil() ? 'ceiling.presetCfg' : 'visual.presetCfg');
  const cfgAll = () => (isCeil() ? S.ceiling.presetCfg : S.visual.presetCfg) || {};

  const getPath = (o, p) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
  const setPath = (o, p, v) => {
    const ks = p.split('.');
    let x = o;
    for (let i = 0; i < ks.length - 1; i++) x = x[ks[i]] = x[ks[i]] || {};
    x[ks[ks.length - 1]] = v;
  };
  function set(path, value) {
    setPath(S, path, value);
    bridge.set(path, value);
    refresh(path);
  }

  // ------------------------------------------------------------ Generische Bindung
  const FMT = {
    pct: (v) => Math.round(v * 100) + ' %',
    db: (v) => (v > 0 ? '+' : '') + Number(v).toFixed(1) + ' dB',
    x: (v) => '×' + Number(v).toFixed(2),
    sec: (v) => v + ' s',
    sec2: (v) => Number(v).toFixed(2) + ' s',
    ms: (v) => Math.round(v) + ' ms',
    hz: (v) => v + ' Hz',
    beats: (v) => v + ' Beats',
    int: (v) => String(v),
    beatsOff: (v) => (+v ? v + ' Beats' : 'nie'),
    msSign: (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' ms',
    room: (v) => CEILING.beamTime(v).toFixed(2) + ' s über die Decke',
    pos: (v) => (Math.abs(v) < 0.005 ? 'Mitte' : (v > 0 ? '+' : '') + Math.round(v * 100)),
  };

  function writeEl(el, v) {
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = v;
  }
  function readEl(el) {
    if (el.type === 'checkbox') return el.checked;
    if (el.type === 'range' || el.type === 'number' || el.dataset.type === 'number') return parseFloat(el.value);
    return el.value;
  }

  $('cdShow').innerHTML = window.META.COUNTDOWN.SHOW.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  $('syncRole').innerHTML = NET.ROLES.map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
  document.querySelectorAll('[data-path]').forEach((el) => {
    const p = el.dataset.path;
    writeEl(el, getPath(S, p));
    el.addEventListener(el.type === 'range' ? 'input' : 'change', () => set(p, readEl(el)));
    if (el.dataset.reset !== undefined) {
      el.addEventListener('dblclick', () => { writeEl(el, parseFloat(el.dataset.reset)); set(p, parseFloat(el.dataset.reset)); });
    }
  });

  function refresh(path) {
    // auch Unterpfade (z. B. "logo.pump" → "logo.pump.on") aktualisieren
    document.querySelectorAll('[data-path]').forEach((el) => {
      const p = el.dataset.path;
      if (p !== path && !p.startsWith(path + '.')) return;
      if (document.activeElement !== el || el.type !== 'range') writeEl(el, getPath(S, p));
    });
    document.querySelectorAll('[data-out]').forEach((el) => {
      const p = el.dataset.out;
      if (p !== path && !p.startsWith(path + '.')) return;
      el.textContent = (FMT[el.dataset.fmt] || String)(getPath(S, p));
    });
    if (path.startsWith('visual.') || path === 'visual') { renderPresets(); updateVisibility(); renderPresetCfg(); }
    if (path === 'surface') renderSurface();
    if (path.startsWith('sync') || path.startsWith('artnet')) renderNet();
    if (path === 'sync.role') renderPad();
    if (path === 'ceiling.preset' || path === 'ceiling.auto' || path === 'ceiling.presetCfg') { renderPresets(); renderPresetCfg(); }
    if (path === 'ceiling.auto') renderPad();
    if (path === 'ceiling.preset') updatePadActive();
    if (path === 'ceiling.shots') { renderShots(); renderPad(); renderMidiMaps(); }
    if (/^ceiling\.(strips|px|orient)$/.test(path)) renderCeilingInfo();
    if (path.startsWith('videos')) renderVideos();
    if (path.startsWith('clips')) { renderClips(); renderPad(); renderMidiMaps(); }
    if (path === 'logo.lumaKey') renderLogoDetail();
    if (path === 'palette' || path.startsWith('customColors') || path.startsWith('paletteAuto')) { renderPalettes(); renderCustomColors(); }
    if (path === 'logo' || path.startsWith('logo.items')
      || path.startsWith('logo.groups') || path === 'logo.activeGroup') { renderLogos(); renderMidiMaps(); }
    if (path === 'logo.selected') updateLogoLive();
    if (path === 'master.blackout') {
      $('blackout').classList.toggle('on', !!S.master.blackout);
      if (S.master.blackout) { releaseAll(true, true); bridge.cmd('momReset'); }   // Blackout = Not-Aus für alle Flashes
    }
    if (path.startsWith('output')) renderSpout();
    if (path.startsWith('auto.') || path.startsWith('logo.auto')) updateVisibility();
    if (path.startsWith('audio.genre')) renderGenres();
    if (path.startsWith('scenes')) renderScenes();
    if (path.startsWith('midi.mappings')) renderMidiMaps();
    if (path === 'master.wash' || path === 'master' || path.startsWith('wash')) { renderWash(); updateWashPads(); }
    if (path.startsWith('wash')) renderPad();
    if (path.startsWith('countdown') || path === 'master.cdTest' || path === 'master') renderCountdown();
    if (path.startsWith('pixmap') || path === 'surface' || /^ceiling\.(strips|px)$/.test(path)) renderPixmapSoon();
    if (path.startsWith('customColors')) renderColorSets();
    // Quick-Pad-Sidebar
    if (path.startsWith('scenes') || path.startsWith('customColors.sets') || path === 'customColors' || path === 'visual.favorites'
      || path === 'visual' || /^ui(\.pad|$)/.test(path)) renderPad();
    if (path === 'palette' || path === 'visual.preset' || path === 'logo.selected') updatePadActive();
  }

  function updateVisibility() {
    $('ctlSeconds').style.display = S.auto.mode === 'time' ? '' : 'none';
    $('ctlBeats').style.display = S.auto.mode === 'beats' ? '' : 'none';
    $('ctlLogoSec').style.display = S.logo.auto.mode === 'time' ? '' : 'none';
    $('ctlLogoBeats').style.display = S.logo.auto.mode === 'beats' ? '' : 'none';
    $('ctlTransTime').style.display = S.visual.transition === 'cut' ? 'none' : '';
    $('ctlTransHold').style.display = S.visual.transition === 'fadeblack' ? '' : 'none';
  }

  // ------------------------------------------------------------ Genre-Profile
  const genreObj = () => GENRES.find((g) => g.id === S.audio.genre) || GENRES[0];
  function renderGenres() {
    const box = $('genreList');
    box.innerHTML = '';
    for (const g of GENRES) {
      const b = document.createElement('button');
      b.className = S.audio.genre === g.id ? 'active' : '';
      b.innerHTML = `${esc(g.name)}<small>${g.bpm[0]}–${g.bpm[1]} BPM</small>`;
      b.onclick = () => applyGenre(g);
      box.append(b);
    }
    const g = genreObj();
    $('stGenre').textContent = g.name;
    $('genreHint').textContent = {
      universal: 'Ausgewogene Standard-Reaktion für alle Stile.',
      tekk: 'Extrem kurzer Attack/Decay, kaum Nachleuchten, harte Kick-Schläge, schneller Logo-Bounce.',
      techno: 'Treibend & hypnotisch: saubere 4/4-Kick, mittleres Nachleuchten, gleichmäßiger Fluss.',
      dnb: 'Snare/Breakbeats stark gewichtet, träges Sub-Bass-Pulsieren, zackige Glitch-/Scanner-Reaktionen.',
    }[g.id] || '';
  }
  function applyGenre(g) {
    set('audio.genre', g.id);
    for (const [k, v] of Object.entries(g.audio)) set('audio.' + k, v);
    set('visual.trails', g.dyn.trails);
    set('logo.bounceSpeed', g.dyn.bounceSpeed);
  }
  $('genreFav').onclick = () => {
    const g = genreObj();
    if (!isCeil()) set('visual.favorites', PRESETS.map((p) => (g.favorites ? g.favorites.includes(p.id) : true)));
    set('visual.speed', g.fav.speed);
    set('visual.trails', g.fav.trails);
    set('audio.kickSens', g.fav.kickSens);
  };

  // ------------------------------------------------------------ Presets
  function renderPresets() {
    renderFavCount();
    const box = $('presetList');
    box.innerHTML = '';
    const favs = favList(), active = presetIdx();
    presetDefs().forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'preset';
      const fav = document.createElement('button');
      fav.className = 'fav' + (favs[i] ? ' on' : '');
      fav.textContent = favs[i] ? '★' : '☆';
      fav.title = 'Favorit für Auto-Switch';
      fav.onclick = () => {
        const f = [...favList()];
        f[i] = !f[i];
        setFavs(f);
      };
      const sel = document.createElement('button');
      sel.className = 'sel' + (active === i ? ' active' : '');
      const own = cfgAll()[p.id] && Object.keys(cfgAll()[p.id]).length;
      sel.innerHTML = `<b>${i + 1}</b><span>${esc(p.name)}</span>${own ? '<i class="own" title="Eigene Preset-Einstellungen">●</i>' : ''}`;
      sel.title = p.name;
      sel.onclick = () => pickPreset(i);
      row.append(fav, sel);
      box.append(row);
    });
  }
  // ---- Eigene Werte je Preset (überschreiben die globalen Regler nur für dieses Preset)
  const CFG = [
    ['density', 'Dichte / Anzahl'], ['thickness', 'Linienstärke'], ['speed', 'Tempo'], ['trails', 'Nachleuchten'], ['glow', 'Glow'],
  ];
  function renderPresetCfg() {
    const box = $('presetCfg');
    const P = presetDefs()[presetIdx()];
    if (!P) return;
    const own = cfgAll()[P.id] || {};
    const rows = P.p1 && !P.p1opts ? [...CFG, ['p1', P.p1]] : CFG;
    box.innerHTML = `<h2 class="sub">Preset-Einstellungen: ${esc(P.name)} <small>● = eigener Wert</small></h2>`;
    if (P.p1opts) {                                        // Auswahl statt Regler, gespeichert als 0…1
      const n = P.p1opts.length, d = document.createElement('div');
      d.className = 'ctl';
      d.innerHTML = `<label>${esc(P.p1)}</label><select>${P.p1opts.map((t, i) => `<option value="${i}">${esc(t)}</option>`).join('')}</select>`;
      const sel = d.querySelector('select');
      sel.value = String(Math.min(n - 1, Math.round((own.p1 || 0) * (n - 1))));
      sel.onchange = () => {
        const cfg = clone(cfgAll());
        cfg[P.id] = { ...(cfg[P.id] || {}), p1: +sel.value / (n - 1) };
        set(cfgPath(), cfg);
      };
      box.append(d);
    }
    for (const [k, label] of rows) {
      const isOwn = Number.isFinite(own[k]);
      const val = isOwn ? own[k] : (k === 'p1' ? 0.5 : S.visual[k]);
      const d = document.createElement('div');
      d.className = 'ctl' + (isOwn ? ' own' : '');
      d.innerHTML = `<label>${isOwn ? '● ' : ''}${esc(label)} <output>${Math.round(val * 100)} %</output></label>
        <input type="range" min="0" max="1" step="0.01" value="${val}" title="Doppelklick = wieder global">`;
      const inp = d.querySelector('input'), out = d.querySelector('output');
      inp.addEventListener('input', () => {
        const cfg = clone(cfgAll());
        cfg[P.id] = { ...(cfg[P.id] || {}), [k]: parseFloat(inp.value) };
        setQuiet(cfgPath(), cfg);
        out.textContent = Math.round(inp.value * 100) + ' %';
        if (!d.classList.contains('own')) { d.classList.add('own'); d.querySelector('label').firstChild.textContent = '● ' + label + ' '; }
      });
      inp.addEventListener('change', () => renderPresets());
      inp.addEventListener('dblclick', () => {
        const cfg = clone(cfgAll());
        if (cfg[P.id]) { delete cfg[P.id][k]; if (!Object.keys(cfg[P.id]).length) delete cfg[P.id]; }
        set(cfgPath(), cfg);
      });
      box.append(d);
    }
    const r = document.createElement('div');
    r.className = 'row';
    const reset = document.createElement('button');
    reset.className = 'grow';
    reset.textContent = '↺ Reset auf Global';
    reset.disabled = !Object.keys(own).length;
    reset.onclick = () => { const cfg = clone(cfgAll()); delete cfg[P.id]; set(cfgPath(), cfg); };
    r.append(reset);
    box.append(r);
  }

  // ---- Video-Clips
  function renderVideos() {
    const box = $('videoList');
    box.innerHTML = '';
    const list = S.videos.items || [];
    if (!list.length) box.innerHTML = '<div class="hint">Noch keine Clips geladen.</div>';
    list.forEach((v, i) => {
      const r = document.createElement('div');
      r.className = 'video-item';
      r.innerHTML = `<label class="chk"><input type="checkbox"${v.on !== false ? ' checked' : ''}> ${esc(v.name)}</label><button title="Entfernen">×</button>`;
      r.querySelector('input').onchange = (e) => { const l = clone(list); l[i].on = e.target.checked; set('videos.items', l); };
      r.querySelector('button').onclick = () => set('videos.items', list.filter((_, k) => k !== i));
      box.append(r);
    });
  }
  $('videoAdd').onclick = async () => {
    const picked = await bridge.pickVideos();
    if (!picked.length) return;
    const l = clone(S.videos.items || []);
    for (const p of picked) if (!l.some((x) => x.path === p.path)) l.push(p);
    set('videos.items', l);
  };
  $('videoShow').onclick = () => set('visual.preset', PRESETS.findIndex((p) => p.id === 'video'));

  // ---- Clips & Memes (Overlays)
  let clipEdit = '';
  const thumbs = new Map();    // url → Vorschaubild (Videos: Standbild aus dem Clip)
  function clipThumb(c, el) {
    const show = (u) => { el.style.backgroundImage = `url("${u}")`; };
    if (c.kind !== 'video') { show(c.url); return; }
    if (thumbs.has(c.url)) { thumbs.get(c.url).then((u) => u && show(u)); return; }
    thumbs.set(c.url, new Promise((res) => {
      const v = document.createElement('video');
      v.muted = true; v.preload = 'auto';
      const done = (u) => { v.removeAttribute('src'); v.load(); res(u); };
      v.addEventListener('error', () => res(''), { once: true });
      v.addEventListener('loadeddata', () => { v.currentTime = Math.min(1, (v.duration || 0) / 3); }, { once: true });
      v.addEventListener('seeked', () => {
        const cv = document.createElement('canvas'), k = 96 / Math.max(v.videoWidth, v.videoHeight, 1);
        cv.width = Math.max(1, Math.round(v.videoWidth * k)); cv.height = Math.max(1, Math.round(v.videoHeight * k));
        try { cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height); done(cv.toDataURL()); } catch (_) { done(''); }
      }, { once: true });
      v.src = c.url;
    }));
    clipThumb(c, el);
  }
  const clipLatch = (c) => 'clip-' + c.id;
  function fireClip(c) {
    if (c.mode === 'toggle') toggleLatch(clipLatch(c), 'clip', c.id);
    else bridge.cmd('clip', c.id);
  }
  // Knopf oder Pad je nach Modus verdrahten
  function bindClip(el, c) {
    el.dataset.clip = c.id;
    if (c.mode === 'hold') bindHold(el, 'ui-clip-' + c.id, 'clip', c.id);
    else if (c.mode === 'toggle') {
      el.dataset.latch = clipLatch(c);
      el.classList.toggle('latched', heldUi.has('latch-' + clipLatch(c)));
      bindTap(el, () => fireClip(c));
    } else {
      el.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        e.preventDefault();
        fireClip(c);
        el.classList.add('hit');
        setTimeout(() => el.classList.remove('hit'), 90);
      });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }
  function releaseClip(c) {
    for (const id of ['latch-' + clipLatch(c), 'ui-clip-' + c.id]) if (heldUi.has(id)) mom(id, null, false);
  }
  const modeName = (c) => (c.mode === 'hold' ? 'halten' : c.mode === 'toggle' ? 'an/aus' : 'One-Shot');
  function renderClips() {
    const box = $('clipList'), list = S.clips.items;
    for (const [pid, o] of [...pointerOwner]) if (box.contains(o.el)) releasePointer(pid);
    box.innerHTML = '';
    for (const c of list) {
      const row = document.createElement('div');
      row.className = 'shot clip';
      row.innerHTML = `<div class="top"><div class="cthumb"></div><button class="fire">${esc(c.name)}<small>${modeName(c)}</small></button>
        <button class="gear" title="Einstellen">${clipEdit === c.id ? '✓' : '⚙'}</button></div>`;
      clipThumb(c, row.querySelector('.cthumb'));
      bindClip(row.querySelector('.fire'), c);
      row.querySelector('.gear').onclick = () => { clipEdit = clipEdit === c.id ? '' : c.id; renderClips(); };
      if (clipEdit === c.id) row.append(clipEditor(c));
      box.append(row);
    }
    $('clipHint').textContent = clipErr ? '⚠ ' + clipErr : list.length
      ? 'Auch als Quick-Pad und per MIDI („Clip / Meme abspielen“). Blackout bricht alle Clips ab.'
      : 'Noch keine Clips geladen. Möglich sind GIF, WebP, MP4, WebM und Bilder; Videos laufen stumm.';
  }
  $('clipAdd').onclick = async () => {
    const picked = await bridge.pickClips();
    if (picked.length) set('clips.items', [...S.clips.items, ...picked]);
  };
  function clipEditor(c) {
    const ed = document.createElement('div');
    ed.className = 'edit';
    // Regler ändern nur den Wert (kein Neuaufbau), alles andere zeichnet die Liste neu
    const patch = (p, quiet) => (quiet ? setQuiet : set)('clips.items', S.clips.items.map((x) => (x.id === c.id ? { ...x, ...p } : x)));
    const now = () => S.clips.items.find((x) => x.id === c.id) || c;
    const opts = (l, v) => l.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
    ed.innerHTML = `
      <div class="row"><input type="text" maxlength="60" value="${esc(c.name)}"><button class="del" title="Clip entfernen">🗑</button></div>
      <div class="row"><select data-k="mode" class="grow">${opts(CLIPS.MODES, c.mode)}</select>
        <select data-k="fit" class="grow">${opts([['contain', 'Ganz sichtbar'], ['cover', 'Wandfüllend']], c.fit)}</select></div>
      <div class="rs"></div>
      <div class="row"><label class="chk"><input type="checkbox" data-c="luma"${c.luma ? ' checked' : ''}> Schwarz → transparent</label></div>
      <div class="row"><label class="chk"><input type="checkbox" data-c="key"${c.key.on ? ' checked' : ''}> Chroma-Key</label>
        ${['#00ff00', '#0000ff', '#ffffff', '#000000'].map((h) => `<button class="kc" data-h="${h}" style="background:${h}"></button>`).join('')}
        <input type="color" value="${c.key.color}"></div>
      <div class="rk"></div>`;
    ed.querySelector('input[type=text]').addEventListener('change', (e) => patch({ name: e.target.value.trim() || c.name }));
    ed.querySelector('.del').onclick = () => { releaseClip(c); clipEdit = ''; set('clips.items', S.clips.items.filter((x) => x.id !== c.id)); };
    ed.querySelectorAll('select').forEach((el) => {
      el.addEventListener('change', () => { if (el.dataset.k === 'mode') releaseClip(c); patch({ [el.dataset.k]: el.value }); });
    });
    ed.querySelector('[data-c=luma]').onchange = (e) => patch({ luma: e.target.checked });
    const key = (p, quiet) => patch({ key: { ...now().key, ...p } }, quiet);
    ed.querySelector('[data-c=key]').onchange = (e) => key({ on: e.target.checked });
    ed.querySelectorAll('.kc').forEach((b) => { b.onclick = () => key({ on: true, color: b.dataset.h }); });
    const col = ed.querySelector('input[type=color]');
    col.addEventListener('input', () => key({ on: true, color: col.value }, true));
    col.addEventListener('change', () => key({ on: true, color: col.value }));
    const slider = (box, label, lo, hi, step, val, fmt, put) => {
      const d = document.createElement('div');
      d.className = 'ctl';
      d.innerHTML = `<label>${label} <output>${fmt(val)}</output></label><input type="range" min="${lo}" max="${hi}" step="${step}" value="${val}">`;
      const inp = d.querySelector('input');
      inp.addEventListener('input', () => { put(+inp.value); d.querySelector('output').textContent = fmt(+inp.value); });
      box.append(d);
    };
    const rs = ed.querySelector('.rs'), rk = ed.querySelector('.rk');
    const val = (k) => (v) => patch({ [k]: v }, true);
    if (c.mode === 'shot' && c.kind === 'image') slider(rs, 'Standzeit', 0.2, 10, 0.1, c.dur, (v) => v.toFixed(1) + ' s', val('dur'));
    else if (c.mode === 'shot') slider(rs, 'Durchläufe', 1, 20, 1, c.loops, (v) => v + '×', val('loops'));
    slider(rs, 'Größe', 0.05, 2, 0.01, c.size, FMT.pct, val('size'));
    slider(rs, 'Position X', -1, 1, 0.01, c.x, FMT.pos, val('x'));
    slider(rs, 'Position Y', -1, 1, 0.01, c.y, FMT.pos, val('y'));
    slider(rs, 'Bass-Bounce', 0, 1, 0.01, c.bounce, FMT.pct, val('bounce'));
    slider(rs, 'Einfärben (aktuelle Farbe)', 0, 1, 0.01, c.tint, FMT.pct, val('tint'));
    slider(rs, 'Retro-Pixel', 0, 1, 0.01, c.pixel, FMT.pct, val('pixel'));
    if (c.key.on) {
      slider(rk, 'Toleranz', 0, 1, 0.01, c.key.tol, FMT.pct, (v) => key({ tol: v }, true));
      slider(rk, 'Kanten-Weichheit', 0, 1, 0.01, c.key.soft, FMT.pct, (v) => key({ soft: v }, true));
    }
    return ed;
  }

  function renderFavCount() {
    const n = favList().filter((x) => x === true).length;
    $('favCount').textContent = n ? `★ = im Auto-Switch · ${n}/${presetDefs().length} aktiv` : '★ = im Auto-Switch · keins aktiv → Auto-Switch wechselt nicht';
    $('favCount').classList.toggle('warn', !n);
  }
  $('favAll').onclick = () => setFavs(presetDefs().map(() => true));
  $('favNone').onclick = () => setFavs(presetDefs().map(() => false));

  // ------------------------------------------------------------ LED-Wand / LED-Decke
  function renderSurface() {
    document.documentElement.classList.toggle('ceiling', isCeil());
    document.querySelectorAll('[data-surface]').forEach((b) => b.classList.toggle('active', b.dataset.surface === S.surface));
    renderCeilingInfo();
    renderPresets();
    renderPresetCfg();
    renderPad();
    renderSpout();
    Layout.refresh();
  }
  function renderCeilingInfo() {
    const z = CEILING.size(S.ceiling);
    for (const [id, v] of [['ceStrips', z.N], ['cePx', z.L], ['pxStrips', z.N], ['pxLeds', z.L]]) if ($(id) && document.activeElement !== $(id)) $(id).value = v;
    $('ceInfo').textContent = `${(z.N * z.L).toLocaleString('de-DE')} LEDs · Signal ${z.w}×${z.h}: jeder Streifen ist 16 px breit und in Längsrichtung 1 px je LED.`;
    renderSpout();
  }
  document.querySelectorAll('[data-surface]').forEach((b) => { b.onclick = () => { if (S.surface !== b.dataset.surface) set('surface', b.dataset.surface); }; });
  for (const [id, key, lo, hi] of [['ceStrips', 'strips', 1, 64], ['cePx', 'px', 16, 2048], ['pxStrips', 'strips', 1, 64], ['pxLeds', 'px', 16, 2048]]) {
    $(id).addEventListener('change', (e) => {
      const v = Math.min(hi, Math.max(lo, Math.round(+e.target.value) || CEILING.size({})[key === 'px' ? 'L' : 'N']));
      e.target.value = v;
      set('ceiling.' + key, v);
    });
  }
  $('ceFit').onclick = () => { const z = CEILING.size(S.ceiling); bridge.win('size', { w: z.w, h: z.h }); };

  // ---- Decken-Flashes: 8 frei belegbare Slots
  let shotEdit = -1;
  // Auslösen beim Drücken (nicht erst beim Loslassen), mehrere Finger gleichzeitig möglich
  function fireShot(i) {
    bridge.cmd('shot', i);
    document.querySelectorAll(`[data-shot="${i}"]`).forEach((el) => { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 90); });
  }
  function bindShot(el, i) {
    el.dataset.shot = i;
    el.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); fireShot(i); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function renderShots() {
    const box = $('shotList');
    box.innerHTML = '';
    S.ceiling.shots.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'shot';
      row.innerHTML = `<div class="top"><button class="fire"><b>${i + 1}</b>${esc(s.name)}</button><button class="gear" title="Einstellen">${shotEdit === i ? '✓' : '⚙'}</button></div>`;
      bindShot(row.querySelector('.fire'), i);
      row.querySelector('.gear').onclick = () => { shotEdit = shotEdit === i ? -1 : i; renderShots(); };
      if (shotEdit === i) row.append(shotEditor(s, i));
      box.append(row);
    });
  }
  function shotEditor(s, i) {
    const ed = document.createElement('div');
    ed.className = 'edit';
    const patch = (p, quiet) => {
      const list = clone(S.ceiling.shots);
      list[i] = { ...list[i], ...p };
      (quiet ? setQuiet : set)('ceiling.shots', list);
    };
    const opts = (list, v) => list.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
    const isHex = /^#/.test(s.color), beam = s.type === 'beam';
    ed.innerHTML = `
      <div class="row"><input type="text" data-k="name" maxlength="24" value="${esc(s.name)}"><select data-k="type" class="grow">${opts(CEILING.SHOT_TYPES, s.type)}</select></div>
      <div class="row">${beam ? `<select data-k="dir" class="grow">${opts(CEILING.SHOT_DIRS, s.dir)}</select>` : ''}
        <select data-k="color" class="grow">${opts([['current', 'Aktuelle Farbe'], ['white', 'Weiß'], ['multi', 'Bunt'], ['fixed', 'Feste Farbe …']], isHex ? 'fixed' : s.color)}</select>
        ${isHex ? `<input type="color" value="${s.color}">` : ''}</div>`;
    ed.querySelectorAll('select[data-k], input[type=text]').forEach((el) => {
      el.addEventListener('change', () => {
        if (el.dataset.k === 'name') patch({ name: el.value.trim() || `Flash ${i + 1}` });
        else patch({ [el.dataset.k]: el.value === 'fixed' ? '#ff0000' : el.value });
      });
    });
    const col = ed.querySelector('input[type=color]');
    if (col) { col.addEventListener('input', () => patch({ color: col.value }, true)); col.addEventListener('change', () => patch({ color: col.value })); }
    const ranges = beam
      ? [['width', 'Balken-Breite', 0, 1, 0.01, FMT.pct], ['speed', 'Geschwindigkeit', 0, 1, 0.01, (v) => `${CEILING.beamTime(v).toFixed(2)} s über die Decke`]]
      : [['amount', 'Dichte', 0, 1, 0.01, FMT.pct], ['dur', 'Dauer', 0.2, 5, 0.1, (v) => Number(v).toFixed(1) + ' s']];
    for (const [k, label, lo, hi, step, fmt] of ranges) {
      const d = document.createElement('div');
      d.className = 'ctl';
      d.innerHTML = `<label>${label} <output>${fmt(s[k])}</output></label><input type="range" min="${lo}" max="${hi}" step="${step}" value="${s[k]}">`;
      const inp = d.querySelector('input');
      inp.addEventListener('input', () => { patch({ [k]: +inp.value }, true); d.querySelector('output').textContent = fmt(+inp.value); });
      ed.append(d);
    }
    return ed;
  }

  // ------------------------------------------------------------ Paletten & eigene Farben
  function renderPalettes() {
    renderPalCount();
    const box = $('paletteList');
    box.innerHTML = '';
    for (const p of PALETTES) {
      const b = document.createElement('button');
      b.className = S.palette === p.id ? 'active' : '';
      let sw;
      if (p.id === 'custom') {
        const on = S.customColors.list.filter((c) => c.on);
        sw = on.length ? on.slice(0, 5).map((c) => `<i style="background:${c.hex}"></i>`).join('') : '<i style="background:#333"></i>';
      } else if (p.colors) sw = p.colors.map((c) => `<i style="background:${c}"></i>`).join('');
      else sw = '<i class="cycle"></i>';
      b.innerHTML = `<span class="sw">${sw}</span><span class="nm">${esc(p.name)}</span>`;
      b.title = p.name;
      b.onclick = () => set('palette', p.id);
      if (p.id !== 'cycle') {
        const on = !!(S.paletteAuto && S.paletteAuto[p.id]);
        const ck = document.createElement('span');
        ck.className = 'pal-auto' + (on ? ' on' : '');
        ck.textContent = on ? '☑' : '☐';
        ck.title = on ? 'Im Auto-Farbwechsel (Klick = ausschließen)' : 'Nicht im Auto-Farbwechsel (Klick = einschließen)';
        ck.onclick = (e) => { e.stopPropagation(); set('paletteAuto', { ...(S.paletteAuto || {}), [p.id]: !on }); };
        b.append(ck);
      }
      box.append(b);
    }
  }
  function renderPalCount() {
    const n = Object.values(S.paletteAuto || {}).filter(Boolean).length;
    $('palCount').textContent = `☑ = im Auto-Farbwechsel · ${n} aktiv`;
  }
  $('palAll').onclick = () => set('paletteAuto', Object.fromEntries(PALETTES.filter((p) => p.id !== 'cycle').map((p) => [p.id, true])));
  $('palNone').onclick = () => set('paletteAuto', Object.fromEntries(PALETTES.filter((p) => p.id !== 'cycle').map((p) => [p.id, false])));

  function renderCustomColors() {
    const box = $('customColors');
    box.innerHTML = '';
    S.customColors.list.forEach((c, i) => {
      const d = document.createElement('div');
      d.className = 'cc' + (c.on ? ' on' : '');
      d.style.background = c.hex;
      d.style.color = c.hex;
      d.title = `${c.name || c.hex} – Klick: an/aus${c.builtin ? '' : ', × = löschen'}`;
      d.innerHTML = `<span style="color:#000">${esc(c.name || c.hex.toUpperCase())}</span>`;
      if (!c.builtin) {
        const x = document.createElement('span');
        x.className = 'del';
        x.textContent = '×';
        x.onclick = (e) => {
          e.stopPropagation();
          set('customColors.list', S.customColors.list.filter((_, k) => k !== i));
        };
        d.append(x);
      }
      d.onclick = () => {
        const list = clone(S.customColors.list);
        list[i].on = !list[i].on;
        set('customColors.list', list);
        if (S.palette !== 'custom') set('palette', 'custom');
      };
      box.append(d);
    });
  }
  $('ccPick').addEventListener('input', (e) => { $('ccHex').value = e.target.value; });
  $('ccAdd').onclick = () => {
    let hex = ($('ccHex').value || $('ccPick').value).trim();
    if (!hex.startsWith('#')) hex = '#' + hex;
    if (!/^#[0-9a-f]{6}$/i.test(hex)) { $('ccHex').style.borderColor = '#ff2a2a'; return; }
    $('ccHex').style.borderColor = '';
    hex = hex.toLowerCase();
    const list = clone(S.customColors.list);
    const ex = list.find((c) => c.hex === hex);
    if (ex) ex.on = true;
    else list.push({ hex, name: hex.toUpperCase(), on: true, builtin: false });
    set('customColors.list', list);
    set('palette', 'custom');
  };

  // ------------------------------------------------------------ Logos & Logo-Gruppen
  // Setzt einen Wert ohne die Listen neu aufzubauen (z. B. während ein Regler gezogen wird)
  function setQuiet(path, value) { setPath(S, path, value); bridge.set(path, value); }
  const groupName = (id) => (id === 'all' ? 'Alle' : (S.logo.groups.find((g) => g.id === id) || {}).name || id);

  function setLogoGroup(id) {
    if (id !== 'all' && !S.logo.groups.some((g) => g.id === id)) return;
    set('logo.activeGroup', id);
    if (id === 'all') return;
    // DJ-Wechsel: sofort auf ein Logo der neuen Gruppe umschalten
    const cur = S.logo.items[S.logo.selected];
    if (!cur || cur.group !== id) {
      const inG = S.logo.items.map((it, i) => [it, i]).filter(([it]) => it.group === id);
      const pick = inG.find(([it]) => it.role === 'base' || it.active) || inG[0];
      set('logo.selected', pick ? pick[1] : -1);
    }
  }

  function renderGroups() {
    const box = $('groupTabs');
    box.innerHTML = '';
    const count = (id) => S.logo.items.filter((it) => id === 'all' || it.group === id).length;
    for (const g of [{ id: 'all', name: 'Alle' }, ...S.logo.groups]) {
      const b = document.createElement('button');
      b.className = S.logo.activeGroup === g.id ? 'active' : '';
      b.innerHTML = `${esc(g.name)}<small>${count(g.id)}</small>`;
      b.onclick = () => setLogoGroup(g.id);
      box.append(b);
    }
    const add = document.createElement('button');
    add.textContent = '+ Gruppe';
    add.title = 'Neue Logo-Gruppe anlegen (z. B. pro DJ oder Event)';
    add.onclick = () => {
      const id = 'g' + Date.now().toString(36);
      set('logo.groups', [...S.logo.groups, { id, name: `Gruppe ${S.logo.groups.length + 1}` }]);
      setLogoGroup(id);
      $('groupName').focus();
      $('groupName').select();
    };
    box.append(add);
    const editable = S.logo.activeGroup !== 'all';
    $('groupEdit').style.display = editable ? '' : 'none';
    if (editable && document.activeElement !== $('groupName')) $('groupName').value = groupName(S.logo.activeGroup);
    $('groupDelete').disabled = S.logo.activeGroup === 'club';
  }
  function renameGroup() {
    const name = $('groupName').value.trim();
    if (!name || S.logo.activeGroup === 'all') return;
    set('logo.groups', S.logo.groups.map((g) => (g.id === S.logo.activeGroup ? { ...g, name } : g)));
  }
  $('groupRename').onclick = renameGroup;
  $('groupName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { renameGroup(); e.target.blur(); } });
  $('groupDelete').onclick = () => {
    const id = S.logo.activeGroup;
    if (id === 'all' || id === 'club') return;
    set('logo.items', S.logo.items.map((it) => (it.group === id ? { ...it, group: 'club' } : it)));
    set('logo.groups', S.logo.groups.filter((g) => g.id !== id));
    set('logo.activeGroup', 'all');
  };

  // ---- Logo-Rotation: Basis = immer, DJ = zuschaltbar
  const FX_LABELS = {
    bounce: 'Elastic-Bounce', flash: 'Beat-Glow', strobe: 'Beat-Strobe', rgb: 'RGB-Glitch', slice: 'Slice-Glitch', pixel: 'Pixel-Mosaik',
    shake: 'Beat-Shake', split: 'Twin-Split', outline: 'Neon-Outline', echo: 'Echo/Ghost', scan: 'Scanlines', flip: '3D-Flip', wobble: 'Wackeln',
  };
  const INTROS = [['none', '– kein Auftritt –'], ['flash', 'Flash'], ['rgb', 'RGB-Glitch'], ['bounce', 'Bounce'], ['flip', '3D-Flip'], ['strobe', 'Strobe'], ['pixel', 'Pixel-Auflösung']];
  const newLogoFields = () => ({
    role: 'dj', active: true, invert: false, scale: 1,
    key: { on: false, color: '#000000', tol: 0.25, soft: 0.15 },
    fx: { custom: false, list: [], boost: 1, intro: 'none' },
  });
  // identisch zum Output: NUR Basis + zugeschaltete DJ-Logos, Gruppen-Filter gilt für beide
  function inRotation(it) {
    if (!it) return false;
    const g = S.logo.activeGroup || 'all';
    const on = it.role === 'base' || (it.role === 'dj' && it.active === true);
    return on && (g === 'all' || it.group === g);
  }
  let editIdx = S.logo.selected;
  // Logo ändern; quiet = Liste nicht neu aufbauen (Regler ziehen), Output-Update leicht verzögert (Neuberechnung kostet Zeit)
  let updTimer = null;
  function updItem(idx, fn, quiet) {
    const items = clone(S.logo.items);
    if (!items[idx]) return;
    fn(items[idx]);
    if (!quiet) { set('logo.items', items); return; }
    setPath(S, 'logo.items', items);
    clearTimeout(updTimer);
    updTimer = setTimeout(() => bridge.set('logo.items', S.logo.items), 120);
  }

  function renderLogos() {
    renderGroups();
    const box = $('logoList');
    box.innerHTML = '';
    const ag = S.logo.activeGroup;
    if (editIdx >= S.logo.items.length) editIdx = -1;
    const stop = (el) => { for (const ev of ['click', 'pointerdown', 'dblclick']) el.addEventListener(ev, (e) => e.stopPropagation()); };
    const add = (label, idx, item) => {
      const it = document.createElement('div');
      it.className = 'logo-item' + (S.logo.selected === idx ? ' live' : '') + (editIdx === idx && item ? ' active' : '');
      it.dataset.idx = idx;
      const go = document.createElement('button');
      go.className = 'go' + (S.logo.selected === idx ? ' on' : '');
      go.textContent = '▶';
      go.title = item ? 'Jetzt auf die Wand' : 'Kein Logo zeigen';
      go.onclick = (e) => { e.stopPropagation(); set('logo.selected', idx); };
      it.append(go);
      const th = document.createElement('div');
      th.className = 'thumb';
      if (item) {
        th.style.backgroundImage = `url("${thumbUrl(item)}")`;
        if (item.invert) th.style.filter = 'invert(1)';
      }
      const name = document.createElement('span');
      name.className = 'nm';
      name.textContent = (item ? `${idx + 1}. ` : '') + (item && item.type === 'text' ? 'Ⓣ ' : '') + label;
      name.title = label;
      it.append(th, name);
      if (item) {
        const role = document.createElement('button');
        role.className = 'role ' + (item.role === 'base' ? 'base' : 'dj');
        role.textContent = item.role === 'base' ? 'BASIS' : 'DJ';
        role.title = item.role === 'base' ? 'Basis-Logo: immer in der Rotation (Klick = zuschaltbar machen)' : 'Zuschaltbares DJ-Logo (Klick = zum Basis-Logo machen)';
        stop(role);
        role.onclick = () => updItem(idx, (x) => { x.role = x.role === 'base' ? 'dj' : 'base'; if (x.role === 'dj') x.active = true; });
        it.append(role);
        const act = document.createElement('label');
        act.className = 'act';
        act.title = item.role === 'base' ? 'Basis-Logos sind immer aktiv' : 'Für dieses Set zuschalten (in der Rotation)';
        act.innerHTML = `<input type="checkbox"${item.role === 'base' || item.active ? ' checked' : ''}${item.role === 'base' ? ' disabled' : ''}>`;
        stop(act);
        act.querySelector('input').onchange = (e) => updItem(idx, (x) => { x.active = e.target.checked; });
        const dot = document.createElement('span');
        dot.className = 'dot' + (inRotation(item) ? ' on' : '');
        dot.title = inRotation(item) ? 'In der Rotation' : 'Nicht in der Rotation';
        it.append(act, dot);
      }
      it.onclick = () => { if (item) { editIdx = idx; renderLogos(); } else set('logo.selected', -1); };
      box.append(it);
    };
    add('Kein Logo', -1, null);
    S.logo.items.forEach((l, i) => { if (ag === 'all' || l.group === ag) add(l.name, i, l); });
    const rot = S.logo.items.map((l, i) => [l, i]).filter(([l]) => inRotation(l));
    $('logoRot').innerHTML = '<b>Rotation:</b> ' + (rot.length
      ? rot.map(([l, i]) => `<span>${i + 1}. ${esc(l.name.replace(/.(png|jpe?g|webp|gif|bmp|svg)$/i, ''))}</span>`).join(' → ')
      : '<i>leer – keine Basis- oder zugeschalteten Logos</i>');
    renderLogoDetail();
  }

  function updateLogoLive() {
    document.querySelectorAll('#logoList .logo-item').forEach((el) => {
      const on = +el.dataset.idx === S.logo.selected;
      el.classList.toggle('live', on);
      el.querySelector('.go').classList.toggle('on', on);
    });
  }

  // ---- Detail-Editor für das angeklickte Logo
  const srcImgs = new Map();   // Original-Bilder für Vorschau/Pipette
  function srcImage(item, cb) {
    if (item.type === 'text') return cb(TextLogo.render(item));
    let im = srcImgs.get(item.url);
    if (im && im.complete && im.naturalWidth) return cb(im);
    if (!im) { im = new Image(); im.src = item.url; srcImgs.set(item.url, im); }
    im.addEventListener('load', () => cb(im), { once: true });
  }
  // gleiche Reihenfolge wie im Output: 1. Chroma-Key 2. Invertieren (Alpha bleibt)
  function drawLogoPreview(item, cv) {
    srcImage(item, (img) => {
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const sc = Math.min(cv.width / iw, cv.height / ih);
      const w = Math.max(1, Math.round(iw * sc)), h = Math.max(1, Math.round(ih * sc));
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.clearRect(0, 0, cv.width, cv.height);
      const ox = (cv.width - w) >> 1, oy = (cv.height - h) >> 1;
      g.drawImage(img, ox, oy, w, h);
      cv._map = { ox, oy, w, h, img };
      const K = item.key && item.key.on ? item.key : null;
      if (!K && !item.invert && !S.logo.lumaKey) return;
      const id = g.getImageData(ox, oy, w, h), d = id.data;
      let kr = 0, kg = 0, kb = 0, th = 0, soft = 1;
      if (K) { const hx = parseInt(K.color.slice(1), 16); kr = hx >> 16 & 255; kg = hx >> 8 & 255; kb = hx & 255; th = K.tol * 0.75; soft = Math.max(0.004, K.soft * 0.35); }
      for (let i = 0; i < d.length; i += 4) {
        if (K && d[i + 3] > 0) {
          const dist = Math.hypot(d[i] - kr, d[i + 1] - kg, d[i + 2] - kb) / 441.673;
          const f = (dist - th) / soft;
          if (f < 1) d[i + 3] = f <= 0 ? 0 : Math.round(d[i + 3] * f * f * (3 - 2 * f));
        }
        if (S.logo.lumaKey) { const m = Math.max(d[i], d[i + 1], d[i + 2]); d[i + 3] = Math.min(d[i + 3], m < 24 ? 0 : Math.min(255, (m - 24) * 1.6)); }
        if (item.invert && d[i + 3] > 0) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }
      }
      g.putImageData(id, ox, oy);
    });
  }

  let pipette = false;
  function renderLogoDetail() {
    const box = $('logoDetail');
    const item = S.logo.items[editIdx];
    if (!item) {
      box.innerHTML = '<h2 class="sub">Logo bearbeiten</h2><div class="hint">Links ein Logo anklicken, um Rolle, Chroma-Key, Invertieren, Größe und eigene Effekte einzustellen.</div>';
      return;
    }
    const idx = editIdx;
    const K = item.key || { on: false, color: '#000000', tol: 0.25, soft: 0.15 };
    const F = item.fx || { custom: false, list: [], boost: 1, intro: 'none' };
    box.innerHTML = `
      <h2 class="sub">Logo ${idx + 1} bearbeiten</h2>
      <div class="row"><input type="text" class="txt grow" id="ldName" maxlength="60"><button id="ldDel" title="Logo aus der Liste entfernen">🗑</button></div>
      <canvas id="ldPrev" class="ld-prev${pipette ? ' picking' : ''}" width="420" height="150" title="Vorschau mit Transparenz (Schachbrett)"></canvas>
      <div class="seg" id="ldRole">
        <button data-v="base"${item.role === 'base' ? ' class="on"' : ''}>Basis · immer aktiv</button>
        <button data-v="dj"${item.role !== 'base' ? ' class="on"' : ''}>Zuschaltbar (DJ)</button>
      </div>
      <div class="row">
        <label class="chk"${item.role === 'base' ? ' style="opacity:.4"' : ''}><input type="checkbox" id="ldActive"${item.role === 'base' || item.active ? ' checked' : ''}${item.role === 'base' ? ' disabled' : ''}> Aktiv (in Rotation)</label>
        <select id="ldGroup" class="grow" title="Gruppe"></select>
      </div>
      <div class="row">
        <label class="chk"><input type="checkbox" id="ldInv"${item.invert ? ' checked' : ''}> Invertieren</label>
        ${item.type === 'text' ? '<button id="ldText" class="grow">✎ Text bearbeiten</button>' : ''}
      </div>
      <div class="ctl"><label>Einzelgröße <output id="ldScaleO"></output></label><input type="range" id="ldScale" min="0.2" max="2" step="0.05"></div>

      <h2 class="sub">Chroma-Key <small>Hintergrundfarbe entfernen</small></h2>
      <div class="row">
        <label class="chk"><input type="checkbox" id="ldKey"${K.on ? ' checked' : ''}> Aktiv</label>
        <button class="kc" data-c="#000000" style="background:#000" title="Schwarz"></button>
        <button class="kc" data-c="#ffffff" style="background:#fff" title="Weiß"></button>
        <button class="kc" data-c="#00ff00" style="background:#0f0" title="Grün"></button>
        <button class="kc" data-c="#0000ff" style="background:#00f" title="Blau"></button>
        <input type="color" id="ldKeyCol" value="${K.color}" title="Freie Farbwahl">
        <button id="ldPip" class="${pipette ? 'primary' : ''}" title="Pipette: dann in die Vorschau klicken">🎯 Pipette</button>
      </div>
      <div class="ctl"><label>Stärke / Toleranz <output id="ldTolO"></output></label><input type="range" id="ldTol" min="0" max="1" step="0.01"></div>
      <div class="ctl"><label>Kanten-Weichheit <output id="ldSoftO"></output></label><input type="range" id="ldSoft" min="0" max="1" step="0.01"></div>
      <div class="hint">Reihenfolge: erst Chroma-Key (Hintergrund → transparent), dann Invertieren der sichtbaren Pixel.</div>

      <h2 class="sub">Effekte dieses Logos</h2>
      <div class="row">
        <select id="ldFxMode" class="grow">
          <option value="0">Globale Akzent-Effekte verwenden</option>
          <option value="1">Eigene Effekte für dieses Logo</option>
        </select>
      </div>
      <div class="fxgrid" id="ldFxList"${F.custom ? '' : ' hidden'}></div>
      <div class="ctl"><label>Effekt-Intensität <output id="ldBoostO"></output></label><input type="range" id="ldBoost" min="0.3" max="2" step="0.05"></div>
      <div class="row"><span class="hint" style="min-width:110px">Auftritt</span><select id="ldIntro" class="grow"></select></div>
      <div class="hint">Auftritt = Effekt, mit dem das Logo jedes Mal erscheint (Rotation, ▶, Szene).</div>`;

    const $$ = (id) => box.querySelector('#' + id);
    $$('ldName').value = item.name;
    $$('ldName').onchange = (e) => updItem(idx, (x) => { x.name = e.target.value.trim() || x.name; });
    $$('ldDel').onclick = () => {
      const items = S.logo.items.filter((_, k) => k !== idx);
      let sel = S.logo.selected;
      if (sel === idx) sel = -1; else if (sel > idx) sel--;
      set('logo.selected', -1);
      set('logo.items', items);
      set('logo.selected', sel);
      editIdx = -1;
      renderLogos();
    };
    const prev = $$('ldPrev');
    drawLogoPreview(item, prev);
    prev.onclick = (e) => {
      if (!pipette || !prev._map) return;
      const r = prev.getBoundingClientRect();
      const px = (e.clientX - r.left) * (prev.width / r.width), py = (e.clientY - r.top) * (prev.height / r.height);
      const m = prev._map;
      const u = (px - m.ox) / m.w, v = (py - m.oy) / m.h;
      if (u < 0 || u > 1 || v < 0 || v > 1) return;
      // Farbe aus dem Originalbild lesen (nicht aus der bereits gekeyten Vorschau)
      const t = document.createElement('canvas');
      t.width = t.height = 1;
      const iw = m.img.naturalWidth || m.img.width, ih = m.img.naturalHeight || m.img.height;
      t.getContext('2d').drawImage(m.img, Math.floor(u * iw), Math.floor(v * ih), 1, 1, 0, 0, 1, 1);
      const p = t.getContext('2d').getImageData(0, 0, 1, 1).data;
      const hex = '#' + [p[0], p[1], p[2]].map((x) => x.toString(16).padStart(2, '0')).join('');
      pipette = false;
      updItem(idx, (x) => { x.key = { ...K, on: true, color: hex }; });
    };
    box.querySelectorAll('#ldRole button').forEach((b) => { b.onclick = () => updItem(idx, (x) => { x.role = b.dataset.v; if (x.role === 'dj' && x.active === undefined) x.active = true; }); });
    $$('ldActive').onchange = (e) => updItem(idx, (x) => { x.active = e.target.checked; });
    const gs = $$('ldGroup');
    for (const g of S.logo.groups) { const o = document.createElement('option'); o.value = g.id; o.textContent = 'Gruppe: ' + g.name; gs.append(o); }
    gs.value = item.group || 'club';
    gs.onchange = () => updItem(idx, (x) => { x.group = gs.value; });
    $$('ldInv').onchange = (e) => updItem(idx, (x) => { x.invert = e.target.checked; });
    if ($$('ldText')) $$('ldText').onclick = () => openTextEditor(idx);
    // Regler (quiet → flüssig ziehen)
    const slider = (id, val, fmt, apply) => {
      const el = $$(id), out = $$(id + 'O');
      el.value = val;
      out.textContent = fmt(val);
      el.addEventListener('input', () => {
        const v = parseFloat(el.value);
        out.textContent = fmt(v);
        updItem(idx, (x) => apply(x, v), true);
        drawLogoPreview(S.logo.items[idx], prev);
      });
      el.addEventListener('change', () => { bridge.set('logo.items', S.logo.items); renderLogos(); });
    };
    const pct = (v) => Math.round(v * 100) + ' %';
    slider('ldScale', (item.scale != null ? item.scale : 1), pct, (x, v) => { x.scale = v; });
    slider('ldTol', K.tol, pct, (x, v) => { x.key = { ...(x.key || K), on: true, tol: v }; });
    slider('ldSoft', K.soft, pct, (x, v) => { x.key = { ...(x.key || K), on: true, soft: v }; });
    slider('ldBoost', (F.boost != null ? F.boost : 1), pct, (x, v) => { x.fx = { ...(x.fx || F), boost: v }; });
    $$('ldKey').onchange = (e) => updItem(idx, (x) => { x.key = { ...K, on: e.target.checked }; });
    box.querySelectorAll('.kc').forEach((b) => { b.onclick = () => updItem(idx, (x) => { x.key = { ...K, on: true, color: b.dataset.c }; }); });
    $$('ldKeyCol').onchange = (e) => updItem(idx, (x) => { x.key = { ...K, on: true, color: e.target.value }; });
    $$('ldPip').onclick = () => { pipette = !pipette; renderLogoDetail(); };
    $$('ldFxMode').value = F.custom ? '1' : '0';
    $$('ldFxMode').onchange = (e) => updItem(idx, (x) => {
      const custom = e.target.value === '1';
      // beim Umschalten mit der aktuellen globalen Auswahl starten
      const list = F.list && F.list.length ? F.list : Object.keys(FX_LABELS).filter((k) => S.logo[k] && S.logo[k].on);
      x.fx = { ...F, custom, list };
    });
    const fl = $$('ldFxList');
    for (const [k, label] of Object.entries(FX_LABELS)) {
      const l = document.createElement('label');
      l.className = 'chk';
      l.innerHTML = `<input type="checkbox"${F.list.includes(k) ? ' checked' : ''}> ${label}`;
      l.querySelector('input').onchange = (e) => updItem(idx, (x) => {
        const s = new Set(F.list);
        if (e.target.checked) s.add(k); else s.delete(k);
        x.fx = { ...F, list: [...s] };
      });
      fl.append(l);
    }
    const intro = $$('ldIntro');
    for (const [v, t] of INTROS) { const o = document.createElement('option'); o.value = v; o.textContent = t; intro.append(o); }
    intro.value = F.intro || 'none';
    intro.onchange = () => updItem(idx, (x) => { x.fx = { ...F, intro: intro.value }; });
  }

  $('logoAdd').onclick = async () => {
    const picked = await bridge.pickLogos();
    if (!picked.length) return;
    const items = clone(S.logo.items);
    const grp = S.logo.activeGroup !== 'all' ? S.logo.activeGroup : 'club';
    for (const p of picked) if (!items.some((x) => x.path === p.path)) items.push({ ...newLogoFields(), ...p, group: grp });
    set('logo.items', items);
    editIdx = items.findIndex((x) => x.path === picked[0].path);
    renderLogos();
  };
  $('djAllOff').onclick = () => set('logo.items', S.logo.items.map((it) => (it.role === 'base' ? it : { ...it, active: false })));

  // ------------------------------------------------------------ Szenen
  const SCENE_VISUAL = ['density', 'thickness', 'speed', 'trails', 'glow', 'mirror', 'transition', 'transitionTime', 'transitionHold'];
  const SCENE_LOGO = ['activeGroup', 'selected', 'size', 'x', 'y', 'opacity', 'pump', 'bounce', 'bounceSpeed', 'flash', 'strobe', 'rgb', 'echo', 'scan', 'flip', 'wobble', 'tint', 'cutout',
    'shake', 'pixel', 'slice', 'outline', 'split', 'fxAuto'];

  function saveScene(i) {
    const sc = {
      name: presetDefs()[presetIdx()].name,
      preset: S.visual.preset,
      ...(isCeil() ? { ceilingPreset: S.ceiling.preset } : {}),
      visual: Object.fromEntries(SCENE_VISUAL.map((k) => [k, clone(S.visual[k])])),
      palette: S.palette,
      customColors: clone(S.customColors.list),
      logo: Object.fromEntries(SCENE_LOGO.map((k) => [k, clone(S.logo[k])])),
    };
    const scenes = clone(S.scenes);
    scenes[i] = sc;
    set('scenes', scenes);
  }
  function recallScene(i) {
    const sc = S.scenes[i];
    if (!sc) return;
    for (const k of SCENE_VISUAL) if (k in sc.visual) set('visual.' + k, sc.visual[k]);
    if (sc.customColors) set('customColors.list', sc.customColors);
    set('palette', window.META.paletteId(sc.palette));
    for (const k of SCENE_LOGO) {
      if (!(k in sc.logo)) continue;
      if (k === 'selected' && sc.logo.selected >= S.logo.items.length) continue;
      if (k === 'activeGroup' && sc.logo.activeGroup !== 'all' && !S.logo.groups.some((g) => g.id === sc.logo.activeGroup)) continue;
      set('logo.' + k, sc.logo[k]);
    }
    // Eine Wand-Szene ändert an der Decke nur Farben und Regler, umgekehrt genauso
    if (!isCeil() && !sc.ceilingPreset) set('visual.preset', Math.min(PRESETS.length - 1, sc.preset));
    else if (isCeil() && CEILING.PRESETS.some((p) => p.id === sc.ceilingPreset)) set('ceiling.preset', sc.ceilingPreset);
    const b = document.querySelector(`.scene[data-i="${i}"] .recall`);
    if (b) { b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 200); }
  }
  function renderScenes() {
    const box = $('sceneList');
    box.innerHTML = '';
    for (let i = 0; i < SCENE_SLOTS; i++) {
      const sc = S.scenes[i];
      const row = document.createElement('div');
      row.className = 'scene' + (sc ? '' : ' empty');
      row.dataset.i = i;
      const rc = document.createElement('button');
      rc.className = 'recall';
      rc.innerHTML = `<b>${i + 1}</b>${sc ? esc(sc.name) : 'leer'}`;
      rc.title = sc ? `Szene ${i + 1} abrufen (F${i + 1})` : 'Leerer Slot – mit 💾 speichern';
      rc.onclick = () => recallScene(i);
      const sv = document.createElement('button');
      sv.className = 'save';
      sv.textContent = '💾';
      sv.title = `Aktuellen Zustand in Slot ${i + 1} speichern (Shift+F${i + 1})`;
      sv.onclick = () => saveScene(i);
      const cl = document.createElement('button');
      cl.className = 'clr';
      cl.textContent = '×';
      cl.title = 'Slot leeren';
      cl.onclick = () => { const s = clone(S.scenes); s[i] = null; set('scenes', s); };
      row.append(rc, sv, cl);
      box.append(row);
    }
  }

  // ------------------------------------------------------------ Momentary (Live-FX halten) – absturzsicher
  // heldUi: alles, was gerade gehalten wird (ui-… Maus/Touch, key-… Tastatur, midi-… Controller, latch-… eingerastet)
  const heldUi = new Set();
  const heldSince = new Map();
  const pointerOwner = new Map();   // pointerId → { id, el } – jeder Finger einzeln (Multi-Touch)
  function mom(id, type, on, arg) {
    if (on) { heldUi.add(id); heldSince.set(id, Date.now()); } else { heldUi.delete(id); heldSince.delete(id); }
    bridge.cmd('mom', { id, type, on, arg });
  }
  function releasePointer(pid) {
    const o = pointerOwner.get(pid);
    if (!o) return;
    pointerOwner.delete(pid);
    // erst aus, wenn kein anderer Finger dasselbe Pad hält
    if ([...pointerOwner.values()].some((x) => x.id === o.id)) return;
    o.el.classList.remove('down');
    if (heldUi.has(o.id)) mom(o.id, null, false);
  }
  // Alles Gehaltene loslassen. withLatch = auch eingerastete Pads (Not-Aus / Blackout)
  function releaseAll(withLatch, withMidi) {
    pointerOwner.clear();
    for (const id of [...heldUi]) {
      if (id.startsWith('latch-') && !withLatch) continue;
      if (id.startsWith('midi-') && !withMidi) continue;   // MIDI funktioniert auch ohne Fokus – nicht bei blur lösen
      mom(id, null, false);
    }
    document.querySelectorAll('.down').forEach((b) => b.classList.remove('down'));
    if (withLatch) document.querySelectorAll('.latched').forEach((b) => b.classList.remove('latched'));
  }
  function bindHold(el, id, type, arg) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      pointerOwner.set(e.pointerId, { id, el });
      el.classList.add('down');
      if (!heldUi.has(id)) mom(id, type, true, arg);
    });
    const up = (e) => releasePointer(e.pointerId);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  document.querySelectorAll('[data-mom]').forEach((b) => bindHold(b, 'ui-' + b.dataset.mom, b.dataset.mom));

  // Globale Fangnetze: Finger/Maus irgendwo losgelassen, Fenster verliert Fokus oder wird verdeckt
  window.addEventListener('pointerup', (e) => {
    releasePointer(e.pointerId);
    if (e.pointerType === 'mouse' || !pointerOwner.size) {
      // keine Pointer mehr unten → verwaiste UI-Holds auflösen
      for (const id of [...heldUi]) if (id.startsWith('ui-') && ![...pointerOwner.values()].some((o) => o.id === id)) mom(id, null, false);
      document.querySelectorAll('.down').forEach((b) => { if (![...pointerOwner.values()].some((o) => o.el === b)) b.classList.remove('down'); });
    }
  }, true);
  window.addEventListener('pointercancel', (e) => releasePointer(e.pointerId), true);
  window.addEventListener('blur', () => releaseAll(false, false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(false, false); });
  window.addEventListener('beforeunload', () => bridge.cmd('momReset'));
  // Herzschlag: Output schaltet alles ab, was hier nicht (mehr) als gehalten gemeldet wird.
  // Zusätzlich: UI-/Tasten-Holds nach 60 s automatisch lösen (verlorener Pointer).
  setInterval(() => {
    const now = Date.now();
    for (const [id, t] of heldSince) if ((id.startsWith('ui-') || id.startsWith('key-')) && now - t > 60000) releaseAll(false, false);
    bridge.cmd('momAlive', [...heldUi]);
  }, 300);

  // ------------------------------------------------------------ MIDI
  const ACTIONS = {
    flashLogo:     { label: 'Logo flashen (halten)',      type: 'momentary', arg: 'logo' },
    strobe:        { label: 'Full-Strobe (halten)',       type: 'momentary' },
    blackoutFlash: { label: 'Blackout-Flash (halten)',    type: 'momentary' },
    strobeWhite:   { label: 'White-Strobe (halten)',      type: 'momentary' },
    strobeColor:   { label: 'Color-Strobe (halten)',      type: 'momentary' },
    beatFlash:     { label: 'Beat-Flash (halten)',        type: 'momentary' },
    beatCut:       { label: 'Beat-Cut: Schwarz auf jede Kick (halten)', type: 'momentary' },
    beatCutLatch:  { label: 'Beat-Cut an/aus',            type: 'latch', fx: 'beatCut' },
    washClean:     { label: 'Putzlicht an/aus',           type: 'trigger' },
    washC1:        { label: 'Dauerfarbe 1 an/aus',        type: 'trigger' },
    washC2:        { label: 'Dauerfarbe 2 an/aus',        type: 'trigger' },
    rgbBurst:      { label: 'RGB-Glitch-Burst (halten)',  type: 'momentary' },
    preset:        { label: 'Preset starten',             type: 'trigger', arg: 'preset' },
    ...(IS_WEB ? {} : {
      roomLaunch:    { label: 'Raum: Wand → Decke',         type: 'trigger' },
      roomImpact:    { label: 'Raum: Decke → Wand',         type: 'trigger' },
      roomPing:      { label: 'Raum: Ping-Pong',            type: 'trigger' },
      clip:          { label: 'Clip / Meme abspielen',      type: 'clip', arg: 'clip' },
      shot:          { label: 'Decken-Flash abfeuern',      type: 'trigger', arg: 'shot' },
      ceilingPreset: { label: 'Decken-Preset starten',      type: 'trigger', arg: 'ceilingPreset' },
    }),
    palette:       { label: 'Farbpalette aktivieren',     type: 'trigger', arg: 'palette' },
    scene:         { label: 'Szene abrufen',              type: 'trigger', arg: 'scene' },
    genre:         { label: 'Genre-Profil aktivieren',    type: 'trigger', arg: 'genre' },
    logoSelect:    { label: 'Logo auswählen',             type: 'trigger', arg: 'logoNone' },
    logoNext:      { label: 'Nächstes Logo',              type: 'trigger' },
    logoGroup:     { label: 'Logo-Gruppe aktivieren',     type: 'trigger', arg: 'group' },
    next:          { label: 'Nächstes Preset',            type: 'trigger' },
    prev:          { label: 'Vorheriges Preset',          type: 'trigger' },
    tap:           { label: 'Tap-Beat',                   type: 'trigger' },
    blackout:      { label: 'Blackout an/aus',            type: 'trigger' },
    auto:          { label: 'Auto-Switch an/aus',         type: 'trigger' },
    logoAuto:      { label: 'Auto-Logo an/aus',           type: 'trigger' },
    brightness:    { label: 'Regler: Master-Helligkeit',  type: 'value', path: 'master.brightness', min: 0, max: 1 },
    bgBrightness:  { label: 'Regler: Hintergrund-Helligkeit', type: 'value', path: 'master.bgBrightness', min: 0, max: 1 },
    filter:        { label: 'Regler: Effekt-Filter (DJ)', type: 'value', path: 'master.filter', min: 0, max: 1 },
    logoBrightness: { label: 'Regler: Logo-Helligkeit',   type: 'value', path: 'master.logoBrightness', min: 0, max: 1 },
    ...(IS_WEB ? {} : {
      beamWidth:   { label: 'Regler: Decken-Balken-Stärke', type: 'value', path: 'ceiling.beamWidth', min: 0.25, max: 3 },
      beamSpeed:   { label: 'Regler: Decken-Balken-Tempo',  type: 'value', path: 'ceiling.beamSpeed', min: 0.25, max: 3 },
    }),
    density:       { label: 'Regler: Dichte',             type: 'value', path: 'visual.density', min: 0, max: 1 },
    thickness:     { label: 'Regler: Linienstärke',       type: 'value', path: 'visual.thickness', min: 0, max: 1 },
    speed:         { label: 'Regler: Tempo',              type: 'value', path: 'visual.speed', min: 0, max: 1 },
    trails:        { label: 'Regler: Nachleuchten',       type: 'value', path: 'visual.trails', min: 0, max: 1 },
    glow:          { label: 'Regler: Glow',               type: 'value', path: 'visual.glow', min: 0, max: 1 },
    logoSize:      { label: 'Regler: Logo-Größe',         type: 'value', path: 'logo.size', min: 0.05, max: 1 },
    gain:          { label: 'Regler: Gain',               type: 'value', path: 'audio.gain', min: -24, max: 24 },
    strobeRate:    { label: 'Regler: Strobe-Frequenz',    type: 'value', path: 'fx.strobeRate', min: 2, max: 25, round: true },
    cutMs:         { label: 'Regler: Beat-Cut-Dauer',     type: 'value', path: 'fx.cutMs', min: 50, max: 400, round: true },
    washFade:      { label: 'Regler: Putzlicht-Fade-Zeit', type: 'value', path: 'wash.fade', min: 1, max: 10 },
  };
  function argOptions(kind) {
    switch (kind) {
      case 'logo': return S.logo.items.map((l, i) => [i, `${i + 1}. ${l.name}`]);
      case 'logoNone': return [[-1, 'Kein Logo'], ...S.logo.items.map((l, i) => [i, `${i + 1}. ${l.name}`])];
      case 'preset': return PRESETS.map((p, i) => [i, `${i + 1}. ${p.name}`]);
      case 'clip': return S.clips.items.length ? S.clips.items.map((c) => [c.id, c.name]) : [['', '– noch kein Clip geladen –']];
      case 'shot': return S.ceiling.shots.map((s, i) => [i, `${i + 1}. ${s.name}`]);
      case 'ceilingPreset': return CEILING.PRESETS.map((p) => [p.id, p.name]);
      case 'palette': return PALETTES.map((p) => [p.id, p.name]);
      case 'scene': return Array.from({ length: SCENE_SLOTS }, (_, i) => [i, `Szene ${i + 1}`]);
      case 'genre': return GENRES.map((g) => [g.id, g.name]);
      case 'group': return [['all', 'Alle'], ...S.logo.groups.map((g) => [g.id, g.name])];
      default: return [];
    }
  }
  const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'H'];
  const trigLabel = (t) => (!t ? '— nicht belegt —'
    : t.kind === 'note' ? `${NOTE[t.num % 12]}${Math.floor(t.num / 12) - 1} · Ch${t.ch}` : `CC ${t.num} · Ch${t.ch}`);

  let midiAccess = null;
  let learnId = null;
  const midiState = new Map(); // mapping-id → letzter on-Zustand (für CC-Flanken)

  function renderMidiMaps() {
    const box = $('midiMaps');
    if (!box) return;
    if (midiAccess) midiChip();
    box.innerHTML = '';
    if (!S.midi.mappings.length) {
      box.innerHTML = '<div class="hint">Noch keine Zuordnungen. „+ Neue Zuordnung“ klicken.</div>';
      return;
    }
    S.midi.mappings.forEach((m) => {
      const row = document.createElement('div');
      row.className = 'map-row';
      row.dataset.id = m.id;
      const act = document.createElement('select');
      for (const [k, d] of Object.entries(ACTIONS)) {
        const o = document.createElement('option');
        o.value = k; o.textContent = d.label;
        act.append(o);
      }
      act.value = m.action;
      act.onchange = () => updateMap(m.id, { action: act.value, arg: (argOptions(ACTIONS[act.value].arg)[0] || [null])[0] });
      const argSel = document.createElement('select');
      const def = ACTIONS[m.action] || {};
      const opts = argOptions(def.arg);
      if (!opts.length) { argSel.disabled = true; argSel.innerHTML = '<option>–</option>'; }
      for (const [v, l] of opts) {
        const o = document.createElement('option');
        o.value = String(v); o.textContent = l;
        argSel.append(o);
      }
      if (opts.length) argSel.value = String(m.arg);
      argSel.onchange = () => {
        const raw = argSel.value;
        updateMap(m.id, { arg: ['palette', 'genre', 'group', 'ceilingPreset', 'clip'].includes(def.arg) ? raw : Number(raw) });
      };
      const trig = document.createElement('div');
      trig.className = 'trig' + (m.trigger ? '' : ' none');
      trig.textContent = trigLabel(m.trigger);
      const learn = document.createElement('button');
      learn.className = 'learn' + (learnId === m.id ? ' on' : '');
      learn.textContent = learnId === m.id ? 'Drücken…' : 'Learn';
      learn.onclick = () => { learnId = learnId === m.id ? null : m.id; renderMidiMaps(); };
      const del = document.createElement('button');
      del.textContent = '×';
      del.title = 'Zuordnung löschen';
      del.onclick = () => set('midi.mappings', S.midi.mappings.filter((x) => x.id !== m.id));
      row.append(act, argSel, trig, learn, del);
      box.append(row);
    });
  }
  function updateMap(id, patch) {
    set('midi.mappings', S.midi.mappings.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }
  const newId = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  $('midiAdd').onclick = () => {
    const m = { id: newId(), action: 'flashLogo', arg: 0, trigger: null };
    set('midi.mappings', [...S.midi.mappings, m]);
    learnId = m.id;
    renderMidiMaps();
  };
  $('midiQuick').onclick = () => {
    const add = Array.from({ length: 8 }, (_, i) => ({ id: newId() + i, action: 'preset', arg: i, trigger: null }));
    set('midi.mappings', [...S.midi.mappings, ...add]);
  };
  $('midiClips').onclick = () => {
    const has = new Set(S.midi.mappings.filter((m) => m.action === 'clip').map((m) => m.arg));
    const add = S.clips.items.filter((c) => !has.has(c.id)).map((c, i) => ({ id: newId() + i, action: 'clip', arg: c.id, trigger: null }));
    if (add.length) set('midi.mappings', [...S.midi.mappings, ...add]);
  };
  $('midiShots').onclick = () => {
    const add = S.ceiling.shots.map((_, i) => ({ id: newId() + i, action: 'shot', arg: i, trigger: null }));
    set('midi.mappings', [...S.midi.mappings, ...add]);
  };

  function renderMidiInputs() {
    const sel = $('midiInput');
    sel.innerHTML = '';
    const opts = [['all', 'Alle MIDI-Eingänge']];
    if (midiAccess) for (const inp of midiAccess.inputs.values()) opts.push([inp.id, inp.name + (inp.state === 'connected' ? '' : ' (getrennt)')]);
    if (!opts.some(([id]) => id === S.midi.input)) opts.push([S.midi.input, '(Gerät nicht verbunden)']);
    for (const [id, l] of opts) {
      const o = document.createElement('option');
      o.value = id; o.textContent = l;
      sel.append(o);
    }
    sel.value = S.midi.input;
    midiChip();
  }
  $('midiInput').addEventListener('change', (e) => { set('midi.input', e.target.value); attachMidi(); });

  function attachMidi() {
    if (!midiAccess) return;
    for (const inp of midiAccess.inputs.values()) {
      inp.onmidimessage = (S.midi.input === 'all' || S.midi.input === inp.id) ? (e) => onMidi(e, inp) : null;
    }
  }

  let ledTimer = null;
  function onMidi(e, inp) {
    const [st, d1, d2 = 0] = e.data;
    const type = st & 0xf0, ch = (st & 0x0f) + 1;
    let kind, on, val;
    if (type === 0x90 && d2 > 0) { kind = 'note'; on = true; val = d2 / 127; }
    else if (type === 0x80 || (type === 0x90 && d2 === 0)) { kind = 'note'; on = false; val = 0; }
    // Fader erreichen am Anschlag oft nur 1 bzw. 126: Endbereiche einrasten, damit 0 % wirklich schwarz und 100 % voll ist
    else if (type === 0xb0) { kind = 'cc'; on = d2 >= 64; val = d2 <= 1 ? 0 : d2 >= 126 ? 1 : (d2 - 1) / 125; }
    else return; // Clock, Aftertouch, … ignorieren

    const led = $('midiLed');
    midiHit();
    led.style.background = 'var(--acc)'; led.style.color = '#000';
    clearTimeout(ledTimer);
    ledTimer = setTimeout(() => { led.style.background = ''; led.style.color = ''; }, 80);
    $('midiLast').textContent = `${inp.name}: ${kind === 'note' ? `Note ${trigLabel({ kind, num: d1, ch })} ${on ? 'an' : 'aus'} (Vel ${d2})` : `CC ${d1} = ${d2} · Ch${ch}`}`;

    if (learnId) {
      if (kind === 'note' && !on) return;
      const id = learnId;
      learnId = null;
      updateMap(id, { trigger: { kind, ch, num: d1 } });
      return;
    }
    for (const m of S.midi.mappings) {
      const t = m.trigger;
      if (!t || t.kind !== kind || t.num !== d1 || t.ch !== ch) continue;
      runAction(m, kind, on, val);
      const row = document.querySelector(`.map-row[data-id="${m.id}"]`);
      if (row) { row.classList.add('hit'); setTimeout(() => row.classList.remove('hit'), 120); }
    }
  }

  function runAction(m, kind, on, val) {
    const def = ACTIONS[m.action];
    if (!def) return;
    if (def.type === 'value') {
      let v = def.min + val * (def.max - def.min);
      if (def.round) v = Math.round(v);
      set(def.path, v);
      return;
    }
    const was = midiState.get(m.id) || false;
    midiState.set(m.id, on);
    if (def.type === 'clip') {                  // Verhalten folgt dem Modus des Clips
      const c = S.clips.items.find((x) => x.id === m.arg);
      if (!c || (on === was && kind === 'cc')) return;
      if (c.mode === 'hold') mom('midi-' + m.id, 'clip', on, c.id);
      else if (on) fireClip(c);
      return;
    }
    if (def.type === 'momentary') {
      if (on === was && kind === 'cc') return;
      mom('midi-' + m.id, m.action, on, m.arg);
      return;
    }
    if (def.type === 'latch') {                 // wie das Dauer-An-Pad: jeder Druck schaltet um
      if (on && !(kind === 'cc' && was)) toggleLatch(def.fx);
      return;
    }
    if (!on || (kind === 'cc' && was)) return; // Trigger nur auf steigender Flanke
    switch (m.action) {
      case 'preset': set('visual.preset', Math.min(PRESETS.length - 1, m.arg | 0)); break;
      case 'shot': fireShot(m.arg | 0); break;
      case 'roomLaunch': fireRoom('launch'); break;
      case 'roomImpact': fireRoom('impact'); break;
      case 'roomPing': fireRoom('ping'); break;
      case 'ceilingPreset': set('ceiling.preset', m.arg); break;
      case 'palette': set('palette', window.META.paletteId(m.arg)); break;
      case 'scene': recallScene(m.arg | 0); break;
      case 'genre': { const g = GENRES.find((x) => x.id === m.arg); if (g) applyGenre(g); break; }
      case 'logoSelect': if (m.arg < S.logo.items.length) set('logo.selected', m.arg); break;
      case 'logoNext': bridge.cmd('logoNext'); break;
      case 'logoGroup': setLogoGroup(m.arg); break;
      case 'next': bridge.cmd('next'); break;
      case 'prev': bridge.cmd('prev'); break;
      case 'tap': bridge.cmd('tap'); flashTap(); break;
      case 'blackout': set('master.blackout', !S.master.blackout); break;
      case 'auto': set('auto.enabled', !S.auto.enabled); break;
      case 'logoAuto': set('logo.auto.enabled', !S.logo.auto.enabled); break;
      case 'washClean': toggleWash('clean'); break;
      case 'washC1': toggleWash('c1'); break;
      case 'washC2': toggleWash('c2'); break;
    }
  }

  async function initMidi() {
    if (!navigator.requestMIDIAccess) { $('midiLast').textContent = 'Web MIDI wird nicht unterstützt.'; midiChip('wird hier nicht unterstützt'); return; }
    try {
      midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      midiAccess.onstatechange = () => { renderMidiInputs(); attachMidi(); };
      renderMidiInputs();
      attachMidi();
      if (!midiAccess.inputs.size) $('midiLast').textContent = 'Kein MIDI-Gerät gefunden – Gerät anschließen, es wird automatisch erkannt.';
    } catch (err) {
      $('midiLast').textContent = 'MIDI nicht verfügbar: ' + (err.message || err);
      midiChip('nicht verfügbar (' + (err.message || err) + ')');
    }
  }

  // ------------------------------------------------------------ Audio-Geräte
  let devices = [];
  function renderDevices() {
    const sel = $('device');
    sel.innerHTML = '';
    const opts = [
      ...(IS_WEB ? [] : [{ id: '__loopback__', label: PLATFORM === 'win32' ? '🔊 System-Sound (Windows-Loopback)' : '🔊 System-Sound (PulseAudio/PipeWire-Monitor)' }]),
      { id: 'default', label: IS_WEB ? '🎤 Mikrofon / USB-Audio (Standard)' : '🎤 Standard-Aufnahmegerät' },
      ...devices.filter((d) => d.id !== 'default').map((d) => ({ id: d.id, label: '🎤 ' + d.label })),
      { id: '__none__', label: '⛔ Kein Audio' },
    ];
    if (!opts.some((o) => o.id === S.audio.deviceId)) opts.push({ id: S.audio.deviceId, label: '(Gerät nicht verfügbar)' });
    for (const o of opts) {
      const op = document.createElement('option');
      op.value = o.id;
      op.textContent = o.label;
      sel.append(op);
    }
    sel.value = S.audio.deviceId;
  }
  $('device').addEventListener('change', (e) => set('audio.deviceId', e.target.value));

  // ------------------------------------------------------------ Befehle & Output-Fenster
  document.querySelectorAll('[data-cmd]').forEach((b) => (b.onclick = () => bridge.cmd(b.dataset.cmd)));
  $('blackout').onclick = () => {
    // Blackout ist zugleich Not-Aus für alle Flashes (auch eingerastete)
    releaseAll(true, true);
    bridge.cmd('momReset');
    set('master.blackout', !S.master.blackout);
  };

  document.querySelectorAll('[data-size]').forEach((b) => (b.onclick = () => {
    const [w, h] = b.dataset.size.split('x').map(Number);
    $('outW').value = w; $('outH').value = h;
    bridge.win('size', { w, h });
  }));
  $('outApply').onclick = () => bridge.win('size', { w: +$('outW').value, h: +$('outH').value });
  $('outShow').onclick = () => bridge.win('show');
  $('outCenter').onclick = () => bridge.win('center');
  $('outUnanchor').onclick = () => bridge.win('unanchor');
  // Verankerung des Output-Fensters (Vollbild auf Monitor) und „Nicht stören“ unter Linux
  if (bridge.onAnchor) bridge.onAnchor((d) => {
    $('outAnchorBox').hidden = !d.on && !d.missing;
    $('outAnchor').textContent = d.on ? `🔒 Verankert auf Monitor ${d.display + 1} (${d.size}) – immer zuoberst, ohne Maus, kein Bildschirmschoner`
      : '⚠ Verankerter Monitor nicht gefunden – das Bild liegt auf ihm, sobald er wieder angeschlossen ist';
    const n = d.dnd || {};
    $('outDnd').textContent = n.state === 'on' ? `🔕 Systemmeldungen unterdrückt (${n.desk}) – nach dem Lösen bzw. Beenden wieder wie vorher`
      : n.state === 'err' ? '⚠ ' + n.text
      : n.state === 'manual' ? `Auf diesem Desktop (${n.desk || 'unbekannt'}) kann die App Meldungen nicht selbst abschalten – bitte dort „Nicht stören“ einschalten.`
      : n.state === 'idle' && n.desk ? `Desktop: ${n.desk} – Meldungen werden beim Verankern unterdrückt.` : '';
  });
  $('outDisplay').onclick = () => bridge.win('display', +$('displays').value);

  // ------------------------------------------------------------ Spout-Ausgabe (nur Windows)
  let spout = { supported: false, active: false };
  function renderSpout() {
    const z = isCeil() ? CEILING.size(S.ceiling) : null;
    const C = z ? { ...S.output.spout, width: z.w, height: z.h } : S.output.spout;
    for (const id of ['spoutW', 'spoutH', 'spoutSize']) $(id).disabled = !!z;
    document.documentElement.classList.toggle('spout-on', !!spout.active);
    for (const [id, v] of [['spoutName', C.name], ['spoutW', C.width], ['spoutH', C.height]]) {
      if (document.activeElement !== $(id)) $(id).value = v;
    }
    $('spoutPreview').style.display = C.preview ? '' : 'none';
    const el = $('spoutState');
    el.className = 'hint' + (spout.error ? ' err' : spout.active ? ' ok' : '');
    el.textContent = spout.error
      ? (spout.active ? spout.error + ' – neuer Versuch läuft …' : spout.error + ' – es läuft das normale Output-Fenster.')
      : spout.active
        ? (spout.width ? `● Sendet „${spout.name}“ · ${spout.width}×${spout.height} · ${spout.fps} FPS` : 'Spout startet …')
        : 'Aus – das Bild läuft im normalen Output-Fenster.';
  }
  async function initSpout() {
    if (PLATFORM !== 'win32') return;
    $('spoutName').addEventListener('change', (e) => { set('output.spout.name', e.target.value.trim() || 'The Wall Control'); e.target.value = S.output.spout.name; });
    const size = (v) => Math.min(7680, Math.max(16, Math.round(+v) || 16));
    $('spoutW').addEventListener('change', (e) => { e.target.value = size(e.target.value); set('output.spout.width', +e.target.value); });
    $('spoutH').addEventListener('change', (e) => { e.target.value = size(e.target.value); set('output.spout.height', +e.target.value); });
    $('spoutSize').addEventListener('change', (e) => {
      const [w, h] = e.target.value.split('×').map(Number);
      e.target.value = '';
      if (w && h) { set('output.spout.width', w); set('output.spout.height', h); }
    });
    bridge.onSpoutInfo((d) => { spout = d; renderSpout(); });
    const cv = $('spoutPreview'), cx = cv.getContext('2d');
    bridge.onSpoutPreview((f) => {
      if (!cv.offsetParent) return;      // Bereich eingeklappt
      if (cv.width !== f.width || cv.height !== f.height) { cv.width = f.width; cv.height = f.height; }
      cx.putImageData(new ImageData(new Uint8ClampedArray(f.data.buffer, f.data.byteOffset, f.data.byteLength), f.width, f.height), 0, 0);
    });
    spout = await bridge.spoutInfo();
    renderSpout();
  }

  async function renderDisplays() {
    const ds = await bridge.getDisplays();
    const sel = $('displays');
    const keep = sel.value;
    sel.innerHTML = '';
    for (const d of ds) {
      const op = document.createElement('option');
      op.value = d.index;
      op.textContent = d.label;
      sel.append(op);
    }
    if (keep && ds.some((d) => String(d.index) === keep)) sel.value = keep;
    else if (ds.length > 1) sel.value = ds.length - 1;
  }
  $('displays').addEventListener('focus', renderDisplays);

  // ------------------------------------------------------------ LAN-Sync, Raum-Übergabe, Art-Net
  let netInfo = null, blackBy = '';
  const SURF = { wall: 'LED-Wand', ceiling: 'LED-Decke' };
  function setState(id, cls, text) {
    const el = $(id);
    el.className = 'hint netstate ' + cls;
    if (el.textContent !== text) el.textContent = text;
  }
  function syncText(y) {
    const who = (p) => `${SURF[p.surface]} (${p.ip})`;
    const list = y.peers.map(who).join(', ');
    if (y.role === 'off') return ['', 'Aus – dieser Rechner läuft für sich allein.', ''];
    if (y.error) return ['err', y.error, 'Fehler'];
    if (y.version) return ['err', 'Ein Rechner im Netz nutzt eine andere Version von The Wall Control. Bitte überall dieselbe installieren.', 'Version'];
    if (y.twoMasters) return ['warn', `Zwei Master im Netz (${list}). Bitte nur einen Rechner auf Master stellen.`, 'zwei Master'];
    if (y.role === 'master') return y.ok ? ['ok', '● Verbunden mit ' + list, 'verbunden'] : ['warn', 'Kein anderer Rechner gefunden. Dort LAN-Sync auf Slave stellen, gleicher Port, Firewall erlauben.', 'allein'];
    const au = y.audio === 'ok' ? ' · Audio vom Master kommt an' : y.audio === 'wait' ? '\nAudio vom Master: es kommen keine Audio-Daten an (Master auf 2.1 aktualisiert?). Eigene Analyse läuft.' : '';
    if (y.ok) return [y.audio === 'wait' ? 'warn' : 'ok', '● Folgt dem Master ' + y.master + au, 'folgt'];
    if (y.lost) return ['warn', `Master ${y.master} antwortet nicht – dieser Rechner läuft allein weiter.`, 'Master weg'];
    return ['warn', 'Warte auf den Master. Gleicher Port, gleiches Netzwerk, Firewall erlauben.', 'wartet'];
  }
  function artText(a, d) {
    const who = a.owner ? `„${a.owner}“` : 'ein anderes Programm';
    const share = a.owner ? `\nPort 6454 wird auf diesem PC auch von ${who} genutzt. Das klappt nur, wenn die GrandMA als Broadcast sendet. Sicherer: Art-Net auf dem anderen PC empfangen.` : '';
    const other = a.others.length ? `\nAußerdem kommt an: Universum ${a.others.join(', ')}` : '';
    if (d && d.relay) return ['ok', `● GrandMA-Werte kommen per LAN-Sync von ${d.ip}` + (a.state === 'busy' ? `\nPort 6454 ist auf diesem PC durch ${who} belegt – hier nicht nötig.` : ''), 'per LAN-Sync'];
    if (a.state === 'off') return ['', 'Aus', ''];
    if (a.state === 'busy') return ['err', `Port 6454 ist auf diesem PC durch ${who} belegt. Art-Net hier ausschalten und auf dem anderen PC empfangen – LAN-Sync reicht die Werte weiter. Neuer Versuch alle 5 s.`, 'Port belegt'];
    if (a.state === 'error') return ['err', a.error, 'Fehler'];
    if (a.state === 'ok') return [a.owner ? 'warn' : 'ok', '● Empfang von ' + a.from + share, 'Empfang'];
    if (a.short) return ['err', 'Das Universum endet vor dem letzten der 10 Kanäle. Bitte eine kleinere Startadresse wählen.', 'Adresse'];
    return ['warn', (a.state === 'lost' ? 'Signal verloren – es gelten die Werte der App.' : 'Port offen, aber noch keine Daten für dieses Universum.') + other + share, a.state === 'lost' ? 'Signal weg' : 'wartet'];
  }
  // Klartext je Kanal
  function dmxText(i, ch) {
    const v = NET.decode(ch);
    return [
      FMT.pct(v.dim), v.color ? 'an ' + v.color : 'aus', '', '', '',
      { '': 'aus', strobeWhite: 'White Strobe', strobeColor: 'Color Strobe', beatFlash: 'Beat-Flash', shot: 'Decken-Flash 1' }[v.fx],
      v.black ? 'SCHWARZ' : 'aus', v.scene ? 'Szene ' + v.scene : '–', v.auto === null ? 'App entscheidet' : v.auto ? 'an' : 'Pause', v.logo ? FMT.pct(v.logo) : 'aus',
    ][i];
  }
  function renderNet() {
    if (IS_WEB || !netInfo) return;
    const { sync: y, art: a, dmx: d } = netInfo;
    $('syncOpts').style.display = S.sync.role === 'off' ? 'none' : '';
    document.querySelector('.sync-slave').style.display = S.sync.role === 'slave' ? '' : 'none';
    const s = syncText(y), g = artText(a, d);
    setState('syncState', s[0], s[1]);
    const v = d && NET.decode(d.ch);
    const dark = v && !v.black && v.dim < 0.02 ? '\nAchtung: Der GrandMA-Dimmer steht auf 0 %, das Bild ist deshalb dunkel.' : '';
    setState('artState', dark ? 'warn' : g[0], g[1] + dark);
    $('syncShort').textContent = s[2];
    $('artShort').textContent = g[2];
    // Status-Punkte oben: grau = aus · grün = läuft · gelb = wartet/Hinweis · rot = Fehler (Details im Tooltip)
    chip('chSync', y.role === 'off' ? 'off' : s[0], y.role === 'off' ? 'LAN-Sync: aus' : `LAN-Sync (${y.role === 'master' ? 'Master' : 'Slave'}): ${s[2]}\n${s[1]}`);
    chip('chDmx', a.state === 'off' && !d ? 'off' : dark ? 'warn' : g[0], a.state === 'off' && !d ? 'Art-Net / GrandMA2: aus' : `Art-Net / GrandMA2: ${dark ? 'Dimmer 0 %' : g[2]}\n${g[1]}`);
    // Blackout von außen deutlich machen
    blackBy = v && v.black ? 'GrandMA' : y.black ? 'Master' : '';
    $('blackout').classList.toggle('net', !!blackBy);
    $('blackout').textContent = blackBy ? 'BLACKOUT: ' + blackBy : 'BLACKOUT';
    // DMX-Monitor
    const mon = $('dmxMon');
    mon.classList.toggle('off', !d);
    mon.style.display = S.artnet.on || d ? '' : 'none';
    if (!mon.firstChild) {
      mon.innerHTML = NET.CHANNELS.map(([n, t]) => `<div class="ch" title="${esc(t)}"><i></i><label>${esc(n)}</label><div class="bar"><b></b><span></span></div><em></em></div>`).join('');
    }
    [...mon.children].forEach((row, i) => {
      const val = d ? d.ch[i] : 0;
      row.children[0].textContent = S.artnet.address + i;
      row.querySelector('b').style.width = val / 2.55 + '%';
      row.querySelector('span').textContent = d ? dmxText(i, d.ch) : '';
      row.children[3].textContent = d ? val : '–';
    });
  }
  let roomLast = 'launch', roomTimer = null;
  function fireRoom(type) { bridge.cmd('room', type); }
  document.querySelectorAll('[data-room]').forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.room !== 'mark') roomLast = b.dataset.room;
      fireRoom(b.dataset.room);
    });
  });
  $('roomLoop').onchange = (e) => {
    clearInterval(roomTimer);
    if (!e.target.checked) return;
    fireRoom(roomLast);
    let n = 0;
    roomTimer = setInterval(() => { if (roomLast !== 'ping' || n++ % 2) fireRoom(roomLast); }, 2000);
  };
  if (bridge.onNetInfo) {
    bridge.onNetInfo((d) => { netInfo = d; renderNet(); });
    bridge.onNetScene((i) => recallScene(i));
  }

  // ------------------------------------------------------------ Art-Net-Ausgang der Decke (Setup → Art-Net Out / Pixel-Map)
  // Neu gezeichnet wird verzögert: Ein Feld meldet seine Änderung beim Verlassen – danach steht der Fokus schon im nächsten,
  // und genau dorthin kommt er nach dem Neuzeichnen zurück (Tab-Taste läuft weiter).
  function renderPixmapSoon() {
    if (IS_WEB) return;
    clearTimeout(renderPixmapSoon.t);
    renderPixmapSoon.t = setTimeout(renderPixmap, 0);
  }
  const PX_MODES = [['port', 'Universen: je Port neu'], ['flow', 'Universen: fortlaufend']];
  const pxOpts = (list, v) => list.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('');
  function renderPixmap() {
    const box = $('pxCtrls');
    if (!box) return;
    const P = S.pixmap, z = CEILING.size(S.ceiling), PM = window.META.PIXMAP;
    const act = document.activeElement, focusK = act && box.contains(act) ? act.dataset.k : null;
    const test = pixInfo && pixInfo.test;
    const num = (k, v, lo, hi, w = '') => `<input type="number" data-k="${k}" value="${v}" min="${lo}" max="${hi}"${w ? ` style="width:${w}"` : ''}>`;
    box.innerHTML = P.ctrls.map((c, i) => {
      const lay = PM.layout(c, z.L, z.N);
      const ports = c.ports.map((p, k) => {
        const lp = lay.ports[k];
        const segs = p.segs.map((g, n) => `<span class="pxseg" title="Segment ${n + 1}: Bahn ${g.s}, LED ${g.a} → ${g.b}">`
          + `<i>B</i>${num(`${i}.ports.${k}.segs.${n}.s`, g.s, 1, 64, '3.2em')}${num(`${i}.ports.${k}.segs.${n}.a`, g.a, 1, 4096, '4.2em')}<em>→</em>${num(`${i}.ports.${k}.segs.${n}.b`, g.b, 1, 4096, '4.2em')}`
          + `<button data-act="swap" data-c="${i}" data-p="${k}" data-g="${n}" title="Richtung umdrehen">⇄</button><button data-act="delseg" data-c="${i}" data-p="${k}" data-g="${n}" title="Segment löschen">×</button></span>`).join('');
        const on = test && test.mode === 'port' && test.arg && test.arg.c === i && test.arg.p === k;
        return `<div class="pxport"><div class="pxph"><b>Port ${k + 1}</b><small>${lp.px ? `${lp.px} LEDs · ab ${PM.uniName(lp.uni)}${lp.off ? ' Kanal ' + (lp.off + 1) : ''} · ${lp.count} Univ.` : 'leer'}</small>`
          + `<button data-act="test" data-c="${i}" data-p="${k}" class="${on ? 'primary' : ''}" title="Port testen: Segment 1 grün, Segment 2 blau, weißer Punkt in Datenrichtung">▶</button>`
          + `<button data-act="addseg" data-c="${i}" data-p="${k}" title="Segment anhängen">+</button><button data-act="delport" data-c="${i}" data-p="${k}" title="Port löschen">×</button></div>${segs}</div>`;
      }).join('');
      const live = pixInfo && pixInfo.ctrls[i];
      return `<div class="pxc${c.on ? '' : ' off'}">
        <div class="row"><input type="checkbox" data-k="${i}.on"${c.on ? ' checked' : ''} title="Diesen Controller beliefern"><input type="text" class="txt grow" data-k="${i}.name" value="${esc(c.name)}" maxlength="32" spellcheck="false"><button data-act="delc" data-c="${i}" title="Controller entfernen">×</button></div>
        <div class="row"><span class="lbl">IP</span><input type="text" class="txt grow" data-k="${i}.ip" value="${esc(c.ip)}" placeholder="z. B. 192.168.1.50" spellcheck="false">
          <select data-k="${i}.order" title="Farbreihenfolge der LEDs">${pxOpts(PM.ORDERS.map((o) => [o, o]), c.order)}</select></div>
        <div class="dmxaddr">
          <label>Net ${num(`${i}.net`, c.net, 0, 127)}</label><label>Subnet ${num(`${i}.subnet`, c.subnet, 0, 15)}</label><label>Universum ${num(`${i}.universe`, c.universe, 0, 15)}</label>
          <label title="Feste Anzahl Universen je Port (wie am Controller eingestellt). 0 = so viele wie nötig">Univ. je Port ${num(`${i}.perPort`, c.perPort, 0, 64)}</label>
        </div>
        <div class="row"><select data-k="${i}.uniMode" class="grow">${pxOpts(PX_MODES, c.uniMode)}</select>
          <select data-k="${i}.chans" data-type="number" title="510 = 170 ganze Pixel je Universum · 512 = Kanäle lückenlos, Pixel dürfen über die Grenze gehen">${pxOpts([[510, '510 Kanäle (170 px)'], [512, '512 Kanäle']], c.chans)}</select></div>
        <div class="hint">${c.ports.length} Ports · ${lay.px.toLocaleString('de-DE')} LEDs · ${lay.universes} Universen${lay.universes ? ` (${PM.uniName(lay.first)} – ${PM.uniName(lay.last)})` : ''}${live && live.err ? `<br><b class="err">${esc(live.err)}</b>` : ''}</div>
        <div class="pxports">${ports}</div>
        <button data-act="addport" data-c="${i}" class="grow">+ Port</button>
      </div>`;
    }).join('') || '<div class="hint">Noch kein Controller. „1,5-Bahnen-Muster erzeugen“ legt die Controller mit allen Ports an.</div>';
    // Hinweise: Bahn-Ende, zu wenige Universen je Port, doppelte Universen, Grenze von Art-Net
    const warn = [];
    P.ctrls.forEach((c) => {
      const l = PM.layout(c, z.L, z.N);
      for (const w of l.warn) warn.push(`${c.name}: ${w}`);
      if (l.over) warn.push(`${c.name}: Universum über 127.15.15 – Start-Universum kleiner wählen.`);
    });
    warn.push(...PM.clashes(P.ctrls, z.L, z.N));
    $('pxWarn').hidden = !warn.length;
    $('pxWarn').textContent = warn.slice(0, 6).join('\n') + (warn.length > 6 ? `\n… und ${warn.length - 6} weitere` : '');
    document.querySelectorAll('[data-pxtest]').forEach((b) => b.classList.toggle('primary', !!test && b.dataset.pxtest === test.mode));
    if (focusK) { const el = box.querySelector(`[data-k="${focusK}"]`); if (el) el.focus(); }
  }
  // alle Änderungen über eine Kopie der Controller-Liste (main.js bereinigt und meldet den gültigen Stand zurück)
  function pxChange(fn) {
    const ctrls = clone(S.pixmap.ctrls);
    fn(ctrls);
    set('pixmap.ctrls', ctrls);
  }
  if (!IS_WEB) {
    $('pxCtrls').addEventListener('change', (e) => {
      const k = e.target.dataset.k;
      if (!k) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : (e.target.type === 'number' || e.target.dataset.type === 'number') ? Math.round(+e.target.value) : e.target.value;
      pxChange((c) => setPath(c, k, v));
    });
    $('pxCtrls').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const i = +b.dataset.c, k = +b.dataset.p, n = +b.dataset.g, z = CEILING.size(S.ceiling);
      const act = b.dataset.act;
      if (act === 'test') {
        const t = pixInfo && pixInfo.test, same = t && t.mode === 'port' && t.arg && t.arg.c === i && t.arg.p === k;
        bridge.pixTest(same ? null : { mode: 'port', arg: { c: i, p: k } });
        return;
      }
      if (act === 'delc' && !confirm(`„${S.pixmap.ctrls[i].name}“ mit allen Ports entfernen?`)) return;
      pxChange((c) => {
        const segs = c[i] && c[i].ports[k] && c[i].ports[k].segs;
        if (act === 'delc') c.splice(i, 1);
        else if (act === 'addport') {
          const last = c[i].ports.length ? c[i].ports[c[i].ports.length - 1].segs.slice(-1)[0] : null;
          c[i].ports.push({ segs: [{ s: last ? Math.min(z.N, last.s + 1) : 1, a: 1, b: z.L }] });
        } else if (act === 'delport') c[i].ports.splice(k, 1);
        else if (act === 'addseg') { const l = segs[segs.length - 1]; segs.push({ s: l ? Math.min(z.N, l.s + 1) : 1, a: 1, b: z.L }); }
        else if (act === 'delseg') segs.splice(n, 1);
        else if (act === 'swap') { const g = segs[n]; [g.a, g.b] = [g.b, g.a]; }
      });
    });
    $('pxAdd').onclick = () => pxChange((c) => { if (c.length < 8) c.push(window.META.PIXMAP.cleanCtrl({ ports: [] }, c.length)); });
    $('pxTemplate').onclick = () => {
      const n = Math.min(8, Math.max(1, Math.round(+$('pxCount').value) || 2)), z = CEILING.size(S.ceiling);
      if (S.pixmap.ctrls.some((c) => c.ports.length) && !confirm(`Alle Ports neu belegen: ${z.N} Bahnen × ${z.L} LEDs auf ${n} Controller, je 3 Bahnen auf 2 Ports?\nName, IP, Universum und Farbreihenfolge bleiben erhalten.`)) return;
      set('pixmap.ctrls', window.META.PIXMAP.template(z.N, z.L, n, S.pixmap.ctrls));
    };
    $('pxCount').value = Math.max(1, S.pixmap.ctrls.length || 2);
    document.querySelectorAll('[data-pxtest]').forEach((b) => {
      b.onclick = () => {
        const mode = b.dataset.pxtest, t = pixInfo && pixInfo.test;
        if (!mode || (t && t.mode === mode && mode !== 'strip')) { bridge.pixTest(null); return; }
        bridge.pixTest({ mode, arg: mode === 'strip' ? Math.max(1, Math.round(+$('pxStripN').value) || 1) : null });
      };
    });
    $('pxStripN').addEventListener('change', () => { const t = pixInfo && pixInfo.test; if (t && t.mode === 'strip') bridge.pixTest({ mode: 'strip', arg: Math.max(1, Math.round(+$('pxStripN').value) || 1) }); });
  }
  // Zustand vom Main-Prozess (1× pro Sekunde)
  let pixInfo = null, pixTestKey = '';
  function renderPixState() {
    const d = pixInfo;
    if (!d) return;
    const n = d.ctrls.filter((c) => c.on && c.ip).length;
    const errs = d.ctrls.map((c) => c.err).filter(Boolean);
    const what = d.test ? ({ rgbw: 'RGBW', strips: 'Bahnen-Durchlauf', strip: `Bahn ${d.test.arg} blinkt`, port: d.test.arg ? `Controller ${d.test.arg.c + 1}, Port ${d.test.arg.p + 1}` : 'Port' }[d.test.mode] || d.test.mode) : '';
    const testTxt = d.test ? `🧪 Testmuster läuft (${what}) – „Test aus“ beendet es.\n` : '';
    const st = {
      off: ['', 'Aus – die Decke läuft weiter über Spout / das Output-Fenster.', 'aus'],
      wall: ['warn', 'Sendet nur im Modus LED-Decke (Hauptseite: „LED-Wand / LED-Decke“).', 'nur Decke'],
      nocfg: ['warn', 'Kein Controller mit IP-Adresse – Vorlage erzeugen und IPs eintragen.', 'keine IP'],
      wait: ['warn', 'Wartet auf Bilder vom Output-Fenster …', 'wartet'],
      err: ['err', errs.join('\n'), 'Fehler'],
      ok: ['ok', `● Sendet ${d.fps} Bilder/s · ${d.universes} Universen · ${d.pps.toLocaleString('de-DE')} Pakete/s an ${n} Controller`, `${d.fps} Hz`],
    }[d.state] || ['', '', ''];
    setState('pixState', d.test && st[0] !== 'err' ? 'warn' : st[0], testTxt + st[1]);
    $('pixShort').textContent = d.test ? 'Test' : st[2];
    chip('chArt', d.state === 'off' && !d.test ? 'off' : d.test ? 'warn' : st[0] || 'off', `Art-Net-Ausgang Decke: ${d.test ? 'Testmuster' : st[2]}\n${testTxt}${st[1]}`);
    // Port-Buttons und Fehler je Controller nur neu zeichnen, wenn sich daran etwas ändert
    const key = JSON.stringify([d.test, d.ctrls.map((c) => c.err)]);
    if (key !== pixTestKey) { pixTestKey = key; renderPixmapSoon(); }
  }
  if (bridge.onPixInfo) bridge.onPixInfo((d) => { pixInfo = d; renderPixState(); });
  renderPixmap();

  // ------------------------------------------------------------ Countdown (⚙ Setup → Countdown)
  var CDM = window.META.COUNTDOWN;   // var: refresh() darf renderCountdown() schon vor diesem Block aufrufen
  var cdLive = null;                 // letzter Stand aus dem Output (eigener Countdown, Test oder der des Masters)
  const cdLong = (sec) => {
    const d = Math.floor(sec / 86400);
    return d ? `${d} ${d === 1 ? 'Tag' : 'Tage'} ${CDM.clock(sec - d * 86400)}` : CDM.clock(sec);
  };
  const cdTesting = () => !!(cdLive && cdLive.test) || CDM.testOn(+S.master.cdTest || 0, Date.now());
  function renderCountdown() {
    if (!CDM) return;
    const c = CDM.clean(S.countdown);
    if (document.activeElement !== $('cdAt')) $('cdAt').value = c.at;
    if (document.activeElement !== $('cdText')) $('cdText').value = c.text;
    $('cdMode').querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === c.mode));
    $('cdCycle').hidden = c.mode !== 'cycle';
    $('cdAnchors').querySelectorAll('[data-a]').forEach((b) => {
      const a = CDM.ANCHORS.find((x) => x[0] === b.dataset.a);
      b.classList.toggle('on', Math.abs(c.x - a[2]) < 0.005 && Math.abs(c.y - a[3]) < 0.005);
    });
    renderCdState();
  }
  function renderCdState() {
    const c = CDM.clean(S.countdown), now = Date.now(), t = CDM.time(c.at), rem = (t - now) / 1000, L = cdLive;
    const testing = cdTesting();
    const btn = testing ? '■ Test abbrechen' : '▶ Test starten';
    if ($('cdTest').textContent !== btn) $('cdTest').textContent = btn;
    $('cdTest').classList.toggle('on', testing);
    const live = (l) => (l.ph === 'final' ? 'Final Screen läuft' : l.ph === 'count' ? `läuft · noch ${cdLong(l.rem)}`
      : l.ph === 'wait' ? `scharf · noch ${cdLong(l.rem)}` : 'vorbei');
    let txt, cls, short = '⏱';
    if (testing) {
      txt = L && L.ph === 'final' ? '🧪 Test: Final Screen' : `🧪 Test läuft: ${L && L.rem != null ? CDM.clock(L.rem) : '15'}`;
      cls = 'warn'; short = '⏱ TEST';
    } else if (L && L.master && L.ph !== 'off') {
      txt = `⇄ Countdown vom Master: ${live(L)}`; cls = 'ok';
      if (L.rem != null && L.rem > 0 && L.rem < 3600) short = '⏱ ' + CDM.clock(L.rem);
    } else if (!c.armed) {
      txt = `Nicht scharf · Zielzeit ${CDM.format(t)}`; cls = 'off';
    } else if (rem <= -c.hold) {
      txt = `⚠ Zielzeit ${CDM.format(t)} ist vorbei – bitte neue Zielzeit eintragen`; cls = 'err';
    } else if (rem <= 0) {
      txt = '🎉 Final Screen läuft'; cls = 'ok';
    } else {
      const show = CDM.SHOW.find(([v]) => v === c.show);
      txt = `● Scharf · noch ${cdLong(rem)} bis ${CDM.format(t)} · im Bild ${show ? show[1] : ''}`; cls = 'ok';
      if (rem < 3600) short = '⏱ ' + CDM.clock(rem);
    }
    const el = $('cdState');
    if (el.textContent !== txt) el.textContent = txt;
    el.className = 'cdstate ' + cls;
    // kleiner Punkt in der Statusleiste, solange scharf, im Test oder vom Master gesteuert
    const chipOn = testing || c.armed || !!(L && L.master && L.ph !== 'off');
    $('chCd').hidden = !chipOn;
    if (chipOn) {
      chip('chCd', cls === 'off' ? 'warn' : cls, 'Countdown: ' + txt);
      if ($('chCd').textContent !== short) $('chCd').textContent = short;
    }
  }
  $('cdAnchors').innerHTML = CDM.ANCHORS.map(([id, name]) => `<button data-a="${id}" class="a-${id}" title="${name}">${name}</button>`).join('');
  $('cdAnchors').onclick = (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = CDM.ANCHORS.find((x) => x[0] === b.dataset.a);
    set('countdown.x', a[2]); set('countdown.y', a[3]);
    refresh('countdown');
  };
  $('cdMode').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (b) { set('countdown.mode', b.dataset.mode); renderCountdown(); } };
  $('cdAt').onchange = () => { if ($('cdAt').value) set('countdown.at', $('cdAt').value.length === 16 ? $('cdAt').value + ':00' : $('cdAt').value); renderCountdown(); };
  $('cdNewYear').onclick = () => { set('countdown.at', CDM.newYear()); renderCountdown(); };
  $('cdText').onchange = () => { set('countdown.text', $('cdText').value); };
  $('cdTest').onclick = () => {
    const stop = cdTesting();
    cdLive = null;
    set('master.cdTest', stop ? 0 : Date.now());
    renderCdState();
  };
  setInterval(renderCdState, 250);
  renderCountdown();

  // ------------------------------------------------------------ Tastatur
  const holdKeys = { s: 'strobe', x: 'blackoutFlash' };
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key === 'Escape' && learnId) { learnId = null; renderMidiMaps(); return; }
    if (t.tagName === 'SELECT' || (t.tagName === 'INPUT' && (t.type === 'number' || t.type === 'text'))) return;
    const isRange = t.tagName === 'INPUT' && t.type === 'range';
    const k = e.key.toLowerCase();
    if (e.key === 'F11') { e.preventDefault(); bridge.win('controlFullscreen'); return; }
    const f = /^F([1-8])$/.exec(e.key);
    if (f) {
      e.preventDefault();
      if (e.shiftKey) saveScene(+f[1] - 1); else recallScene(+f[1] - 1);
      return;
    }
    if (holdKeys[k]) {
      if (!e.repeat) mom('key-' + k, holdKeys[k], true);
      return;
    }
    if (e.repeat) return;
    if (e.key === ' ') { e.preventDefault(); bridge.cmd('tap'); flashTap(); }
    else if (k === 'b') set('master.blackout', !S.master.blackout);
    else if (k === 'a') set('auto.enabled', !S.auto.enabled);
    else if (/^[1-9]$/.test(e.key)) pickPreset(+e.key - 1);
    else if (!isRange && (e.key === 'ArrowRight' || k === 'n')) bridge.cmd('next');
    else if (!isRange && (e.key === 'ArrowLeft' || k === 'p')) bridge.cmd('prev');
  });
  document.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (holdKeys[k]) mom('key-' + k, holdKeys[k], false);
  });
  function flashTap() {
    const b = document.querySelector('.tap');
    b.style.background = 'var(--acc)'; b.style.color = '#000';
    setTimeout(() => { b.style.background = ''; b.style.color = ''; }, 90);
  }

  // ------------------------------------------------------------ Änderungen vom Output (Auto-Switch …)
  bridge.onSettings((p, v) => {
    setPath(S, p, v);
    refresh(p);
  });

  // ------------------------------------------------------------ Live-Status
  bridge.onStatus((st) => {
    if (st.kind === 'devices') { devices = st.list; renderDevices(); return; }
    if (st.kind !== 'status') return;
    if (st.cd) cdLive = st.cd;
    syncLatches(st.moms);
    syncClips(st);
    pushGraph(st);
    $('mBass').style.width = (st.bass * 100).toFixed(1) + '%';
    $('mMid').style.width = (st.mid * 100).toFixed(1) + '%';
    $('mHigh').style.width = (st.high * 100).toFixed(1) + '%';
    const lb = $('ledBeat'), ls = $('ledSnare'), lk = $('ledBreak');
    lb.style.background = `rgba(255,40,40,${st.beatEnv})`; lb.style.color = st.beatEnv > 0.3 ? '#fff' : '#555';
    ls.style.background = `rgba(0,229,255,${st.snareEnv})`; ls.style.color = st.snareEnv > 0.3 ? '#000' : '#555';
    lk.style.background = `rgba(160,90,255,${st.calm || 0})`; lk.style.color = st.calm > 0.3 ? '#fff' : '#555';
    $('stBpm').textContent = st.bpm || '–';
    $('stFps').textContent = st.fps;
    $('stRes').textContent = st.res;
    const pd = (st.surface === 'ceiling' ? CEILING.PRESETS : PRESETS)[st.preset];
    if (pd) $('stPreset').textContent = `${st.preset + 1} · ${pd.name}`;
    const au = $('stAudio');
    const txt = st.audioState === 'ok' ? st.audioLabel
      : st.audioState === 'error' ? 'Fehler: ' + st.audioError
      : st.audioState === 'off' ? 'Aus' : 'Verbinde …';
    if (au.textContent !== txt) { au.textContent = txt; au.title = txt; }
    au.classList.toggle('err', st.audioState === 'error');
    const sw = st.colors.map((c) => `<i style="background:${c}"></i>`).join('');
    if ($('stColors').dataset.sw !== sw) { $('stColors').innerHTML = sw; $('stColors').dataset.sw = sw; }
    const auto = (st.autoOn != null ? st.autoOn : S.auto.enabled);
    $('autoProg').style.width = (auto ? st.autoProgress * 100 : 0) + '%';
    const as = st.follows ? '⇄ Wechsel kommen vom Master' : auto !== S.auto.enabled ? (auto ? 'GrandMA: Auto-Switch an' : 'GrandMA: Auto-Switch pausiert') : !auto ? '' : st.autoInTrans ? '⏳ Übergang läuft – Wechsel gesperrt'
      : st.autoHold > 0.05 ? `🔒 Haltezeit: noch ${Math.ceil(st.autoHold)} s`
      : st.autoPaused ? '⏸ Ruhige Phase – Auto-Switch pausiert' : '✓ Bereit für nächsten Wechsel';
    if ($('autoState').textContent !== as) $('autoState').textContent = as;
    $('logoProg').style.width = (S.logo.auto.enabled ? st.logoProgress * 100 : 0) + '%';
    $('logoErr').textContent = st.logoError || '';
    // aktuell vom FX-Director aktivierte Logo-Effekte hervorheben
    const live = new Set(st.logoFx || []);
    const liveKey = [...live].sort().join(',');
    if (liveKey !== lastLiveFx) {
      lastLiveFx = liveKey;
      document.querySelectorAll('[data-fx]').forEach((el) => el.classList.toggle('live', live.has(el.dataset.fx)));
    }
  });
  let lastLiveFx = '';

  // ------------------------------------------------------------ Text-Logos
  const thumbCache = new Map();
  function thumbUrl(item) {
    if (item.type !== 'text') return item.url;
    const k = TextLogo.key(item);
    let u = thumbCache.get(k);
    if (!u) {
      const c = TextLogo.render(item);
      const sc = Math.min(1, 240 / c.width, 80 / c.height);
      const t = document.createElement('canvas');
      t.width = Math.max(1, Math.round(c.width * sc));
      t.height = Math.max(1, Math.round(c.height * sc));
      t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
      u = t.toDataURL();
      thumbCache.set(k, u);
    }
    return u;
  }

  let teIdx = null; // null = neu, Zahl = Index des bearbeiteten Logos
  for (const f of TextLogo.FONTS) {
    const o = document.createElement('option');
    o.value = f.id; o.textContent = 'Schrift: ' + f.name;
    $('teFont').append(o);
  }
  function teRead() {
    return {
      text1: $('teLine1').value, text2: $('teLine2').value, font: $('teFont').value,
      caps: $('teCaps').checked, spacing: parseFloat($('teSpacing').value), color: $('teColor').value,
    };
  }
  function tePreview() {
    const t = teRead();
    $('teSpacingOut').textContent = Math.round(t.spacing * 100) + ' %';
    const pv = $('tePreview'), g = pv.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, pv.width, pv.height);
    if (!t.text1.trim() && !t.text2.trim()) return;
    const c = TextLogo.render(t);
    const sc = Math.min((pv.width - 24) / c.width, (pv.height - 24) / c.height);
    g.imageSmoothingEnabled = t.font !== 'pixel';
    g.drawImage(c, (pv.width - c.width * sc) / 2, (pv.height - c.height * sc) / 2, c.width * sc, c.height * sc);
  }
  function openTextEditor(idx) {
    teIdx = idx;
    const t = idx == null ? TextLogo.defaults() : S.logo.items[idx];
    $('teLine1').value = t.text1 || '';
    $('teLine2').value = t.text2 || '';
    $('teFont').value = t.font || 'impact';
    $('teCaps').checked = t.caps !== false;
    $('teSpacing').value = (t.spacing != null ? t.spacing : 0.05);
    $('teColor').value = t.color || '#ffffff';
    $('teTitle').textContent = idx == null ? 'Neues Text-Logo' : `Text-Logo bearbeiten (${idx + 1})`;
    $('textEditor').hidden = false;
    tePreview();
    $('teLine1').focus();
    $('teLine1').select();
  }
  function saveTextLogo() {
    const t = teRead();
    if (!t.text1.trim() && !t.text2.trim()) { $('teLine1').style.borderColor = '#ff2a2a'; return; }
    $('teLine1').style.borderColor = '';
    const name = [t.text1.trim(), t.text2.trim()].filter(Boolean).join(' · ');
    const items = clone(S.logo.items);
    if (teIdx == null || !items[teIdx] || items[teIdx].type !== 'text') {
      const group = S.logo.activeGroup !== 'all' ? S.logo.activeGroup : 'club';
      items.push({ type: 'text', id: 't' + Date.now().toString(36), name, ...t, ...newLogoFields(), group });
      set('logo.items', items);
      editIdx = items.length - 1;
      renderLogos();
    } else {
      Object.assign(items[teIdx], t, { name });
      set('logo.items', items);
    }
    $('textEditor').hidden = true;
  }
  ['teLine1', 'teLine2', 'teFont', 'teCaps', 'teSpacing', 'teColor'].forEach((id) => {
    $(id).addEventListener('input', tePreview);
    $(id).addEventListener('change', tePreview);
  });
  ['teLine1', 'teLine2'].forEach((id) => $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') saveTextLogo(); }));
  $('textAdd').onclick = () => openTextEditor(null);
  $('teSave').onclick = saveTextLogo;
  $('teCancel').onclick = () => { $('textEditor').hidden = true; };

  // ------------------------------------------------------------ Farb-Sets (Eigene Farben speichern)
  function applyColorSet(cs) {
    const list = clone(S.customColors.list);
    for (const hex of cs.colors) {
      if (!list.some((c) => c.hex === hex)) list.push({ hex, name: hex.toUpperCase(), on: true, builtin: false });
    }
    list.forEach((c) => { c.on = cs.colors.includes(c.hex); });
    set('customColors.list', list);
    set('palette', 'custom');
  }
  function renderColorSets() {
    const box = $('ccSets');
    box.innerHTML = '';
    for (const cs of S.customColors.sets || []) {
      const el = document.createElement('div');
      el.className = 'ccset';
      el.title = 'Farb-Set aktivieren';
      el.innerHTML = `<span class="sw">${cs.colors.map((h) => `<i style="background:${h}"></i>`).join('')}</span>${esc(cs.name)}<span class="x" title="Set löschen">×</span>`;
      el.onclick = () => applyColorSet(cs);
      el.querySelector('.x').onclick = (e) => {
        e.stopPropagation();
        set('customColors.sets', S.customColors.sets.filter((x) => x.id !== cs.id));
      };
      box.append(el);
    }
  }
  $('ccSaveSet').onclick = () => {
    const on = S.customColors.list.filter((c) => c.on);
    if (!on.length) return;
    const name = on.map((c) => c.name || c.hex.toUpperCase()).join('/');
    set('customColors.sets', [...(S.customColors.sets || []), { id: 'c' + Date.now().toString(36), name, colors: on.map((c) => c.hex) }]);
  };

  // ------------------------------------------------------------ Touch-Quick-Pad-Sidebar
  const PAD_BLOCKS = [
    ['flashes', 'Live-Flashes (halten)'], ...(IS_WEB ? [] : [['clips', 'Clips & Memes'], ['shots', 'Decken-Flashes'], ['room', 'Raum-Übergabe']]), ['latch', 'Dauer-An (einrasten)'], ['wash', 'Putzlicht & Dauerfarben'], ['colors', 'Farb-Shortcuts'],
    ['scenes', 'Szenen'], ['presets', 'Preset-Favoriten'],
  ];
  const PAD_FLASHES = [
    { type: 'strobeWhite',   label: 'WHITE STROBE', sub: 'halten', cls: 'f-white' },
    { type: 'strobeColor',   label: 'COLOR STROBE', sub: 'aktuelle Farbe' },
    { type: 'beatFlash',     label: 'BEAT-FLASH',   sub: 'auf jeder Kick' },
    { type: 'blackoutFlash', label: 'BLACKOUT',     sub: 'halten', cls: 'f-black' },
    { type: 'beatCut',       label: 'BEAT-CUT',     sub: 'Schwarz auf Kick', cls: 'f-black' },
    { type: 'rgbBurst',      label: 'RGB-GLITCH',   sub: 'Burst', cls: 'f-rgb' },
  ];
  const PAD_LATCH = [
    { type: 'beatFlash',   label: 'BEAT-FLASH',   sub: 'Dauer-An' },
    { type: 'rgbBurst',    label: 'RGB-GLITCH',   sub: 'Dauer-An', cls: 'f-rgb' },
    { type: 'strobeColor', label: 'COLOR STROBE', sub: 'Dauer-An' },
    { type: 'strobeWhite', label: 'WHITE STROBE', sub: 'Dauer-An', cls: 'f-white' },
    { type: 'beatCut',     label: 'BEAT-CUT',     sub: 'Dauer-An', cls: 'f-black' },
  ];
  const PAD_COLORS = ['red', 'blue', 'green', 'clubred', 'cyber', 'redblue', 'rbw', 'orblue', 'cycle'];
  let padEditOpen = false;

  function padEl(html, cls = '') {
    const el = document.createElement('div');
    el.className = 'tpad ' + cls;
    el.innerHTML = html;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return el;
  }
  // 1-Tap: sofortiges Aufleuchten bei Berührung, Auslösen beim Loslassen (kein Fehlauslösen beim Scrollen)
  function bindTap(el, fn) {
    let start = null;
    el.addEventListener('pointerdown', (e) => { start = { id: e.pointerId, x: e.clientX, y: e.clientY }; el.classList.add('down'); });
    el.addEventListener('pointerup', (e) => {
      el.classList.remove('down');
      const ok = start && start.id === e.pointerId && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 16;
      start = null;
      if (ok) fn();                       // genau ein Auslösen pro Tap (kein zusätzliches click)
    });
    for (const ev of ['pointercancel', 'pointerleave']) el.addEventListener(ev, () => { el.classList.remove('down'); start = null; });
  }
  // Einrasten: Tap = an, nochmal Tap = aus (bleibt über den Herzschlag aktiv, Blackout löst alles)
  const latchSent = new Map();     // id → Zeitpunkt der letzten Änderung (Kulanz bis der Output-Status ankommt)
  function toggleLatch(key, type = key, arg) {
    const id = 'latch-' + key;
    const on = !heldUi.has(id);
    mom(id, type, on, arg);
    latchSent.set(id, Date.now());
    document.querySelectorAll(`[data-latch="${key}"]`).forEach((el) => el.classList.toggle('latched', on));
  }
  // Pads zeigen den ECHTEN Zustand im Output (Status kommt ~15× pro Sekunde)
  function syncLatches(outMoms) {
    const live = new Set(outMoms || []);
    const now = Date.now();
    document.querySelectorAll('[data-latch]').forEach((el) => {
      const id = 'latch-' + el.dataset.latch;
      if (now - (latchSent.get(id) || 0) < 400) return;     // gerade getippt – Antwort abwarten
      const on = live.has(id);
      if (!on && heldUi.has(id)) { heldUi.delete(id); heldSince.delete(id); }   // im Output aus → hier auch aus
      if (on && !heldUi.has(id)) bridge.cmd('mom', { id, on: false });          // verwaist → abschalten
      el.classList.toggle('latched', on && heldUi.has(id));
    });
  }

  let clipErr = '';
  function syncClips(st) {
    const on = st.clips || [];
    document.querySelectorAll('[data-clip]').forEach((el) => el.classList.toggle('playing', on.includes(el.dataset.clip)));
    if (st.clipError === clipErr) return;
    clipErr = st.clipError || '';
    renderClips();
  }

  function renderPad() {
    const pad = $('pad');
    if (!pad || !S.ui) return;
    // gehaltene Pads sauber loslassen, bevor neu gezeichnet wird (eingerastete bleiben)
    for (const [pid, o] of [...pointerOwner]) if (pad.contains(o.el)) releasePointer(pid);
    const P = S.ui.pad;
    pad.classList.toggle('closed', !P.open);
    pad.style.setProperty('--padw', (P.width || 380) + 'px');
    $('btnPad').classList.toggle('on', !!P.open);
    pad.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'pad-head';
    head.innerHTML = '<h2>Quick-Pads</h2>';
    const gear = document.createElement('button');
    gear.textContent = padEditOpen ? '✓' : '⚙';
    gear.title = 'Sidebar anpassen';
    gear.onclick = () => { padEditOpen = !padEditOpen; renderPad(); };
    head.append(gear);
    pad.append(head);

    if (padEditOpen) {
      const ed = document.createElement('div');
      ed.className = 'pad-edit';
      for (const [k, label] of PAD_BLOCKS) {
        const l = document.createElement('label');
        l.className = 'chk';
        l.innerHTML = `<input type="checkbox"${P.blocks[k] !== false ? ' checked' : ''}> ${label}`;
        l.querySelector('input').onchange = (e) => set('ui.pad', { ...P, blocks: { ...P.blocks, [k]: e.target.checked } });
        ed.append(l);
      }
      const r = document.createElement('div');
      r.className = 'row';
      r.innerHTML = '<span class="hint" style="min-width:60px">Breite</span>';
      for (const [v, t] of [[320, 'S'], [380, 'M'], [460, 'L'], [560, 'XL']]) {
        const b = document.createElement('button');
        b.textContent = t;
        b.className = 'grow' + (P.width === v ? ' primary' : '');
        b.onclick = () => set('ui.pad', { ...P, width: v });
        r.append(b);
      }
      ed.append(r);
      pad.append(ed);
    }

    const block = (key, title, gridCls = '') => {
      if (P.blocks[key] === false) return null;
      const b = document.createElement('div');
      b.className = 'pad-block';
      b.innerHTML = `<h3>${title}</h3>`;
      const g = document.createElement('div');
      g.className = 'pad-grid ' + gridCls;
      b.append(g);
      pad.append(b);
      return g;
    };

    // 1) Live-Flashes (halten)
    let g = block('flashes', 'Live-Flashes · halten');
    if (g) {
      for (const f of PAD_FLASHES) {
        const el = padEl(`${f.label}<small>${f.sub}</small>`, 'mom ' + (f.cls || ''));
        bindHold(el, 'ui-pad-' + f.type, f.type);
        g.append(el);
      }
    }
    // Clips & Memes (nur LED-Wand)
    g = !isCeil() && !IS_WEB && S.clips.items.length ? block('clips', 'Clips & Memes') : null;
    if (g) {
      for (const c of S.clips.items) {
        const el = padEl(`<div class="thumbp"></div>${esc(c.name)}<small>${modeName(c)}</small>`, c.mode === 'hold' ? 'mom' : '');
        clipThumb(c, el.querySelector('.thumbp'));
        bindClip(el, c);
        g.append(el);
      }
    }
    // Decken-Flashes (nur LED-Decke)
    g = isCeil() ? block('shots', 'Decken-Flashes · jeder Tap ein neuer') : null;
    if (g) {
      S.ceiling.shots.forEach((s, i) => {
        const el = padEl(`${esc(s.name)}<small>${i + 1}</small>`, 'shotpad');
        bindShot(el, i);
        g.append(el);
      });
    }
    // Raum-Übergabe (nur wenn mehrere Rechner zusammenarbeiten)
    g = !IS_WEB ? block('room', 'Raum-Übergabe') : null;     // Einstellungen dazu: Setup-Menü
    if (g) {
      for (const [type, label] of ROOM.TYPES) {
        const el = padEl(`${esc(label)}<small>${{ launch: '▲', impact: '▼', ping: '⇅' }[type]}</small>`, 'shotpad');
        el.addEventListener('pointerdown', (e) => {
          if (e.button > 0) return;
          e.preventDefault();
          fireRoom(type);
          el.classList.add('hit');
          setTimeout(() => el.classList.remove('hit'), 90);
        });
        g.append(el);
      }
    }
    // 2) Dauer-An (einrasten)
    g = block('latch', 'Dauer-An · Tap = an/aus');
    if (g) {
      for (const f of PAD_LATCH) {
        const el = padEl(`🔒 ${f.label}<small>${f.sub}</small>`, f.cls || '');
        el.dataset.latch = f.type;
        el.classList.toggle('latched', heldUi.has('latch-' + f.type));
        bindTap(el, () => toggleLatch(f.type));
        g.append(el);
      }
    }

    // Putzlicht & Dauerfarben: Tap = weich an, nochmal = weich aus
    g = block('wash', 'Putzlicht & Dauerfarben · Tap = an/aus');
    if (g) {
      for (const [id, label, sub] of washPads()) {
        const hex = window.META.WASH.hex(id, S.wash);
        const el = padEl(`<span class="sw"><i style="background:${hex}"></i></span>${esc(label)}<small>${esc(sub)}</small>`, 'washpad');
        el.dataset.wash = id;
        bindTap(el, () => toggleWash(id));
        g.append(el);
      }
    }

    // 3) Farb-Shortcuts
    g = block('colors', 'Farben · 1 Tap');
    if (g) {
      for (const id of PAD_COLORS) {
        const p = PALETTES.find((x) => x.id === id);
        if (!p) continue;
        const sw = p.colors ? p.colors.filter((c, k, arr) => arr.indexOf(c) === k).map((c) => `<i style="background:${c}"></i>`).join('') : '<i class="cycle"></i>';
        const el = padEl(`<span class="sw">${sw}</span>${esc(p.name)}`);
        el.dataset.pal = id;
        bindTap(el, () => set('palette', id));
        g.append(el);
      }
      for (const cs of S.customColors.sets || []) {
        const el = padEl(`<span class="sw">${cs.colors.map((h) => `<i style="background:${h}"></i>`).join('')}</span>${esc(cs.name)}`);
        el.dataset.set = cs.id;
        bindTap(el, () => applyColorSet(cs));
        g.append(el);
      }
    }

    // 4) Szenen
    g = block('scenes', 'Szenen', 'big');
    if (g) {
      let any = false;
      S.scenes.forEach((sc, i) => {
        if (!sc) return;
        any = true;
        const el = padEl(`${i + 1} · ${esc(sc.name)}<small>F${i + 1}</small>`);
        bindTap(el, () => recallScene(i));
        g.append(el);
      });
      if (!any) g.insertAdjacentHTML('beforeend', '<div class="pad-empty">Noch keine Szenen – im Bereich „Szenen“ mit 💾 speichern.</div>');
    }

    // 5) Preset-Favoriten
    g = block('presets', 'Preset-Favoriten ★');
    if (g) {
      const favs = favList();
      presetDefs().forEach((p, i) => {
        if (!favs[i]) return;
        const el = padEl(`${esc(p.name)}<small>${i + 1}</small>`);
        el.dataset.preset = i;
        bindTap(el, () => pickPreset(i));
        g.append(el);
      });
    }
    updatePadActive();
    updateWashPads();
  }

  // ------------------------------------------------------------ Putzlicht & Dauerfarben
  function washPads() { return [['clean', 'PUTZLICHT', 'Dauerweiß'], ['c1', S.wash.colors[0].name, 'Dauerfarbe 1'], ['c2', S.wash.colors[1].name, 'Dauerfarbe 2']]; }
  function toggleWash(id) { set('master.wash', S.master.wash === id ? '' : id); }
  function updateWashPads() {
    document.querySelectorAll('[data-wash]').forEach((el) => el.classList.toggle('latched', el.dataset.wash === S.master.wash));
  }
  function renderWash() {
    S.wash.colors.forEach((c, i) => {
      if (document.activeElement !== $('washHex' + i)) $('washHex' + i).value = c.hex;
      if (document.activeElement !== $('washName' + i)) $('washName' + i).value = c.name;
    });
  }
  [0, 1].forEach((i) => {
    const upd = (k, v) => set('wash.colors', S.wash.colors.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
    $('washHex' + i).addEventListener('change', (e) => upd('hex', e.target.value));
    $('washName' + i).addEventListener('change', (e) => upd('name', e.target.value.trim() || (i ? 'Dauerfarbe 2' : 'Dauerfarbe 1')));
  });
  renderWash();

  function updatePadActive() {
    const pad = $('pad');
    if (!pad) return;
    pad.querySelectorAll('[data-pal]').forEach((el) => el.classList.toggle('active', el.dataset.pal === S.palette));
    pad.querySelectorAll('[data-preset]').forEach((el) => el.classList.toggle('active', +el.dataset.preset === presetIdx()));
  }

  $('btnPad').onclick = () => set('ui.pad', { ...S.ui.pad, open: !S.ui.pad.open });
  $('btnFull').onclick = () => bridge.win('controlFullscreen');

  // ------------------------------------------------------------ Einstellungen / Setup (Output, LAN-Sync, Raum-Übergabe, Art-Net, MIDI)
  // Einmal einrichten, im Live-Betrieb selten nötig → eigenes Fenster statt Bereiche auf der Hauptseite
  let suTab = 'output';
  function showSetup(on, tab) {
    const box = $('setup');
    if (tab) suTab = tab;
    box.hidden = !on;
    $('btnSetup').classList.toggle('on', on);
    box.querySelectorAll('#suTabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === suTab));
    box.querySelectorAll(':scope > section[data-sec]').forEach((sec) => { sec.hidden = sec.dataset.sec !== suTab; });
    if (on) { $('view').hidden = true; $('btnView').classList.remove('on'); box.scrollTop = 0; }
  }
  $('btnSetup').onclick = () => showSetup($('setup').hidden);
  $('suClose').onclick = () => showSetup(false);
  $('suTabs').onclick = (e) => { if (e.target.dataset.tab) showSetup(true, e.target.dataset.tab); };
  $('btnView').addEventListener('click', () => { if (!$('setup').hidden) showSetup(false); });
  $('netChips').onclick = (e) => { const t = e.target.closest('[data-go]'); if (t) showSetup(true, t.dataset.go); };
  document.addEventListener('pointerdown', (e) => {
    const box = $('setup');
    if (!box.hidden && !box.contains(e.target) && !$('btnSetup').contains(e.target) && !$('netChips').contains(e.target)) showSetup(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !learnId && !$('setup').hidden) showSetup(false); }, true);   // vor dem Learn-Abbruch
  showSetup(false);

  function chip(id, cls, title) {
    const el = $(id);
    if (!el) return;
    const c = cls || 'off';
    if (el.dataset.c !== c) { el.classList.remove('off', 'ok', 'warn', 'err'); el.classList.add(c); el.dataset.c = c; }
    el.title = title + '\nKlick = Einstellungen öffnen';
  }
  // MIDI: grün = Gerät verbunden · gelb = gewähltes Gerät fehlt · grau = keins angeschlossen · rot = MIDI nicht verfügbar
  function midiChip(err) {
    const n = S.midi.mappings.filter((m) => m.trigger).length;
    if (err) { chip('chMidi', 'err', 'MIDI: ' + err); return; }
    if (!midiAccess) { chip('chMidi', 'off', 'MIDI: wird gestartet …'); return; }
    const ins = [...midiAccess.inputs.values()].filter((i) => i.state === 'connected');
    const sel = S.midi.input === 'all' ? ins : ins.filter((i) => i.id === S.midi.input);
    if (!ins.length) chip('chMidi', 'off', 'MIDI: kein Gerät angeschlossen');
    else if (!sel.length) chip('chMidi', 'warn', 'MIDI: das gewählte Gerät ist nicht verbunden');
    else chip('chMidi', 'ok', `MIDI: ${sel.map((i) => i.name).join(', ')}\n${n} belegte Zuordnung${n === 1 ? '' : 'en'}`);
  }
  let midiHitTimer = null;
  function midiHit() {
    $('chMidi').classList.add('hit');
    clearTimeout(midiHitTimer);
    midiHitTimer = setTimeout(() => $('chMidi').classList.remove('hit'), 90);
  }

  // ------------------------------------------------------------ Einklappbare Bereiche
  function initAccordions() {
    document.querySelectorAll('main section.card[data-sec]').forEach((sec) => {
      const key = sec.dataset.sec;
      const h = sec.querySelector(':scope > h2');
      if (!h) return;
      h.classList.add('acc');
      h.title = 'Klick = ein-/ausklappen';
      h.addEventListener('click', () => {
        set('ui.collapsed', { ...(S.ui.collapsed || {}), [key]: !(S.ui.collapsed && S.ui.collapsed[key]) });
        showCollapsed();
      });
    });
    showCollapsed();
  }
  function showCollapsed() {
    document.querySelectorAll('main section.card[data-sec]').forEach((sec) => sec.classList.toggle('collapsed', !!(S.ui.collapsed && S.ui.collapsed[sec.dataset.sec])));
  }
  // Ansicht und Anordnung: in Electron in den Einstellungen, im Browser je Gerät (Handy ≠ TV-Box)
  const uiStore = {
    get(k) {
      if (!IS_WEB) return S.ui[k];
      try { return JSON.parse(localStorage.getItem('twc.' + k)); } catch (_) { return null; }
    },
    set(k, v) {
      if (!IS_WEB) { setQuiet('ui.' + k, v); return; }
      try { localStorage.setItem('twc.' + k, JSON.stringify(v)); } catch (_) { /* Speicher gesperrt: gilt bis zum Schließen */ }
    },
    foldAll(keys, on) { set('ui.collapsed', on ? Object.fromEntries(keys.map((k) => [k, true])) : {}); showCollapsed(); },
  };

  // ------------------------------------------------------------ Live-Verlaufsgraph (Header)
  const GRAPH_SEC = 15;
  const hist = [];   // { t, sb, sm, sh (geglättet), kick, calm }
  let lastBeatCount = null;
  function pushGraph(st) {
    const now = performance.now();
    const kick = lastBeatCount != null && st.beatCount !== lastBeatCount;
    lastBeatCount = st.beatCount;
    const prev = hist[hist.length - 1];
    const sm = (k, v) => (prev ? prev[k] * 0.62 + v * 0.38 : v);
    hist.push({ t: now, sb: sm('sb', st.bass || 0), sm: sm('sm', st.mid || 0), sh: sm('sh', st.high || 0), kick, calm: st.calm || 0 });
    while (hist.length && now - hist[0].t > GRAPH_SEC * 1000) hist.shift();
    drawGraph(now);
  }
  function drawGraph(now) {
    const cv = $('graph');
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d');
    g.fillStyle = '#07080b';
    g.fillRect(0, 0, W, H);
    const X = (t) => W - ((now - t) / (GRAPH_SEC * 1000)) * W;
    // Break-Phasen
    g.fillStyle = 'rgba(150,160,190,0.16)';
    for (let i = 1; i < hist.length; i++) if (hist[i].calm > 0.5) g.fillRect(X(hist[i - 1].t), 0, X(hist[i].t) - X(hist[i - 1].t) + 1, H);
    // Kicks
    g.fillStyle = 'rgba(255,255,255,0.4)';
    for (const p of hist) if (p.kick) g.fillRect(Math.round(X(p.t)), 0, Math.max(1, dpr), H);
    // Kurven
    const line = (k, col) => {
      g.strokeStyle = col;
      g.lineWidth = (k === 'sb' ? 1.6 : 1.1) * dpr;
      g.beginPath();
      hist.forEach((p, i) => { const x = X(p.t), y = H - 2 - p[k] * (H - 4); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
    };
    // Bass als gefüllte Fläche, Mitten/Höhen als dünne Linien (leicht geglättet)
    g.fillStyle = 'rgba(255,40,40,0.35)';
    g.beginPath();
    g.moveTo(hist.length ? X(hist[0].t) : W, H);
    for (const p of hist) g.lineTo(X(p.t), H - 1 - p.sb * (H - 3));
    g.lineTo(W, H);
    g.closePath();
    g.fill();
    line('sh', 'rgba(0,229,255,0.85)');
    line('sm', 'rgba(255,214,0,0.85)');
    line('sb', '#ff3b3b');
  }

  // ------------------------------------------------------------ About
  $('btnAbout').onclick = async () => {
    try {
      const info = await bridge.appInfo();
      $('aboutVer').textContent = `Version ${info.version}${info.portable ? ' · Portable' : ''}`;
      $('aboutData').textContent = 'Daten: ' + info.dataDir;
    } catch (_) { /* ignore */ }
    $('about').showModal();
  };
  $('aboutClose').onclick = () => $('about').close();
  document.querySelectorAll('#about a[data-url]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); bridge.openUrl(a.dataset.url); }; });

  // ------------------------------------------------------------ Init
  if (IS_WEB) $('outTitle').textContent = 'Output / Performance';
  initAccordions();
  ['master', 'auto', 'palette', 'logo', 'visual', 'audio', 'fx', 'scenes', 'midi.mappings', 'ceiling', 'sync', 'artnet', 'room', 'colorCycleBeats', 'videos', 'output', 'countdown'].forEach(refresh);
  renderGenres();
  renderPresets();
  renderPalettes();
  renderCustomColors();
  renderLogos();
  renderScenes();
  renderColorSets();
  renderPresetCfg();
  renderVideos();
  renderClips();
  renderPad();
  renderDevices();
  renderShots();
  renderSurface();
  renderDisplays();
  initSpout();
  renderMidiMaps();
  renderMidiInputs();
  updateVisibility();
  initMidi();
  Layout.init(uiStore);
  if (bridge.onSys) bridge.onSys((d) => Layout.cpu(d));
  bridge.cmd('devices');
})();
