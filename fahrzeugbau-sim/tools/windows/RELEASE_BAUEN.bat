@echo off
rem Baut die Release-Version (Shipping) und einen Installer: Installer\WerkstattSimulator_Setup_x.y.z.exe
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0WerkstattSim.ps1" -Release %*
echo.
pause
