# Fahrzeugbau- und Werkstatt-Simulator (Unreal Engine 5)

Ein realistischer Fahrzeugbau-Simulator: vom ersten Prüfstück in einer kleinen
Halle bis zum eigenen Fahrzeugbauunternehmen. Dieses Verzeichnis enthält
**Phase 1**: einen spielbaren Abschnitt, in dem eine T-Stoß-Kehlnaht nach
Zeichnung hergestellt, geprüft und vom Meister abgenommen wird.

## Stand – ehrlich

| Teil | Zustand |
|---|---|
| Simulationskern `FzbSimCore` (Schweißmodell, Bewertung, Einschaltdauer, Kosten) | **gebaut und getestet** (g++ 13, `-Wall -Wextra -Werror`, 47 Prüfungen + Golden-Regression über 14 Szenarien) |
| UE5-Gameplay-Modul `WerkstattSim` (Werkstatt, Spielfigur, Werkzeuge, Schweißplatz, Ablauf, HUD, Speichern) | **geschrieben, aber noch nicht kompiliert** – in der Entwicklungsumgebung war keine Unreal Engine verfügbar |
| Grafik | Graybox aus Engine-Grundformen, Lumen + Virtual Shadow Maps aktiv. Keine eigenen 3D-Modelle, Materialien oder Sounds (Phase 7) |
| Gerätedaten | **fiktive Spielgeräte**, ausdrücklich keine Herstellerangaben (siehe `Content/Data/welders.json`, Feld `bRealProductVerified`) |

Beim ersten Öffnen in UE5 sind Compilerfehler möglich. Die Fehlermeldungen
aus dem Ausgabefenster genügen, um sie zu beheben.

## Automatisch einrichten und bauen (Windows)

`tools/windows/START_HIER.bat` per Doppelklick starten. Das Skript
1. installiert bei Bedarf Visual Studio 2022 mit C++ (per `winget`),
2. sucht Unreal Engine 5.5 und öffnet sonst den Epic Games Launcher. Die Engine-Installation
   (Bibliothek → Engine-Versionen → + → 5.5) ist der einzige Handgriff, weil sie dein Epic-Konto braucht.
3. kompiliert das Projekt (`Logs/1_kompilieren.log`),
4. packt das Spiel nach `Spiel/Windows/WerkstattSim.exe` (`Logs/2_packen.log`) und legt eine Desktop-Verknüpfung an.

**Spiel zum Weitergeben:** `tools/windows/RELEASE_BAUEN.bat` baut die Shipping-Version und mit
Inno Setup (wird per `winget` installiert) den Installer `Installer/WerkstattSimulator_Setup_0.1.0.exe`.
Er legt Startmenü- und Desktop-Eintrag an, installiert die Laufzeitkomponenten der Engine und
lässt sich über „Apps“ in Windows wieder deinstallieren.

Das Spiel startet wie ein normales Spiel: Startbild, Hauptmenü (Spiel starten/Weiterspielen,
Neues Spiel, Einstellungen, Beenden), randloses Vollbild. Beim ersten Start stellt ein
Leistungstest die Grafikstufe ein. In den Einstellungen lassen sich Qualität, Anzeigemodus,
Auflösung, VSync, Bildratenbegrenzung sowie Maus- und Brennerempfindlichkeit ändern.

Optionen: `-NurEditor` (kompilieren und Editor öffnen), `-Starten`, `-EnginePfad "D:\UE_5.5"`.
Auf einem PC ohne Git: Inhalt von `tools/windows/HOLEN_UND_BAUEN.ps1` in PowerShell einfügen.
Bei Fehlern die genannte Log-Datei zurückschicken.

## Projekt öffnen und spielen

Voraussetzungen: Windows-PC, Unreal Engine 5 (Code geschrieben für die 5.4–5.6-API),
Visual Studio 2022 mit „Spieleentwicklung mit C++“.

1. `unreal/WerkstattSim/WerkstattSim.uproject` mit der rechten Maustaste →
   *Switch Unreal Engine version…* → installierte Version wählen.
2. Doppelklick auf `WerkstattSim.uproject` → „Module fehlen, jetzt bauen?“ → **Ja**.
3. Im Editor **Play** drücken. Die Werkstatt wird zur Laufzeit aufgebaut;
   jede leere Karte funktioniert.
   Falls `/Engine/Maps/Entry` nicht gefunden wird: *File → New Level → Empty Level*,
   speichern und in *Project Settings → Maps & Modes* als Startkarte setzen.
   Die GameMode-Klasse `FzbGameMode` ist global eingetragen.

Automatisierte Tests im Editor: *Tools → Session Frontend → Automation → „Fzb“*.

### Der erste Auftrag (AU-0001)

Bergtal Kommunaltechnik GmbH möchte vor einer Serie ein Prüfstück sehen:
T-Stoß aus Flachstahl S235JR 200×80×5 und 200×60×5 mm, Kehlnaht **a3 × 200**,
MAG (135), Position PB, Bewertungsgruppe C.

