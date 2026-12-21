// The Wall Control – Main-Prozess
// © oDerPaul (https://github.com/oDerPaul · https://d3rp4ul.it) – MIT-Lizenz
// Öffnet zwei Fenster (Output = Clean Feed für Resolume, Control = Bedienung),
// leitet Einstellungen/Befehle zwischen ihnen weiter und speichert die Settings.

const { app, BrowserWindow, ipcMain, dialog, screen, session, desktopCapturer, Menu, shell, powerSaveBlocker } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { pathToFileURL } = require('url');
const META = require('./src/shared/meta.js');
const DEFAULTS = require('./src/shared/defaults.js');
const Spout = require('./src/main/spout.js');
const { Net } = require('./src/main/net.js');
const { PixOut } = require('./src/main/pixmap.js');
const { Dnd } = require('./src/main/dnd.js');

// Output muss auch weiterlaufen, wenn es verdeckt / im Hintergrund ist (Resolume Window Capture!)
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Linux-AppImage: Chromes SUID-Sandbox ist im AppImage nicht nutzbar und neuere Distros (Ubuntu 24.04+)
// blockieren unprivilegierte User-Namespaces → ohne diesen Schalter startet die App dort gar nicht.
// Die App lädt ausschließlich eigene lokale Dateien.
if (process.platform === 'linux' && process.env.APPIMAGE) app.commandLine.appendSwitch('no-sandbox');

// Test-/Diagnose-Instanz mit eigenem Einstellungsordner (stört eine laufende Show-Instanz nicht)
if (process.env.LEDWALL_USERDATA) app.setPath('userData', process.env.LEDWALL_USERDATA);

// ---------------------------------------------------------------- Datenordner
// Portable EXE / Linux-AppImage: Einstellungen + Logos liegen neben der Datei („The-Wall-Control-Data“) → wandern mit (USB-Stick).
// Sonst: %APPDATA%/The Wall Control bzw. ~/.config/The Wall Control. Test-Instanz: LEDWALL_USERDATA.
const PORTABLE_DIR = process.env.PORTABLE_EXECUTABLE_DIR || (process.env.APPIMAGE ? path.dirname(process.env.APPIMAGE) : '');
function resolveDataDir() {
  if (process.env.LEDWALL_USERDATA) return process.env.LEDWALL_USERDATA;
  const pdir = PORTABLE_DIR;
  if (pdir) {
    const d = path.join(pdir, 'The-Wall-Control-Data');
    try { fs.mkdirSync(d, { recursive: true }); fs.accessSync(d, fs.constants.W_OK); return d; } catch (_) { /* schreibgeschützt → AppData */ }
  }
  return app.getPath('userData');
}
const DATA_DIR = resolveDataDir();
const LOGO_DIR = path.join(DATA_DIR, 'logos');
const CLIP_DIR = path.join(DATA_DIR, 'clips');
const CLIP_COPY_MAX = 200 * 1024 * 1024;   // größere Videos bleiben an ihrem Ort

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

const OUTPUT_TITLE = 'The Wall Output';   // Fenstername für Resolume Window Capture
const APP_ICON = path.join(__dirname, 'build', 'icon.png');
let settings;
let controlWin = null;
let outputWin = null;
let net = null;           // LAN-Sync und Art-Net
let pix = null;           // Art-Net-Ausgang der LED-Decke
let dnd = null;           // „Nicht stören“ (Linux), solange das Output-Fenster auf einem Monitor verankert ist
let spout = null;         // laufende Spout-Ausgabe (dann rendert das Output-Fenster unsichtbar)
let spoutError = '';      // Grund, warum Spout trotz Schalter nicht läuft
let spoutReloads = 0;
let saveTimer = null;
let boundsTimer = null;

// ---------------------------------------------------------------- Settings
const settingsFile = () => path.join(DATA_DIR, 'settings.json');

