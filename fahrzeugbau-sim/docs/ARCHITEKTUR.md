# Projektarchitektur

## Schichten

```
┌───────────────────────────────────────────────────────────────────────┐
│ Präsentation   UI/FzbHUD · Audio/FzbNoiseSynth · Effects/FzbSparks     │  austauschbar (UMG, MetaSounds, Niagara)
├───────────────────────────────────────────────────────────────────────┤
│ Gameplay       Player/FzbCharacter · Welding/FzbWeldFixture ·          │  UE-Actors/Komponenten
│                Workpiece/FzbPlate · World/FzbStation · Jobs/Director   │
├───────────────────────────────────────────────────────────────────────┤
│ Dienste        Core/FzbDataSubsystem (JSON) · FzbCompanySubsystem      │  GameInstance-Subsysteme
│                (Spielstand) · FzbGameMode (Aufbau)                     │
├───────────────────────────────────────────────────────────────────────┤
│ Simulation     FzbSimCore: WeldModel · Evaluation · DutyCycle ·        │  reines C++17, ohne Engine,
│                Scenario                                                │  mit CMake getestet
└───────────────────────────────────────────────────────────────────────┘
```

**Regel:** Fachliche Rechnungen (Schweißgüte, Bewertung, Kosten, später Statik,
Hydraulikdrücke, elektrische Lasten, Fahrzeugmassen) gehören in den
engine-unabhängigen Kern. Gameplay-Klassen sammeln die Eingaben des Spielers und
stellen die Ergebnisse dar. So bleibt die Logik testbar, ohne dass die Engine
gestartet werden muss, und ein Modellfehler fällt im CI auf statt erst beim Spielen.

## Module

| Modul | Typ | Abhängigkeiten | Inhalt |
|---|---|---|---|
| `FzbSimCore` | Runtime, PreDefault | Core | Simulationskern. Dieselben Dateien baut `core/CMakeLists.txt` mit `-Werror`. `FzbSimCoreModule.cpp` ist der einzige UE-spezifische Teil. |
| `WerkstattSim` | Runtime (Primärmodul) | Engine, EnhancedInput, Json, AudioMixer, FzbSimCore | Spiel |

Geplante weitere Module, sobald die Systeme wachsen:

- `FzbVehicles` (Chaos Vehicles, Baugruppen)
- `FzbEconomy` (Firma, Mitarbeiter, Finanzen)
- `FzbWorld` (World Partition, Karte, Verkehr)
- `FzbUI` (CommonUI)
- `FzbEditor` (Editor-Werkzeuge: Auftrags- und Zeichnungseditor)

## Laufzeitablauf (Phase 1)

1. `AFzbGameMode::InitGame` erzeugt vor dem Einloggen des Spielers:
   - `AFzbWorkshopBuilder::Build()`: Gelände, Halle, Licht (Sonne, Himmel, Skylight in Echtzeit, Hallenleuchten), Einrichtung, Stationen, `AFzbWeldFixture`
   - `AFzbJobDirector::Setup()`: lädt Auftrag AU-0001, Kunde und Geräte aus dem `UFzbDataSubsystem`, konfiguriert den Schweißplatz
   - einen `APlayerStart` vor dem Tor
2. `AFzbCharacter` legt seine Enhanced-Input-Aktionen im Code an (Tastatur, Maus, Controller).
3. Der Charakter tickt je nach Modus:
   - `Walk`: bewegen, fokussieren, Werkzeug benutzen
   - `Panel`: Eingaben gehen an den Director
   - `Position`/`Torch`: Eingaben gehen an `AFzbWeldFixture`; die Kamera wechselt per `SetViewTargetWithBlend` auf die Schweißansicht
4. `AFzbWeldFixture::TorchInput` erzeugt pro Frame ein `fzb::TorchSample` → `fzb::SeamRecorder`.
5. Bei der Abgabe ruft `AFzbJobDirector::BuildReport` im Kern auf:
   `assessWeld`, `assessAssembly`, `preparationScore`, `safetyScore`, `computeCosts`, `buildJobReport`.
   Anschließend bucht `UFzbCompanySubsystem` und speichert (`USaveGame`, Slot „Firma“).

