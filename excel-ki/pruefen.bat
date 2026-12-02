@echo off
rem Einrichtung testen: liest das offene Excel-Blatt und fragt die KI - Ausgabe im Konsolenfenster
cd /d "%~dp0"
set PY=python
if exist "python\python.exe" set PY=python\python.exe
%PY% app\main.py --pruefen
pause
