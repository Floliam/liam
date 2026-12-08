<#
  Fahrzeugbau- und Werkstatt-Simulator – Einrichtung und Build unter Windows

  Ablauf:
    1. Visual Studio 2022 (C++-Spieleentwicklung) prüfen, bei Bedarf per winget installieren
    2. Unreal Engine 5.5 suchen; fehlt sie, Epic Games Launcher installieren und
       zur einmaligen Engine-Installation anleiten (dafür ist ein Epic-Konto nötig)
    3. Editor-Module kompilieren   -> Logs\1_kompilieren.log
    4. Spiel kochen und packen     -> Spiel\Windows\WerkstattSim.exe, Logs\2_packen.log
    5. Optional starten
    Mit -Release: Shipping-Version (ohne Entwicklerkonsole) plus Installer
                  Installer\WerkstattSimulator_Setup_<Version>.exe (Inno Setup, per winget)

  Schlägt ein Schritt fehl, nennt das Skript die Protokolldatei. Diese Datei an Claude schicken.
#>
param(
    [string]$EnginePfad = "",
    [switch]$NurEditor,      # nur kompilieren und den Editor öffnen, nicht packen
    [switch]$Starten,        # nach dem Packen das Spiel starten
    [switch]$Release         # Shipping-Build und Installer erzeugen
)

$ErrorActionPreference = "Continue"   # nativer stderr (Compiler) darf das Skript nicht abbrechen
$Wurzel   = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$Projekt  = Join-Path $Wurzel "unreal\WerkstattSim\WerkstattSim.uproject"
$LogOrdner = Join-Path $Wurzel "Logs"
$Ausgabe  = Join-Path $Wurzel $(if ($Release) { "Spiel_Release" } else { "Spiel" })
$Version  = "0.1.0"
$Konfig   = if ($Release) { "Shipping" } else { "Development" }
New-Item -ItemType Directory -Force -Path $LogOrdner | Out-Null

function Schritt($Text) { Write-Host ""; Write-Host "=== $Text ===" -ForegroundColor Cyan }
function Fehler($Text)  { Write-Host $Text -ForegroundColor Red; exit 1 }

if (-not (Test-Path $Projekt)) { Fehler "Projektdatei nicht gefunden: $Projekt" }
if ($Wurzel.Length -gt 60) {
    Write-Host "Hinweis: Der Projektpfad ist lang ($($Wurzel.Length) Zeichen). Unreal hat Probleme mit langen Pfaden;" -ForegroundColor Yellow
    Write-Host "         bei Fehlern das Repository z. B. nach C:\FzbSim verschieben." -ForegroundColor Yellow
}

function Hat-Winget { return [bool](Get-Command winget -ErrorAction SilentlyContinue) }

# ---------------------------------------------------------------- 1. Visual Studio
Schritt "1/4 Visual Studio 2022 mit C++ prüfen"
$VsWhere = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
function Finde-VS {
    if (-not (Test-Path $VsWhere)) { return $null }
    $p = & $VsWhere -latest -products * -version "[17.0,18.0)" `
        -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if ($p) { return $p.Trim() } else { return $null }
}
$Vs = Finde-VS
if (-not $Vs) {
    if (-not (Hat-Winget)) { Fehler "winget fehlt. Bitte 'App-Installer' aus dem Microsoft Store installieren und erneut starten." }
    Write-Host "Visual Studio 2022 Community wird installiert (ca. 15-30 GB, 20-60 Minuten) ..."
    $Komponenten = "--passive --wait --norestart " +
        "--add Microsoft.VisualStudio.Workload.NativeGame " +
        "--add Microsoft.VisualStudio.Workload.NativeDesktop " +
        "--add Microsoft.VisualStudio.Component.VC.Tools.x86.x64 " +
        "--add Microsoft.VisualStudio.Component.Windows11SDK.22621 " +
        "--includeRecommended"
    winget install --id Microsoft.VisualStudio.2022.Community -e --accept-package-agreements `
        --accept-source-agreements --override $Komponenten
    $Vs = Finde-VS
    if (-not $Vs) {
        Write-Host "Ist Visual Studio 2022 schon installiert, fehlt die C++-Komponente: Visual Studio Installer öffnen," -ForegroundColor Yellow
        Write-Host "'Ändern' und 'Spieleentwicklung mit C++' sowie 'Desktopentwicklung mit C++' anhaken." -ForegroundColor Yellow
        Fehler "Visual Studio mit C++ nicht gefunden."
    }
}
Write-Host "Visual Studio: $Vs" -ForegroundColor Green

