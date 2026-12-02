@echo off
rem Einrichtung testen: liest das offene Excel-Blatt und fragt die KI - Ausgabe in diesem Fenster
cd /d "%~dp0"
if not exist "python\python.exe" (
  echo Der Stick ist noch nicht eingerichtet. Bitte zuerst EINRICHTEN.bat starten.
  pause
  exit /b 1
)
python\python.exe app\main.py --pruefen
pause
