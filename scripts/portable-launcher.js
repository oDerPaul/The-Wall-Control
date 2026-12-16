// Läuft automatisch vor dem Paketieren (package.json → build.beforePack).
//
// Die portable EXE entpackt sich immer in denselben Temp-Ordner und löscht ihn beim Start und beim Beenden.
// Wurde sie ein zweites Mal gestartet, verlor die laufende App dadurch Dateien (z. B. das Spout-Modul).
// Ergänzt die Start-Vorlage von electron-builder: Ist der Ordner in Benutzung, entpackt sich der zweite Start
// in einen eigenen. Der feste Ordner bleibt der Normalfall, damit Firewall-Freigaben weiter gelten.
const fs = require('fs');
const path = require('path');

const MARK = '# TWC: Ordner in Benutzung?';
const ANCHOR = '  RMDir /r $INSTDIR\n  SetOutPath $INSTDIR\n';
const GUARD = `  ${MARK}
  !ifdef UNPACK_DIR_NAME
    InitPluginsDir
    System::Call 'kernel32::CreateMutex(p 0, i 0, t "${'${UNPACK_DIR_NAME}'}") p .r1 ?e'
    Pop $0
    \${if} $0 = 183
      StrCpy $INSTDIR "$PLUGINSDIR\\app"
    \${elseif} \${FileExists} "$INSTDIR\\\${APP_EXECUTABLE_FILENAME}"
      ClearErrors
      Delete "$INSTDIR\\\${APP_EXECUTABLE_FILENAME}"
      \${if} \${Errors}
        StrCpy $INSTDIR "$PLUGINSDIR\\app"
      \${endIf}
      ClearErrors
    \${endIf}
  !endif

`;

module.exports = async (context) => {
  if (context.electronPlatformName !== 'win32') return;
  const file = path.join(path.dirname(require.resolve('app-builder-lib/package.json')), 'templates', 'nsis', 'portable.nsi');
  const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (src.includes(MARK)) return;
  if (src.split(ANCHOR).length !== 2) throw new Error('portable.nsi hat sich geändert – scripts/portable-launcher.js anpassen.');
  fs.writeFileSync(file, src.replace(ANCHOR, () => GUARD + ANCHOR));
};
