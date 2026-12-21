const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bridge', {
  platform: process.platform,   // 'win32' | 'linux' | 'darwin' (Web/Android: siehe src/shared/bridge-web.js)
  getSettings: () => ipcRenderer.invoke('settings:get'),
  set: (path, value) => ipcRenderer.send('settings:set', path, value),
  onSettings: (fn) => ipcRenderer.on('settings:changed', (_e, p, v) => fn(p, v)),

  cmd: (name, arg) => ipcRenderer.send('cmd', name, arg),
  onCmd: (fn) => ipcRenderer.on('cmd', (_e, n, a) => fn(n, a)),

  status: (data) => ipcRenderer.send('status', data),
  onStatus: (fn) => ipcRenderer.on('status', (_e, d) => fn(d)),

  // Netzwerk: Werte von Master/GrandMA (Output), Status (Control), Raum-Übergabe
  onNet: (fn) => ipcRenderer.on('net', (_e, d) => fn(d)),
  onNetInfo: (fn) => ipcRenderer.on('net:info', (_e, d) => fn(d)),
  onSys: (fn) => ipcRenderer.on('sys', (_e, d) => fn(d)),
  onNetScene: (fn) => ipcRenderer.on('net:scene', (_e, i) => fn(i)),

  // Art-Net-Ausgang der Decke: Bild vom Output, Testmuster und Zustand fürs Control
  pixels: (data, w, h) => ipcRenderer.send('pix', data, w, h),
  pixTest: (t) => ipcRenderer.send('pix:test', t),
  onPixInfo: (fn) => ipcRenderer.on('pixmap:info', (_e, d) => fn(d)),

  pickLogos: () => ipcRenderer.invoke('logo:pick'),
  pickVideos: () => ipcRenderer.invoke('video:pick'),
  pickClips: () => ipcRenderer.invoke('clip:pick'),
  appInfo: () => ipcRenderer.invoke('app:info'),
  openUrl: (url) => ipcRenderer.send('openUrl', url),
  getDisplays: () => ipcRenderer.invoke('displays:get'),
  spoutInfo: () => ipcRenderer.invoke('spout:get'),
  onSpoutInfo: (fn) => ipcRenderer.on('spout:info', (_e, d) => fn(d)),
  onSpoutPreview: (fn) => ipcRenderer.on('spout:preview', (_e, f) => fn(f)),
  win: (action, arg) => ipcRenderer.send('win', action, arg),
  onAnchor: (fn) => ipcRenderer.on('out:anchor', (_e, d) => fn(d)),
});