// Datei in den Datenordner kopieren (Logos/Clips bleiben erhalten, auch wenn das Original verschoben wird)
const storeLogo = (src) => storeFile(src, LOGO_DIR);
function storeClip(src) {
  try { if (fs.statSync(src).size > CLIP_COPY_MAX) return src; } catch (_) { return src; }
  return storeFile(src, CLIP_DIR);
}
function storeFile(src, dir) {
  try {
    if (path.dirname(path.resolve(src)).toLowerCase() === path.resolve(dir).toLowerCase()) return src;
    fs.mkdirSync(dir, { recursive: true });
    const ext = path.extname(src), base = path.basename(src, ext).replace(/[^\w\-. ]+/g, '_').slice(0, 60) || 'datei';
    let dst = path.join(dir, base + ext), n = 2;
    while (fs.existsSync(dst)) {
      if (fs.statSync(dst).size === fs.statSync(src).size) return dst;   // schon übernommen
      dst = path.join(dir, `${base}-${n++}${ext}`);
    }
    fs.copyFileSync(src, dst);
    return dst;
  } catch (_) { return src; }
}
// gespeicherten Pfad auflösen (z. B. nach Umzug der portablen EXE auf einen anderen Laufwerksbuchstaben)
function resolvePath(p, dir) {
  if (p && fs.existsSync(p)) return p;
  const alt = p && path.join(dir, path.basename(p));
  return alt && fs.existsSync(alt) ? alt : null;
}
const clone = (o) => JSON.parse(JSON.stringify(o));
const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);

function deepMerge(base, over) {
  if (!isObj(base) || !isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) {
    out[k] = k in base ? deepMerge(base[k], over[k]) : over[k];
  }
  return out;
}

function loadSettings() {
  let saved = {};
  try {
    saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
  } catch (_) { /* erste Ausführung */ }
  const s = META.upgrade(deepMerge(clone(DEFAULTS), saved), saved);
  // Favoritenliste an Preset-Anzahl anpassen
  const n = META.PRESETS.length;
  s.visual.favorites = Array.from({ length: n }, (_, i) =>
    typeof s.visual.favorites[i] === 'boolean' ? s.visual.favorites[i] : true);
  s.visual.preset = Math.min(Math.max(0, s.visual.preset | 0), n - 1);
  if (!META.PALETTES.find((p) => p.id === s.palette)) s.palette = DEFAULTS.palette;
  // Migration v1 → v2
  if (s.visual.transition === 'fade') s.visual.transition = 'fadeblack';
  if (!['cut', 'crossfade', 'fadeblack'].includes(s.visual.transition)) s.visual.transition = 'crossfade';
  if (!Array.isArray(s.customColors.list) || !s.customColors.list.length) s.customColors = clone(DEFAULTS.customColors);
  if (!Array.isArray(s.customColors.sets)) s.customColors.sets = [];
  s.scenes = Array.from({ length: META.SCENE_SLOTS }, (_, i) => (Array.isArray(s.scenes) && s.scenes[i]) || null);
  if (!Array.isArray(s.midi.mappings)) s.midi.mappings = [];
  // Logos: nicht mehr vorhandene Dateien entfernen, URL neu berechnen
  if (!Array.isArray(s.logo.groups) || !s.logo.groups.length) s.logo.groups = clone(DEFAULTS.logo.groups);
  if (!s.logo.groups.some((g) => g.id === 'club')) s.logo.groups.unshift(clone(DEFAULTS.logo.groups[0]));
  const groupIds = new Set(s.logo.groups.map((g) => g.id));
  if (s.logo.activeGroup !== 'all' && !groupIds.has(s.logo.activeGroup)) s.logo.activeGroup = 'all';
  const sel = s.logo.items[s.logo.selected];
  const common = (it) => logoCommon(it, groupIds);
  const isText = (it) => it && it.type === 'text' && it.id;
  s.logo.items = (s.logo.items || [])
    .map((it) => (isText(it) || !it ? it : { ...it, path: resolvePath(it.path, LOGO_DIR) }))
    .filter((it) => isText(it) || (it && it.path))
    .map((it) => (isText(it) ? it : { ...it, path: storeLogo(it.path) }))
    .map((it) => (isText(it)
      ? { type: 'text', id: it.id, name: it.name || it.text1 || 'Text-Logo', text1: String(it.text1 || ''), text2: String(it.text2 || ''),
          font: it.font || 'impact', caps: it.caps !== false, spacing: +it.spacing || 0, color: it.color || '#ffffff', ...common(it) }
      : { path: it.path, name: it.name || path.basename(it.path), url: pathToFileURL(it.path).href, ...common(it) }));
  const same = (a, b) => (a.type === 'text' || b.type === 'text'
    ? a.type === 'text' && b.type === 'text' && a.id === b.id
    : a.path === b.path);
  s.logo.selected = sel ? s.logo.items.findIndex((it) => same(it, sel)) : -1;
  // Video-Clips
  s.videos.items = (Array.isArray(s.videos.items) ? s.videos.items : [])
    .filter((v) => v && v.path && fs.existsSync(v.path))
    .map((v) => ({ path: v.path, name: v.name || path.basename(v.path), url: pathToFileURL(v.path).href, on: v.on !== false }));
  // Meme-/Clip-Overlays
  s.clips.items = (Array.isArray(s.clips.items) ? s.clips.items : [])
    .map((c) => (c && c.id && c.path ? { ...c, path: resolvePath(c.path, CLIP_DIR) } : null))
    .filter((c) => c && c.path)
    .map((c) => clipItem(c.path, c));
  if (!isObj(s.visual.presetCfg)) s.visual.presetCfg = {};
  s.master.blackout = false; // nie im Blackout starten
  s.master.filter = 1;       // … und nie mit zugedrehtem Filter
  s.master.wash = '';        // … und nie mit Putzlicht
  s.master.cdTest = 0;       // … und nie mitten in einem Countdown-Test
  for (const [k, clean] of Object.entries(OBJ_CLEAN)) s[k] = clean(s[k]);
  // LED-Decke
  if (!['wall', 'ceiling'].includes(s.surface)) s.surface = 'wall';
  if (!isObj(s.ceiling)) s.ceiling = clone(DEFAULTS.ceiling);
  if (!META.CEILING.PRESETS.some((p) => p.id === s.ceiling.preset)) s.ceiling.preset = DEFAULTS.ceiling.preset;
  for (const k of ['auto', 'presetCfg']) if (!isObj(s.ceiling[k])) s.ceiling[k] = {};
  s.ceiling.shots = META.CEILING.SHOTS.map((_, i) => META.CEILING.cleanShot((s.ceiling.shots || [])[i], i));
  for (const [k, clean] of Object.entries(NET_CLEAN)) s[k] = clean(isObj(s[k]) ? s[k] : {});
  if (!isObj(s.output.spout)) s.output.spout = clone(DEFAULTS.output.spout);
  s.output.spout.name = Spout.cleanName(s.output.spout.name);
  s.output.spout.width = Spout.cleanSize(s.output.spout.width, DEFAULTS.output.spout.width);
  s.output.spout.height = Spout.cleanSize(s.output.spout.height, DEFAULTS.output.spout.height);
  return s;
}

