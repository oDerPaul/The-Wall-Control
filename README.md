<p align="center"><img src="docs/icon.png" width="96" alt="The Wall Control"></p>

<h1 align="center">The Wall Control</h1>

<p align="center">
  <b>Audio-reaktiver Visual-Generator für niedrigauflösende Club-LED-Wände und LED-Decken.</b><br>
  Windows · Linux · Android / Android TV / Fire TV · 60 FPS · 44 Wand- und 18 Decken-Presets<br>
  Spout für Resolume · LAN-Sync · GrandMA2 / Art-Net · MIDI · Touch-Pads · Web-Remote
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
- [LED-Decke direkt per Art-Net (ohne Resolume)](#led-decke-direkt-per-art-net-ohne-resolume)
- [Countdown (z. B. Silvester)](#countdown-z-b-silvester)
- [Clips & Memes](#clips--memes)
- [Mehrere Rechner: LAN-Sync](#mehrere-rechner-lan-sync)
- [Raum-Übergabe Wand ↔ Decke](#raum-übergabe-wand--decke)
- [GrandMA2 / Art-Net](#grandma2--art-net)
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

> **Neu in 2.0:** Spout-Ausgabe für Resolume, LED-Decken-Modus, Clips & Memes, LAN-Sync mit Raum-Übergabe, GrandMA2-Steuerung und eine
> frei anpassbare Oberfläche. Alles Weitere im [Changelog](CHANGELOG.md). Rückmeldungen (Gerät, was geht / was nicht) gern als [Issue](https://github.com/oDerPaul/The-Wall-Control/issues).

## Screenshots

![Control-Fenster mit Live-Verlaufsgraph und Touch-Quick-Pads](docs/screenshots/control.png)
<sub>Control-Fenster: oben Status und Live-Verlaufsgraph (Bass/Mitten/Höhen, Kicks, Breaks), rechts die Touch-Quick-Pads.</sub>

| Decken-Modus, Farbdesign *Grau / Schwarz* | Farbdesign *Matrix*, Presets auf voller Breite |
|---|---|
| ![Control-Fenster im Decken-Modus](docs/screenshots/control-ceiling.png) | ![Control-Fenster im Matrix-Design](docs/screenshots/control-matrix.png) |

| Riddle-Runner | Retro-Grid-Tunnel | Text-Logo |
|---|---|---|
| ![Riddle-Runner](docs/screenshots/output-riddle-runner.png) | ![Retro-Grid-Tunnel](docs/screenshots/output-retro-tunnel.png) | ![Text-Logo über Bass-Ringen](docs/screenshots/output-text-logo.png) |

| Decke: DNA-Helix | Decke: Pfeil-Flug | Decke: RGB-Plasma |
|---|---|---|
| ![DNA-Helix](docs/screenshots/ceiling-dna.png) | ![Pfeil-Flug](docs/screenshots/ceiling-arrows.png) | ![RGB-Plasma](docs/screenshots/ceiling-plasma.png) |

<sub>Decken-Signal 640×384: 24 waagerechte Streifen, jeder 16 px hoch.</sub>

## Features

- **Zwei-Fenster-Prinzip (Desktop):** *The Wall Output* ist der saubere Feed (rahmenlos, ohne UI, rendert auch verdeckt weiter).
  *The Wall Control* ist das Bedienfenster mit frei sortierbaren Bereichen, Zoom (75–125 %) und drei Farbdesigns.
- **Ein-Bildschirm-Modus (Android/TV):** Vollbild-Visual mit einblendbarem Steuerungs-Overlay für Fernbedienung und Touch.
- **Audio-Analyse:** System-Sound (Windows-Loopback bzw. PulseAudio/PipeWire-Monitor unter Linux), Mikrofon oder Audio-Interface.
  Kick-, Snare- und BPM-Erkennung, Auto-Gain, Tap-Tempo, Test-Beat. Kicks werden am **Anstieg im Kick-Band** erkannt, unabhängig von der
  Lautstärke; ein durchgehender Subbass oder ein rollender Offbeat-Bass löst keine Kick aus. Die **Break-Erkennung** schaltet in einen ruhigen Ambient-Modus,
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
- **Touch-Quick-Pads:** große Multi-Touch-Kacheln für Strobe, Blackout, Beat-Flash, **Beat-Cut** (schwarz auf jeder Kick) und RGB-Glitch
  (halten oder einrasten), Farben, Szenen und Preset-Favoriten.
- **Putzlicht & Dauerfarben:** Weißlicht und zwei frei wählbare Dauerfarben, weich ein- und ausgeblendet (1–10 s). Das Putzlicht ignoriert
  den Master-Dimmer, nur BLACKOUT ist stärker.
- **Live-Verlaufsgraph** der letzten 15 Sekunden in der Statusleiste: Bass, Mitten, Höhen, Kicks und Breaks.
- **Absturzsichere Flashes:** Herzschlag zwischen Steuerung und Output, automatisches Lösen, BLACKOUT als Not-Aus.
- **Szenen**, **Video-Clips** (eigene MP4/WebM, Desktop) und weiche Übergänge (Cut, Crossfade, Fade-to-Black).
- **Mehrere Rechner (Desktop):** LAN-Sync für Farben, Blackout, Flashes und Genre, Effekte, die von der Wand auf die Decke
  wandern, und Steuerung durch eine **GrandMA2** über Art-Net. Der Master schickt auch seine **Audio-Analyse** mit, ein Slave ohne
  eigenes Audiokabel reagiert damit genauso fein.
- **LED-Decke direkt per Art-Net:** Pixel-Map für Art-Net-Controller (Unicast, 30–44 Bilder/s), ohne Resolume dazwischen.
- **Countdown (z. B. Silvester):** Zielzeit nach Systemzeit, Zahlen fest eingeblendet oder im Wechsel mit dem Visual, Final Screen mit
  Funken, auf der Decke Lichtbalken und Lauflicht. Mit LAN-Sync treffen alle Rechner gleichzeitig die 0.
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
| LAN-Sync, Raum-Übergabe, Art-Net / GrandMA2 | ✅ | ✅ | – |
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
- **Nichts über der LED-Wand:** *⚙ Setup → Output → Vollbild auf Monitor* verankert das Bild auf dem Monitor: echtes Vollbild, immer zuoberst,
  keine Maus, kein Bildschirmschoner. Systemmeldungen werden solange unterdrückt (GNOME/Ubuntu, Cinnamon, MATE, XFCE) und danach wiederhergestellt,
  auch nach einem Absturz. Unter **KDE Plasma** dort selbst „Nicht stören“ einschalten. *Lösen*, *Größe setzen* oder *Zentrieren* heben die Verankerung auf.
- Das AppImage startet ohne Chromium-Sandbox, weil neuere Distributionen (z. B. Ubuntu 24.04) sie in AppImages blockieren.
  Die App lädt ausschließlich ihre eigenen lokalen Dateien.
- Raspberry Pi: Render-Auflösung niedrig halten (*⚙ Setup → Output*: 30–40 %) und FPS-Limit 30 wählen.

## Android, Android TV & Fire TV (APK)

Auf Fernsehern gibt es kein zweites Fenster. Die App startet deshalb direkt im **Vollbild-Visual**, die Steuerung liegt in einem Overlay.

### Installation

- **Android-Handy / Tablet:** APK im Browser herunterladen, öffnen und die Installation aus „unbekannten Quellen“ für den Browser erlauben.
- **Fire TV:** *Einstellungen → Mein Fire TV → Entwickleroptionen → Apps unbekannter Herkunft* für die App **Downloader** erlauben,
  dann in Downloader die Release-Adresse eingeben und die APK installieren.
- **Android TV / Google TV:** z. B. per Downloader-App, USB-Stick + Dateimanager oder `adb install The-Wall-Control-<version>-android.apk`.
- **Huawei / Geräte ohne Google-Dienste:** Die App braucht keine Google-Dienste. Die APK direkt von hier laden; blockiert das Gerät sie, in den
  Einstellungen den *Reinen Modus* ausschalten. HarmonyOS-Versionen ohne Android-Unterstützung (ab HarmonyOS 5 / NEXT) können keine APKs ausführen.
- Voraussetzung: **Android 8 / Fire OS 7** oder neuer. Updates lassen sich ab 1.1.0 direkt über die installierte Version installieren.
- Meldet die App beim Start *„This app requires a WebView to work“*, ist die System-Komponente *Android System WebView* (bzw. *Huawei WebView*)
  zu alt und muss aktualisiert werden.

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

1. Im Control-Fenster unter **⚙ Setup → Output** **„Spout-Output aktivieren“** einschalten. Das sichtbare Output-Fenster verschwindet,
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
3. Das Signal ist bei 24 × 640 LEDs genau **640×384** groß: je LED 1 px in Längsrichtung, jeder Streifen 16 px breit (24 × 16 = 384).
   In Resolume die Streifen auf die Mitte dieser 16 px legen. Spout übernimmt die Auflösung automatisch.

**Presets:** Meteor-Lauflicht, Decken-Equalizer, Quer-Scanner, Decken-Radar, Strip-Gewitter, Riesen-Dreiecke, Punkt-Tunnel,
Laser-Gitter, Rauten & Ringe, Pfeil-Flug, Reißverschluss, DNA-Helix, Autoscooter-Chaser, Color-Pop, RGB-Plasma,
Decken-Tetris, Schneefall, Ambient-Flow, Ruhe-Punkte. Autoscooter-Chaser, Color-Pop und RGB-Plasma laufen ab Werk in „Club-Bunt“
(Cyan, Magenta, Blau, Rot, Weiß – kein Rot neben Grün); ist eine Einzelfarbe wie *Nur Rot* oder eine eigene Farbe gewählt, gilt immer diese.

**Ruhige Passagen (Breaks):** Die Wand läuft ruhig weiter, die Decke wird dunkel und dezent. Unter *In ruhigen Passagen* wählbar:
**Minimale statische Punkte** (Standard), **Komplett dunkel**, Ambient-Flow, Schneefall, Decken-Tetris oder *aus*. Auch bei *aus* werden
große Effekte wie die Riesen-Dreiecke im Break deutlich kleiner und dunkler und sind erst mit Beat oder Drop wieder voll da.
Wie stark, regelt *Ambient-Stärke im Break* im Bereich Audio.

**Decken-Flashes:** 8 frei einstellbare Slots als Touch-Pads und über MIDI (*+ 8 Decken-Flashes*, dann je Zeile *Learn*).
Ab Werk mit verschiedenen Farben belegt (aktuelle Farbe, Cyan, Magenta, Weiß, Rot, Orange, Blau, Gewitter). Ein Balken-Schuss hat
einen hellen Kern und einen dunklen Rand, solange er läuft, tritt der Decken-Hintergrund zurück.
Fünfmal schnell drücken heißt fünf Balken, die alle bis zum Ende laufen. Blackout bricht sie ab.

Logos und Video-Clips gibt es nur im Wand-Modus.

## LED-Decke direkt per Art-Net (ohne Resolume)

Die Decke kann ihre Pixel selbst an Art-Net-Controller schicken (Windows und Linux). Die Wand bleibt am HDMI-Ausgang.
Eingerichtet wird unter **⚙ Setup → Art-Net Out / Pixel-Map**.

1. **Bahnen** und **LEDs je Bahn** eintragen (Standard 24 × 640) und die Zahl der Controller wählen.
2. **„1,5-Bahnen-Muster erzeugen“** füllt alle Ports nach dem üblichen Zickzack-Aufbau mit 8 Ports je Controller:
   Ungerader Port = Bahn 1 ganz (vorne → hinten), dann Bahn 2 hintere Hälfte (hinten → Mitte).
   Gerader Port = Bahn 2 vordere Hälfte (Mitte → vorne), dann Bahn 3 ganz (vorne → hinten).
   Controller 1 bekommt die Bahnen 1–12, Controller 2 die Bahnen 13–24.
3. Je Controller **IP-Adresse**, **Start-Universum** (Net · Subnet · Universum, ab 0 gezählt) und **Farbreihenfolge** (RGB, GRB, BRG, BGR …) eintragen.
   **Universen:** *je Port neu* (jeder Port beginnt bei einem neuen Universum) oder *fortlaufend*; *510 Kanäle* (170 LEDs, kein LED über
   zwei Universen geteilt) oder *512*. Läuft ein Segment falsch herum, genügt ein Klick auf den Pfeil.
4. **Art-Net-Ausgang einschalten** und **40 oder 44 Bilder/s** wählen. Der Punkt **ART** oben zeigt den Zustand.

**Testmuster:** *RGBW* (ganze Decke rot, grün, blau, weiß), *Bahn für Bahn*, *eine Bahn* (LED 1 grün, Ende rot) und **Port testen**
(Segment 1 grün, Segment 2 blau, dazu ein weißer Lauf-Punkt in Datenrichtung). Tests enden nach 10 Minuten von selbst.

Die App warnt, wenn zwei Controller dieselben Universen an dieselbe IP schicken. 24 × 640 LEDs sind 96 Universen bzw. rund 4200 Pakete/s
bei 44 Bilder/s. Das schafft ein normaler PC nebenbei, am Netz aber besser ein eigenes, kabelgebundenes Netz für die Controller.
Getestet ist der Ausgang mit einem simulierten Controller, noch nicht an echter Hardware: vor dem ersten Einsatz die Testmuster durchgehen.

## Countdown (z. B. Silvester)

Unter **⚙ Setup → Countdown** (Windows und Linux, auch mit Spout und Art-Net-Ausgang):

1. **Zielzeit** eintragen (Ortszeit des Rechners, *Neujahr* trägt den nächsten 01.01. 00:00:00 ein) und wählen, ab wann der Countdown
   **ins Bild** kommt: die letzten 10 s, 30 s, 60 s, 5 min, 10 min, die letzte Stunde oder sofort.
2. **Nachricht** für die 0 (bis zu 4 Zeilen, z. B. `HAPPY NEW YEAR` / `2027`) und wie lange sie stehen bleibt (10–60 s, Standard 20 s).
   Danach blendet die App weich zurück zum Visual.
3. **LED-Wand während des Zählens:**
   - **Fest eingeblendet:** Größe und Position frei (Regler oder Knöpfe *Oben links* … *Unten rechts*, *Mitte*), auf Wunsch mit dunkler Kapsel.
   - **Im Wechsel mit Visuals / Logo:** erscheint z. B. alle 30 s für 6 s, weich ein- und ausgeblendet, wie ein DJ-Name.
   - **Letzte 10 s automatisch groß in die Mitte holen:** dann pulsieren die Zahlen bildfüllend im Sekundentakt.
   Bei **0** kommt immer der **Final Screen**: Nachricht groß und zentriert über dem abgedunkelten Visual, mit Funken in den Palettenfarben oder Weiß.
4. **LED-Decke:** Sekunden-Impulse, in den letzten 10 s ein Lichtbalken von beiden Enden zur Mitte, bei 0 Flash und Lauflicht über alle Streifen.
5. **Countdown scharf** anhaken – erst dann läuft er. Solange er scharf ist, zeigt die Statusleiste einen Punkt **⏱** (in der letzten Stunde mit Restzeit).

**Test starten** zählt sofort von 15 herunter (15–11 am eingestellten Platz bzw. im Wechsel, dann wie im Echtbetrieb), zeigt 6 s den Final Screen
und endet von selbst. Zielzeit und *scharf* bleiben dabei unverändert. Während des Tests heißt der Knopf **Test abbrechen**.

Der Countdown liegt über Visuals, Logo und Clips und ist auch bei zugedrehtem Master-Dimmer oder Filter zu sehen. **BLACKOUT** bleibt der Not-Aus.
**Mit LAN-Sync** nur am **Master** scharf stellen: Slaves mit *Countdown vom Master* zählen nach der Uhr des Masters, auch beim Test. So treffen
Wand und Decke gleichzeitig die 0, selbst wenn die PC-Uhren im Club-LAN ohne Internet etwas abweichen.

## Clips & Memes

Kurze Clips per Knopfdruck über Visual und Logo legen (Windows und Linux, LED-Wand).

1. Im Bereich *Clips & Memes* GIFs, Videos oder Bilder laden. Jeder Clip erscheint auch als Quick-Pad.
2. Über ⚙ den Modus wählen: **One-Shot** läuft durch, **Halten** läuft, solange gedrückt wird, **An / Aus** rastet ein.
3. Greenscreen: *Chroma-Key* anhaken und die Farbe wählen. Clips auf schwarzem Grund: *Schwarz → transparent*.
4. MIDI: *+ Alle Clips*, dann je Zeile *Learn* und die Taste drücken. Der Modus des Clips gilt auch dort.

Videos laufen stumm. Strobe, Master und Blackout liegen über den Clips. Ein Browser-taugliches Format ist nötig: H.264-MP4 oder WebM.

**Effekt-Filter:** Der Regler oben im Control-Fenster (MIDI: *Regler: Effekt-Filter*) nimmt dem Visual vor dem Drop stufenlos
die Energie. Logo, Clips und Flashes bleiben voll sichtbar. Doppelklick öffnet ihn wieder ganz.

## Mehrere Rechner: LAN-Sync

Verbindet z. B. den PC der LED-Wand mit dem PC der LED-Decke. Nötig ist nur ein gemeinsames lokales Netz, kein Internet.
**Windows und Linux lassen sich mischen**, z. B. Wand-PC mit Linux und Decken-PC mit Windows.

1. Auf allen Rechnern dieselbe Version von The Wall Control starten und oben **⚙ Setup → LAN-Sync** öffnen.
2. Einen Rechner auf **Master** stellen, die anderen auf **Slave**. Der Port (6464) muss überall gleich sein.
3. Fragt die Windows-Firewall, den Zugriff erlauben. Im Club-LAN ohne Internet bitte den [Firewall-Hinweis](#firewall-im-club-lan-ohne-internet) beachten.
4. Auf dem Slave anhaken, was er übernehmen soll: Farben, Blackout & Flashes, Genre-Profil, Auto-Switch-Impuls
   (der Slave wechselt im selben Moment sein **eigenes** Preset), Beat-Impulse, **Audio vom Master** (Bass, Mitten, Höhen und Kicks,
   für Rechner ohne eigenes Audiokabel), Putzlicht & Dauerfarben sowie den Countdown. Für *Audio vom Master* brauchen beide Rechner Version 2.1 oder neuer.

Fällt der Master aus, läuft der Slave nach 3 Sekunden allein weiter: Farben und Genre bleiben, Blackout und Flashes werden losgelassen.
Ohne Eintrag bei *Ziel-IP* gehen die Daten an alle im Netz. Blockiert das Netz Broadcast, dort auf jedem Rechner die IP des anderen eintragen.

### Firewall im Club-LAN ohne Internet

Ohne Router vergibt niemand Adressen, und Windows behandelt das Netz als *öffentlich*. Die Firewall blockiert dann LAN-Sync und Art-Net.

1. **Feste IPs vergeben**, z. B. Wand-PC `192.168.10.11`, Decken-PC `192.168.10.12`, Subnetzmaske jeweils `255.255.255.0`, Gateway leer.
   Sendet auch das Lichtpult Art-Net, müssen die Adressen zu dessen Netz passen.
2. **Ports freigeben:** auf jedem PC einmal *PowerShell als Administrator* öffnen und ausführen:
   ```powershell
   New-NetFirewallRule -DisplayName 'The Wall Control' -Direction Inbound -Protocol UDP -LocalPort 6454,6464 -RemoteAddress LocalSubnet -Profile Any -Action Allow
   ```
   Die Regel gilt nur für Geräte im selben Netz und bleibt auch nach App-Updates gültig. Rückgängig: `Remove-NetFirewallRule -DisplayName 'The Wall Control'`.
3. **Geht es trotzdem nicht?** Wurde die Firewall-Abfrage früher abgelehnt, gibt es eine Sperr-Regel, und die hat Vorrang. Unter
   *Windows Defender Firewall → Erweiterte Einstellungen → Eingehende Regeln* blockierte Einträge zu The Wall Control löschen.

**Linux:** Viele Distributionen blockieren nichts. Ist `ufw` aktiv, einmal freigeben: `sudo ufw allow 6464/udp` und für Art-Net `sudo ufw allow 6454/udp`.
Mit `firewalld` (Fedora): `sudo firewall-cmd --permanent --add-port=6464/udp --add-port=6454/udp && sudo firewall-cmd --reload`.

| Port (UDP) | wofür |
|---|---|
| 6464 | LAN-Sync und Raum-Übergabe (einstellbar) |
| 6454 | Art-Net vom Lichtpult (fest) |

Am besten vor der Show testen: LAN-Sync zeigt an, ob der andere Rechner gefunden wurde.

## Raum-Übergabe Wand ↔ Decke

Effekte, die sichtbar von einer Fläche auf die andere wandern. Auslösen per Quick-Pad, MIDI (*Raum: …*) oder automatisch beim Drop:

- **Wand → Decke:** Ein Balken schießt die Wand hoch und läuft über die Decke weiter, gerade oder als Fächer.
- **Decke → Wand:** Ein Balken rast auf die Wand zu und schlägt dort mit Blitz, Druckwelle und Funken ein.
- **Raum-Ping-Pong:** Ein Impuls pendelt im Takt zwischen Wand und hinterem Deckenende.

**Einmessen vor Ort** (geht ohne Musik, an einem der beiden Rechner, die Werte gelten automatisch für beide):

1. *Streifen zeigen* drücken und **Streifen von–bis** anpassen, bis die Markierung über der Wand sitzt. Die helle Seite gehört zur Wand,
   sonst *Wand steht hinten* wählen.
2. *Test: Decke → Wand* drücken und *alle 2 s wiederholen* anhaken. Am Regler **Timing** ziehen, bis Balken und Einschlag zusammenpassen:
   Kommt die Decke zu früh, nach rechts, kommt sie zu spät, nach links.
3. Mit *Test: Wand → Decke* gegenprüfen. Der Wert gilt für beide Richtungen.

## GrandMA2 / Art-Net

The Wall Control lässt sich wie ein Scheinwerfer mit 10 DMX-Kanälen steuern. Unter **⚙ Setup → Art-Net / MA2** **Art-Net empfangen**
anhaken und Net, Subnet, Universum (jeweils ab 0 gezählt) und Startadresse wie am Pult einstellen. Der Monitor darunter zeigt alle Werte live.

| Kanal | Funktion | Werte |
|:---:|---|---|
| 1 | Master-Dimmer | 0–255 = 0–100 % (wirkt zusätzlich zum Master-Regler der App) |
| 2 | Farbe übernehmen | 0–127 aus · 128–255 an: Kanäle 3–5 ersetzen alle Farben |
| 3 / 4 / 5 | Rot / Grün / Blau | 0–255 |
| 6 | Flash | 0–50 aus · 51–101 White Strobe · 102–152 Color Strobe · 153–203 Beat-Flash · 204–255 Decken-Flash 1 |
| 7 | Blackout | 0–127 aus · 128–255 schwarz |
| 8 | Szene | 0–15 keine · 16–45 Szene 1 · 46–75 Szene 2 · 76–105 Szene 3 · 106–135 Szene 4 · 136–165 Szene 5 · 166–195 Szene 6 · 196–225 Szene 7 · 226–255 Szene 8 |
| 9 | Auto-Switch | 0–50 App entscheidet · 51–152 an · 153–255 Pause |
| 10 | Logo-Helligkeit | 0 = aus · 255 = 100 % |

- **Dimmer und Logo-Helligkeit hochziehen:** Stehen Kanal 1 oder 10 am Pult auf 0, bleibt das Bild bzw. das Logo dunkel. Die App weist beim Dimmer darauf hin.
- **Nichts wird gespeichert:** GrandMA-Werte liegen über denen der App. 3 Sekunden ohne Signal, und die App gilt wieder.
  Einzige Ausnahme ist Kanal 8: Er ruft eine Szene ab wie ein Tastendruck, und die bleibt eingestellt.
- **Kanal 6 und 8 ohne Fade** programmieren, sonst streift der Wert die Bereiche dazwischen.
- **Am Pult** Art-Net für dieses Universum als **Broadcast** ausgeben. Läuft *GrandMA2 onPC* ohne MA-Hardware, vorher prüfen,
  ob das Programm überhaupt DMX über das Netzwerk ausgibt.
- **Eigenes Universum verwenden:** 24 Streifen × 640 RGB-LEDs belegen schon rund 90 Universen. Das Steuer-Universum darf nicht dazwischen liegen.
  Steuert die App die Decke selbst per Art-Net, sendet sie nur per Unicast an die eingetragenen Controller-IPs.
- **Port 6454 und Resolume:** Es reicht, Art-Net auf **einem** Rechner zu empfangen. LAN-Sync gibt die Werte an alle weiter, egal ob er Master oder
  Slave ist. Nutzt Resolume auf einem PC den Port, zeigt die App das an. Dann dort ausschalten und den anderen PC empfangen lassen.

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
| `Strg` + `+` / `−` / `0` | Oberfläche größer / kleiner / 100 % (auch `Strg` + Mausrad) |
| `Esc` | Verschieben eines Bereichs abbrechen |

- **⚙ Ansicht** (oben rechts): Größe 75–125 %, Farbdesign (*Blau / Lila*, *Matrix*, *Grau / Schwarz*), Uhrzeit und CPU-Auslastung.
- **Bereiche ein- und ausklappen:** Klick auf eine Überschrift.
- **Bereiche verschieben:** am Punkte-Griff rechts in der Überschrift ziehen, mit Maus oder Finger. Auf der Kopfleiste oder ganz unten
  abgelegt, bekommt ein Bereich die volle Breite.
- **Höhe anpassen:** am Strich unten im Bereich ziehen, der Inhalt scrollt dann im Bereich. Doppelklick darauf = automatische Höhe.
- Anordnung und Höhen werden lokal gespeichert, die Reihenfolge je Spaltenzahl getrennt. In *Ansicht* lassen sie sich **sperren** (empfohlen für
  den Live-Betrieb am Touchscreen) oder **zurücksetzen**.
- **CPU-Anzeige (Desktop):** Auslastung des ganzen Rechners, also auch Resolume. Grün unter 60 %, gelb ab 60 %, rot ab 85 %.
- **Presets für den Auto-Switch:** ★ pro Preset, dazu *Alle an* / *Alle aus*. **Paletten für den Auto-Farbwechsel:** ☑ pro Palette.
- **Logos:** *BASIS*-Logos sind immer in der Rotation, *DJ*-Logos nur, wenn sie per Haken zugeschaltet sind.
  Die Zeile „Rotation:“ zeigt die aktuelle Reihenfolge.
- **⚙ Setup:** Output-Fenster & Spout, Countdown, LAN-Sync, Raum-Übergabe, Art-Net / GrandMA2, Art-Net-Ausgang der Decke und MIDI richtet man einmal ein, deshalb liegen sie in einem eigenen Fenster
  und nicht auf der Hauptseite. Die Punkte **SYNC**, **DMX**, **ART** und **MIDI** oben zeigen den Zustand (grau = aus, grün = läuft,
  gelb = wartet, rot = Fehler, Details beim Darüberfahren). Ein Klick darauf öffnet die passende Seite. Die Raum-Übergabe bleibt als Quick-Pads erreichbar.
- **MIDI:** *⚙ Setup → MIDI* → Gerät wählen → *+ Neue Zuordnung* → Aktion wählen → *Learn* → Taste oder Regler am Controller bewegen.
  Fader rasten an den Enden ein, *Regler: Master-Helligkeit* dimmt so stufenlos bis ganz schwarz.
- **Quick-Pads:** *▤ Pads* blendet sie ein und aus, **⚙** passt Blöcke und Breite an.

## Tipps für den Club-Einsatz

- **Genre-Profil zuerst wählen** und *★ Genre-Favoriten laden* – das stellt Reaktion, Schwellen und passende Presets in einem Schritt ein.
- **Kick wird nicht erkannt?** *Kick-Empfindlichkeit* erhöhen; die Striche im Verlaufsgraph oben zeigen jede erkannte Kick.
- **Zu viele Fehl-Kicks?** *Kick-Empfindlichkeit* senken oder *Min. Kick-Abstand* vergrößern.
- **Putzlicht** (Quick-Pad oder MIDI) blendet weich auf Weiß, auch bei Master-Dimmer 0 %. BLACKOUT schaltet es trotzdem sofort aus.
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

**Android: „App nicht installiert“ / Paketkonflikt.** Auf dem Gerät ist eine Version mit anderer Signatur installiert, z. B. ein Testbuild vor 1.1.0.
Die alte App einmal **deinstallieren** (Einstellungen und Logos gehen dabei verloren), dann die APK neu installieren. Ab 1.1.0 klappen Updates direkt.
Hilft das nicht: Android-Version prüfen (mindestens 8) und die APK neu herunterladen.

**LAN-Sync findet den anderen Rechner nicht / kein Art-Net.** Meist ist es die Firewall, siehe [Firewall im Club-LAN](#firewall-im-club-lan-ohne-internet).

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
git tag v2.1.0 && git push origin v2.1.0
```

Die Versionsnummer wird beim Release aus dem Tag übernommen. Die APK wird mit dem Keystore aus den Repository-Secrets
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` und `ANDROID_KEY_PASSWORD` signiert
und vor dem Hochladen geprüft (`scripts/verify-apk.sh`: Signatur v1/v2/v3, Schlüssel, Ausrichtung, Version). Fehlen die Secrets,
bricht das Release ab; Testläufe erzeugen dann nur eine `…-android-TEST.apk` mit eigener App-ID.
**Den Keystore sicher aufbewahren** – ohne ihn lassen sich keine Updates über eine installierte App mehr installieren.

### Projektstruktur

```
main.js              Electron-Main-Prozess: Fenster, Einstellungen, Datenordner, IPC
src/main/            Spout-Ausgabe, LAN-Sync, Art-Net-Empfang, Art-Net-Ausgang der Decke (pixmap.js)
preload.js           sichere Bridge zwischen den Fenstern (window.bridge)
src/output/          Output: Audio-Analyse, Render-Loop, Presets (visuals*.js, ceiling*.js), Logo-Layer, Clips, Raum-Übergabe, Countdown
src/control/         Control-Oberfläche: UI, MIDI, Quick-Pads, Verlaufsgraph
src/shared/          Presets/Paletten/Genres (meta.js), Standardwerte (defaults.js), Text-Logos,
                     bridge-web.js (Control-Oberfläche in der Android-App / Web-Remote)
src/tv/              Android/TV: Vollbild-Output + Overlay (tv.js), Einstellungs-Hub (hub.js)
android/             Capacitor-Projekt inkl. Web-Remote-Server (WallRemotePlugin.java)
scripts/             build-web.js (www/ für Capacitor), android-icons.js, verify-apk.sh (Prüfung der APK),
                     portable-launcher.js (Start der portablen EXE), test-lansync.js,
                     test-pixmap.js (Pixel-Map und Art-Net-Ausgang gegen einen simulierten Controller)
build/               App-Icon
.github/workflows/   Build & Release für alle Plattformen
```

Alle Plattformen teilen sich dieselbe Engine (`src/output`, `src/control`, `src/shared`). Output und Steuerung sprechen nur über
`window.bridge` miteinander: in Electron über IPC (`preload.js`), auf Android über `src/tv/hub.js`, im Web-Remote per WebSocket.

**Diagnose (Desktop):** `LEDWALL_USERDATA=<Ordner>` startet eine unabhängige zweite Instanz mit eigenem Datenordner,
`LEDWALL_SHOT=<Ordner>` speichert Screenshots der Fenster.

## Datenschutz

The Wall Control sendet keine Daten ins Internet, enthält keine Werbung und kein Tracking. Audio wird nur lokal analysiert und nicht aufgezeichnet.
LAN-Sync und Art-Net sind ab Werk ausgeschaltet und arbeiten nur im lokalen Netz, unverschlüsselt.
Die Web-Remote der Android-App ist nur im lokalen Netz erreichbar und lässt sich im Menü abschalten.

## Credits & Kontakt

Entwickelt von **oDerPaul**:
[github.com/oDerPaul](https://github.com/oDerPaul) · [d3rp4ul.it](https://d3rp4ul.it)

Fehler gefunden oder eine Idee? Gern ein [Issue](https://github.com/oDerPaul/The-Wall-Control/issues) eröffnen –
bei Problemen bitte Plattform, Gerät und Version angeben.

## Lizenz

[MIT](LICENSE) © oDerPaul
