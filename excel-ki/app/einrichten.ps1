# Excel-KI: laedt alles Noetige auf den Stick (Python, Pakete, llama.cpp, KI-Modell).
# Wird von EINRICHTEN.bat gestartet. Kann jederzeit erneut gestartet werden:
# Vorhandenes wird uebersprungen, ein abgebrochener Modell-Download wird fortgesetzt.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # sonst ist Invoke-WebRequest extrem langsam
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Stick = Split-Path -Parent $PSScriptRoot  # ...\excel-ki
Set-Location $Stick
$Py = Join-Path $Stick 'python\python.exe'

function Schritt($t) { Write-Host ''; Write-Host "== $t ==" -ForegroundColor Cyan }

# Python aufrufen. Windows PowerShell 5.1 wertet Ausgaben auf stderr bei 'Stop' sonst
# als Abbruch - darum hier 'Continue' und danach den Rueckgabewert pruefen.
function PyRun {
    $alt = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    & $Py @args
    $ErrorActionPreference = $alt
}

try {
    Schritt '1/4  Stick pruefen'
    $Lw = (Get-Item $Stick).PSDrive.Name
    $Vol = Get-Volume -DriveLetter $Lw -ErrorAction SilentlyContinue
    if ($Vol) {
        Write-Host ("Laufwerk {0}:  Dateisystem {1},  frei {2:N1} GB" -f $Lw, $Vol.FileSystem, ($Vol.SizeRemaining / 1GB))
        if ($Vol.FileSystem -eq 'FAT32') {
            throw 'Der Stick ist mit FAT32 formatiert - das KI-Modell (4,7 GB) passt dort nicht hinein. Bitte den Stick als exFAT formatieren (Rechtsklick > Formatieren) und den Ordner neu kopieren.'
        }
        $Gross = Join-Path $Stick 'modelle\gross.gguf'
        if (-not (Test-Path $Gross) -and $Vol.SizeRemaining -lt 12GB) {
            Write-Host 'Hinweis: Fuer beide KI-Modelle werden ca. 12 GB frei benoetigt. Reicht der Platz nicht, wird nur das kleine Modell geladen.' -ForegroundColor Yellow
        }
    }

    Schritt '2/4  Python (portabel, nur auf dem Stick)'
    $PyOk = $false
    if (Test-Path $Py) {
        # Pruefen, ob Python vollstaendig ist (ohne SSL keine Downloads)
        PyRun -c "import ssl, json, urllib.request" 2>$null
        if ($LASTEXITCODE -eq 0) {
            $PyOk = $true
            Write-Host 'schon vorhanden'
        } else {
            Write-Host 'Python auf dem Stick ist unvollstaendig (SSL fehlt) - wird neu geladen ...' -ForegroundColor Yellow
        }
    }
    if (-not $PyOk) {
        # laufende Excel-KI vom Stick beenden, sonst ist der Ordner python gesperrt
        Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path -like "$Stick\*" } |
            Stop-Process -Force -ErrorAction SilentlyContinue
        $Index = Invoke-RestMethod 'https://api.nuget.org/v3-flatcontainer/python/index.json'
        $Ver = $Index.versions | Where-Object { $_ -match '^3\.13\.\d+$' } | Select-Object -Last 1
        Write-Host "lade Python $Ver (ca. 15 MB) ..."
        $Zip = Join-Path $env:TEMP "excel-ki-python-$Ver.zip"
        Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/python/$Ver/python.$Ver.nupkg" -OutFile $Zip
        $Tmp = Join-Path $Stick 'python-entpacken'
        if (Test-Path $Tmp) { Remove-Item $Tmp -Recurse -Force }
        $Ziel = Join-Path $Stick 'python'
        if (Test-Path $Ziel) { Remove-Item $Ziel -Recurse -Force }  # Rest eines Abbruchs
        Expand-Archive $Zip -DestinationPath $Tmp
        Move-Item (Join-Path $Tmp 'tools') $Ziel
        Remove-Item $Tmp -Recurse -Force
        Remove-Item $Zip -Force
        Write-Host 'OK'
    }

    Schritt '3/4  Zusatzpakete (Excel-Zugriff, Demo)'
    PyRun -m pip --version 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        PyRun -m ensurepip --default-pip
        if ($LASTEXITCODE -ne 0) { throw 'pip konnte nicht eingerichtet werden.' }
    }
    PyRun -m pip install --disable-pip-version-check --no-warn-script-location -r requirements.txt
    if ($LASTEXITCODE -ne 0) { throw 'Pakete konnten nicht installiert werden (Internet? Firmen-/Schulnetz?).' }
    if (-not (Test-Path (Join-Path $Stick 'beispiel.xlsx'))) {
        PyRun tests\beispiel_erzeugen.py   # Testmappe mit Aufgaben, falls sie fehlt
    }

    Schritt '4/4  KI: llama.cpp + Gemma 3 4B "schnell" + Gemma 3 12B "gruendlich" (ca. 11,5 GB - das dauert)'
    PyRun app\ki_herunterladen.py
    if ($LASTEXITCODE -ne 0) { throw 'Download der KI fehlgeschlagen. EINRICHTEN.bat einfach erneut starten - es wird fortgesetzt.' }

    Write-Host ''
    Write-Host 'FERTIG. Der Stick ist eingerichtet.' -ForegroundColor Green
    Write-Host 'Zum Testen jetzt demo.bat starten, danach immer start.bat.'
} catch {
    Write-Host ''
    Write-Host "FEHLER: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
