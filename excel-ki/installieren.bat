@echo off
rem Einmalig: benoetigte Pakete in das portable Python auf dem Stick installieren
cd /d "%~dp0"
if not exist "python\python.exe" (
  echo FEHLER: python\python.exe fehlt. Siehe README, Schritt 2.
  pause
  exit /b 1
)
python\python.exe -m pip install --upgrade pip
python\python.exe -m pip install -r requirements.txt
pause
