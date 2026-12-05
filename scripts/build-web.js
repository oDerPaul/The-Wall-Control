// Baut den Web-Ordner „www/“ für die Android-/TV-App (Capacitor) aus src/.
// Electron nutzt weiterhin direkt src/ – dieser Ordner ist nur für Capacitor.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
const pkg = require(path.join(root, 'package.json'));

fs.rmSync(out, { recursive: true, force: true });
for (const dir of ['control', 'output', 'shared', 'tv']) {
  fs.cpSync(path.join(root, 'src', dir), path.join(out, dir), {
    recursive: true,
    // keine privaten Medien versehentlich in die APK packen
    filter: (src) => !/\.(png|jpe?g|gif|bmp|webp|svg|ico|tiff?|mp4|webm|mov|avi|mkv)$/i.test(src),
  });
}
fs.mkdirSync(path.join(out, 'vendor'), { recursive: true });
fs.copyFileSync(require.resolve('@capacitor/core/dist/capacitor.js'), path.join(out, 'vendor', 'capacitor.js'));
fs.writeFileSync(path.join(out, 'app-version.js'), `window.APP_VERSION = ${JSON.stringify(pkg.version)};\n`);
// Einstieg (www/index.html) = TV-Seite mit auf die Wurzel umgeschriebenen Pfaden (keine Weiterleitung nötig)
const tv = fs.readFileSync(path.join(root, 'src', 'tv', 'index.html'), 'utf8')
  .replace(/(src|href)="\.\.\//g, '$1="')
  .replace(/(src|href)="(tv\.css|hub\.js|tv\.js)"/g, '$1="tv/$2"');
fs.writeFileSync(path.join(out, 'index.html'), tv);
console.log('www/ gebaut (Version ' + pkg.version + ')');
