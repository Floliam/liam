@echo off
rem Kopiert diesen Ordner richtig auf den USB-Stick (vorhandenes Python/Modell bleibt erhalten)
rem und startet danach automatisch EINRICHTEN.bat auf dem Stick.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\auf_stick.ps1"
pause