const NET_CLEAN = { sync: META.NET.cleanSync, artnet: META.NET.cleanArtnet, room: META.ROOM.clean };
// ganze Bereiche, die nach jeder Änderung bereinigt werden (Art-Net-Ausgang, Putzlicht)
const OBJ_CLEAN = { pixmap: META.PIXMAP.clean, wash: META.WASH.clean, countdown: META.COUNTDOWN.clean };
let cdTestTimer = null;

// ---------------------------------------------------------------- Output auf einem Monitor verankern
// „Vollbild auf Monitor“ legt das Output-Fenster randlos auf den Monitor und sperrt es dort: immer zuoberst, keine Maus
// (das Fenster ist dann kein Zieh-Bereich mehr), unter Linux echtes Vollbild (Leisten weg) und „Nicht stören“.
// „Größe setzen“, „Zentrieren“ und „Lösen“ heben das auf. Die Verankerung übersteht einen Neustart, solange der Monitor da ist.
const anchorDisplay = () => {
  const id = settings.output.anchor;
  return id == null || spout ? null : screen.getAllDisplays().find((d) => d.id === id) || null;
};
function applyAnchor(place) {
  const d = anchorDisplay(), w = outputWin;
  if (w && !w.isDestroyed() && !spout) {
    if (d) {
      if (place && !w.isFullScreen()) w.setBounds(d.bounds);
      w.setAlwaysOnTop(true, 'screen-saver');
      w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      // Linux ignoriert Fensterpositionen teilweise (v. a. Wayland) und zeigt sonst Leisten darüber → echtes Vollbild
      if (process.platform === 'linux' && !w.isFullScreen()) w.setFullScreen(true);
      w.moveTop();
    } else {
      w.setVisibleOnAllWorkspaces(false);
      w.setAlwaysOnTop(!!settings.output.alwaysOnTop, 'screen-saver');
    }
    sendTo(w, 'cmd', 'anchor', !!d);
  }
  if (dnd) dnd.set(!!d && settings.output.dnd !== false);
  anchorInfo();
}
function unanchor(then) {
  const w = outputWin;
  const had = settings.output.anchor != null;
  settings.output.anchor = null;
  if (had) saveSoon();
  applyAnchor();
  // aus dem Vollbild erst heraus, dann Größe/Position setzen (im Vollbild ignoriert das System beides)
  if (w && !w.isDestroyed() && w.isFullScreen()) { w.once('leave-full-screen', () => setTimeout(then, 50)); w.setFullScreen(false); } else then();
}
function anchorInfo() {
  const d = anchorDisplay();
  const i = d ? screen.getAllDisplays().findIndex((x) => x.id === d.id) : -1;
  sendTo(controlWin, 'out:anchor', { on: !!d, display: i, size: d ? `${d.size.width}×${d.size.height}` : '', missing: settings.output.anchor != null && !d && !spout, dnd: dnd ? dnd.info() : { state: 'na' } });
}
const applyPix = () => { if (pix) pix.apply(settings.pixmap, settings.ceiling, settings.surface); };

