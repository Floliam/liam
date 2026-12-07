<#
.SYNOPSIS
    Zeigt installierte Programme nach Groesse an und deinstalliert die ausgewaehlten.

.EXAMPLE
    .\Grosse-Apps.ps1
    Zeigt Programme zwischen 10 und 50 GB.

.EXAMPLE
    .\Grosse-Apps.ps1 -MinGB 1 -MaxGB 1000
    Zeigt alle Programme ab 1 GB.
#>
param(
    [double]$MinGB = 10,
    [double]$MaxGB = 50
)

$schluessel = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*'
)
$zuAllgemein = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:SystemRoot, $env:USERPROFILE, $env:LOCALAPPDATA, $env:APPDATA) |
    Where-Object { $_ } | ForEach-Object { $_.TrimEnd('\') }

Write-Host "Lese installierte Programme und berechne Groessen (kann ein paar Minuten dauern) ..." -ForegroundColor Cyan

$eintraege = Get-ItemProperty -Path $schluessel -ErrorAction SilentlyContinue |
    Where-Object { $_.DisplayName -and $_.UninstallString -and $_.SystemComponent -ne 1 } |
    Sort-Object DisplayName -Unique

$i = 0
$apps = foreach ($e in $eintraege) {
    $i++
    Write-Progress -Activity "Berechne Groessen" -Status $e.DisplayName -PercentComplete ($i / $eintraege.Count * 100)

    $bytes = 0
    $ort = if ($e.InstallLocation) { $e.InstallLocation.Trim('"').TrimEnd('\') } else { '' }
    # Echte Ordnergroesse messen, aber nie ganze Sammelordner wie "C:\Program Files"
    if ($ort.Length -gt 3 -and $zuAllgemein -notcontains $ort -and (Test-Path -LiteralPath $ort -PathType Container)) {
        $bytes = (Get-ChildItem -LiteralPath $ort -Recurse -File -Force -ErrorAction SilentlyContinue |
            Measure-Object Length -Sum).Sum
    }
    if (-not $bytes -and $e.EstimatedSize) { $bytes = [long]$e.EstimatedSize * 1KB }

    [PSCustomObject]@{
        Name        = $e.DisplayName
        GroesseGB   = [math]::Round($bytes / 1GB, 2)
        Hersteller  = $e.Publisher
        Ordner      = $ort
        Deinstall   = $e.UninstallString
    }
}
Write-Progress -Activity "Berechne Groessen" -Completed

$treffer = $apps | Where-Object { $_.GroesseGB -ge $MinGB -and $_.GroesseGB -le $MaxGB } |
    Sort-Object GroesseGB -Descending

if (-not $treffer) {
    Write-Host "Keine Programme zwischen $MinGB und $MaxGB GB gefunden." -ForegroundColor Yellow
    Write-Host "Probier z.B.: .\Grosse-Apps.ps1 -MinGB 1 -MaxGB 1000" -ForegroundColor Yellow
    return
}

Write-Host ""
$treffer | Format-Table Name, GroesseGB, Hersteller -AutoSize

if (Get-Command Out-GridView -ErrorAction SilentlyContinue) {
    Write-Host "Im Fenster die Programme markieren (Strg+Klick fuer mehrere) und auf OK klicken." -ForegroundColor Cyan
    Write-Host "Fenster schliessen oder Abbrechen = nichts deinstallieren." -ForegroundColor Cyan
    $auswahl = $treffer | Select-Object Name, GroesseGB, Hersteller, Ordner, Deinstall |
        Out-GridView -Title "Programme zum Deinstallieren auswaehlen ($MinGB - $MaxGB GB)" -PassThru
} else {
    $nr = 0
    $treffer | ForEach-Object { $nr++; Write-Host ("[{0}] {1} ({2} GB)" -f $nr, $_.Name, $_.GroesseGB) }
    $eingabe = Read-Host "Nummern zum Deinstallieren (z.B. 1,3) oder Enter fuer keine"
    $auswahl = $eingabe -split '[,\s]+' | Where-Object { $_ -match '^\d+$' -and [int]$_ -ge 1 } |
        ForEach-Object { $treffer[[int]$_ - 1] } | Where-Object { $_ }
}

if (-not $auswahl) { Write-Host "Nichts ausgewaehlt. Fertig." -ForegroundColor Green; return }

foreach ($app in $auswahl) {
    $ok = Read-Host "`n'$($app.Name)' ($($app.GroesseGB) GB) wirklich deinstallieren? [j/n]"
    if ($ok.Trim().ToLower() -ne 'j') { Write-Host "  uebersprungen" -ForegroundColor DarkGray; continue }

    $befehl = $app.Deinstall
    # MSI-Programme: /I (installieren/aendern) durch /X (entfernen) ersetzen
    if ($befehl -match 'msiexec') { $befehl = $befehl -replace '/I\s*\{', '/X{' }

    Write-Host "  Starte Deinstallation - bitte das Fenster des Programms durchklicken ..." -ForegroundColor Cyan
    try {
        Start-Process -FilePath cmd.exe -ArgumentList "/c `"$befehl`"" -Wait
        Write-Host "  Fertig: $($app.Name)" -ForegroundColor Green
    } catch {
        Write-Host "  Fehler: $($_.Exception.Message)" -ForegroundColor Magenta
    }
}

Write-Host "`nAlles erledigt." -ForegroundColor Green
