// Bewertung einer Arbeit: Schweissnaht, Zusammenbau, Vorbereitung, Arbeitssicherheit, Kosten.
//
// Die Bewertungsgruppen B / C / D sind an die Systematik der ISO 5817 ANGELEHNT.
// Die konkreten Grenzwerte hier sind VEREINFACHTE SPIELGRENZWERTE und nicht die
// Normwerte. Jede Feststellung traegt einen stabilen Code (fuer Lokalisierung,
// Statistik und Ausbildungsmodus) und einen deutschen Text.
#pragma once

#include <string>
#include <vector>

#include "Fzb/WeldModel.h"

namespace fzb {

enum class QualityLevel { B = 0, C = 1, D = 2, NotAcceptable = 3 };

const char* qualityLevelName(QualityLevel level);  ///< "B", "C", "D", "nicht zulässig"

struct WeldRequirement {
    double nominalThroatMm = 3.0;  ///< a-Mass laut Zeichnung
    double seamLengthMm = 200.0;
    double thicknessMm = 5.0;
    QualityLevel requiredLevel = QualityLevel::C;
};

struct Finding {
    std::string code;     ///< stabiler Bezeichner, z. B. "WELD_UNDERCUT"
    std::string title;    ///< deutscher Titel
    std::string detail;   ///< Messwert und Grenzwert
    std::string hint;     ///< Ursache und Abhilfe (Ausbildung)
    QualityLevel level = QualityLevel::B;  ///< beste Gruppe, die damit noch erreicht wird
    double s0Mm = -1.0, s1Mm = -1.0;       ///< Lage in der Naht, -1 = ganze Naht / nicht ortsbezogen
    bool cosmetic = false;                 ///< beeinflusst nur die Punktzahl, nicht die Gruppe
};

struct WeldAssessment {
    QualityLevel level = QualityLevel::B;
    std::vector<Finding> findings;
    double coverage = 0.0;       ///< Anteil geschweisster Segmente
    double minThroatMm = 0.0, maxThroatMm = 0.0, meanThroatMm = 0.0;
    double throatVariation = 0.0;  ///< Variationskoeffizient des a-Masses
    double maxUndercutMm = 0.0;
    double maxAsymmetryMm = 0.0;
    double meanHeatInputKJPerMm = 0.0;
    double meanSpatter = 0.0;
    int poreSegments = 0;
    int lackOfFusionSegments = 0;
    int burnThroughSegments = 0;
    double craterDepthMm = 0.0;
    double score = 0.0;  ///< 0..100
};

/// spatterRemoved: Spieler hat die Naht nachbearbeitet (Drahtbuerste / Spritzer entfernt).
WeldAssessment assessWeld(const std::vector<SegmentResult>& segments, const WeldRequirement& req,
                          double endDwellS, bool spatterRemoved);

// ---------------------------------------------------------------------------
// Zusammenbau (Positionieren, Heften, Verzug)
// ---------------------------------------------------------------------------

struct AssemblySetup {
    double webOffsetMm = 0.0;     ///< Abweichung Steg von der Anrisslinie
    double setAngleDeg = 90.0;    ///< Winkel Steg/Grundblech beim Heften (Vorspannen moeglich)
    double gapMm = 0.0;           ///< Spalt beim Heften
    int tackCount = 0;
    bool tackedBothEnds = false;
};

struct AssemblyTolerance {
    double offsetTolMm = 1.0;
    double angleNominalDeg = 90.0;
    double angleTolDeg = 2.0;
    double gapMaxMm = 1.0;
};

/// Winkelverzug durch Schrumpfung der Kehlnaht (Spielmodell). Positiv = Steg kippt zur Nahtseite.
double angularDistortionDeg(double meanHeatInputKJPerMm, double thicknessMm, const AssemblySetup& setup);

struct AssemblyAssessment {
    double finalAngleDeg = 90.0;
    double distortionDeg = 0.0;
    bool withinTolerance = true;
    std::vector<Finding> findings;
    double score = 0.0;
};

AssemblyAssessment assessAssembly(const AssemblySetup& setup, const AssemblyTolerance& tol,
                                  double meanHeatInputKJPerMm, double thicknessMm);

// ---------------------------------------------------------------------------
// Vorbereitung und Arbeitssicherheit
// ---------------------------------------------------------------------------

struct PreparationState {
    double meanCleanliness = 0.0;  ///< Mittel ueber die Schweisszone beider Teile
    double minCleanliness = 0.0;
    bool edgesDeburred = false;
};

struct SafetyLog {
    double arcTimeWithoutHelmetS = 0.0;
    double arcTimeWithoutGlovesS = 0.0;
    double grindingWithoutGlassesS = 0.0;  ///< Schleifen ohne Schutzbrille / Helm
};

double preparationScore(const PreparationState& p, std::vector<Finding>& findings);
double safetyScore(const SafetyLog& log, std::vector<Finding>& findings);

// ---------------------------------------------------------------------------
// Kosten (alle Preise sind Spielwerte, siehe data/)
// ---------------------------------------------------------------------------

struct CostRates {
    double steelPerKg = 1.60;
    double wirePerKg = 4.50;
    double gasPerL = 0.012;
    double energyPerKWh = 0.28;
    double grindingDisc = 3.20;
    double laborPerHour = 48.0;
};

struct CostInput {
    double plateMassKg = 0.0;
    double arcTimeS = 0.0;
    double wireFeedMPerMin = 0.0;
    double wireDiameterMm = 1.0;
    double gasFlowLPerMin = 0.0;
    double gasPreflowPostflowS = 0.0;
    double voltageV = 0.0;
    double currentA = 0.0;
    double deviceEfficiency = 0.85;
    double discWear = 0.0;  ///< verbrauchter Anteil einer Schleifscheibe
    double laborMinutes = 0.0;
};

struct CostResult {
    double material = 0.0, wire = 0.0, gas = 0.0, energy = 0.0, consumables = 0.0, labor = 0.0;
    double wireKg = 0.0, gasL = 0.0, energyKWh = 0.0;
    double total = 0.0;
};

CostResult computeCosts(const CostInput& in, const CostRates& rates);

// ---------------------------------------------------------------------------
// Gesamtergebnis eines Auftrags
// ---------------------------------------------------------------------------

enum class Verdict { Accepted, Rework, Rejected };
const char* verdictName(Verdict v);  ///< "Abgenommen", "Nacharbeit", "Abgelehnt"

struct JobReport {
    WeldAssessment weld;
    AssemblyAssessment assembly;
    double preparationScore = 0.0;
    double safetyScore = 0.0;
    double economyScore = 0.0;
    std::vector<Finding> otherFindings;  ///< Vorbereitung und Sicherheit
    CostResult costs;
    double budget = 0.0;
    double payment = 0.0;
    double profit = 0.0;
    double overallScore = 0.0;
    Verdict verdict = Verdict::Rejected;
    int reputationDelta = 0;
};

struct JobContext {
    WeldRequirement requirement;
    AssemblyTolerance tolerance;
    double budget = 0.0;
};

JobReport buildJobReport(const JobContext& ctx, const WeldAssessment& weld, const AssemblySetup& setup,
                         const PreparationState& prep, const SafetyLog& safety, const CostResult& costs);

}  // namespace fzb
