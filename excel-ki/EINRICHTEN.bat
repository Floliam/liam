@echo off
rem Einmalig an einem PC MIT Internet: laedt Python, Pakete, llama.cpp und das KI-Modell auf den Stick.
rem Kann erneut gestartet werden - Vorhandenes wird uebersprungen, Downloads werden fortgesetzt.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\einrichten.ps1"
pause
