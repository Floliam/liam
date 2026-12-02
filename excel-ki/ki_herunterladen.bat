@echo off
rem Einmalig an einem PC MIT Internet: laedt llama.cpp und das KI-Modell auf den Stick
cd /d "%~dp0"
if not exist "python\python.exe" (
  echo FEHLER: python\python.exe fehlt. Siehe README, Schritt 2.
  pause
  exit /b 1
)
python\python.exe app\ki_herunterladen.py
pause
