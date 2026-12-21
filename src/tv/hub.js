// The Wall Control – Android/TV: Ersatz für den Electron-Main-Prozess (main.js) im Browser.
// © oDerPaul – MIT-Lizenz
//
// Hält die Einstellungen (IndexedDB), verteilt Änderungen und Befehle zwischen
//  • Output (output.js, gleiche Seite)        → window.bridge
//  • TV-Overlay (tv.js, gleiche Seite)        → window.tvBridge
//  • volle Steuerung (control/index.html im iframe, Tablet/Touch) → postMessage
//  • Web-Remote-Clients (Handy-Browser im WLAN) → natives Plugin „WallRemote“ (WebSocket)
(function () {
  const { PRESETS, PALETTES, SCENE_SLOTS } = window.META;
  const DEFAULTS = window.DEFAULTS;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
  const deepMerge = (base, over) => {
    if (!isObj(base) || !isObj(over)) return over === undefined ? base : over;
    const out = { ...base };
    for (const k of Object.keys(over)) out[k] = k in base ? deepMerge(base[k], over[k]) : over[k];
    return out;
  };
  const setPath = (o, p, v) => {
    const ks = p.split('.');
    let x = o;
    for (let i = 0; i < ks.length - 1; i++) { if (!isObj(x[ks[i]])) x[ks[i]] = {}; x = x[ks[i]]; }
    x[ks[ks.length - 1]] = v;
  };

  // ------------------------------------------------------------ Speicher (IndexedDB, Fallback localStorage)
  const KEY = 'settings';
  const idb = () => new Promise((res, rej) => {
    const r = indexedDB.open('the-wall-control', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const store = {
    async get() {
      try {
        const db = await idb();
        return await new Promise((res, rej) => {
          const q = db.transaction('kv').objectStore('kv').get(KEY);
          q.onsuccess = () => res(q.result || null);
          q.onerror = () => rej(q.error);
        });
      } catch (_) {
        try { return JSON.parse(localStorage.getItem('twc-' + KEY) || 'null'); } catch (__) { return null; }
      }
    },
    async put(v) {
      try {
        const db = await idb();
        await new Promise((res, rej) => {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(v, KEY);
          tx.oncomplete = res;
          tx.onerror = () => rej(tx.error);
        });
      } catch (_) {
        try { localStorage.setItem('twc-' + KEY, JSON.stringify(v)); } catch (e) { console.warn('Einstellungen nicht gespeichert:', e); }
      }
    },
  };

  // Entspricht loadSettings() in main.js (ohne Dateisystem: Bild-Logos liegen als data:-URL in den Settings)
  function normalize(saved, firstRun) {
    const s = META.upgrade(deepMerge(clone(DEFAULTS), isObj(saved) ? saved : {}), saved);
    const n = PRESETS.length;
    s.visual.favorites = Array.from({ length: n }, (_, i) => (typeof s.visual.favorites[i] === 'boolean' ? s.visual.favorites[i] : true));
    // Video-Clips gibt es nur in der Desktop-Version → Preset nicht in den Auto-Switch
    const vid = PRESETS.findIndex((p) => p.id === 'video');
    if (vid >= 0) s.visual.favorites[vid] = false;
    s.visual.preset = Math.min(Math.max(0, s.visual.preset | 0), n - 1);
    if (s.visual.preset === vid) s.visual.preset = DEFAULTS.visual.preset;
    if (!PALETTES.find((p) => p.id === s.palette)) s.palette = DEFAULTS.palette;
    if (!['cut', 'crossfade', 'fadeblack'].includes(s.visual.transition)) s.visual.transition = 'crossfade';
    if (!Array.isArray(s.customColors.list) || !s.customColors.list.length) s.customColors = clone(DEFAULTS.customColors);
    if (!Array.isArray(s.customColors.sets)) s.customColors.sets = [];
    s.scenes = Array.from({ length: SCENE_SLOTS }, (_, i) => (Array.isArray(s.scenes) && s.scenes[i]) || null);
    if (!Array.isArray(s.midi.mappings)) s.midi.mappings = [];
    if (!Array.isArray(s.logo.groups) || !s.logo.groups.length) s.logo.groups = clone(DEFAULTS.logo.groups);
    s.logo.items = (Array.isArray(s.logo.items) ? s.logo.items : [])
      .filter((it) => it && ((it.type === 'text' && it.id) || /^data:image\//.test(it.url || '')));
    if (!(s.logo.selected >= -1 && s.logo.selected < s.logo.items.length)) s.logo.selected = s.logo.items.length ? 0 : -1;
    s.videos.items = [];
    s.clips.items = [];
    s.surface = 'wall';   // LED-Decke gibt es nur in der Desktop-Version
    if (!isObj(s.visual.presetCfg)) s.visual.presetCfg = {};
    // Kein System-Loopback auf Android → Mikrofon / USB-Audio
    if (s.audio.deviceId === '__loopback__') s.audio.deviceId = 'default';
    if (firstRun) {
      // TV-Boxen: zügiger Start mit Auto-Switch, sparsame Render-Auflösung
      s.auto.enabled = true;
      s.output.renderScale = 0.4;
    }
    s.master.blackout = false;
    s.master.filter = 1;
    s.master.wash = '';
    s.master.cdTest = 0;
    s.wash = META.WASH.clean(s.wash);
    s.countdown = META.COUNTDOWN.clean(s.countdown);
    return s;
  }

  let settings = null;
  let saveTimer = null;
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => store.put(clone(settings)), 500); };
  const ready = store.get().then((saved) => { settings = normalize(saved, !saved); return settings; });

  // ------------------------------------------------------------ Endpunkte
  // { id, kind:'output'|'control', deliver(msg) }   msg: { t:'changed'|'cmd'|'status', … }
  const endpoints = new Map();
  let nextId = 1;
  const alive = new Map();   // Endpunkt → gehaltene Momentary-IDs (mit Präfix)
  const addEndpoint = (kind, deliver) => { const ep = { id: nextId++, kind, deliver }; endpoints.set(ep.id, ep); return ep; };
  const removeEndpoint = (ep) => { endpoints.delete(ep.id); alive.delete(ep.id); };
  const output = () => [...endpoints.values()].find((e) => e.kind === 'output');

  function handle(ep, msg) {
    if (!msg || typeof msg !== 'object') return undefined;
    switch (msg.t) {
      case 'set':
        if (typeof msg.p !== 'string' || !msg.p) return undefined;
        setPath(settings, msg.p, msg.v);
        saveSoon();
        for (const e of endpoints.values()) if (e !== ep) e.deliver({ t: 'changed', p: msg.p, v: msg.v });
        return undefined;
      case 'cmd': {
        const o = output();
        if (!o) return undefined;
        let { n, a } = msg;
        // Mehrere Steuerungen gleichzeitig (Overlay, Tablet, Handys): Flash-IDs je Endpunkt trennen,
        // sonst würde der Herzschlag der einen Steuerung die gehaltenen Flashes der anderen löschen.
        if (n === 'mom' && a && a.id != null) a = { ...a, id: ep.id + ':' + a.id };
        if (n === 'momAlive') {
          alive.set(ep.id, (Array.isArray(a) ? a : []).map((id) => ep.id + ':' + id));
          a = [].concat(...alive.values());
        }
        o.deliver({ t: 'cmd', n, a });
        return undefined;
      }
      case 'status':
        for (const e of endpoints.values()) {
          if (e === ep) continue;
          let d = msg.d;
          if (d && Array.isArray(d.moms)) {
            // nur die eigenen Flashes (ohne Präfix) zurückspiegeln
            const pre = e.id + ':';
            d = { ...d, moms: d.moms.filter((id) => String(id).startsWith(pre)).map((id) => String(id).slice(pre.length)) };
          }
          e.deliver({ t: 'status', d });
        }
        return undefined;
      case 'req':
        if (msg.m === 'getSettings') return ready.then(() => clone(settings));
        if (msg.m === 'appInfo') return Promise.resolve(appInfo());
        return Promise.resolve(null);
      default:
        return undefined;
    }
  }
  const appInfo = () => ({
    name: 'The Wall Control',
    version: window.APP_VERSION || 'dev',
    dataDir: 'App-Speicher (Android)',
    portable: false,
    platform: 'android',
  });

  // ------------------------------------------------------------ Bridge-Objekte für dieselbe Seite
  function localBridge(kind) {
    const fns = { changed: [], cmd: [], status: [] };
    const ep = addEndpoint(kind, (m) => {
      if (m.t === 'changed') fns.changed.forEach((f) => f(m.p, m.v));
      else if (m.t === 'cmd') fns.cmd.forEach((f) => f(m.n, m.a));
      else if (m.t === 'status') fns.status.forEach((f) => f(m.d));
    });
    return {
      platform: 'android',
      getSettings: () => handle(ep, { t: 'req', m: 'getSettings' }),
      set: (p, v) => handle(ep, { t: 'set', p, v }),
      onSettings: (f) => fns.changed.push(f),
      cmd: (n, a) => handle(ep, { t: 'cmd', n, a }),
      onCmd: (f) => fns.cmd.push(f),
      status: (d) => handle(ep, { t: 'status', d }),
      onStatus: (f) => fns.status.push(f),
      pickLogos: () => Promise.resolve([]),
      pickVideos: () => Promise.resolve([]),
      appInfo: () => Promise.resolve(appInfo()),
      openUrl: () => {},
      getDisplays: () => Promise.resolve([]),
      win: () => {},
    };
  }
  window.bridge = localBridge('output');      // für output.js
  window.tvBridge = localBridge('control');   // für das TV-Overlay (tv.js)

  // ------------------------------------------------------------ Volle Steuerung im iframe
  let frameEp = null;
  window.TVHub = {
    attachFrame(frame) {
      this.detachFrame();
      frameEp = addEndpoint('control', (m) => frame.contentWindow && frame.contentWindow.postMessage(m, location.origin));
      frameEp.frame = frame;
    },
    detachFrame() {
      if (!frameEp) return;
      handle(frameEp, { t: 'cmd', n: 'momAlive', a: [] });
      removeEndpoint(frameEp);
      frameEp = null;
    },
    remote: { running: false, urls: [], clients: 0 },
    onRemoteChange: null,
    setRemoteEnabled,
  };
  window.addEventListener('message', (e) => {
    if (!frameEp || e.origin !== location.origin || !frameEp.frame || e.source !== frameEp.frame.contentWindow) return;
    const r = handle(frameEp, e.data);
    if (r && e.data.t === 'req') r.then((res) => frameEp && frameEp.deliver({ t: 'res', id: e.data.id, r: res }));
  });

  // ------------------------------------------------------------ Web-Remote (natives Plugin, nur in der App)
  const cap = window.capacitorExports;
  const Remote = cap && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()
    ? cap.registerPlugin('WallRemote') : null;
  const remoteClients = new Map();   // client-ID → Endpunkt
  const REMOTE_PORT = 8080;

  function remoteEndpoint(client) {
    // Status-Meldungen (15×/s) für das WLAN auf ~8×/s drosseln
    let lastStatus = 0;
    return addEndpoint('control', (m) => {
      if (m.t === 'status' && m.d && m.d.kind === 'status') {
        const now = performance.now();
        if (now - lastStatus < 120) return;
        lastStatus = now;
      }
      Remote.send({ client, data: JSON.stringify(m) }).catch(() => {});
    });
  }
  function publishRemote(info) {
    Object.assign(window.TVHub.remote, info);
    if (window.TVHub.onRemoteChange) window.TVHub.onRemoteChange(window.TVHub.remote);
  }
  async function setRemoteEnabled(on) {
    if (!Remote) { publishRemote({ running: false, urls: [], error: 'nur in der Android-App' }); return; }
    try {
      if (on) {
        const r = await Remote.start({ port: REMOTE_PORT });
        publishRemote({ running: true, urls: r.urls || [], error: '' });
      } else {
        await Remote.stop();
        for (const ep of remoteClients.values()) removeEndpoint(ep);
        remoteClients.clear();
        publishRemote({ running: false, urls: [], clients: 0, error: '' });
      }
    } catch (e) {
      publishRemote({ running: false, urls: [], error: (e && e.message) || String(e) });
    }
  }
  if (Remote) {
    Remote.addListener('open', ({ client }) => {
      remoteClients.set(client, remoteEndpoint(client));
      publishRemote({ clients: remoteClients.size });
    });
    Remote.addListener('close', ({ client }) => {
      const ep = remoteClients.get(client);
      if (ep) { handle(ep, { t: 'cmd', n: 'momAlive', a: [] }); removeEndpoint(ep); }
      remoteClients.delete(client);
      publishRemote({ clients: remoteClients.size });
    });
    Remote.addListener('message', ({ client, data }) => {
      const ep = remoteClients.get(client);
      if (!ep) return;
      let msg;
      try { msg = JSON.parse(data); } catch (_) { return; }
      const r = handle(ep, msg);
      if (r && msg.t === 'req') r.then((res) => ep.deliver({ t: 'res', id: msg.id, r: res }));
    });
    // Netzwerk gewechselt (WLAN neu verbunden / DHCP) → angezeigte Adressen regelmäßig aktualisieren
    setInterval(() => {
      if (!window.TVHub.remote.running) return;
      Remote.getInfo().then((r) => {
        const urls = r.urls || [];
        if (urls.join() !== window.TVHub.remote.urls.join()) publishRemote({ urls });
      }).catch(() => {});
    }, 15000);
  }
})();
