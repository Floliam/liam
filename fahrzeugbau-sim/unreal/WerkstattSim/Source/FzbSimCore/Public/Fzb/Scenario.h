// Reproduzierbare Testszenarien: erzeugen Brennerfuehrungen nach einer festen
// Vorschrift. Dieselbe Vorschrift ist im Browser-Prototyp implementiert
// (prototype/src/core/scenario.ts); ein Paritaetstest vergleicht die Ergebnisse.
#pragma once

#include <string>
#include <vector>

#include "Fzb/Evaluation.h"
#include "Fzb/WeldModel.h"

namespace fzb {

struct Scenario {
    std::string name;
    double wireFeed = 4.0, voltage = 20.85, gasFlow = 12.0;
    double speedMmS = 5.0, offsetMm = 0.0, ctwdMm = 12.0, workDeg = 45.0, travelDeg = 10.0;
    double cleanliness = 1.0, gapMm = 0.0, draft = 0.0, endDwellS = 0.5, wobble = 0.0;
    double skipFromMm = -1.0, skipToMm = -1.0;
};

/// Liest Szenarien aus CSV (erste Zeile = Kopfzeile, Spalten wie in Scenario).
std::vector<Scenario> parseScenarioCsv(const std::string& csv);

/// Erzeugt die Samples, wertet aus und liefert Segmente + Bewertung.
struct ScenarioResult {
    std::vector<SegmentResult> segments;
    WeldAssessment assessment;
};
ScenarioResult runScenario(const Scenario& sc, double seamLengthMm = 200.0, double thicknessMm = 5.0,
                           double nominalThroatMm = 3.0);

}  // namespace fzb
