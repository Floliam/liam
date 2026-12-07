<#
.SYNOPSIS
    Findet doppelte Dateien (gleicher Inhalt) und verschiebt Duplikate auf Wunsch in den Papierkorb.

.EXAMPLE
    .\Duplikate-finden.ps1
    Durchsucht deinen Benutzerordner und zeigt nur an (loescht nichts).

.EXAMPLE
    .\Duplikate-finden.ps1 -Pfad "D:\Fotos" -MinGroesseMB 5 -Loeschen
    Durchsucht D:\Fotos nach Dateien ab 5 MB und fragt pro Gruppe, ob Duplikate geloescht werden sollen.
#>
param(
    [string[]]$Pfad = @($env:USERPROFILE),
    [double]$MinGroesseMB = 1,
    [switch]$Loeschen,
    [switch]$MitAppData
)

Add-Type -AssemblyName Microsoft.VisualBasic

function Format-Groesse([long]$Bytes) {
    if ($Bytes -ge 1GB) { return "{0:N2} GB" -f ($Bytes / 1GB) }
    if ($Bytes -ge 1MB) { return "{0:N1} MB" -f ($Bytes / 1MB) }
    return "{0:N0} KB" -f ($Bytes / 1KB)
}

$minBytes = [long]($MinGroesseMB * 1MB)
$ausschluss = @('\Windows\', '\Program Files', '\ProgramData\', '\$Recycle.Bin\', '\System Volume Information\')
if (-not $MitAppData) { $ausschluss += '\AppData\' }

Write-Host "Suche Dateien in: $($Pfad -join ', ') (ab $MinGroesseMB MB) ..." -ForegroundColor Cyan
$dateien = Get-ChildItem -Path $Pfad -File -Recurse -Force -ErrorAction SilentlyContinue |
    Where-Object {
        $voll = $_.FullName
        $_.Length -ge $minBytes -and -not ($ausschluss | Where-Object { $voll -like "*$_*" })
    }
Write-Host "$($dateien.Count) Dateien gefunden. Vergleiche ..." -ForegroundColor Cyan

# Erst nach Groesse gruppieren, nur gleich grosse Dateien werden gehasht (viel schneller)
$kandidaten = $dateien | Group-Object Length | Where-Object Count -gt 1 | ForEach-Object Group
$i = 0
$gehasht = foreach ($d in $kandidaten) {
    $i++
    Write-Progress -Activity "Pruefe Inhalte" -Status $d.Name -PercentComplete ($i / [math]::Max($kandidaten.Count, 1) * 100)
    $hash = (Get-FileHash -LiteralPath $d.FullName -Algorithm SHA256 -ErrorAction SilentlyContinue).Hash
    if ($hash) { [PSCustomObject]@{ Hash = $hash; Datei = $d } }
}
Write-Progress -Activity "Pruefe Inhalte" -Completed

$gruppen = $gehasht | Group-Object Hash | Where-Object Count -gt 1 |
    Sort-Object { $_.Group[0].Datei.Length * ($_.Count - 1) } -Descending

if (-not $gruppen) { Write-Host "Keine Duplikate gefunden." -ForegroundColor Green; return }

$verschwendet = ($gruppen | ForEach-Object { $_.Group[0].Datei.Length * ($_.Count - 1) } | Measure-Object -Sum).Sum
$bericht = Join-Path $env:USERPROFILE "Desktop\Duplikate-Bericht.csv"
$nr = 0
$gruppen | ForEach-Object {
    $nr++
    $_.Group | ForEach-Object {
        [PSCustomObject]@{ Gruppe = $nr; Groesse = Format-Groesse $_.Datei.Length; Geaendert = $_.Datei.LastWriteTime; Pfad = $_.Datei.FullName }
    }
} | Export-Csv -Path $bericht -NoTypeInformation -Encoding UTF8 -Delimiter ';'

Write-Host ""
Write-Host "$($gruppen.Count) Gruppen mit Duplikaten - verschwendeter Platz: $(Format-Groesse $verschwendet)" -ForegroundColor Yellow
Write-Host "Bericht gespeichert: $bericht" -ForegroundColor Yellow

$alle = $false
$freigegeben = 0
$nr = 0
foreach ($g in $gruppen) {
    $nr++
    # Die aelteste Datei wird behalten (meist das Original)
    $sortiert = $g.Group.Datei | Sort-Object LastWriteTime
    $behalten = $sortiert[0]
    $duplikate = $sortiert | Select-Object -Skip 1

    Write-Host ""
    Write-Host "[$nr/$($gruppen.Count)] $(Format-Groesse $behalten.Length) x $($g.Count)" -ForegroundColor Cyan
    Write-Host "  BEHALTEN: $($behalten.FullName)" -ForegroundColor Green
    $duplikate | ForEach-Object { Write-Host "  Duplikat: $($_.FullName)" -ForegroundColor Red }

    if (-not $Loeschen) { continue }

    if (-not $alle) {
        $antwort = (Read-Host "  Duplikate loeschen? [j]a / [n]ein / [a]lle restlichen / [q] beenden").Trim().ToLower()
        if ($antwort -eq 'q') { break }
        if ($antwort -eq 'a') { $alle = $true }
        elseif ($antwort -ne 'j') { continue }
    }

    foreach ($d in $duplikate) {
        try {
            [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($d.FullName, 'OnlyErrorDialogs', 'SendToRecycleBin')
            $freigegeben += $d.Length
            Write-Host "  -> in Papierkorb: $($d.Name)" -ForegroundColor DarkGray
        } catch {
            Write-Host "  Fehler bei $($d.FullName): $($_.Exception.Message)" -ForegroundColor Magenta
        }
    }
}

Write-Host ""
if ($Loeschen) {
    Write-Host "Fertig. $(Format-Groesse $freigegeben) in den Papierkorb verschoben." -ForegroundColor Green
    Write-Host "Papierkorb leeren, um den Platz wirklich freizugeben." -ForegroundColor Green
} else {
    Write-Host "Nur Anzeige-Modus. Zum Loeschen mit -Loeschen starten." -ForegroundColor Green
}
