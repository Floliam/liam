# Einzeiler für einen frischen Windows-PC (PowerShell öffnen, Inhalt einfügen):
#   installiert Git, klont das Projekt nach C:\FzbSim und startet die Einrichtung.
$ErrorActionPreference = "Continue"   # nativer stderr (Compiler) darf das Skript nicht abbrechen
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    winget install --id Git.Git -e --accept-package-agreements --accept-source-agreements
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
}
if (-not (Test-Path "C:\FzbSim\.git")) {
    git clone -b claude/clever-hopper-8zxm7n https://github.com/floliam/liam.git C:\FzbSim
    if ($LASTEXITCODE -ne 0) { Write-Host "Klonen fehlgeschlagen (Anmeldung bei GitHub nötig?)." -ForegroundColor Red; exit 1 }
} else {
    git -C C:\FzbSim pull
}
powershell -NoProfile -ExecutionPolicy Bypass -File "C:\FzbSim\fahrzeugbau-sim\tools\windows\WerkstattSim.ps1" -Starten
