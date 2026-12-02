@echo off
rem Excel-KI vom USB-Stick starten. Laeuft im Hintergrund und wartet auf Excel.
cd /d "%~dp0"
if exist "python\pythonw.exe" (
  start "" "python\pythonw.exe" app\main.py %*
) else (
  echo Kein portables Python unter %~dp0python gefunden - nutze installiertes Python.
  start "" pythonw app\main.py %*
)