# ---------------------------------------------------------------- 2. Unreal Engine 5.5
Schritt "2/4 Unreal Engine 5.5 suchen"
function Finde-UE {
    if ($EnginePfad -and (Test-Path (Join-Path $EnginePfad "Engine\Build\BatchFiles\Build.bat"))) { return $EnginePfad }
    $Dat = Join-Path $env:ProgramData "Epic\UnrealEngineLauncher\LauncherInstalled.dat"
    if (Test-Path $Dat) {
        $Liste = (Get-Content $Dat -Raw | ConvertFrom-Json).InstallationList
        foreach ($e in $Liste) {
            if ($e.AppName -eq "UE_5.5" -and (Test-Path (Join-Path $e.InstallLocation "Engine\Build\BatchFiles\Build.bat"))) {
                return $e.InstallLocation
            }
        }
    }
    foreach ($k in @("$env:ProgramFiles\Epic Games\UE_5.5", "C:\Epic Games\UE_5.5", "D:\Epic Games\UE_5.5", "D:\UE_5.5")) {
        if (Test-Path (Join-Path $k "Engine\Build\BatchFiles\Build.bat")) { return $k }
    }
    return $null
}
$UE = Finde-UE
while (-not $UE) {
    $Launcher = @("${env:ProgramFiles(x86)}\Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe",
                  "$env:ProgramFiles\Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe") |
                Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $Launcher) {
        if (-not (Hat-Winget)) { Fehler "winget fehlt. Epic Games Launcher bitte von https://store.epicgames.com/download installieren." }
        Write-Host "Epic Games Launcher wird installiert ..."
        winget install --id EpicGames.EpicGamesLauncher -e --accept-package-agreements --accept-source-agreements
        $Launcher = @("${env:ProgramFiles(x86)}\Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe",
                      "$env:ProgramFiles\Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe") |
                    Where-Object { Test-Path $_ } | Select-Object -First 1
    }
    if ($Launcher) { Start-Process $Launcher }
    Write-Host ""
    Write-Host "Unreal Engine 5.5 ist nicht installiert. Das ist der einzige Schritt, den du selbst machen musst:" -ForegroundColor Yellow
    Write-Host "  1. Im Epic Games Launcher anmelden (kostenloses Epic-Konto)."
    Write-Host "  2. Links 'Unreal Engine' -> oben 'Bibliothek' -> bei 'Engine-Versionen' auf '+'."
    Write-Host "  3. Version 5.5.x wählen -> 'Installieren' (ca. 40-60 GB)."
    Write-Host "  4. Wenn die Installation fertig ist, hier Enter drücken."
    Write-Host "  (Anderer Installationsort? Skript mit -EnginePfad ""D:\...\UE_5.5"" starten.)"
    Read-Host "Enter, sobald UE 5.5 installiert ist"
    $UE = Finde-UE
}
Write-Host "Unreal Engine: $UE" -ForegroundColor Green

# ---------------------------------------------------------------- 3. Kompilieren
Schritt "3/4 Kompilieren (beim ersten Mal 5-15 Minuten)"
$Build = Join-Path $UE "Engine\Build\BatchFiles\Build.bat"
$Log1 = Join-Path $LogOrdner "1_kompilieren.log"
& $Build WerkstattSimEditor Win64 Development "-Project=$Projekt" -WaitMutex 2>&1 |
    Tee-Object -FilePath $Log1
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "Kompilieren fehlgeschlagen. Fehlerzeilen:" -ForegroundColor Red
    Select-String -Path $Log1 -Pattern "error|Fehler" | Select-Object -First 30 | ForEach-Object { Write-Host $_.Line }
    Fehler "Bitte diese Datei an Claude schicken: $Log1"
}
Write-Host "Kompilieren erfolgreich." -ForegroundColor Green

