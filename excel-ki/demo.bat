@echo off
rem Demo ohne Excel: zeigt das eingebaute Beispielblatt bzw. beispiel.xlsx
cd /d "%~dp0"
set PY=python
if exist "python\python.exe" set PY=python\python.exe
%PY% app\main.py --demo beispiel.xlsx
