@echo off
setlocal
chcp 65001 >nul
title The Wall Control
cd /d "%~dp0"

rem ---- Node.js vorhanden?
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js wurde nicht gefunden.
  echo  Installation per winget wird versucht ...
  echo.
  winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
  if errorlevel 1 (
    echo.
    echo  Automatische Installation fehlgeschlagen.
    echo  Bitte Node.js LTS manuell installieren: https://nodejs.org
    pause
    exit /b 1
  )
  echo.
  echo  Node.js wurde installiert. Bitte start.bat jetzt NOCHMAL starten.
  pause
  exit /b 0
)

rem ---- Abhaengigkeiten (Electron) installieren, falls noetig
if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo  Erster Start: Abhaengigkeiten werden installiert ^(einmalig, ca. 1-2 Minuten^) ...
  echo.
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo  npm install ist fehlgeschlagen. Internetverbindung pruefen und erneut starten.
    pause
    exit /b 1
  )
)
rem Neuere npm-Versionen fuehren Install-Skripte evtl. nicht aus -> Electron-Binary manuell laden
if not exist "node_modules\electron\dist\electron.exe" (
  echo  Lade Electron-Laufzeit herunter ...
  node "node_modules\electron\install.js"
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo  Electron konnte nicht installiert werden. Ordner node_modules loeschen und erneut starten.
  pause
  exit /b 1
)

rem ---- Starten (Konsolenfenster schliesst sich danach)
start "" "node_modules\electron\dist\electron.exe" "%~dp0."
exit /b 0