if ($NurEditor) {
    $Editor = Join-Path $UE "Engine\Binaries\Win64\UnrealEditor.exe"
    Start-Process $Editor -ArgumentList "`"$Projekt`""
    Write-Host "Editor wird geöffnet. Dort oben auf 'Play' klicken."
    exit 0
}

# ---------------------------------------------------------------- 4. Packen
Schritt "4/4 Spiel kochen und packen (beim ersten Mal 10-40 Minuten)"
$Uat = Join-Path $UE "Engine\Build\BatchFiles\RunUAT.bat"
$Log2 = Join-Path $LogOrdner "2_packen.log"
$Extra = @()
if ($Release) { $Extra += "-prereqs"}
& $Uat BuildCookRun "-project=$Projekt" -noP4 -platform=Win64 "-clientconfig=$Konfig" `
    -build -cook -stage -pak -archive "-archivedirectory=$Ausgabe" -utf8output -unattended @Extra 2>&1 |
    Tee-Object -FilePath $Log2
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Select-String -Path $Log2 -Pattern "Error:|error " | Select-Object -First 30 | ForEach-Object { Write-Host $_.Line }
    Fehler "Packen fehlgeschlagen. Bitte diese Datei an Claude schicken: $Log2"
}

$Exe = Join-Path $Ausgabe "Windows\WerkstattSim.exe"
if (-not (Test-Path $Exe)) { Fehler "Packen meldet Erfolg, aber $Exe fehlt. Bitte $Log2 schicken." }

# Verknüpfung auf dem Desktop
try {
    $Shell = New-Object -ComObject WScript.Shell
    $Lnk = $Shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath("Desktop")) "Werkstatt-Simulator.lnk"))
    $Lnk.TargetPath = $Exe
    $Lnk.WorkingDirectory = Split-Path $Exe
    $Lnk.Save()
    Write-Host "Desktop-Verknüpfung 'Werkstatt-Simulator' angelegt."
} catch { Write-Host "Desktop-Verknüpfung konnte nicht angelegt werden (nicht schlimm)." -ForegroundColor Yellow }

Write-Host ""
Write-Host "Fertig: $Exe" -ForegroundColor Green

# ---------------------------------------------------------------- 5. Installer (nur -Release)
if ($Release) {
    Schritt "Installer erzeugen (Inno Setup)"
    function Finde-ISCC {
        @("${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 6\ISCC.exe",
          "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
    }
    $Iscc = Finde-ISCC
    if (-not $Iscc -and (Hat-Winget)) {
        winget install --id JRSoftware.InnoSetup -e --accept-package-agreements --accept-source-agreements
        $Iscc = Finde-ISCC
    }
    if (-not $Iscc) { Fehler "Inno Setup nicht gefunden. Bitte von https://jrsoftware.org/isdl.php installieren und erneut starten." }
    $InstallerOrdner = Join-Path $Wurzel "Installer"
    New-Item -ItemType Directory -Force -Path $InstallerOrdner | Out-Null
    $Icon = Join-Path $Wurzel "unreal\WerkstattSim\Build\Windows\Application.ico"
    $Log3 = Join-Path $LogOrdner "3_installer.log"
    & $Iscc "/DSrcDir=$(Split-Path $Exe)" "/DOutDir=$InstallerOrdner" "/DIconFile=$Icon" "/DAppVersion=$Version" `
        (Join-Path $PSScriptRoot "Installer.iss") 2>&1 | Tee-Object -FilePath $Log3
    if ($LASTEXITCODE -ne 0) { Fehler "Installer fehlgeschlagen. Bitte diese Datei an Claude schicken: $Log3" }
    $Setup = Join-Path $InstallerOrdner "WerkstattSimulator_Setup_$Version.exe"
    Write-Host ""
    Write-Host "Installer fertig: $Setup" -ForegroundColor Green
    Write-Host "Diese eine Datei kannst du weitergeben: Doppelklick installiert das Spiel mit Startmenü- und Desktop-Eintrag."
}

if ($Starten) { Start-Process $Exe }
