<p align="center"><img src="docs/icon.png" width="96" alt="The Wall Control"></p>

<h1 align="center">The Wall Control</h1>

<p align="center">
  <b>Audio-reaktiver Visual-Generator für niedrigauflösende Club-LED-Wände – als Fenster-Quelle für Resolume Arena.</b><br>
  Portable Windows-EXE · keine Installation · 60 FPS · 44 Visual-Presets · Logos · MIDI · Touch-Pads
</p>

<p align="center">
  <a href="https://github.com/oDerPaul/The-Wall-Control/releases/latest"><b>⬇ Download: The-Wall-Control-Portable.exe</b></a>
</p>

---

**The Wall Control** hört auf die Musik (System-Sound oder Line-In), erkennt Kicks, Snares, BPM und Breaks und erzeugt daraus
grobe, kontraststarke Visuals in reinen, voll gesättigten Farben auf tiefschwarzem Grund. Das ist genau das, was auf grob
aufgelösten RGB-LED-Wänden gut aussieht. Das Bild läuft in einem rahmenlosen Output-Fenster, das Resolume Arena per
**Window Capture** abgreift. Bedient wird alles im separaten Control-Fenster: per Maus, Touchscreen, Tastatur oder MIDI-Controller.

## Screenshots

![Control-Fenster mit Live-Verlaufsgraph und Touch-Quick-Pads](docs/screenshots/control.png)
<sub>Control-Fenster: oben Status und Live-Verlaufsgraph (Bass/Mitten/Höhen, Kicks, Breaks), rechts die Touch-Quick-Pads.</sub>

| Riddle-Runner | Retro-Grid-Tunnel | Text-Logo |
|---|---|---|
| ![Riddle-Runner](docs/screenshots/output-riddle-runner.png) | ![Retro-Grid-Tunnel](docs/screenshots/output-retro-tunnel.png) | ![Text-Logo über Bass-Ringen](docs/screenshots/output-text-logo.png) |

## Features

- **Zwei-Fenster-Prinzip:** *The Wall Output* ist der saubere Feed (rahmenlos, ohne UI, rendert auch verdeckt weiter).
  *The Wall Control* ist das Bedienfenster mit einklappbaren Bereichen.
- **Audio-Analyse:** System-Sound (Windows-Loopback) oder beliebiges Aufnahmegerät. Kick-, Snare- und BPM-Erkennung, Auto-Gain,
  Tap-Tempo, Test-Beat. Die **Break-Erkennung** schaltet in einen ruhigen Ambient-Modus, die erste harte Kick holt die volle Energie zurück.
- **Genre-Profile** für **Universal, Tekk/Hardtekk, Techno und Drum & Bass**: Reaktionszeiten, Schwellen, Nachleuchten und Favoriten mit einem Klick.
- **44 Visual-Presets:** Equalizer, Laser, Tunnel, Kaleidoskop, Plexus, Fraktale und mehr, dazu **Retro-Visuals** wie
  Riddle-Runner, DVD-Bounce, LED-Rave-Kreuz, Beat-Pong, Neon-Snake, Block-Breaker, Mystify, Raster-Bars,
  Chomp-Chase, Arcade-Aliens und Acid-Smiley. Jedes Preset hat eigene Regler.
- **Stabiler Auto-Switch:** wechselt nur zwischen den **aktivierten Presets (★)**, mit Mindest-Haltezeit, Übergangs-Sperre und Wechsel beim Drop.
- **Farben:** reine LED-Paletten oder eigene Farben. Per Haken legst du fest, welche Paletten der **Auto-Farbwechsel** nutzen darf.
- **Logo-Verwaltung:** Bild-Logos (PNG/JPG/SVG) und **Text-Logos** (u. a. eingebaute Blockschrift, Bahnschrift).
  Dazu kommen ein **Chroma Key** pro Logo (mit Pipette), Invertieren, Basis- und DJ-Logos mit Rotation, Gruppen,
  Effekte und Auftritt pro Logo sowie ein FX-Director.
- **MIDI-Learn:** jede Aktion und jeder Regler auf Tasten, Pads, Fader oder Drehregler legbar.
- **Touch-Quick-Pads:** große Multi-Touch-Kacheln für Strobe, Blackout, Beat-Flash und RGB-Glitch (halten oder einrasten),
  Farben, Szenen und Preset-Favoriten.
- **Live-Verlaufsgraph** der letzten 15 Sekunden in der Statusleiste: Bass, Mitten, Höhen, Kicks und Breaks.
- **Absturzsichere Flashes:** Herzschlag zwischen den Fenstern, automatisches Lösen, BLACKOUT als Not-Aus.
- **Szenen**, **Video-Clips** (eigene MP4/WebM) und weiche Übergänge (Cut, Crossfade, Fade-to-Black).

## Download & Start (Portable EXE)

