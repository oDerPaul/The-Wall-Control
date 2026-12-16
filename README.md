<p align="center"><img src="docs/icon.png" width="96" alt="The Wall Control"></p>

<h1 align="center">The Wall Control</h1>

<p align="center">
  <b>Audio-reaktiver Visual-Generator für niedrigauflösende Club-LED-Wände.</b><br>
  Windows · Linux · Android / Android TV / Fire TV · 60 FPS · 44 Visual-Presets · Logos · MIDI · Touch-Pads · Web-Remote
</p>

<p align="center">
  <a href="https://github.com/oDerPaul/The-Wall-Control/releases/latest"><b>⬇ Neueste Version herunterladen</b></a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/oDerPaul/The-Wall-Control/issues">Fehler melden</a>
</p>

---

**The Wall Control** hört auf die Musik (System-Sound, Line-In oder Mikrofon), erkennt Kicks, Snares, BPM und Breaks und erzeugt daraus
grobe, kontraststarke Visuals in reinen, voll gesättigten Farben auf tiefschwarzem Grund. Das ist genau das, was auf grob
aufgelösten RGB-LED-Wänden gut aussieht.

- **Windows / Linux:** Das Bild läuft in einem rahmenlosen Output-Fenster auf Zweitmonitor oder Beamer.
  Unter Windows geht es auf Wunsch per **Spout** direkt an Resolume Arena. Bedient wird im separaten Control-Fenster per Maus, Touchscreen, Tastatur oder MIDI.
- **Android, Android TV, Fire TV:** Die App läuft direkt im **Vollbild** auf Fernseher, TV-Box oder Tablet. Gesteuert wird per Fernbedienung,
  Touch oder per **Web-Remote** vom Handy im selben WLAN.

## Inhalt