const clipItem = (p, c) => ({ ...META.CLIPS.clean(c), path: p, url: pathToFileURL(p).href, kind: META.CLIPS.kindOf(p) });

// Einheitliche Logo-Felder (Rolle, Chroma-Key, eigene Effekte …) – auch für Altdaten
const FX_KEYS = ['bounce', 'flash', 'strobe', 'rgb', 'echo', 'scan', 'flip', 'wobble', 'shake', 'pixel', 'slice', 'outline', 'split'];
function logoCommon(it, groupIds) {
  const clamp = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d);
  // Rolle: 'base' = immer in der Rotation, 'dj' = zuschaltbar (active)
  const role = it.role === 'base' || it.role === 'dj' ? it.role : (it.fav !== false ? 'base' : 'dj');
  const k = isObj(it.key) ? it.key : {};
  const f = isObj(it.fx) ? it.fx : {};
  return {
    role,
    active: typeof it.active === 'boolean' ? it.active : role === 'base' || it.fav !== false,
    invert: !!it.invert,
    scale: clamp(it.scale, 0.2, 2, 1),
    group: groupIds && !groupIds.has(it.group) ? 'club' : (it.group || 'club'),
    key: { on: !!k.on, color: /^#[0-9a-f]{6}$/i.test(k.color || '') ? k.color : '#000000', tol: clamp(k.tol, 0, 1, 0.25), soft: clamp(k.soft, 0, 1, 0.15) },
    fx: {
      custom: !!f.custom,
      list: Array.isArray(f.list) ? f.list.filter((x) => FX_KEYS.includes(x)) : [],
      boost: clamp(f.boost, 0.3, 2, 1),
      intro: ['none', 'flash', 'rgb', 'bounce', 'flip', 'strobe', 'pixel'].includes(f.intro) ? f.intro : 'none',
    },
  };
}

function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}

function saveNow() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  } catch (e) {
    console.error('Settings konnten nicht gespeichert werden:', e);
  }
}

function setPath(obj, p, value) {
  const keys = p.split('.');
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!isObj(o[keys[i]])) o[keys[i]] = {};
    o = o[keys[i]];
  }
  o[keys[keys.length - 1]] = value;
}

// ---------------------------------------------------------------- Fenster
// Spout aktiv (nur Windows) → unsichtbares Offscreen-Fenster mit Spout-Sender, sonst das sichtbare Output-Fenster.
function createOutput() {
  if (Spout.supported && settings.output.spout.enabled && !spoutError) {
    if (Spout.load()) { createSpoutOutput(); return; }
    spoutError = Spout.loadError();
  }
  createWindowOutput();
}

// Spout-Auflösung: an der Wand frei wählbar, an der Decke durch Streifen × LEDs vorgegeben
function spoutSize() {
  if (settings.surface === 'ceiling') { const c = META.CEILING.size(settings.ceiling); return { width: c.w, height: c.h }; }
  return { width: settings.output.spout.width, height: settings.output.spout.height };
}
function resizeSpout() {
  if (!spout || !outputWin) return;
  const { width, height } = spoutSize();
  outputWin.setContentSize(width, height);
}