1. Unter **[Releases](https://github.com/oDerPaul/The-Wall-Control/releases/latest)** die Datei `The-Wall-Control-Portable.exe` herunterladen.
2. In einen beliebigen Ordner legen, z. B. auf einen USB-Stick, und doppelklicken. Eine Installation oder Node.js ist nicht nötig.
   Windows SmartScreen meldet sich eventuell, weil die EXE nicht signiert ist: *Weitere Informationen → Trotzdem ausführen*.
3. Es öffnen sich zwei Fenster: **The Wall Output** und **The Wall Control**.
4. Unter *Audio-Eingang* die Quelle wählen. Mit *System-Sound* reagiert die App auf alles, was der PC abspielt.

Beim ersten Start ist alles auf Werkseinstellung: aktives Visual ist **Beat-Blitze**, als einziges Logo ist das Text-Logo
**„The Wall Control“** angelegt. Eigene Text- oder Bild-Logos fügst du im Bereich *Logos* hinzu.

Einstellungen und Logos werden neben der EXE im Ordner **`The-Wall-Control-Data`** gespeichert und wandern mit, wenn du den Ordner kopierst.
Ist der Ordner schreibgeschützt, landet alles in `%APPDATA%\The Wall Control`.

## Linux (AppImage)

Für Mini-PCs, ältere Laptops und schlanke Distributionen (x64, arm64 z. B. Raspberry Pi 4/5 mit 64-Bit-OS):

1. Unter **Releases** `The-Wall-Control-<version>-x86_64.AppImage` (bzw. `-arm64.AppImage`) herunterladen.
2. Ausführbar machen und starten: `chmod +x The-Wall-Control-*.AppImage && ./The-Wall-Control-*.AppImage`
   (ältere Distros brauchen evtl. `libfuse2`: `sudo apt install libfuse2`).
3. **Audio:** *System-Sound (PulseAudio/PipeWire-Monitor)* nimmt automatisch die „Monitor of …“-Quelle, also alles, was der PC abspielt.
   Alternativ ein Mikrofon / Audio-Interface wählen. Die Zuordnung lässt sich auch mit `pavucontrol` ändern.
4. Einstellungen liegen wie bei der portablen EXE im Ordner `The-Wall-Control-Data` neben dem AppImage
   (sonst `~/.config/The Wall Control`). Ein USB-Stick funktioniert also unter Windows und Linux mit denselben Einstellungen.

Unter Wayland lassen sich Fenster nicht frei positionieren: *Vollbild auf Monitor* schaltet dort echtes Vollbild ein.

## Android, Android TV & Fire TV (APK)

Auf Fernsehern gibt es kein zweites Fenster. Die App startet deshalb direkt im **Vollbild-Visual**, die Steuerung liegt in einem Overlay.

- **Installation:** `The-Wall-Control-<version>-android.apk` aus den Releases per Sideload installieren
  (Fire TV: *Einstellungen → Mein Fire TV → Entwickleroptionen → Apps unbekannter Herkunft*, z. B. mit der App „Downloader“).
  Voraussetzung: Android 8 / Fire OS 7 oder neuer.
- **Fernbedienung:** **OK**, **Menü** oder **Zurück** öffnet das Overlay (Preset, Auto-Switch, Genre, Farben, Helligkeit, Logo, Text-Logo, Blackout,
  Audio, Qualität). Ohne Overlay: **◀ ▶** = Preset, **▲ ▼** = Farbpalette, **Play/Pause** = Tap-Beat.
  Beendet wird die App über *App beenden* im Menü, damit ein versehentliches „Zurück“ die Show nicht schließt.
- **Tablet / Touch:** Tippen blendet das Menü ein. *⚙ Volle Steuerung* öffnet die komplette Control-Oberfläche.
- **Web-Remote:** Das Menü zeigt eine Adresse wie `http://192.168.1.23:8080`. Im selben WLAN im Browser von Handy oder Tablet öffnen,
  dann läuft dort die volle Control-Oberfläche, während der Fernseher nur das Visual zeigt. Abschaltbar im Menü (*Web-Remote*);
  jeder im selben Netz kann die Adresse öffnen.
- **Audio:** Mikrofon oder USB-Audio-Interface (Android fragt einmal nach der Berechtigung). Ohne Mikrofon (typisch bei Fire TV)
  schaltet die App automatisch den **Test-Beat 128 BPM** ein. Das Tempo passt du per Tap an.
- **Nicht auf Android:** System-Sound-Loopback, Video-Clips, Output-Fenstersteuerung / Resolume-Window-Capture.
  Bild-Logos werden beim Laden auf max. 512 px verkleinert und im App-Speicher abgelegt.
- **Schwache TV-Box?** Menü → *Qualität* → *Sparsam* (geringere Render-Auflösung, 30 FPS).

## Einbindung in Resolume Arena (Window Capture)

1. The Wall Control starten. Das Output-Fenster kannst du auf einen Zweitmonitor legen oder hinter Resolume lassen, denn es rendert auch verdeckt weiter.
2. In Resolume: **Sources → Window Capture → „The Wall Output“** auf einen Clip-Slot ziehen.
3. Die Fenstergröße des Outputs bestimmt die Capture-Auflösung. Unter *Output-Fenster* kannst du eine feste Größe wählen, zum Beispiel passend zur Wand.
4. Tipp: Die **interne Render-Auflösung** grob auf die Pixelzahl der LED-Wand setzen. Mit „Pixel-Look“ siehst du dann exakt das Wandraster,
   und Resolume behält mehr GPU-Leistung.

## Bedienung & Tastenkürzel

| Taste | Aktion |
|---|---|
| `1`–`9` | Preset wählen |
| `←` / `→` | vorheriges / nächstes aktiviertes Preset |
| `Leertaste` | Tap-Beat |
| `A` | Auto-Switch an/aus |
| `B` | Blackout (zugleich Not-Aus für alle Flashes) |
| `S` / `X` (halten) | Strobe / Blackout-Flash |
| `F1`–`F8` | Szene abrufen (`Shift` + `F1`–`F8` = speichern) |
| `F11` | Control-Fenster im Vollbild |

- **Bereiche ein- und ausklappen:** Klick auf eine Überschrift. Der Zustand wird gespeichert.
- **Presets für den Auto-Switch:** ★ pro Preset, dazu *Alle an* / *Alle aus*. **Paletten für den Auto-Farbwechsel:** ☑ pro Palette.
- **Logos:** *BASIS*-Logos sind immer in der Rotation, *DJ*-Logos nur, wenn sie per Haken zugeschaltet sind.
  Die Zeile „Rotation:“ zeigt die aktuelle Reihenfolge.
- **MIDI:** Gerät wählen → *+ Neue Zuordnung* → Aktion wählen → *Learn* → Taste oder Regler am Controller bewegen.
- **Quick-Pads:** *▤ Pads* blendet sie ein und aus, **⚙** passt Blöcke und Breite an.

## Build aus dem Quellcode

Voraussetzung: [Node.js](https://nodejs.org) LTS (≥ 20) unter Windows.

```bash
git clone https://github.com/oDerPaul/The-Wall-Control.git
cd The-Wall-Control
npm install
npm start          # Entwicklungsstart (alternativ: start.bat doppelklicken)
npm run dist       # baut dist/The-Wall-Control-Portable.exe (x64, portable)
npm run dist:linux # baut AppImages (unter Linux oder in GitHub Actions; unter Windows fehlen Symlink-Rechte)
npm run android:sync   # baut www/ und kopiert es ins Android-Projekt (android/, Capacitor)
```

Die Android-APK braucht JDK 21 und das Android SDK (z. B. über Android Studio): `npm run android:sync`, danach
`android/gradlew assembleDebug` oder das Projekt `android/` in Android Studio öffnen.

**Automatische Builds:** `.github/workflows/release.yml` baut bei einem Tag `v1.2.3` Windows-EXE, Linux-AppImages (x64 + arm64)
und Android-APK und hängt sie an ein GitHub-Release. Über *Actions → Build & Release → Run workflow* wird nur gebaut, ohne Release.
Für eine gleichbleibende APK-Signatur (Updates ohne Neuinstallation) die Secrets `ANDROID_KEYSTORE_BASE64`,
`ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` und `ANDROID_KEY_PASSWORD` anlegen. Ohne sie entsteht eine Debug-signierte APK.

Projektstruktur:

```
main.js              Main-Prozess: Fenster, Einstellungen, Datenordner, IPC
preload.js           sichere Bridge zwischen den Fenstern
src/output/          Output-Fenster: Audio-Analyse, Render-Loop, Presets (visuals*.js), Logo-Layer
src/control/         Control-Fenster: UI, MIDI, Quick-Pads, Verlaufsgraph
src/shared/          Presets/Paletten/Genres (meta.js), Standardwerte (defaults.js), Text-Logos,
                     bridge-web.js (Control-Panel in Android-App / Web-Remote)
src/tv/              Android/TV: Vollbild-Output + Overlay (tv.js), Einstellungs-Hub (hub.js)
android/             Capacitor-Projekt inkl. Web-Remote-Server (WallRemotePlugin.java)
scripts/             build-web.js (www/ für Capacitor), android-icons.js
build/               App-Icon
```

Diagnose: `LEDWALL_USERDATA=<Ordner>` startet eine unabhängige zweite Instanz mit eigenem Datenordner.
`LEDWALL_SHOT=<Ordner>` speichert Screenshots der Fenster.

## Credits & Kontakt

Entwickelt von **oDerPaul**:
[github.com/oDerPaul](https://github.com/oDerPaul) · [d3rp4ul.it](https://d3rp4ul.it)

Fehler gefunden oder eine Idee? Gern ein [Issue](https://github.com/oDerPaul/The-Wall-Control/issues) eröffnen.

## Lizenz

[MIT](LICENSE) © oDerPaul