1. Werkstatt durch das Rolltor betreten.
2. Auftrag und technische Zeichnung an der Tafel lesen (`Tab`).
3. Schutzausrüstung aus dem Spind: Schweißhelm, Handschuhe, Schutzbrille.
4. Werkzeug aus dem Werkzeugwagen.
5. Schweißgerät wählen (eines vorhanden, zwei kaufbar) und einstellen:
   Drahtvorschub, Spannung, Schutzgas.
6. Material aus dem Regal holen.
7. Schweißzone mit dem Winkelschleifer blank schleifen und die Kanten entgraten.
   Die Fläche wechselt dabei sichtbar von Walzhaut zu blankem Metall.
8. Steg auf dem Schweißtisch nach Anrisslinie ausrichten (Lage, Winkel, Spalt)
   und mit Messschieber, Winkel und Fühlerlehre prüfen.
9. Helm herunterklappen und an beiden Enden heften.
10. Die Kehlnaht mit freier Brennerführung schweißen: Geschwindigkeit, Abstand,
    Anstell- und Neigungswinkel sowie die Lage zur Nahtwurzel bestimmen das Ergebnis.
11. Spritzer mit der Drahtbürste entfernen und das a-Maß mit der Kehlnahtlehre
    an mindestens drei Stellen messen.
12. Beim Meister abgeben und den Prüfbericht lesen: Bewertungsgruppe,
    Feststellungen mit Ort und Abhilfe, Maßhaltigkeit nach Verzug,
    Nachkalkulation. Danach folgt die Buchung auf das Firmenkonto, der Spielstand
    wird gespeichert.

| Taste | Funktion |
|---|---|
| W A S D / Maus | gehen / umsehen |
| E | benutzen, Schweißplatz verlassen |
| 1–6 | Hand, Winkelschleifer, Brenner, Messschieber, Kehlnahtlehre, Drahtbürste |
| Linksklick | Werkzeug benutzen / Brennertaster |
| H | Schweißhelm herunter/hoch |
| V | Ego-/Verfolgerperspektive |
| Tab | Auftrag und Zeichnung |
| F1 | Ausbilder-Hilfe (Live-Anzeige der Brennerführung) |
| Esc / P / Start | Pausemenü (Weiter, Auftrag, Einstellungen, Hauptmenü, Speichern und beenden). Im Editor beendet Esc das Testspiel, dort `P` benutzen. |
| Am Schweißplatz | Mausrad Abstand, R/F Anstellwinkel, T/G Neigung, Bild auf/ab Empfindlichkeit, Enter Heften fertig |
| Controller | linker/rechter Stick, A benutzen, Y Helm, RT Werkzeug/Taster, RB Werkzeug wechseln, Steuerkreuz Winkel |

## Simulationskern bauen und testen (ohne Unreal)

```bash
cmake -S fahrzeugbau-sim/core -B fahrzeugbau-sim/core/build
```

```bash
cmake --build fahrzeugbau-sim/core/build
```

```bash
ctest --test-dir fahrzeugbau-sim/core/build --output-on-failure
```

## Aufbau

```
fahrzeugbau-sim/
├── docs/                         Game-Design-Dokument, Architektur, Systeme, Entwicklungsplan
├── core/                         CMake-Build und Tests des Simulationskerns
│   ├── tests/                    test_core.cpp, golden.cpp, compare_golden.cmake
│   └── testdata/                 scenarios.csv (14 Szenarien), weld_golden.json (Referenz)
└── unreal/WerkstattSim/
    ├── WerkstattSim.uproject
    ├── Config/                   Lumen, VSM, Nanite, Enhanced Input, GameMode
    ├── Content/Data/             welders, materials, companies, jobs (JSON, datengetrieben)
    └── Source/
        ├── FzbSimCore/           reines C++17, engine-unabhängig (auch von CMake gebaut)
        └── WerkstattSim/         Gameplay: Core, World, Player, Workpiece, Welding,
                                  Effects, Audio, Jobs, UI, Tests
```

Details: [`docs/ARCHITEKTUR.md`](docs/ARCHITEKTUR.md),
[`docs/SYSTEME.md`](docs/SYSTEME.md), [`docs/GDD.md`](docs/GDD.md),
[`docs/ENTWICKLUNGSPLAN.md`](docs/ENTWICKLUNGSPLAN.md).

## Datenherkunft

- Wärmeeinbringung Q = k·U·I/v mit k = 0,8 für MAG: Rechenweg nach EN 1011-1.
- Normalspannung U = 14 V + 0,05 V/A · I: verbreitete Faustformel für MAG mit Mischgas.
- Dichte Stahl 7850 kg/m³: üblicher Rechenwert.
- Einschaltdauer-Umrechnung ED(I) = ED(Imax)·(Imax/I)²: übliche Näherung.
- **Alle anderen Kurven, Grenzwerte, Preise und Geräte sind Spielwerte** und im Code
  und in den Daten als solche gekennzeichnet. Die Bewertungsgruppen B/C/D sind an
  ISO 5817 angelehnt; die Grenzwerte sind vereinfacht und nicht die Normwerte.
  Das Spiel ersetzt keine Ausbildung, Schweißerprüfung oder Verfahrensprüfung.
- Firmen und Personen sind erfunden.
