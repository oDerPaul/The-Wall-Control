// The Wall Control – Web-Bridge für das Control-Panel außerhalb von Electron.
// © oDerPaul – MIT-Lizenz
//
// In Electron stellt preload.js window.bridge bereit → diese Datei tut dann nichts.
// Sonst zwei Betriebsarten mit derselben API wie preload.js:
//  • eingebettet (iframe in der Android-/TV-App): Nachrichten per postMessage an die TV-Seite (src/tv/hub.js)
//  • Web-Remote (Browser auf Handy/Tablet im WLAN): WebSocket zum Remote-Server der TV-App
(function () {
  if (window.bridge) return;

  const embedded = window.parent !== window;
  const listeners = { changed: [], cmd: [], status: [] };
  const pending = new Map();
  let reqId = 0;
  let send;

  function receive(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'res' && pending.has(msg.id)) { pending.get(msg.id)(msg.r); pending.delete(msg.id); }
    else if (msg.t === 'changed') listeners.changed.forEach((fn) => fn(msg.p, msg.v));
    else if (msg.t === 'status') listeners.status.forEach((fn) => fn(msg.d));
  }
  const request = (m, a) => new Promise((resolve) => {
    const id = ++reqId;
    pending.set(id, resolve);
    send({ t: 'req', id, m, a });
  });

  if (embedded) {
    send = (msg) => window.parent.postMessage(msg, location.origin);
    window.addEventListener('message', (e) => { if (e.source === window.parent && e.origin === location.origin) receive(e.data); });
  } else {
    // ---------------------------------------------------------- Web-Remote per WebSocket
    const queue = [];
    let ws = null, everOpen = false;
    const banner = () => {
      let b = document.getElementById('remoteBanner');
      if (!b) {
        b = document.createElement('div');
        b.id = 'remoteBanner';
        b.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;padding:10px;text-align:center;font:600 15px sans-serif;background:#c00;color:#fff';
        b.textContent = 'Verbindung zur The-Wall-App getrennt – verbinde neu …';
        document.body.append(b);
      }
      return b;
    };
    const connect = () => {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
      ws.onopen = () => {
        // Nach einem Verbindungsabbruch frisch laden: der Zustand der App kann sich inzwischen geändert haben
        if (everOpen) { location.reload(); return; }
        everOpen = true;
        while (queue.length) ws.send(queue.shift());
      };
      ws.onmessage = (e) => { try { receive(JSON.parse(e.data)); } catch (_) { /* ignore */ } };
      ws.onclose = () => { if (everOpen) banner(); setTimeout(connect, 2000); };
    };
    send = (msg) => {
      const s = JSON.stringify(msg);
      if (ws && ws.readyState === 1) ws.send(s); else queue.push(s);
    };
    connect();
  }

  // ------------------------------------------------------------ Logos aus Datei (Handy/Tablet/TV-Box)
  // Bilder werden auf max. 512 px verkleinert und als data:-URL gespeichert – LED-Wände sind niedrig aufgelöst,
  // und so passen die Logos in den App-Speicher und durch die WLAN-Verbindung.
  const MAX_PX = 512;
  const readAsDataUrl = (file) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
  async function shrink(file) {
    const raw = await readAsDataUrl(file);
    // animierte GIFs / SVGs bleiben unverändert, solange sie klein sind
    if (/image\/(gif|svg\+xml)/.test(file.type) && file.size < 600 * 1024) return raw;
    const img = new Image();
    img.src = raw;
    await img.decode();
    const k = Math.min(1, MAX_PX / Math.max(img.naturalWidth, img.naturalHeight));
    if (k === 1 && file.size < 600 * 1024) return raw;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }
  function pickLogos() {
    return new Promise((resolve) => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.multiple = true;
      inp.style.display = 'none';
      inp.addEventListener('cancel', () => { inp.remove(); resolve([]); });
      inp.addEventListener('change', async () => {
        const out = [];
        for (const f of inp.files) {
          try {
            const url = await shrink(f);
            out.push({ path: 'mem:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + ':' + f.name, name: f.name, url });
          } catch (e) { console.warn('Logo konnte nicht geladen werden:', f.name, e); }
        }
        inp.remove();
        resolve(out);
      });
      document.body.append(inp);
      inp.click();   // muss synchron im Klick-Handler passieren
    });
  }

  window.bridge = {
    platform: embedded ? 'android' : 'remote',
    getSettings: () => request('getSettings'),
    set: (p, v) => send({ t: 'set', p, v }),
    onSettings: (fn) => listeners.changed.push(fn),
    cmd: (n, a) => send({ t: 'cmd', n, a }),
    onCmd: () => {},                          // Befehle gehen nur an den Output
    status: () => {},
    onStatus: (fn) => listeners.status.push(fn),
    pickLogos,
    pickVideos: () => Promise.resolve([]),     // Video-Clips nur in der Desktop-Version
    pickClips: () => Promise.resolve([]),      // Clip-Overlays ebenso
    appInfo: () => request('appInfo'),
    openUrl: (url) => { if (/^https:\/\//.test(String(url))) window.open(url, '_blank', 'noopener'); },
    getDisplays: () => Promise.resolve([]),
    win: (action) => {
      if (action !== 'controlFullscreen') return;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else document.documentElement.requestFullscreen().catch(() => {});
    },
  };
})();
