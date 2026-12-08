@echo off
rem Fahrzeugbau-Simulator: installiert fehlende Werkzeuge, kompiliert und packt das Spiel.
rem Doppelklick genuegt. Optionen: -NurEditor  -Starten  -EnginePfad "D:\UE_5.5"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0WerkstattSim.ps1" %*
echo.
pause
