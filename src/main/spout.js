// The Wall Control – Spout-Ausgabe (nur Windows x64, Main-Prozess)
// © oDerPaul – MIT-Lizenz
//
// Das Output-Fenster rendert offscreen; Electron liefert jedes Bild als GPU-Textur (paint-Event),
// die hier ohne Umweg über den Arbeitsspeicher an einen Spout-Sender übergeben wird.
// Auf anderen Plattformen wird das native Modul nie geladen.

const DEFAULT_NAME = 'The Wall Control';
const FPS = 60;
const RETRY_MS = 1000;          // Wartezeit, bevor ein fehlgeschlagener Sender neu angelegt wird
const START_TIMEOUT_MS = 10000; // kommt bis dahin kein einziges Bild an, gilt der Start als gescheitert
const PREVIEW_MS = 66;          // Vorschau fürs Control-Fenster: max. ~15 Bilder/s

const supported = process.platform === 'win32' && process.arch === 'x64';

let native = null;
let loadError = '';
function load() {
  if (!supported || native || loadError) return native;
  try { native = require('@napolab/texture-bridge'); }
  catch (e) { loadError = 'Spout-Modul konnte nicht geladen werden: ' + e.message; }
  return native;
}

// Sendername, wie er in Resolume unter „SPOUT SERVERS“ erscheint
function cleanName(v) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 64).trim();
  return s || DEFAULT_NAME;
}
function cleanSize(v, fallback) {
  const n = Math.round(+v);
  return Number.isFinite(n) && n > 0 ? Math.min(7680, Math.max(16, n)) : fallback;
}

/**
 * Verbindet ein Offscreen-Fenster mit einem Spout-Sender.
 * cb.info(data)     – Zustand, einmal pro Sekunde und bei Änderungen
 * cb.preview(frame) – verkleinertes Vorschaubild { data, width, height } (RGBA)
 * cb.fail(text)     – Start endgültig gescheitert → der Aufrufer schaltet auf das normale Fenster zurück
 */
function attach(win, opts, cb) {
  let name = cleanName(opts.name);
  let preview = !!opts.preview;
  let sender = null, retryAt = 0, error = '', stopped = false;
  let frames = 0, total = 0, noTexture = 0, fps = 0, size = null, lastPreview = 0;

  const info = () => cb.info({ active: true, name, fps, error, width: size ? size.width : 0, height: size ? size.height : 0 });

  function applyPreview() {
    if (!sender) return;
    try {
      sender.setPreview(480, 270, preview ? (f) => {
        const now = Date.now();
        if (stopped || !preview || now - lastPreview < PREVIEW_MS) return;
        lastPreview = now;
        cb.preview(f);
      } : null);
    } catch (e) { console.warn('Spout-Vorschau nicht verfügbar:', e.message); }
  }
  function dropSender() {
    const s = sender;
    sender = null;
    if (s) try { s.stop(); } catch (_) { /* bereits beendet */ }
  }
  function fail(text) {
    if (stopped) return;
    stop();
    cb.fail(text);
  }

  function onPaint(e) {
    const tex = e.texture;
    if (!tex) {
      // Ohne GPU-Beschleunigung liefert Electron nur Bitmaps – dafür ist Spout nicht gedacht
      if (!total && ++noTexture === 30) setImmediate(fail, 'Keine GPU-Textur verfügbar (Hardware-Beschleunigung aus?)');
      return;
    }
    try {
      if (stopped) return;
      const { handle, codedSize } = tex.textureInfo;
      if (!handle || !handle.ntHandle || (!sender && Date.now() < retryAt)) return;
      if (!sender) {
        sender = new native.TextureSender(name, codedSize.width, codedSize.height);
        applyPreview();
      }
      sender.send(Number(handle.ntHandle.readBigInt64LE(0)), codedSize.width, codedSize.height);
      size = codedSize;
      frames++; total++;
      if (error) { error = ''; info(); }
    } catch (err) {
      // z. B. Grafiktreiber-Neustart: Sender verwerfen und kurz darauf neu anlegen
      dropSender();
      retryAt = Date.now() + RETRY_MS;
      const text = 'Spout-Fehler: ' + err.message;
      if (text !== error) { error = text; console.error(text); info(); }
    } finally {
      tex.release();   // Electron hält nur wenige Texturen vor – immer sofort freigeben
    }
  }

  let tick = Date.now();
  const timer = setInterval(() => {
    const now = Date.now();
    fps = Math.round(frames * 1000 / Math.max(1, now - tick));
    frames = 0; tick = now;
    info();
  }, 1000);
  const startTimer = setTimeout(() => { if (!total) fail(error || 'Es kamen keine Bilder vom Renderer an'); }, START_TIMEOUT_MS);

  function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    clearTimeout(startTimer);
    dropSender();
  }

  win.webContents.setFrameRate(FPS);
  win.webContents.on('paint', onPaint);
  win.on('closed', stop);

  return {
    stop,
    rename(v) {
      const n = cleanName(v);
      if (n === name) return;
      name = n;
      dropSender();        // nächstes Bild legt den Sender unter neuem Namen an
      retryAt = 0;
      info();
    },
    setPreview(on) { preview = !!on; applyPreview(); },
  };
}

module.exports = { supported, load, loadError: () => loadError, cleanName, cleanSize, attach, DEFAULT_NAME };
