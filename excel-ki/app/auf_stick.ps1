# Excel-KI: kopiert diesen (entpackten) Ordner richtig auf den USB-Stick und startet die Einrichtung.
# - findet den Stick selbst (oder fragt nach dem Laufwerksbuchstaben)
# - raeumt einen falsch verschachtelten Ordner excel-ki\excel-ki auf
# - vorhandenes Python, llama.cpp und KI-Modell auf dem Stick bleiben erhalten

$ErrorActionPreference = 'Stop'
$Quelle = (Resolve-Path (Split-Path -Parent $PSScriptRoot)).Path.TrimEnd('\')

function Hochholen($Innen, $Ziel, $Teil, $Pruefdatei) {
    # Teil (z. B. 'python') aus dem inneren Ordner nach oben holen, wenn er oben fehlt
    $von = Join-Path $Innen $Teil
    $nach = Join-Path $Ziel $Teil
    if ((Test-Path (Join-Path $Innen $Pruefdatei)) -and -not (Test-Path (Join-Path $Ziel $Pruefdatei))) {
        if (Test-Path $nach) { Remove-Item $nach -Recurse -Force }
        Move-Item $von $nach
        Write-Host "  $Teil aus dem inneren Ordner uebernommen"
    }
}

try {
    Write-Host '== USB-Stick suchen ==' -ForegroundColor Cyan
    $Sticks = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=2' | ForEach-Object { $_.DeviceID })
    if ($Sticks.Count -eq 1) {
        $Lw = $Sticks[0]
        Write-Host "Gefunden: $Lw"
    } else {
        if ($Sticks.Count -eq 0) { Write-Host 'Kein USB-Stick automatisch erkannt.' }
        else { Write-Host ('Mehrere USB-Laufwerke: ' + ($Sticks -join ', ')) }
        $Lw = (Read-Host 'Laufwerksbuchstabe des Sticks eingeben (z. B. E)').Trim().TrimEnd(':').TrimEnd('\') + ':'
    }
    if (-not (Test-Path "$Lw\")) { throw "Laufwerk $Lw nicht gefunden." }
    $Ziel = "$Lw\excel-ki"
    if ($Quelle -ieq $Ziel) {
        throw 'Dieser Ordner liegt schon auf dem Stick. Bitte die ZIP auf dem PC entpacken (z. B. in Downloads) und die Datei von dort starten.'
    }

    # Schreibtest: schreibgeschuetzte Sticks (Schalter am Stick, Firmen-Richtlinie) sofort erkennen
    $Test = "$Lw\excel-ki-schreibtest.tmp"
    try { Set-Content -Path $Test -Value 'x'; Remove-Item $Test -Force }
    catch { throw "Auf den Stick $Lw darf nicht geschrieben werden (Zugriff verweigert). Schreibschutz-Schalter am Stick? Firmen-/Schul-PC, der USB-Sticks sperrt? Dann einen anderen PC verwenden." }

    # Laufende Excel-KI vom Stick beenden, sonst sind Dateien gesperrt (Zugriff verweigert)
    $Laufend = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path -like "$Ziel\*" })
    if ($Laufend.Count) {
        Write-Host ('Beende laufende Programme vom Stick: ' + (($Laufend | ForEach-Object { $_.ProcessName }) -join ', '))
        $Laufend | Stop-Process -Force
        Start-Sleep -Seconds 2
    }

    Write-Host ''
    Write-Host "== Kopieren nach $Ziel ==" -ForegroundColor Cyan
    New-Item -ItemType Directory -Force $Ziel | Out-Null

    $Innen = Join-Path $Ziel 'excel-ki'
    if (Test-Path $Innen) {
        Write-Host 'Raeume verschachtelten Ordner excel-ki\excel-ki auf ...'
        Hochholen $Innen $Ziel 'python' 'python\python.exe'
        Hochholen $Innen $Ziel 'modelle' 'modelle\modell.gguf'
        Hochholen $Innen $Ziel 'llama' 'llama\llama-server.exe'
        try { Remove-Item $Innen -Recurse -Force }
        catch { throw "Der alte Ordner $Innen ist gesperrt (Zugriff verweigert). Alle Explorer-Fenster und Excel-Dateien vom Stick schliessen und nochmal starten." }
    }

    # robocopy fuehrt Ordner sauber zusammen; vorhandenes python/llama/modelle bleibt
    robocopy $Quelle $Ziel /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Kopieren fehlgeschlagen (robocopy-Code $LASTEXITCODE). Ist der Stick voll oder schreibgeschuetzt?" }

    $Version = Get-Content (Join-Path $Ziel 'VERSION.txt') -ErrorAction SilentlyContinue
    Write-Host "OK - Version $Version liegt jetzt in $Ziel" -ForegroundColor Green
    Write-Host ''
    Write-Host 'Starte jetzt die Einrichtung (eigenes Fenster) ...'
    Start-Process -FilePath (Join-Path $Ziel 'EINRICHTEN.bat') -WorkingDirectory $Ziel
} catch {
    Write-Host ''
    Write-Host "FEHLER: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
