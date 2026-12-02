@echo off
rem Excel-KI starten. Oeffnet das Excel-KI-Fenster und wartet auf Excel.
cd /d "%~dp0"
if not exist "python\pythonw.exe" (
  echo Der Stick ist noch nicht eingerichtet. Bitte zuerst EINRICHTEN.bat starten.
  pause
  exit /b 1
)
start "" "python\pythonw.exe" app\main.py %*