## Datengetriebene Inhalte

`Content/Data/*.json` wird beim Start von `UFzbDataSubsystem` mit `FJsonObjectConverter`
in USTRUCTs gelesen (`Core/FzbTypes.h`). Die Strukturen leiten von `FTableRowBase` ab
und lassen sich im Editor ohne Codeänderung als DataTable importieren.

| Datei | Inhalt | Wichtige Felder |
|---|---|---|
| `welders.json` | Schweißgeräte | Stromrange, ED, Synergie/Stufen, Preis, `bRealProductVerified`, `source` |
| `materials.json` | Werkstoffe, Draht, Gas | Dichte, Preise (Spielwerte) |
| `companies.json` | Kunden/Lieferanten | Name, Logo-Kürzel, Adresse, Ansprechperson, Telefon, Branche, Auftragsarten |
| `jobs.json` | Aufträge | Maße, Naht, Bewertungsgruppe, Toleranzen, Budget, Richtzeit, Umfang |

Die Dateien werden unverändert mitgeliefert (`DirectoriesToAlwaysStageAsNonUFS`).

## Speichern

`UFzbSaveGame` speichert mit `SaveVersion`, damit spätere Migrationen möglich sind.
Inhalt: Kontostand, Ruf, erledigte Aufträge, eigene Geräte, Bestwert und letzter Bericht.
Gespeichert wird nach jeder Abnahme und jedem Kauf. Geplant: mehrere Slots,
Speichern des Werkstattzustands (Werkstücke in Arbeit) über eine
`IFzbSaveable`-Schnittstelle je Actor.

## Grafik und Skalierung

- `DefaultEngine.ini`: Lumen-GI und -Reflexionen, Virtual Shadow Maps, Nanite aktiviert, DX12.
- `DefaultScalability.ini`: Auf der niedrigsten GI-Stufe wird Lumen abgeschaltet
  (Distanzfeld-AO, Bildschirmraum-Reflexionen), damit schwächere PCs laufen.
  Die Engine-Stufen Niedrig bis Kino bleiben wählbar.
- Phase 1 nutzt Engine-Grundformen (Graybox). Funken laufen als CPU-Partikel mit
  Instanced Static Mesh. Ab Phase 7 kommen Nanite-Modelle, PBR-Materialien
  (Metall, Lack, Gummi, Glas) und Niagara.

## Tests

| Ebene | Werkzeug | Inhalt |
|---|---|---|
| Kern | CTest (`core/`) | 47 Einzelprüfungen: Kennlinien, 14 Szenarien, Verzug, Sicherheit, Kosten, Bericht, Einschaltdauer |
| Kern-Regression | CTest `golden` | Bewertung aller Szenarien gegen `weld_golden.json` (Bitgleichheit der Ausgabe) |
| Engine | UE Automation `Fzb.*` | Kern innerhalb der Engine, JSON-Daten laden, Spielgeräte nicht als echte Produkte markiert |
| Geplant | Functional Tests / Gauntlet | Automatischer Durchlauf des Auftrags mit Skript-Eingaben, Performance-Budget je Qualitätsstufe |

## Erweiterungspunkte

- Neues Schweißverfahren (WIG, Elektrode, Punktschweißen): neue Kennlinie und
  Prozessparameter in `WeldModel`, `Process` in den Gerätedaten, eigene
  Brennerführung (WIG: Zusatzdraht mit der zweiten Hand).
- Neue Nahtform (Stumpfnaht, Bördelnaht): `WeldRequirement` um Nahtart erweitern;
  Querschnittsmodell je Nahtart in `computeSegment`.
- Neue Werkstückbearbeitung: Werkstück-Klasse mit eigenem Zustandsmodell
  (z. B. Bohrungen als Liste mit Lage und Durchmesser) plus Bewertungsfunktion im Kern.
- Neue Aufträge: JSON-Einträge. Ab Phase 3 kommt ein Auftragsgenerator aus Vorlagen.