function createSpoutOutput() {
  const cfg = settings.output.spout;
  const size = spoutSize();
  const win = new BrowserWindow({
    title: OUTPUT_TITLE,
    show: false,
    frame: false,
    useContentSize: true,
    enableLargerThanScreen: true,
    width: size.width,
    height: size.height,
    backgroundColor: '#000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: false,
      backgroundThrottling: false,
      offscreen: { useSharedTexture: true, deviceScaleFactor: 1 },   // 1:1 – unabhängig von der Windows-Skalierung
    },
  });
  outputWin = win;
  win.setContentSize(size.width, size.height);   // sonst begrenzt Windows die Höhe auf den Arbeitsbereich
  spout = Spout.attach(win, cfg, {
    info: (d) => { if (outputWin === win) sendTo(controlWin, 'spout:info', { supported: true, ...d }); },
    preview: (f) => { if (outputWin === win) sendTo(controlWin, 'spout:preview', f); },
    fail: (text) => {
      if (outputWin !== win) return;
      console.error('Spout:', text);
      spoutError = text;
      rebuildOutput();
    },
  });
  win.on('closed', () => { if (outputWin === win) { outputWin = null; spout = null; } });
  // Unsichtbares Fenster: ein Absturz fiele sonst erst auf der Wand auf → selbst neu laden
  win.webContents.on('render-process-gone', () => {
    if (outputWin !== win || spoutReloads >= 5) return;
    spoutReloads++;
    setTimeout(() => { if (outputWin === win && !win.isDestroyed()) win.webContents.reload(); }, 500);
    setTimeout(() => { spoutReloads = 0; }, 60000);
  });
  pipeConsole(win, 'output');
  win.loadFile(path.join(__dirname, 'src/output/index.html'));
}

// Output in der aktuell gewählten Betriebsart neu aufbauen (Fenster ↔ Spout)
function rebuildOutput() {
  clearTimeout(boundsTimer);
  const old = outputWin;
  if (spout) spout.stop();
  spout = null;
  outputWin = null;
  if (old && !old.isDestroyed()) old.destroy();
  createOutput();
  sendTo(controlWin, 'spout:info', spoutInfo());
}

const spoutInfo = () => ({ supported: Spout.supported, active: !!spout, name: settings.output.spout.name, fps: 0, width: 0, height: 0, error: spoutError });

function applySpoutSetting(p) {
  const cfg = settings.output.spout;
  if (p === 'output.spout.enabled') {
    spoutError = '';
    spoutReloads = 0;
    if (!!cfg.enabled !== !!spout) rebuildOutput();
    else sendTo(controlWin, 'spout:info', spoutInfo());
  } else if (!spout) return;
  else if (p === 'output.spout.name') spout.rename(cfg.name);
  else if (p === 'output.spout.preview') spout.setPreview(cfg.preview);
  else if (p === 'output.spout.width' || p === 'output.spout.height') resizeSpout();
}

function createWindowOutput() {
  const b = settings.output.bounds;
  const valid = b && screen.getAllDisplays().some((d) => {
    const r = d.bounds;
    return b.x < r.x + r.width && b.x + b.width > r.x && b.y < r.y + r.height && b.y + b.height > r.y;
  });
  outputWin = new BrowserWindow({
    title: OUTPUT_TITLE,
    icon: APP_ICON,
    ...(valid ? b : { width: 1280, height: 720 }),
    minWidth: 64,
    minHeight: 36,
    frame: false,
    backgroundColor: '#000000',
    alwaysOnTop: !!settings.output.alwaysOnTop,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: false,
      backgroundThrottling: false,
    },
  });
  outputWin.setMenu(null);
  outputWin.loadFile(path.join(__dirname, 'src/output/index.html'));
  outputWin.on('page-title-updated', (e) => e.preventDefault());
  const storeBounds = () => {
    clearTimeout(boundsTimer);
    boundsTimer = setTimeout(() => {
      if (outputWin && !outputWin.isDestroyed()) {
        settings.output.bounds = outputWin.getBounds();
        saveSoon();
      }
    }, 300);
  };
  outputWin.on('move', storeBounds);
  outputWin.on('resize', storeBounds);
  // verankert (Vollbild auf Monitor): nach dem Laden bzw. Neustart wieder auf den Monitor legen
  outputWin.webContents.on('did-finish-load', () => applyAnchor(true));
  const win = outputWin;
  outputWin.on('closed', () => { if (outputWin === win) outputWin = null; });   // beim Umschalten auf Spout existiert schon das neue
  pipeConsole(outputWin, 'output');
}

