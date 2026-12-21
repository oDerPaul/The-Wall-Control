// „Nicht stören“ unter Linux, solange das Output-Fenster auf einem Monitor verankert ist – sonst können Systemmeldungen über
// der LED-Wand erscheinen. Unterstützt GNOME/Ubuntu, Cinnamon, MATE (gsettings) und XFCE (xfconf). KDE Plasma lässt sich so nicht
// schalten (dort hält nur ein laufender D-Bus-Aufrufer die Sperre) → Hinweis, „Nicht stören“ selbst einzuschalten.
// Der ursprüngliche Wert wird in einer Datei gemerkt und auch nach einem Absturz beim nächsten Start zurückgestellt.
const { execFile, execFileSync } = require('child_process');
const fs = require('fs');

const run = (cmd, args) => new Promise((res) => {
  execFile(cmd, args, { timeout: 3000 }, (e, out) => res(e ? null : String(out).trim()));
});
const runSync = (cmd, args) => { try { execFileSync(cmd, args, { timeout: 3000, stdio: 'ignore' }); return true; } catch (_) { return false; } };

const gs = (schema, key) => ({
  get: () => run('gsettings', ['get', schema, key]),
  args: (v) => ['gsettings', ['set', schema, key, v]],
});
const DESKTOPS = [
  { id: 'cinnamon', name: 'Cinnamon', match: /cinnamon/i, off: 'false', ...gs('org.cinnamon.desktop.notifications', 'display-notifications') },
  { id: 'mate', name: 'MATE', match: /mate/i, off: 'true', ...gs('org.mate.NotificationDaemon', 'do-not-disturb') },
  { id: 'gnome', name: 'GNOME', match: /gnome|ubuntu|unity/i, off: 'false', ...gs('org.gnome.desktop.notifications', 'show-banners') },
  {
    id: 'xfce', name: 'XFCE', match: /xfce/i, off: 'true',
    get: async () => (await run('xfconf-query', ['-c', 'xfce4-notifyd', '-p', '/do-not-disturb'])) || 'false',
    args: (v) => ['xfconf-query', ['-c', 'xfce4-notifyd', '-p', '/do-not-disturb', '-n', '-t', 'bool', '-s', v]],
  },
];

class Dnd {
  // file: Merkdatei für den ursprünglichen Wert · onInfo(info): Zustand für das Control-Fenster
  constructor({ file, onInfo }) {
    this.file = file;
    this.onInfo = onInfo || (() => {});
    this.linux = process.platform === 'linux';
    const desk = `${process.env.XDG_CURRENT_DESKTOP || ''}:${process.env.DESKTOP_SESSION || ''}`;
    this.desk = this.linux ? DESKTOPS.find((d) => d.match.test(desk)) || null : null;
    this.kde = this.linux && /kde|plasma/i.test(desk);
    this.want = false;
    this.active = false;
    this.error = '';
    this.chain = Promise.resolve();
    this.restoreSync();          // von einem Absturz übrig?
  }

  // an/aus – Aufrufe laufen nacheinander, doppelte werden ignoriert
  set(on) {
    on = !!on && this.linux;
    if (on === this.want) return this.chain;
    this.want = on;
    this.chain = this.chain.then(() => (on ? this.enable() : this.disable())).catch(() => {}).then(() => this.report());
    return this.chain;
  }

  async enable() {
    if (!this.desk) return;
    const prev = await this.desk.get();
    if (prev === null) { this.error = `${this.desk.name}: Einstellung nicht lesbar`; return; }
    this.error = '';
    if (prev === this.desk.off) { this.active = true; return; }      // war schon stumm → nichts zurückzustellen
    try { fs.writeFileSync(this.file, JSON.stringify({ id: this.desk.id, prev })); } catch (_) { /* dann eben ohne Absturz-Schutz */ }
    const [cmd, args] = this.desk.args(this.desk.off);
    if ((await run(cmd, args)) === null) { this.error = `${this.desk.name}: Umschalten nicht möglich`; this.forget(); return; }
    this.active = true;
  }

  async disable() {
    this.active = false;
    const saved = this.saved();
    if (!saved) return;
    const d = DESKTOPS.find((x) => x.id === saved.id);
    if (d) { const [cmd, args] = d.args(saved.prev); await run(cmd, args); }
    this.forget();
  }

  // beim Beenden und beim Start (nach einem Absturz): ursprünglichen Wert sofort zurück
  restoreSync() {
    const saved = this.saved();
    if (!saved) return;
    const d = DESKTOPS.find((x) => x.id === saved.id);
    if (d) { const [cmd, args] = d.args(saved.prev); runSync(cmd, args); }
    this.forget();
    this.active = false;
  }

  saved() {
    try {
      const s = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      return s && typeof s.id === 'string' && typeof s.prev === 'string' && /^[a-z]+$/.test(s.prev) ? s : null;
    } catch (_) { return null; }
  }
  forget() { try { fs.unlinkSync(this.file); } catch (_) { /* schon weg */ } }

  info() {
    if (!this.linux) return { state: 'na' };
    if (!this.want) return { state: 'idle', desk: this.desk ? this.desk.name : this.kde ? 'KDE Plasma' : '' };
    if (this.active) return { state: 'on', desk: this.desk.name };
    if (this.error) return { state: 'err', desk: this.desk ? this.desk.name : '', text: this.error };
    return { state: 'manual', desk: this.kde ? 'KDE Plasma' : process.env.XDG_CURRENT_DESKTOP || '' };
  }
  report() { this.onInfo(this.info()); }
}

module.exports = { Dnd };
