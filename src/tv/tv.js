// The Wall Control – TV-/Tablet-Overlay: schlankes Steuerungsmenü für Fernbedienung (D-Pad), Touch und Tastatur.
// © oDerPaul – MIT-Lizenz
//
// Visual läuft immer im Vollbild (output.js). OK / Menü / Zurück / Tippen blendet das Menü ein.
// Ohne Menü: ◀ ▶ = Preset wechseln · ▲ ▼ = Farbpalette · Play/Pause = Tap.
(async function () {
  const { PRESETS, PALETTES, GENRES } = window.META;
  const bridge = window.tvBridge;
  const hub = window.TVHub;
  const S = await bridge.getSettings();
  const $ = (id) => document.getElementById(id);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const setPath = (o, p, v) => {
    const ks = p.split('.');
    let x = o;
    for (let i = 0; i < ks.length - 1; i++) x = x[ks[i]] = x[ks[i]] || {};
    x[ks[ks.length - 1]] = v;
  };
  const set = (p, v) => { setPath(S, p, v); bridge.set(p, v); render(); };
  const wrap = (i, n) => ((i % n) + n) % n;
  const VIDEO_IDX = PRESETS.findIndex((p) => p.id === 'video');
  // Wurzel des Web-Ordners (die Seite liegt je nach Build unter / oder /tv/)
  const ROOT = new URL('..', document.querySelector('script[src$="tv.js"]').src);

  const cap = window.capacitorExports;
  const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const App = native && cap ? cap.registerPlugin('App') : null;

  let st = {};            // letzter Live-Status vom Output
  let devices = [];
  let sel = 0;
  let hideTimer = null;

  // ------------------------------------------------------------ Hinweise
  let toastTimer = null;
  function toast(msg, ms = 3500) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, ms);
  }
  let badgeTimer = null;
  function badge(ms = 9000) {
    const b = $('badge');
    const r = hub.remote;
    b.innerHTML = 'Steuerung: <b>OK</b> / <b>Menü</b>-Taste oder auf den Bildschirm tippen'
      + (r.running && r.urls.length ? `<br>Web-Remote im WLAN: <b>${r.urls[0]}</b>` : '');
    b.classList.add('show');
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => b.classList.remove('show'), ms);
  }

  // ------------------------------------------------------------ Aktionen
  const presetName = (i) => `${i + 1} · ${PRESETS[i].name}`;
  function stepPresetAll(dir) {
    // im Menü durch alle Presets (außer Video-Clips) blättern
    let i = S.visual.preset;
    do { i = wrap(i + dir, PRESETS.length); } while (i === VIDEO_IDX);
    set('visual.preset', i);
  }
  function applyGenre(g) {
    // wie im Control-Panel
    set('audio.genre', g.id);
    for (const [k, v] of Object.entries(g.audio)) set('audio.' + k, v);
    set('visual.trails', g.dyn.trails);
    set('logo.bounceSpeed', g.dyn.bounceSpeed);
  }
  const genreIdx = () => Math.max(0, GENRES.findIndex((g) => g.id === S.audio.genre));
  const palIdx = () => Math.max(0, PALETTES.findIndex((p) => p.id === S.palette));
  const logoName = (i) => (i < 0 ? 'Aus' : (S.logo.items[i] && S.logo.items[i].name) || 'Logo ' + (i + 1));
  function stepLogo(dir) {
    const n = S.logo.items.length;
    if (!n) { toast('Noch keine Logos – unten „Text-Logo“ anlegen.'); return; }
    set('logo.selected', wrap(S.logo.selected + 1 + dir, n + 1) - 1);   // -1 = aus
  }
  const QUALITY = [
    { name: 'Sparsam (schwache Box)', scale: 0.3, fps: 30 },
    { name: 'Ausgewogen', scale: 0.4, fps: 60 },
    { name: 'Hoch', scale: 0.6, fps: 60 },
    { name: 'Maximal', scale: 1, fps: 60 },
  ];
  const qualityIdx = () => {
    let best = 0;
    QUALITY.forEach((q, i) => { if (Math.abs(q.scale - S.output.renderScale) < Math.abs(QUALITY[best].scale - S.output.renderScale)) best = i; });
    return best;
  };
  function stepQuality(dir) {
    const q = QUALITY[Math.min(QUALITY.length - 1, Math.max(0, qualityIdx() + dir))];
    set('output.renderScale', q.scale);
    set('output.fpsCap', q.fps);
  }
  const AUDIO_OFF = '__none__';
  function audioOptions() {
    const list = [{ id: 'default', label: 'Mikrofon / USB-Audio' }];
    for (const d of devices) if (d.id !== 'default') list.push({ id: d.id, label: d.label });
    list.push({ id: AUDIO_OFF, label: 'Kein Audio (nur Test-Beat/Tap)' });
    return list;
  }
  function stepAudio(dir) {
    const l = audioOptions();
    const i = Math.max(0, l.findIndex((o) => o.id === S.audio.deviceId));
    set('audio.deviceId', l[wrap(i + dir, l.length)].id);
  }
  function blackout() {
    bridge.cmd('momReset');
    set('master.blackout', !S.master.blackout);
  }
  function tap() { bridge.cmd('tap'); }

  // ------------------------------------------------------------ Text-Logo (Bildschirmtastatur der TV-Box)
  function openTextEdit() {
    const it = S.logo.items[S.logo.selected];
    const t = it && it.type === 'text' ? it : null;
    $('teLine1').value = t ? t.text1 : '';
    $('teLine2').value = t ? t.text2 : '';
    $('textEdit').hidden = false;
    $('teLine1').focus();
  }
  function closeTextEdit() {
    $('textEdit').hidden = true;
    document.activeElement && document.activeElement.blur();
    render();
  }
  function saveTextEdit() {
    const text1 = $('teLine1').value.trim(), text2 = $('teLine2').value.trim();
    if (!text1 && !text2) { closeTextEdit(); return; }
    const items = clone(S.logo.items);
    const name = [text1, text2].filter(Boolean).join(' · ');
    const cur = items[S.logo.selected];
    if (cur && cur.type === 'text') {
      Object.assign(cur, { text1, text2, name });
      set('logo.items', items);
    } else {
      items.push({
        type: 'text', id: 't' + Date.now().toString(36), name, text1, text2,
        font: 'impact', caps: true, spacing: 0.05, color: '#ffffff',
        role: 'base', active: true, invert: false, scale: 1, group: 'club',
        key: { on: false, color: '#000000', tol: 0.25, soft: 0.15 },
        fx: { custom: false, list: [], boost: 1, intro: 'none' },
      });
      set('logo.items', items);
      set('logo.selected', items.length - 1);
    }
    toast('Text-Logo gespeichert: ' + name);
    closeTextEdit();
  }
  $('teSave').onclick = saveTextEdit;
  $('teCancel').onclick = closeTextEdit;
  $('teLine1').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('teLine2').focus(); } });
  $('teLine2').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveTextEdit(); } });

  // ------------------------------------------------------------ Volle Steuerung (Tablet / Touch)
  function openControl() {
    hideMenu();
    const f = $('ctrlFrame');
    hub.attachFrame(f);
    f.src = new URL('control/index.html', ROOT).href;
    $('ctrlWrap').hidden = false;
  }
  function closeControl() {
    hub.detachFrame();
    $('ctrlFrame').src = 'about:blank';   // Ressourcen freigeben – auf der TV-Box zählt jedes MB
    $('ctrlWrap').hidden = true;
  }
  $('ctrlClose').onclick = closeControl;
  const controlOpen = () => !$('ctrlWrap').hidden;
  // Änderungen aus der vollen Steuerung auch hier übernehmen
  bridge.onSettings((p, v) => { setPath(S, p, v); if (!$('menu').hidden) render(); });

  // ------------------------------------------------------------ Menüeinträge
  // type: 'step' (◀ ▶), 'toggle', 'action', 'info', 'sep'
  const remoteText = () => {
    const r = hub.remote;
    if (r.error) return r.error;
    if (!r.running) return 'aus';
    if (!r.urls.length) return 'kein WLAN';
    return r.urls.join('  ·  ') + (r.clients ? `  (${r.clients} verbunden)` : '');
  };
  function items() {
    return [
      { type: 'sep', label: 'Visual' },
      { type: 'step', label: 'Preset', val: presetName(S.visual.preset), step: stepPresetAll, ok: () => stepPresetAll(1) },
      { type: 'toggle', label: 'Auto-Switch', on: S.auto.enabled, ok: () => set('auto.enabled', !S.auto.enabled) },
      { type: 'step', label: 'Genre', val: GENRES[genreIdx()].name, step: (d) => applyGenre(GENRES[wrap(genreIdx() + d, GENRES.length)]) },
      { type: 'step', label: 'Farbpalette', val: PALETTES[palIdx()].name, step: (d) => set('palette', PALETTES[wrap(palIdx() + d, PALETTES.length)].id) },
      { type: 'step', label: 'Helligkeit', val: Math.round(S.master.brightness * 100) + ' %',
        step: (d) => set('master.brightness', Math.round(Math.min(1, Math.max(0, S.master.brightness + d * 0.05)) * 100) / 100) },
      { type: 'toggle', label: 'BLACKOUT', danger: true, on: S.master.blackout, ok: blackout },
      { type: 'sep', label: 'Logo' },
      { type: 'step', label: 'Logo', val: logoName(S.logo.selected), step: stepLogo },
      { type: 'action', label: S.logo.items[S.logo.selected] && S.logo.items[S.logo.selected].type === 'text' ? '✎ Text-Logo bearbeiten' : '+ Neues Text-Logo', ok: openTextEdit },
      { type: 'toggle', label: 'Logo-Rotation', on: S.logo.auto.enabled, ok: () => set('logo.auto.enabled', !S.logo.auto.enabled) },
      { type: 'sep', label: 'Audio' },
      { type: 'step', label: 'Eingang', val: (audioOptions().find((o) => o.id === S.audio.deviceId) || { label: 'Mikrofon' }).label, step: stepAudio },
      { type: 'toggle', label: 'Test-Beat 128 BPM', on: S.audio.testBeat, ok: () => set('audio.testBeat', !S.audio.testBeat) },
      { type: 'action', label: 'TAP / Beat (Play-Taste)', val: st.bpm ? st.bpm + ' BPM' : '', ok: tap },
      { type: 'sep', label: 'App' },
      { type: 'step', label: 'Qualität', val: QUALITY[qualityIdx()].name, step: stepQuality },
      { type: 'toggle', label: 'Web-Remote', on: !!hub.remote.running, ok: () => { set('tv.remote', !hub.remote.running); hub.setRemoteEnabled(!hub.remote.running); } },
      { type: 'info', label: 'Im Browser öffnen', val: remoteText() },
      { type: 'action', label: '⚙ Volle Steuerung (Touch)', ok: openControl },
      ...(App ? [{ type: 'action', label: '⏻ App beenden', ok: () => App.exitApp() }] : []),
    ];
  }
  let list = [];
  const selectable = (it) => it.type !== 'sep' && it.type !== 'info';

  function render() {
    if ($('menu').hidden) return;
    list = items();
    if (!selectable(list[sel] || {})) sel = list.findIndex(selectable);
    const box = $('menuList');
    box.innerHTML = '';
    list.forEach((it, i) => {
      if (it.type === 'sep') {
        const d = document.createElement('div');
        d.className = 'sep';
        d.textContent = it.label;
        box.append(d);
        return;
      }
      const row = document.createElement('div');
      row.className = 'item ' + it.type + (i === sel ? ' sel' : '') + (it.on ? ' on' : '') + (it.danger ? ' danger' : '');
      const lbl = document.createElement('span');
      lbl.className = 'lbl';
      lbl.textContent = it.label;
      row.append(lbl);
      const val = document.createElement('span');
      val.className = 'val';
      val.textContent = it.type === 'toggle' ? (it.on ? 'AN' : 'aus') : (it.val || '');
      if (it.type === 'step') {
        const l = document.createElement('button'), r = document.createElement('button');
        l.className = r.className = 'arr';
        l.textContent = '◀'; r.textContent = '▶';
        l.tabIndex = r.tabIndex = -1;
        l.onclick = (e) => { e.stopPropagation(); sel = i; it.step(-1); poke(); };
        r.onclick = (e) => { e.stopPropagation(); sel = i; it.step(1); poke(); };
        row.append(l, val, r);
      } else row.append(val);
      if (selectable(it)) row.onclick = () => { sel = i; (it.ok || (() => it.step(1)))(); poke(); render(); };
      box.append(row);
      if (i === sel) row.scrollIntoView({ block: 'nearest' });
    });
    renderStatus();
  }
  function renderStatus() {
    if ($('menu').hidden) return;
    const a = st.audioState === 'ok' ? '🎤 ' + (st.audioLabel || 'Audio') : st.audioState === 'error' ? '⚠ kein Audio' : S.audio.testBeat ? '♪ Test-Beat' : '–';
    $('menuStatus').textContent = `${st.bpm ? st.bpm + ' BPM · ' : ''}${st.fps || 0} FPS · ${st.res || ''} · ${a}`;
  }

  // ------------------------------------------------------------ Menü ein/aus
  function showMenu() {
    if (controlOpen()) return;
    $('menu').hidden = false;
    $('badge').classList.remove('show');
    render();
    poke();
  }
  function hideMenu() {
    $('menu').hidden = true;
    $('textEdit').hidden = true;
    clearTimeout(hideTimer);
  }
  // nach 25 s ohne Bedienung automatisch ausblenden (Show läuft weiter)
  function poke() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { if ($('textEdit').hidden) hideMenu(); }, 25000);
  }
  const menuOpen = () => !$('menu').hidden;

  function move(d) {
    let i = sel;
    for (let k = 0; k < list.length; k++) {
      i = wrap(i + d, list.length);
      if (selectable(list[i])) break;
    }
    sel = i;
    render();
  }
  function change(d) {
    const it = list[sel];
    if (!it) return;
    if (it.type === 'step') it.step(d);
    else if (it.type === 'toggle') it.ok();
    render();
  }
  function activate() {
    const it = list[sel];
    if (!it) return;
    if (it.ok) it.ok(); else if (it.step) it.step(1);
    render();
  }

  // ------------------------------------------------------------ Eingaben: Fernbedienung / Tastatur
  const KEY_MENU = 82, KEY_DPAD_CENTER = 23;
  function back() {
    if (controlOpen()) { closeControl(); return true; }
    if (!$('textEdit').hidden) { closeTextEdit(); return true; }
    if (menuOpen()) { hideMenu(); return true; }
    showMenu();   // „Zurück“ ohne Menü öffnet das Menü (App nur über „App beenden“ verlassen – kein versehentliches Schließen in der Show)
    return true;
  }
  document.addEventListener('keydown', (e) => {
    if (controlOpen()) { if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack') { e.preventDefault(); closeControl(); } return; }
    const inText = document.activeElement && document.activeElement.tagName === 'INPUT';
    if (inText) { if (e.key === 'Escape') { e.preventDefault(); closeTextEdit(); } return; }
    const k = e.key;
    const isOk = k === 'Enter' || k === ' ' && menuOpen() || e.keyCode === KEY_DPAD_CENTER;
    const isMenu = k === 'ContextMenu' || k === 'm' || k === 'M' || e.keyCode === KEY_MENU;
    const isBack = k === 'Escape' || k === 'GoBack' || k === 'BrowserBack' || k === 'Backspace';
    if (isOk || isMenu || isBack || k.startsWith('Arrow') || k.startsWith('Media')) e.preventDefault();
    if (e.repeat && (isOk || isMenu || isBack)) return;

    if (menuOpen()) {
      poke();
      if (k === 'ArrowUp') move(-1);
      else if (k === 'ArrowDown') move(1);
      else if (k === 'ArrowLeft') change(-1);
      else if (k === 'ArrowRight') change(1);
      else if (isOk) activate();
      else if (isMenu || isBack) hideMenu();
      return;
    }
    // Schnellsteuerung ohne Menü
    if (isOk || isMenu) showMenu();
    else if (isBack) back();
    else if (k === 'ArrowRight' || k === 'MediaFastForward' || k === 'MediaTrackNext') bridge.cmd('next');
    else if (k === 'ArrowLeft' || k === 'MediaRewind' || k === 'MediaTrackPrevious') bridge.cmd('prev');
    else if (k === 'ArrowUp') set('palette', PALETTES[wrap(palIdx() + 1, PALETTES.length)].id);
    else if (k === 'ArrowDown') set('palette', PALETTES[wrap(palIdx() - 1, PALETTES.length)].id);
    else if (k === 'MediaPlayPause' || k === ' ') tap();
    else if (k === 'b' || k === 'B') blackout();
    else if (/^[1-9]$/.test(k)) set('visual.preset', +k - 1);
  });
  // Touch / Maus: Tippen auf das Visual blendet das Menü ein/aus
  $('out').addEventListener('click', () => (menuOpen() ? hideMenu() : showMenu()));
  // Android-Zurück-Taste (Capacitor)
  if (App) App.addListener('backButton', back);

  // ------------------------------------------------------------ Live-Status
  let autoBeatDone = false;
  bridge.onStatus((d) => {
    if (d.kind === 'devices') { devices = d.list || []; if (menuOpen()) render(); return; }
    if (d.kind !== 'status') return;
    const prevBpm = st.bpm;
    st = d;
    // Kein Mikrofon (typisch: Fire TV / TV-Box) → automatisch Test-Beat, damit sich trotzdem etwas bewegt
    if (!autoBeatDone && d.audioState === 'error' && !S.audio.testBeat) {
      autoBeatDone = true;
      set('audio.testBeat', true);
      toast('Kein Mikrofon gefunden → Test-Beat 128 BPM aktiv. Tempo per TAP (Play-Taste) anpassen.', 7000);
    }
    if (menuOpen()) { renderStatus(); if (prevBpm !== d.bpm) render(); }
  });
  hub.onRemoteChange = () => { if (menuOpen()) render(); };

  // ------------------------------------------------------------ Start
  // Video-Clips gibt es auf Android nicht
  if (S.visual.preset === VIDEO_IDX) stepPresetAll(1);
  await hub.setRemoteEnabled(!(S.tv && S.tv.remote === false));
  bridge.cmd('devices');
  badge();
})();