function createControl() {
  controlWin = new BrowserWindow({
    title: 'The Wall Control',
    icon: APP_ICON,
    width: 1360,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0d0f14',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: false,
      backgroundThrottling: false,
    },
  });
  controlWin.setMenu(null);
  controlWin.loadFile(path.join(__dirname, 'src/control/index.html'));
  controlWin.on('page-title-updated', (e) => e.preventDefault());
  controlWin.on('closed', () => {
    controlWin = null;
    app.quit();
  });
  pipeConsole(controlWin, 'control');
}

function pipeConsole(win, tag) {
  win.webContents.on('console-message', (e) => {
    const lvl = e.level ?? '';
    if (lvl === 'error' || lvl === 'warning' || lvl === 3 || lvl === 2) {
      console.log(`[${tag}] ${e.message} (${e.sourceId}:${e.lineNumber})`);
    }
  });
  win.webContents.on('render-process-gone', (_e, d) => console.log(`[${tag}] renderer gone:`, d.reason));
}

function sendTo(win, channel, ...args) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args);
}

// Netzwerk-Einstellung ändern: immer bereinigt speichern und den gültigen Wert an alle Fenster zurückmelden
function setNet(part, p, value, sender) {
  const cur = clone(settings[part]);
  const key = p.split('.')[1];
  cur[key] = value;
  const next = NET_CLEAN[part](cur);
  if (part === 'room') next.rev = settings.room.rev + 1;
  settings[part] = next;
  saveSoon();
  for (const w of [outputWin, controlWin]) {
    if (w && !w.isDestroyed() && (w.webContents !== sender || next[key] !== value)) w.webContents.send('settings:changed', p, next[key]);
  }
  net.apply();
}

// ---------------------------------------------------------------- CPU-Auslastung (ganzer Rechner) fürs Control-Fenster
function watchCpu() {
  const sum = () => os.cpus().reduce((a, c) => {
    const t = c.times, all = t.user + t.nice + t.sys + t.idle + t.irq;
    return [a[0] + all, a[1] + t.idle];
  }, [0, 0]);
  let last = sum();
  app.getAppMetrics();                       // erster Aufruf setzt nur den Startpunkt der Messung
  setInterval(() => {
    const now = sum(), all = now[0] - last[0], idle = now[1] - last[1];
    last = now;
    if (all <= 0 || (settings.ui.view || {}).cpu === false) return;
    const own = app.getAppMetrics().reduce((s, p) => s + p.cpu.percentCPUUsage, 0);
    sendTo(controlWin, 'sys', { cpu: Math.min(100, Math.max(0, 100 * (1 - idle / all))), app: Math.min(100, own) });
  }, 1000);
}

