@echo off
rem Demo ohne Excel: Fenster mit beispiel.xlsx. Dieses Konsolenfenster offen lassen, Strg+C beendet.
cd /d "%~dp0"
if not exist "python\python.exe" (
  echo Der Stick ist noch nicht eingerichtet. Bitte zuerst EINRICHTEN.bat starten.
  pause
  exit /b 1
)
if exist "beispiel.xlsx" (
  python\python.exe app\main.py --demo beispiel.xlsx
) else (
  python\python.exe app\main.py --demo
)
pause
