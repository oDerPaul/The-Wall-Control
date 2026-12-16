#!/usr/bin/env bash
# Prüft fertige APKs, bevor sie veröffentlicht werden. Bricht beim ersten Problem mit Fehler ab.
# Aufruf: bash scripts/verify-apk.sh dist/*.apk      (braucht ANDROID_HOME mit build-tools)
#
#  • Release (…-android.apk):       Signatur v1 + v2 + v3, offizieller Schlüssel, nicht debuggable
#  • Testversion (…-TEST.apk):      eigene App-ID, damit sie die echte App nicht blockiert
#  • beide: zipalign, Version aus package.json, minSdk, keine Pflicht-Hardware
set -euo pipefail

# SHA-256 des offiziellen Zertifikats (öffentlich, steckt in jeder veröffentlichten APK seit v1.1.0).
# Nur mit genau diesem Schlüssel lassen sich installierte Versionen aktualisieren.
EXPECTED_CERT="${EXPECTED_CERT:-983e950a7a2499d9fe0ececd41563f6acefe336fe0c5467adb8b704dd6397cb9}"
APP_ID="it.d3rp4ul.thewallcontrol"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
fail() { echo "::error::$*"; exit 1; }
[ -n "$SDK" ] || fail "ANDROID_HOME ist nicht gesetzt."
BT=$(ls -d "$SDK"/build-tools/*/ | grep -v -- '-rc' | sort -V | tail -1)
[ -n "$BT" ] || fail "Keine build-tools in $SDK gefunden."
APKSIGNER="${BT}apksigner"; [ -f "$APKSIGNER" ] || APKSIGNER="${BT}apksigner.bat"
VERSION=$(node -p "require('./package.json').version")

[ $# -gt 0 ] || fail "Keine APK angegeben."
for APK in "$@"; do
  [ -s "$APK" ] || fail "$APK fehlt oder ist leer."
  echo "== $APK"
  "${BT}zipalign" -c -P 16 4 "$APK" || fail "$APK ist nicht korrekt ausgerichtet (zipalign)."

  # Release mit min-sdk 23 prüfen, damit auch die v1-Signatur wirklich geprüft wird (Testversionen tragen nur v2)
  MIN=23; [[ "$APK" == *-TEST.apk ]] && MIN=26
  SIG=$("$APKSIGNER" verify --verbose --print-certs --min-sdk-version "$MIN" "$APK" 2>&1) || { echo "$SIG"; fail "Signatur von $APK ist ungültig."; }
  echo "$SIG" | grep -E "^Verif|certificate (DN|SHA-256)"
  INFO=$("${BT}aapt2" dump badging "$APK")
  echo "$INFO" | grep -E "^package|Sdk|^  uses-feature"

  # Feste Zeichenketten in Variablen suchen (kein „echo | grep -q“: bricht mit pipefail bei langen Ausgaben ab)
  has() { [[ "$1" == *"$2"* ]]; }
  has "$INFO" "minSdkVersion:'26'" || fail "minSdkVersion ist nicht 26 (Android 8)."
  if grep "^  uses-feature:" <<< "$INFO" | grep -vq "android.hardware.faketouch"; then fail "Die APK verlangt Pflicht-Hardware und wäre nicht auf allen Geräten nutzbar."; fi

  if has "$APK" "-TEST.apk"; then
    has "$INFO" "package: name='$APP_ID.test'" || fail "Die Testversion braucht eine eigene App-ID."
  else
    for s in "v1 scheme (JAR signing): true" "v2 scheme (APK Signature Scheme v2): true" "v3 scheme (APK Signature Scheme v3): true"; do
      has "$SIG" "$s" || fail "Signatur-Schema fehlt: $s"
    done
    has "$SIG" "certificate SHA-256 digest: $EXPECTED_CERT" || fail "Falscher Schlüssel: Updates über installierte Versionen wären nicht möglich."
    has "$INFO" "package: name='$APP_ID' " || fail "Falsche App-ID."
    has "$INFO" "versionName='$VERSION'" || fail "Version der APK passt nicht zu package.json ($VERSION)."
    ! has "$INFO" "application-debuggable" || fail "Release-APK ist debuggable."
  fi
  echo "OK: $APK"
done