// ---------------------------------------------------------------- IPC
function setupIpc() {
  ipcMain.handle('settings:get', () => settings);

  ipcMain.on('settings:set', (e, p, value) => {
    const part = p.split('.')[0];
    if (NET_CLEAN[part] && p !== part) { setNet(part, p, value, e.sender); return; }
    if (p === 'output.spout.name') value = Spout.cleanName(value);
    else if (p === 'output.spout.width' || p === 'output.spout.height') value = Spout.cleanSize(value, 1080);
    setPath(settings, p, value);
    if (OBJ_CLEAN[part]) {
      // bereinigt speichern; weicht das vom Gesendeten ab, bekommt auch der Absender den gültigen Stand
      const sent = JSON.stringify(settings[part]);
      settings[part] = OBJ_CLEAN[part](settings[part]);
      if (JSON.stringify(settings[part]) !== sent) { p = part; value = settings[part]; sendTo(BrowserWindow.fromWebContents(e.sender), 'settings:changed', p, value); }
    }
    if (part === 'master' && p === 'master.wash' && !META.WASH.IDS.includes(value)) { value = ''; settings.master.wash = ''; }
    if (p === 'master.cdTest') {
      // Test: Startzeit, höchstens ein paar Sekunden alt; endet von selbst (alle Fenster bekommen dann 0)
      value = Number.isFinite(+value) && Math.abs(Date.now() - value) < 5000 ? Math.round(+value) : 0;
      settings.master.cdTest = value;
      clearTimeout(cdTestTimer);
      if (value) {
        const at = value, C = META.COUNTDOWN;
        cdTestTimer = setTimeout(() => {
          if (settings.master.cdTest !== at) return;
          settings.master.cdTest = 0;
          net.changed('master.cdTest');
          for (const w of [outputWin, controlWin]) sendTo(w, 'settings:changed', 'master.cdTest', 0);
        }, (C.TEST_FROM + C.TEST_HOLD) * 1000 + 300);
      }
    }
    saveSoon();
    net.changed(p);
    if (part === 'pixmap' || p === 'surface' || /^ceiling\.(strips|px|orient)$/.test(p)) applyPix();
    if (p.startsWith('output.spout.') && Spout.supported) applySpoutSetting(p);
    else if (p === 'surface' || /^ceiling\.(strips|px|orient)$/.test(p)) resizeSpout();
    if (p === 'output.alwaysOnTop' || p === 'output.dnd') applyAnchor();
    for (const w of [outputWin, controlWin]) {
      if (w && !w.isDestroyed() && w.webContents !== e.sender) w.webContents.send('settings:changed', p, value);
    }
  });

  // Control → Output: Befehle (Tap, Next, Prev, Audio neu laden …)
  ipcMain.on('cmd', (_e, name, arg) => { if (!net.cmd(name, arg)) sendTo(outputWin, 'cmd', name, arg); });

  // Output → Control: Pegel, FPS, Geräteliste …
  ipcMain.on('status', (_e, data) => { if (!net.status(data)) sendTo(controlWin, 'status', data); });

  // Art-Net-Ausgang: fertiges Deckenbild vom Output · Testmuster vom Control
  ipcMain.on('pix', (_e, data, w, h) => pix.setFrame(data, w | 0, h | 0));
  ipcMain.on('pix:test', (_e, t) => pix.setTest(t));

  ipcMain.handle('logo:pick', async () => {
    const r = await dialog.showOpenDialog(controlWin, {
      title: 'Logo(s) laden',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Bilder', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'apng', 'bmp', 'svg'] }],
    });
    if (r.canceled) return [];
    return r.filePaths.map((orig) => {
      const p = storeLogo(orig);
      return { path: p, name: path.basename(orig), url: pathToFileURL(p).href, ...logoCommon({ role: 'dj', active: true }) };
    });
  });

  ipcMain.handle('video:pick', async () => {
    const r = await dialog.showOpenDialog(controlWin, {
      title: 'Video-Clips laden',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Videos', extensions: ['mp4', 'webm', 'm4v', 'mov', 'ogv'] }],
    });
    if (r.canceled) return [];
    return r.filePaths.map((p) => ({ path: p, name: path.basename(p), url: pathToFileURL(p).href, on: true }));
  });

  ipcMain.handle('clip:pick', async () => {
    const r = await dialog.showOpenDialog(controlWin, {
      title: 'Clips / Memes laden',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'GIFs, Videos, Bilder', extensions: Object.values(META.CLIPS.EXT).flat() }],
    });
    if (r.canceled) return [];
    const id = Date.now().toString(36);
    return r.filePaths.map((orig, i) => clipItem(storeClip(orig), { id: `clip${id}${i}`, name: path.basename(orig, path.extname(orig)) }));
  });

  ipcMain.handle('spout:get', spoutInfo);

  ipcMain.handle('displays:get', () =>
    screen.getAllDisplays().map((d, i) => ({
      index: i,
      id: d.id,
      label: `Monitor ${i + 1} (${d.size.width}×${d.size.height}${d.id === screen.getPrimaryDisplay().id ? ', primär' : ''})`,
      bounds: d.bounds,
    })));

  // Links aus dem About-Dialog im Standard-Browser öffnen (nur http/https)
  const LINKS = ['https://github.com/oDerPaul', 'https://d3rp4ul.it', 'https://github.com/oDerPaul/The-Wall-Control'];
  ipcMain.on('openUrl', (_e, url) => { if (LINKS.includes(String(url))) shell.openExternal(url); });
  ipcMain.handle('app:info', () => ({ name: 'The Wall Control', version: app.getVersion(), dataDir: DATA_DIR, portable: !!PORTABLE_DIR, platform: process.platform }));

  ipcMain.on('win', (_e, action, arg) => {
    if (action === 'controlFullscreen') {
      if (controlWin) controlWin.setFullScreen(!controlWin.isFullScreen());
      return;
    }
    if (spout) return;   // Offscreen-Ausgabe hat kein sichtbares Fenster
    if (action === 'show') {
      if (!outputWin) createOutput();
      outputWin.show();
      outputWin.moveTop();
      return;
    }
    if (!outputWin) return;
    if (action === 'size') {
      unanchor(() => {
        const b = outputWin.getBounds();
        outputWin.setBounds({ x: b.x, y: b.y, width: arg.w | 0, height: arg.h | 0 });
      });
    } else if (action === 'display') {
      const d = screen.getAllDisplays()[arg];
      if (d) unanchor(() => { settings.output.anchor = d.id; saveSoon(); applyAnchor(true); });
    } else if (action === 'center') {
      unanchor(() => outputWin.center());
    } else if (action === 'unanchor') {
      unanchor(() => {});
    }
  });
}

