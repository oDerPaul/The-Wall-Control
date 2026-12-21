# Changelog

Alle nennenswerten Änderungen an **The Wall Control**. Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/),
die Versionsnummern folgen [Semantic Versioning](https://semver.org/lang/de/).

## [2.1.0] – unveröffentlicht

Erweiterungen nach dem ersten Live-Einsatz. Einstellungen aus 2.0.x werden übernommen.

### Neu
- **LED-Decke direkt per Art-Net (ohne Resolume):** *⚙ Setup → Art-Net Out / Pixel-Map*. Unicast an mehrere Controller mit IP,
  Start-Universum (Net · Subnet · Universum), Farbreihenfolge, Universen *je Port neu* oder *fortlaufend*, 510 oder 512 Kanäle, 30–44 Bilder/s.
  Freie Segment-Zuordnung je Port; **„1,5-Bahnen-Muster erzeugen“** füllt alle Ports für den üblichen Zickzack-Aufbau (2 × 8 Ports, 24 Bahnen).
  Testmuster *RGBW*, *Bahn für Bahn*, *eine Bahn* und *Port testen*. Warnung bei doppelten Universen, Statuspunkt **ART**. Windows und Linux.
  Gemessen mit einem simulierten Controller: 96 Universen, rund 4200 Pakete/s bei 44 Bilder/s, etwa 3 % zusätzliche CPU.
  **Noch nicht an echter Hardware getestet.**
- **Beat-Cut:** schwarz auf jeder Kick, als Quick-Pad (halten oder einrasten) und MIDI-Aktion. Dunkel-Zeit 50–400 ms, hart oder weich zurück.
- **Putzlicht & 2 Dauerfarben:** Quick-Pads und MIDI-Aktionen, weich ein- und ausgeblendet (1–10 s, Standard 4 s). Das Putzlicht ignoriert den
  Master-Dimmer, BLACKOUT schaltet es trotzdem aus. Wird per LAN-Sync übernommen.
- **Countdown (z. B. Silvester):** *⚙ Setup → Countdown*. Zielzeit nach Systemzeit, Einblendung ab 10 s bis 1 h oder sofort, Nachricht mit
  Anzeigedauer, Schalter *Countdown scharf* und Statuspunkt **⏱**. Auf der Wand fest eingeblendet (Größe, Position, Kapsel) oder im Wechsel mit
  Visual und Logo, optional die letzten 10 s groß in der Mitte. Final Screen immer zentriert mit Funken. Auf der Decke Lichtbalken und Lauflicht.
  **Test** zählt 15 → 0 und zeigt 6 s die Nachricht. Mit LAN-Sync zählt der Slave nach der Uhr des Masters.
- **Audio vom Master (LAN-Sync):** Bass, Mitten, Höhen, Kicks und BPM des Masters rund 50× pro Sekunde. Ein Slave ohne eigenes Audiokabel
  reagiert damit genauso fein. Dafür brauchen beide Rechner 2.1.

### Verbessert
- **Kick-Erkennung neu:** Kicks werden am Anstieg im Kick-Band je Frequenz erkannt, mit Auto-Gain und selbst nachgeführter Schwelle statt fester
  Schwelle, dazu eine Tempo-Sperre gegen Offbeat-Bässe. Mit synthetischem Club-Audio (laut, leise, Pegelsprünge, Subbass-Teppich, rollender
  Offbeat-Bass, verzerrter Tekk, Break) gemessen: 120 von 125 Kicks bei 2–3 Fehlauslösern, die alte Erkennung kam auf 108 Kicks bei 10 Fehlauslösern.
  Der Regler heißt jetzt **Kick-Empfindlichkeit** (0–100) und wird beim Update aus dem Genre-Profil gesetzt.
- **Output-Einstellungen** (Fenster, Monitor, Spout, Render-Auflösung) liegen jetzt unter **⚙ Setup → Output**. Die Hauptseite bleibt aufgeräumt.
- **Nichts mehr über der LED-Wand:** *Vollbild auf Monitor* verankert das Output auf dem Monitor – immer zuoberst, ohne Mauszeiger (bisher unter
  Linux im Vollbild zu sehen), kein Bildschirmschoner oder Abschalten des Bildschirms, unter Linux echtes Vollbild und „Nicht stören“ (GNOME/Ubuntu,
  Cinnamon, MATE, XFCE; ursprüngliche Einstellung kommt beim Lösen, Beenden oder nach einem Absturz zurück). Die Verankerung übersteht einen Neustart.

## [2.0.2] – 2026-12-19

Feinschliff nach dem ersten Praxistest im Club. Einstellungen aus 2.0.x werden übernommen.

### Geändert
- **Aufgeräumte Hauptseite:** LAN-Sync, Raum-Übergabe, Art-Net / GrandMA2 und MIDI liegen jetzt im Fenster **⚙ Setup** in der Kopfleiste
  („Ansicht“ hat das Symbol ◐ bekommen). Die Raum-Übergabe bleibt als Quick-Pad-Block erreichbar, jetzt auch ohne LAN-Sync.
- **Status-Punkte SYNC · DMX · MIDI** in der Statusleiste: grau = aus, grün = läuft, gelb = wartet, rot = Fehler. Ein Klick öffnet die passende Setup-Seite.
- **LED-Decke in Breaks dunkel und dezent:** neue Modi **„Minimale statische Punkte“** (neuer Standard) und **„Komplett dunkel“**.
  Laufende Decken-Effekte, vor allem große Formen wie die Riesen-Dreiecke, Rauten/Ringe und der Punkt-Tunnel, werden in ruhigen Passagen
  deutlich kleiner und dunkler und sind erst mit Beat oder Drop wieder voll präsent. Neues Decken-Preset *Ruhe-Punkte*.
  Wer bisher die Werkseinstellung *Ambient-Flow* hatte, bekommt beim Update die Ruhe-Punkte.
- **Farbpaletten ohne Rot + Grün:** neu *Blau/Rot*, *Rot/Blau/Weiß*, *Orange/Blau*, *Magenta/Blau*; *Fire* ist jetzt Rot/Orange.
  Entfernt: *Pure RGB* (wird zu Rot/Blau/Weiß), *Toxic Green/Yellow* (wird zu Nur Grün) und *Magenta/Yellow* (wird zu Cyber),
  auch in Szenen und MIDI-Zuordnungen. Das Farbrad des Auto-Color-Cycle zeigt nur noch Komplementär-Paare.
  „Knallbunt“ heißt jetzt **Club-Bunt** (Cyan, Magenta, Blau, Rot, Weiß), der Chaser bietet *Rot · Blau · Weiß* statt Rot · Grün · Blau.
  Neue Farb-Pads: Blau/Rot, Rot/Blau/Weiß, Orange/Blau.
- **Decken-Flashes prägnanter:** Balken-Schüsse haben einen hellen weißen Kern und einen dunklen Rand, solange ein Flash läuft,
  tritt der Decken-Hintergrund zurück. Bei Einzel- oder eigenen Farben bleibt der Kern in der Balkenfarbe.
- **8 Decken-Flash-Slots ab Werk bunt belegt:** aktuelle Farbe, Cyan, Magenta, Weiß, Rot, Orange, Blau, Gewitter.
  Unveränderte Slots aus 2.0.1 werden beim Update umgestellt, eigene Einstellungen bleiben.

### Verbessert
- **Master-Helligkeit per MIDI geprüft:** 0 % ist an Wand und Decke reines Schwarz (am Output gemessen). Neu: Fader rasten an den Enden ein
  (manche Controller senden am Anschlag 1 statt 0 oder 126 statt 127), und die Helligkeit wird weich nachgeführt, sodass die
  128 MIDI-Stufen beim Dimmen nicht als Sprünge zu sehen sind. Das gilt für alle MIDI-Regler.

## [2.0.1] – 2026-12-16

### Behoben
- **Windows:** Wurde die portable EXE ein zweites Mal gestartet, während die App schon lief, löschte der zweite Start Dateien der laufenden App.
  Danach ließ sich z. B. Spout nicht mehr einschalten („Spout-Modul konnte nicht geladen werden“). Ein zweiter Start holt jetzt nur noch
  das Control-Fenster nach vorn.

## [2.0.0] – 2026-12-16

Von der einzelnen LED-Wand zum ganzen Raum: native Spout-Ausgabe, LED-Decken-Modus, mehrere Rechner im Verbund und Steuerung vom Lichtpult.
Einstellungen aus 1.x werden übernommen.

### Neu – LED-Decke (Windows & Linux)
- **Decken-Modus** für parallele LED-Streifen (Standard 24 × 640 LEDs, einstellbar), waagerecht oder senkrecht im Signal,
  vorne/hinten vertauschbar. Über Spout kommt automatisch die passende Auflösung.
- **18 eigene Decken-Presets**, jeweils mit Auswahl für Richtung, Form oder Farben, eigenem Auto-Switch und eigenen Reglern.
- **8 Decken-Flashes** (Balken-Schuss, Gewitter, Einzelstreifen, Color-Burst) auf Pads und MIDI:
  jeder Druck startet eine eigene Instanz, die immer bis zum Ende läuft.
- In ruhigen Passagen blendet die Decke auf Wunsch auf Ambient-Flow, Schneefall oder Tetris über.

### Neu – Clips & Memes (Windows & Linux, LED-Wand)
- **Overlays** aus GIF, WebP, MP4, WebM und Bildern über Visual und Logo, auf Quick-Pads und MIDI-Tasten.
  Je Clip: *One-Shot*, *Halten* oder *An/Aus*, Größe, Position, Chroma-Key, Schwarz → transparent, Einfärben, Retro-Pixel, Bass-Bounce.
- Blackout bricht alle Clips ab. Dateien bis 200 MB werden in den Datenordner kopiert und wandern mit dem USB-Stick mit.

### Neu – Mehrere Rechner (Windows & Linux)
- **LAN-Sync** (Master/Slave, nur lokales Netz): Farben, Blackout & Flashes, Genre-Profil, auf Wunsch Auto-Switch- und Beat-Impulse.
  Fällt der Master aus, läuft der Slave nach 3 s allein weiter.
- **Raum-Übergabe:** Wand → Decke, Decke → Wand und Raum-Ping-Pong per Pad, MIDI oder beim Drop. Test-Knöpfe, Timing-Regler
  (−100 … +200 ms) und „Streifen zeigen“ zum Einmessen ohne Musik; die Werte gelten automatisch für beide Rechner.
- **Art-Net / GrandMA2:** 10-Kanal-Profil (Dimmer, RGB, Flashes, Blackout, Szenen, Auto-Switch, Logo) mit Live-Monitor.
  Ein Rechner empfängt und gibt die Werte per LAN-Sync weiter. Belegt ein anderes Programm den Port 6454, nennt die App es beim Namen.

### Neu – Bedienoberfläche
- **Bereiche frei anordnen:** per Maus oder Touch verschieben, auf volle Breite ziehen, in der Höhe anpassen, sperren, zurücksetzen.
- **Zoom 75–125 %** und drei **Farbdesigns:** Blau / Lila, Matrix, Grau / Schwarz.
- **Statusleiste** mit CPU-Auslastung des Rechners (grün/gelb/rot) und Uhrzeit, beides abschaltbar.
- **Kompakter:** Presets, Paletten, Genres, Szenen und Decken-Flashes als mehrspaltige Raster, Spalten ohne Lücken. Lange Bereiche sind aufgeteilt
  (z. B. *Look & Übergang*, *Farbpalette*, *Raum-Übergabe*).

### Neu – Logos
- **Animierte Logos** (GIF, WebP, APNG) mit allen Logo-Funktionen: Chroma-Key, Invertieren, Effekte, Gruppen, Auto-Wechsel.

### Neu – MIDI & Regler
- **Effekt-Filter** wie am DJ-Mixer (oben im Control-Fenster und als MIDI-Fader): dünnt das Visual stufenlos aus und dunkelt es ab.
- Neue Fader-Ziele: Hintergrund- und Logo-Helligkeit, Stärke und Tempo der Decken-Balken.

### Neu – Windows
- **Native Spout-Ausgabe** für Resolume Arena (*Quellen → SPOUT SERVERS*): mit 60 FPS direkt über die GPU, ohne Window Capture oder OBS.
  Sender-Name und Auflösung sind im laufenden Betrieb änderbar, das Control-Fenster zeigt Status und Live-Vorschau.
  Schlägt der Start fehl, läuft automatisch das normale Output-Fenster weiter.

### Behoben
- Angaben in Sekunden (Auto-Switch, Logo-Wechsel, Übergänge) liefen mit FPS-Limit rund 1,5× zu schnell und stimmen jetzt.
  Das gewohnte Tempo der Visuals bleibt gleich.
- Das Control-Fenster nannte einen falschen Namen für das Output-Fenster.

### Android
- Die APK trägt jetzt die Signaturen v1, v2 und v3 und wird vor jeder Veröffentlichung automatisch geprüft.
- **Läuft ohne Google-Dienste** (z. B. Huawei); das ungenutzte Google-Plugin ist aus dem Build entfernt, und die App
  stellt geringere Anforderungen an die WebView-Version.
- Web-Remote: Android 17 hätte Verbindungen aus dem WLAN ohne zusätzliche Freigabe blockiert. Die App ist deshalb für Android 16 ausgewiesen.
- Testbuilds haben eine eigene App-ID. Frühere Testbuilds blockierten die Installation der echten App („App nicht installiert“);
  wer noch einen hat, deinstalliert ihn einmal.

### Bekannte Einschränkungen
- LAN-Sync, Raum-Übergabe und Art-Net sind bisher nur simuliert getestet, noch nicht mit zwei PCs und einer echten GrandMA2.
- Decken-Modus, Clips, LAN-Sync und Art-Net gibt es nur unter Windows und Linux, Spout nur unter Windows.
- LAN-Sync, Art-Net und Web-Remote sind unverschlüsselt und gehören nur in ein vertrauenswürdiges lokales Netz.

## [1.1.0] – 2026-12-05

Neue Plattformen: **Linux** und **Android / Android TV / Fire TV**. Die Windows-Version funktioniert unverändert.

### Neu – Linux
- **AppImage** für x64 und arm64 (z. B. Raspberry Pi 4/5 mit 64-Bit-OS).
- **System-Sound** über PulseAudio/PipeWire: die „Monitor of …“-Quelle wird automatisch gewählt.
- Einstellungen und Logos liegen im Ordner `The-Wall-Control-Data` **neben dem AppImage** (wie bei der portablen EXE),
  ein USB-Stick funktioniert so unter Windows und Linux mit denselben Einstellungen.
- *Vollbild auf Monitor* schaltet unter Linux (Wayland) echtes Vollbild ein.
- Startet auch auf Distributionen, die die Chromium-Sandbox in AppImages blockieren (z. B. Ubuntu 24.04).

### Neu – Android, Android TV & Fire TV
- Installierbare **APK** (ab Android 8 / Fire OS 7), erscheint auch im TV-Launcher (Banner).
- **Ein-Bildschirm-Modus:** startet direkt im Vollbild-Visual, Bildschirm bleibt an, System-Leisten ausgeblendet.
- **Steuerungs-Overlay** für Fernbedienung (D-Pad, OK, Menü, Zurück, Medientasten) und Touch: Preset, Auto-Switch, Genre,
  Farbpalette, Helligkeit, Blackout, Logo, Text-Logo, Logo-Rotation, Audio-Eingang, Test-Beat, Tap, Qualität.
- Schnellsteuerung ohne Menü: ◀ ▶ Preset, ▲ ▼ Farbpalette, Play/Pause Tap.
- **Volle Steuerung** (komplette Control-Oberfläche) als Overlay für Tablets.
- **Web-Remote:** eingebauter Server; die volle Control-Oberfläche läuft im Browser von Handy/Tablet im selben WLAN,
  mehrere Geräte gleichzeitig. Abschaltbar im Menü.
- **Audio:** Mikrofon oder USB-Audio-Interface mit Android-Berechtigungsabfrage; ohne Mikrofon schaltet sich der
  **Test-Beat 128 BPM** automatisch ein.
- **Qualitätsstufen** (Sparsam / Ausgewogen / Hoch / Maximal) für schwächere TV-Boxen.
- Bild-Logos werden beim Laden auf max. 512 px verkleinert und im App-Speicher gesichert.
- Signierte APK: künftige Updates lassen sich direkt über die installierte Version installieren.

### Geändert
- Die Control-Oberfläche erkennt die Plattform und blendet Funktionen aus, die es dort nicht gibt
  (Output-Fenstersteuerung, Resolume-Hinweise, Video-Clips auf Android; Windows-Loopback außerhalb von Windows).
- Bezeichnung des System-Sound-Eingangs passt sich der Plattform an (Windows-Loopback bzw. PulseAudio/PipeWire-Monitor).
- Für den Build aus dem Quellcode wird Node.js ≥ 24 benötigt.

### Build & Entwicklung
- GitHub Actions baut Windows-EXE, Linux-AppImages (x64 + arm64) und Android-APK; ein Tag `vX.Y.Z` veröffentlicht sie als Release.
  Pull Requests werden auf allen Plattformen testweise gebaut.
- Neues Capacitor-Projekt (`android/`) mit Web-Remote-Plugin, Build-Skript `scripts/build-web.js`, Icon-Skript `scripts/android-icons.js`.

### Bekannte Einschränkungen
- Linux- und Android-Version sind neu und noch auf wenigen Geräten getestet – Rückmeldungen willkommen.
- Auf Android gibt es kein System-Sound-Loopback, keine Video-Clips und kein MIDI.
- Die Web-Remote ist unverschlüsselt (HTTP) und für jeden im selben Netz erreichbar.

## [1.0.1] – 2026-12-04

Erste öffentliche Version als portable Windows-EXE.

- Zwei-Fenster-Prinzip: rahmenloses Output-Fenster für Resolume Window Capture und separates Control-Fenster.
- Audio-Analyse mit Windows-Loopback oder Aufnahmegerät: Kick-, Snare-, BPM- und Break-Erkennung, Auto-Gain, Tap-Tempo, Test-Beat.
- Genre-Profile (Universal, Tekk/Hardtekk, Techno, Drum & Bass).
- 44 Visual-Presets inkl. Retro-Visuals, jeweils mit eigenen Reglern; stabiler Auto-Switch.
- LED-Farbpaletten, eigene Farben und Farb-Sets, Auto-Farbwechsel.
- Logo-Verwaltung mit Bild- und Text-Logos, Chroma Key, Gruppen, Rotation, Effekten und FX-Director.
- MIDI-Learn, Touch-Quick-Pads, Szenen, Video-Clips, Live-Verlaufsgraph.
- Portabler Datenordner `The-Wall-Control-Data` neben der EXE.

[2.0.2]: https://github.com/oDerPaul/The-Wall-Control/releases/tag/v2.0.2
[2.0.1]: https://github.com/oDerPaul/The-Wall-Control/releases/tag/v2.0.1
[2.0.0]: https://github.com/oDerPaul/The-Wall-Control/releases/tag/v2.0.0
[1.1.0]: https://github.com/oDerPaul/The-Wall-Control/releases/tag/v1.1.0
[1.0.1]: https://github.com/oDerPaul/The-Wall-Control/releases/tag/v1.0.1