- [Downloads](#downloads)
- [Screenshots](#screenshots)
- [Features](#features)
- [Plattformen im Vergleich](#plattformen-im-vergleich)
- [Windows (Portable EXE)](#windows-portable-exe)
- [Linux (AppImage)](#linux-appimage)
- [Android, Android TV & Fire TV (APK)](#android-android-tv--fire-tv-apk)
- [Einbindung in Resolume Arena](#einbindung-in-resolume-arena-spout-nur-windows)
- [LED-Decke (parallele Streifen)](#led-decke-parallele-streifen)
- [Clips & Memes](#clips--memes)
- [Bedienung & Tastenkürzel](#bedienung--tastenkürzel)
- [Tipps für den Club-Einsatz](#tipps-für-den-club-einsatz)
- [Häufige Fragen & Fehlerbehebung](#häufige-fragen--fehlerbehebung)
- [Build aus dem Quellcode](#build-aus-dem-quellcode)
- [Datenschutz](#datenschutz)
- [Credits, Kontakt & Lizenz](#credits--kontakt)

## Downloads

Alle Dateien liegen unter **[Releases](https://github.com/oDerPaul/The-Wall-Control/releases/latest)**:

| Plattform | Datei | Hinweis |
|---|---|---|
| Windows 10/11 (x64) | `The-Wall-Control-Portable.exe` | portabel, keine Installation |
| Linux x64 | `The-Wall-Control-<version>-x86_64.AppImage` | Mini-PC, Laptop, Desktop |
| Linux arm64 | `The-Wall-Control-<version>-arm64.AppImage` | z. B. Raspberry Pi 4/5 mit 64-Bit-OS |
| Android / Android TV / Fire TV | `The-Wall-Control-<version>-android.apk` | ab Android 8 / Fire OS 7, per Sideload |

> **Neu in 1.1.0:** Die Linux- und Android-Versionen sind neu und noch nicht auf vielen Geräten erprobt.
> Rückmeldungen (Gerät, was geht / was nicht) gern als [Issue](https://github.com/oDerPaul/The-Wall-Control/issues).

## Screenshots

![Control-Fenster mit Live-Verlaufsgraph und Touch-Quick-Pads](docs/screenshots/control.png)
<sub>Control-Fenster: oben Status und Live-Verlaufsgraph (Bass/Mitten/Höhen, Kicks, Breaks), rechts die Touch-Quick-Pads.</sub>

| Riddle-Runner | Retro-Grid-Tunnel | Text-Logo |
|---|---|---|
| ![Riddle-Runner](docs/screenshots/output-riddle-runner.png) | ![Retro-Grid-Tunnel](docs/screenshots/output-retro-tunnel.png) | ![Text-Logo über Bass-Ringen](docs/screenshots/output-text-logo.png) |

## Features

- **Zwei-Fenster-Prinzip (Desktop):** *The Wall Output* ist der saubere Feed (rahmenlos, ohne UI, rendert auch verdeckt weiter).
  *The Wall Control* ist das Bedienfenster mit einklappbaren Bereichen.
- **Ein-Bildschirm-Modus (Android/TV):** Vollbild-Visual mit einblendbarem Steuerungs-Overlay für Fernbedienung und Touch.
- **Audio-Analyse:** System-Sound (Windows-Loopback bzw. PulseAudio/PipeWire-Monitor unter Linux), Mikrofon oder Audio-Interface.
  Kick-, Snare- und BPM-Erkennung, Auto-Gain, Tap-Tempo, Test-Beat. Die **Break-Erkennung** schaltet in einen ruhigen Ambient-Modus,
  die erste harte Kick holt die volle Energie zurück.
- **Genre-Profile** für **Universal, Tekk/Hardtekk, Techno und Drum & Bass**: Reaktionszeiten, Schwellen, Nachleuchten und Favoriten mit einem Klick.
- **44 Visual-Presets:** Equalizer, Laser, Tunnel, Kaleidoskop, Plexus, Fraktale und mehr, dazu **Retro-Visuals** wie
  Riddle-Runner, DVD-Bounce, LED-Rave-Kreuz, Beat-Pong, Neon-Snake, Block-Breaker, Mystify, Raster-Bars,
  Chomp-Chase, Arcade-Aliens und Acid-Smiley. Jedes Preset hat eigene Regler.
- **Stabiler Auto-Switch:** wechselt nur zwischen den **aktivierten Presets (★)**, mit Mindest-Haltezeit, Übergangs-Sperre und Wechsel beim Drop.
- **Farben:** reine LED-Paletten oder eigene Farben. Per Haken legst du fest, welche Paletten der **Auto-Farbwechsel** nutzen darf.
- **Logo-Verwaltung:** Bild-Logos (PNG/JPG/SVG), **animierte Logos** (GIF/WebP/APNG) und **Text-Logos** (u. a. eingebaute Blockschrift, Bahnschrift).
  Dazu kommen ein **Chroma Key** pro Logo (mit Pipette), Invertieren, Basis- und DJ-Logos mit Rotation, Gruppen,
  Effekte und Auftritt pro Logo sowie ein FX-Director.
- **MIDI-Learn:** jede Aktion und jeder Regler auf Tasten, Pads, Fader oder Drehregler legbar.
- **Touch-Quick-Pads:** große Multi-Touch-Kacheln für Strobe, Blackout, Beat-Flash und RGB-Glitch (halten oder einrasten),
  Farben, Szenen und Preset-Favoriten.
- **Live-Verlaufsgraph** der letzten 15 Sekunden in der Statusleiste: Bass, Mitten, Höhen, Kicks und Breaks.
- **Absturzsichere Flashes:** Herzschlag zwischen Steuerung und Output, automatisches Lösen, BLACKOUT als Not-Aus.
- **Szenen**, **Video-Clips** (eigene MP4/WebM, Desktop) und weiche Übergänge (Cut, Crossfade, Fade-to-Black).
- **Web-Remote (Android):** volle Control-Oberfläche im Browser von Handy oder Tablet, mehrere Geräte gleichzeitig.

## Plattformen im Vergleich

| Funktion | Windows | Linux | Android / TV |
|---|:---:|:---:|:---:|
| Alle 44 Presets, Logos, Effekte, Szenen | ✅ | ✅ | ✅ (ohne Video-Clips) |
| Getrenntes Output- + Control-Fenster | ✅ | ✅ | – (Vollbild + Overlay) |
| System-Sound abgreifen | ✅ Loopback | ✅ PulseAudio/PipeWire-Monitor | – |
| Mikrofon / Audio-Interface | ✅ | ✅ | ✅ (auch USB-Audio) |
| Test-Beat / Tap-Tempo | ✅ | ✅ | ✅ (automatisch ohne Mikrofon) |
| MIDI-Controller | ✅ | ✅ | –* |
| Clip-/Meme-Overlays (GIF, MP4, WebM) | ✅ | ✅ | – (nur animierte GIF-Logos bis 600 KB) |
| LED-Decken-Modus mit 18 Presets und Flashes | ✅ | ✅ | – |
| Direkte Spout-Ausgabe für Resolume | ✅ | – (Resolume gibt es nicht für Linux) | – |
| Video-Clips | ✅ | ✅ | – |
| Fernbedienung (D-Pad) | – | – | ✅ |
| Web-Remote im WLAN | – | – | ✅ |
| Portabler Datenordner (USB-Stick) | ✅ | ✅ | – (App-Speicher) |

<sub>* Browser erlauben Web MIDI nur auf sicheren (HTTPS-)Seiten; die Web-Remote läuft im lokalen Netz über HTTP.</sub>

## Windows (Portable EXE)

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

Für Mini-PCs, ältere Laptops und schlanke Distributionen (Ubuntu, Debian, Mint, Fedora, Raspberry Pi OS 64-Bit …):

1. Unter **[Releases](https://github.com/oDerPaul/The-Wall-Control/releases/latest)** `The-Wall-Control-<version>-x86_64.AppImage`
   (Raspberry Pi: `-arm64.AppImage`) herunterladen.
2. Ausführbar machen und starten:
   ```bash
   chmod +x The-Wall-Control-*.AppImage
   ./The-Wall-Control-*.AppImage
   ```
   Ältere Distributionen brauchen eventuell FUSE 2: `sudo apt install libfuse2` (Ubuntu 24.04: `libfuse2t64`).
3. **Audio:** *System-Sound (PulseAudio/PipeWire-Monitor)* nimmt automatisch die „Monitor of …“-Quelle, also alles, was der Rechner abspielt.
   Alternativ ein Mikrofon / Audio-Interface wählen. Die Zuordnung lässt sich auch mit `pavucontrol` ändern.
4. Einstellungen liegen wie bei der portablen EXE im Ordner `The-Wall-Control-Data` **neben dem AppImage**
   (sonst `~/.config/The Wall Control`). Ein USB-Stick funktioniert also unter Windows und Linux mit denselben Einstellungen.

Hinweise:
- Unter **Wayland** lassen sich Fenster nicht frei positionieren. *Vollbild auf Monitor* schaltet dort echtes Vollbild ein.
- Das AppImage startet ohne Chromium-Sandbox, weil neuere Distributionen (z. B. Ubuntu 24.04) sie in AppImages blockieren.
  Die App lädt ausschließlich ihre eigenen lokalen Dateien.
- Raspberry Pi: Render-Auflösung niedrig halten (Bereich *Output*: 30–40 %) und FPS-Limit 30 wählen.

## Android, Android TV & Fire TV (APK)

Auf Fernsehern gibt es kein zweites Fenster. Die App startet deshalb direkt im **Vollbild-Visual**, die Steuerung liegt in einem Overlay.

### Installation

- **Android-Handy / Tablet:** APK im Browser herunterladen, öffnen und die Installation aus „unbekannten Quellen“ für den Browser erlauben.
- **Fire TV:** *Einstellungen → Mein Fire TV → Entwickleroptionen → Apps unbekannter Herkunft* für die App **Downloader** erlauben,
  dann in Downloader die Release-Adresse eingeben und die APK installieren.
- **Android TV / Google TV:** z. B. per Downloader-App, USB-Stick + Dateimanager oder `adb install The-Wall-Control-<version>-android.apk`.
- Voraussetzung: **Android 8 / Fire OS 7** oder neuer. Updates lassen sich ab 1.1.0 direkt über die installierte Version installieren.

### Bedienung

| Fernbedienung | ohne Menü | im Menü |
|---|---|---|
| **OK** / **Menü** | Menü öffnen | Eintrag auslösen / Menü schließen |
| **Zurück** | Menü öffnen | Menü / volle Steuerung schließen |
| **◀ ▶** | vorheriges / nächstes Preset | Wert ändern |
| **▲ ▼** | Farbpalette wechseln | Eintrag wählen |
| **Play/Pause** | Tap-Beat | – |
| **⏪ ⏩** | vorheriges / nächstes Preset | – |

Das Menü enthält: Preset, Auto-Switch, Genre, Farbpalette, Helligkeit, **Blackout**, Logo-Auswahl, **Text-Logo** (über die Bildschirmtastatur),
Logo-Rotation, Audio-Eingang, Test-Beat, Tap, Qualität, Web-Remote, *Volle Steuerung* und *App beenden*.
Ein versehentliches „Zurück“ beendet die App nicht – damit die Show nicht abbricht. Das Menü blendet sich nach 25 s ohne Eingabe aus.

- **Tablet / Touch:** Tippen aufs Bild blendet das Menü ein und aus. *⚙ Volle Steuerung* öffnet die komplette Control-Oberfläche.
- **Web-Remote:** Das Menü (und beim Start ein Hinweis) zeigt eine Adresse wie `http://192.168.1.23:8080`.
  Im **selben WLAN** im Browser von Handy, Tablet oder Laptop öffnen – dort läuft die volle Control-Oberfläche, der Fernseher zeigt nur das Visual.
  Mehrere Geräte können gleichzeitig steuern. Jeder im selben Netz kann die Adresse öffnen; bei Bedarf im Menü unter *Web-Remote* abschalten.
- **Audio:** Mikrofon oder USB-Audio-Interface. Android fragt beim ersten Start einmal nach der Mikrofon-Berechtigung.
  Ohne Mikrofon (typisch bei Fire TV) schaltet die App automatisch den **Test-Beat 128 BPM** ein; das Tempo passt du per Tap an.
- **Logos:** Bild-Logos über *Volle Steuerung* oder die Web-Remote laden. Sie werden auf max. 512 px verkleinert und im App-Speicher abgelegt.
- **Schwache TV-Box?** Menü → *Qualität* → *Sparsam* (geringere Render-Auflösung, 30 FPS).
- **Nicht auf Android:** System-Sound-Loopback, Video-Clips, Output-Fenstersteuerung / Spout-Ausgabe.

## Einbindung in Resolume Arena (Spout, nur Windows)

Das Bild geht direkt über die Grafikkarte an Resolume, ohne OBS oder ein anderes Zusatzprogramm.

1. Im Control-Fenster unter *Output* **„Spout-Output aktivieren“** einschalten. Das sichtbare Output-Fenster verschwindet,
   stattdessen zeigt das Control-Fenster eine Vorschau.
2. In Resolume: **Quellen → SPOUT SERVERS → „The Wall Control“** auf einen Clip-Slot ziehen.
3. **Sender-Name** (z. B. `TWC-Wand` oder `TWC-Decke`) und **Auflösung** lassen sich im laufenden Betrieb ändern.
   Nach einer Namensänderung muss die Quelle in Resolume neu gewählt werden.

   Beide Programme müssen auf derselben Grafikkarte laufen (bei Laptops mit zwei GPUs in den Windows-Grafikeinstellungen festlegen).
   Lässt sich Spout nicht starten, nennt das Control-Fenster den Grund, und die App nutzt wieder das normale Output-Fenster.
4. Tipp: Die **interne Render-Auflösung** grob auf die Pixelzahl der LED-Wand setzen. Mit „Pixel-Look“ siehst du dann exakt das Wandraster,
   und Resolume behält mehr GPU-Leistung.

## LED-Decke (parallele Streifen)

Für Decken aus parallelen LED-Streifen, z. B. 24 Streifen à 10 m mit 640 LEDs. Verfügbar unter Windows und Linux.

1. Im Control-Fenster unter *LED-Wand / LED-Decke* auf **„LED-Decke (Streifen)“** umschalten.
2. Anzahl der Streifen, LEDs je Streifen und Ausrichtung einstellen. Laufen die Effekte verkehrt herum, *vorne ↔ hinten* anhaken.
3. Das Signal ist bei 24 × 640 LEDs genau **640×384** groß: je LED 1 px in Längsrichtung, jeder Streifen 16 px breit.
   In Resolume die Streifen auf die Mitte dieser 16 px legen. Spout übernimmt die Auflösung automatisch.

**Presets:** Meteor-Lauflicht, Decken-Equalizer, Quer-Scanner, Decken-Radar, Strip-Gewitter, Riesen-Dreiecke, Punkt-Tunnel,
Laser-Gitter, Rauten & Ringe, Pfeil-Flug, Reißverschluss, DNA-Helix, Autoscooter-Chaser, Color-Pop, RGB-Plasma,
Decken-Tetris, Schneefall, Ambient-Flow. Autoscooter-Chaser, Color-Pop und RGB-Plasma laufen ab Werk in knalligem Multicolor;
ist eine Einzelfarbe wie *Nur Rot* oder eine eigene Farbe gewählt, gilt immer diese.

**Decken-Flashes:** 8 frei einstellbare Slots als Touch-Pads und über MIDI (*+ 8 Decken-Flashes*, dann je Zeile *Learn*).
Fünfmal schnell drücken heißt fünf Balken, die alle bis zum Ende laufen. Blackout bricht sie ab.

Logos und Video-Clips gibt es nur im Wand-Modus.

## Clips & Memes

Kurze Clips per Knopfdruck über Visual und Logo legen (Windows und Linux, LED-Wand).

1. Im Bereich *Clips & Memes* GIFs, Videos oder Bilder laden. Jeder Clip erscheint auch als Quick-Pad.
2. Über ⚙ den Modus wählen: **One-Shot** läuft durch, **Halten** läuft, solange gedrückt wird, **An / Aus** rastet ein.
3. Greenscreen: *Chroma-Key* anhaken und die Farbe wählen. Clips auf schwarzem Grund: *Schwarz → transparent*.
4. MIDI: *+ Alle Clips*, dann je Zeile *Learn* und die Taste drücken. Der Modus des Clips gilt auch dort.

Videos laufen stumm. Strobe, Master und Blackout liegen über den Clips. Ein Browser-taugliches Format ist nötig: H.264-MP4 oder WebM.

**Effekt-Filter:** Der Regler oben im Control-Fenster (MIDI: *Regler: Effekt-Filter*) nimmt dem Visual vor dem Drop stufenlos
die Energie. Logo, Clips und Flashes bleiben voll sichtbar. Doppelklick öffnet ihn wieder ganz.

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

## Tipps für den Club-Einsatz

- **Genre-Profil zuerst wählen** und *★ Genre-Favoriten laden* – das stellt Reaktion, Schwellen und passende Presets in einem Schritt ein.
- **Kick wird nicht erkannt?** Gain erhöhen oder *Kick-Schwelle* senken; die Bass-Anzeige sollte bei jeder Kick deutlich ausschlagen.
- **Zu viele Fehl-Kicks?** *Kick-Schwelle* erhöhen oder *Min. Kick-Abstand* vergrößern.
- **Render-Auflösung** passend zur LED-Wand wählen – spart Leistung und sieht mit „Pixel-Look“ am ehrlichsten aus.
- **BLACKOUT** (Taste `B`) ist immer der Not-Aus: Bild schwarz und alle gehaltenen/eingerasteten Flashes aus.
- **Szenen** (`Shift` + `F1`–`F8`) vor der Show vorbereiten, im Set mit `F1`–`F8` abrufen.

## Häufige Fragen & Fehlerbehebung

**Windows: Kein Audio / „Fehler“ bei System-Sound.** Prüfen, ob überhaupt etwas abgespielt wird, und unter *Audio-Eingang* mit ⟳ neu verbinden.
Alternativ ein Aufnahmegerät (Line-In) wählen.

**Linux: Das AppImage startet nicht.** `libfuse2` (bzw. `libfuse2t64`) installieren und prüfen, ob die Datei ausführbar ist (`chmod +x`).
Aus dem Terminal starten, um Fehlermeldungen zu sehen.

**Linux: System-Sound reagiert nicht.** In `pavucontrol` → *Aufnahme* der App die Quelle „Monitor of …“ zuweisen.

**Android: Es bewegt sich nur der Test-Beat.** Es wurde kein Mikrofon gefunden oder die Berechtigung abgelehnt.
In den Android-Einstellungen → Apps → The Wall Control → Berechtigungen das Mikrofon erlauben, dann im Menü *Eingang* neu wählen.

**Android: Die Web-Remote-Adresse öffnet nicht.** Handy und TV müssen im selben WLAN sein (kein Gäste-WLAN mit Client-Isolation).
Die Adresse genau mit `http://` und `:8080` eingeben.

**Android: Das Bild ruckelt.** Menü → *Qualität* → *Sparsam*. Viele Effekte gleichzeitig (Glow, Trails) kosten auf schwachen Boxen Leistung.

**Android-Update lässt sich nicht installieren („App nicht installiert“).** Versionen vor 1.1.0 gab es nicht als signierte APK –
in diesem Fall die alte App einmal deinstallieren. Ab 1.1.0 klappen Updates direkt.

## Build aus dem Quellcode

Voraussetzung: [Node.js](https://nodejs.org) ≥ 24.

```bash
git clone https://github.com/oDerPaul/The-Wall-Control.git
cd The-Wall-Control
npm install
npm start              # Entwicklungsstart (Windows alternativ: start.bat doppelklicken)
npm run dist           # Windows: dist/The-Wall-Control-Portable.exe (x64, portable)
npm run dist:linux     # Linux: AppImages x64 + arm64 (unter Linux bauen; unter Windows fehlen Symlink-Rechte)
npm run android:sync   # baut www/ und kopiert es ins Android-Projekt (android/, Capacitor)
```

**Android-APK lokal:** JDK 21 und Android SDK (z. B. über Android Studio) installieren, `npm run android:sync`,
danach `cd android && ./gradlew assembleDebug` oder den Ordner `android/` in Android Studio öffnen.
Ändert sich das App-Icon: `npm i --no-save sharp && node scripts/android-icons.js`.

**Automatische Builds & Releases** (`.github/workflows/release.yml`):

| Auslöser | Ergebnis |
|---|---|
| Pull Request nach `main` | alle Pakete werden testweise gebaut (unter *Actions → Artifacts*) |
| *Actions → Build & Release → Run workflow* | wie oben, manuell |
| Tag `vX.Y.Z` pushen | Windows-EXE, Linux-AppImages und signierte APK als GitHub-Release `vX.Y.Z` |

```bash
git tag v1.2.0 && git push origin v1.2.0
```

Die Versionsnummer wird beim Release aus dem Tag übernommen. Die APK wird mit dem Keystore aus den Repository-Secrets
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` und `ANDROID_KEY_PASSWORD` signiert
(fehlen sie, entsteht eine Debug-signierte APK). **Den Keystore sicher aufbewahren** – ohne ihn lassen sich keine Updates
über eine installierte App mehr installieren.

### Projektstruktur

```
main.js              Electron-Main-Prozess: Fenster, Einstellungen, Datenordner, IPC
preload.js           sichere Bridge zwischen den Fenstern (window.bridge)
src/output/          Output: Audio-Analyse, Render-Loop, Presets (visuals*.js, ceiling*.js), Logo-Layer, Clips
src/control/         Control-Oberfläche: UI, MIDI, Quick-Pads, Verlaufsgraph
src/shared/          Presets/Paletten/Genres (meta.js), Standardwerte (defaults.js), Text-Logos,
                     bridge-web.js (Control-Oberfläche in der Android-App / Web-Remote)
src/tv/              Android/TV: Vollbild-Output + Overlay (tv.js), Einstellungs-Hub (hub.js)
android/             Capacitor-Projekt inkl. Web-Remote-Server (WallRemotePlugin.java)
scripts/             build-web.js (www/ für Capacitor), android-icons.js
build/               App-Icon
.github/workflows/   Build & Release für alle Plattformen
```

Alle Plattformen teilen sich dieselbe Engine (`src/output`, `src/control`, `src/shared`). Output und Steuerung sprechen nur über
`window.bridge` miteinander: in Electron über IPC (`preload.js`), auf Android über `src/tv/hub.js`, im Web-Remote per WebSocket.

**Diagnose (Desktop):** `LEDWALL_USERDATA=<Ordner>` startet eine unabhängige zweite Instanz mit eigenem Datenordner,
`LEDWALL_SHOT=<Ordner>` speichert Screenshots der Fenster.

## Datenschutz

The Wall Control sendet keine Daten ins Internet, enthält keine Werbung und kein Tracking. Audio wird nur lokal analysiert und nicht aufgezeichnet.
Die Web-Remote der Android-App ist nur im lokalen Netz erreichbar und lässt sich im Menü abschalten.

## Credits & Kontakt

Entwickelt von **oDerPaul**:
[github.com/oDerPaul](https://github.com/oDerPaul) · [d3rp4ul.it](https://d3rp4ul.it)

Fehler gefunden oder eine Idee? Gern ein [Issue](https://github.com/oDerPaul/The-Wall-Control/issues) eröffnen –
bei Problemen bitte Plattform, Gerät und Version angeben.

## Lizenz

[MIT](LICENSE) © oDerPaul