// ---------------------------------------------------------------- Start
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  settings = loadSettings();

  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, perm, cb) => cb(['media', 'display-capture', 'audioCapture', 'midi', 'midiSysex'].includes(perm)));
  ses.setPermissionCheckHandler(() => true);
  // System-Sound (WASAPI-Loopback): getDisplayMedia ohne Picker beantworten
  // (nur Windows – unter Linux nimmt audio.js stattdessen die „Monitor of …“-Quelle von PulseAudio/PipeWire)
  ses.setDisplayMediaRequestHandler((_req, cb) => {
    desktopCapturer.getSources({ types: ['screen'] })
      .then((sources) => cb(process.platform === 'win32' ? { video: sources[0], audio: 'loopback' } : { video: sources[0] }))
      .catch(() => cb({}));
  });

  net = new Net({
    settings: () => settings,
    toOutput: (...a) => sendTo(outputWin, ...a),
    toControl: (...a) => sendTo(controlWin, ...a),
    // Raum-Einmessung vom anderen Rechner übernehmen
    adoptRoom: (room) => {
      settings.room = room;
      saveSoon();
      for (const w of [outputWin, controlWin]) sendTo(w, 'settings:changed', 'room', room);
    },
  });
  pix = new PixOut({ info: (d) => sendTo(controlWin, 'pixmap:info', d) });
  applyPix();
  dnd = new Dnd({ file: path.join(DATA_DIR, 'dnd-restore.json'), onInfo: () => anchorInfo() });
  // LED-Wand: kein Bildschirmschoner und kein Abschalten des Bildschirms, solange die App läuft
  powerSaveBlocker.start('prevent-display-sleep');
  setupIpc();
  createOutput();
  createControl();
  controlWin.webContents.on('did-finish-load', () => anchorInfo());
  // Monitor ab- oder angesteckt: Verankerung neu anwenden (kommt der Monitor wieder, liegt das Bild sofort wieder darauf)
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, () => setTimeout(() => applyAnchor(true), 300));
  net.apply();
  watchCpu();

  // Diagnose: LEDWALL_SHOT=<ordner> → nach einigen Sekunden Screenshots beider Fenster speichern und beenden
  const shotDir = process.env.LEDWALL_SHOT;
  if (shotDir) {
    const shoot = async (tag) => {
      for (const [n, w] of [['output', outputWin], ['control', controlWin]]) {
        if (!w) continue;
        const img = await w.webContents.capturePage();
        fs.writeFileSync(path.join(shotDir, `${n}-${tag}.png`), img.toPNG());
      }
    };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      await wait(4000);
      await shoot('a');
      for (const y of [800, 1600, 2400]) {
        await controlWin.webContents.executeJavaScript(`document.querySelector('main').scrollTop = ${y}`);
        await wait(200);
        const img = await controlWin.webContents.capturePage();
        fs.writeFileSync(path.join(shotDir, `control-${y}.png`), img.toPNG());
      }
      if (process.env.LEDWALL_SCRIPT) {
        await require(process.env.LEDWALL_SCRIPT)({ outputWin, controlWin, shotDir, wait, sendTo, fs, path });
      }
      if (process.env.LEDWALL_ALL) {
        for (let i = 0; i < META.PRESETS.length; i++) {
          sendTo(outputWin, 'settings:changed', 'visual.preset', i);
          await wait(1500);
          const img = await outputWin.webContents.capturePage();
          fs.writeFileSync(path.join(shotDir, `preset-${i + 1}.png`), img.toPNG());
        }
      }
      app.quit();
    })();
  }
});

app.on('second-instance', () => {
  if (controlWin) {
    if (controlWin.isMinimized()) controlWin.restore();
    controlWin.focus();
  }
});

app.on('before-quit', () => {
  clearTimeout(saveTimer);
  if (dnd) dnd.restoreSync();     // Systemmeldungen wieder wie vorher
  if (net) net.stop();
  if (pix) pix.close();
  if (settings) saveNow();
});

app.on('window-all-closed', () => app.quit());
