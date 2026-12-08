// FzbSimCore – engine-unabhaengiger Simulationskern des Fahrzeugbau-Simulators.
//
// Dieses Modul ist bewusst reines C++17 ohne Unreal-Header. Es wird
//   1. in Unreal Engine 5 als Modul "FzbSimCore" eingebunden und
//   2. ausserhalb der Engine mit CMake gebaut und getestet (siehe core/CMakeLists.txt).
//
// WICHTIG – Datenherkunft:
//   * Waermeeinbringung Q = k * U * I / v  mit k = 0,8 fuer MAG: Rechenweg nach EN 1011-1.
//   * Normalspannung U = 14 V + 0,05 V/A * I: bekannte Faustformel fuer MAG mit Mischgas.
//   * Alle uebrigen Kurven und Grenzwerte (Synergiekennlinie, Einbrand-, Poren-,
//     Kerben- und Spritzermodell, Grenzwerte der Bewertungsgruppen) sind
//     VEREINFACHTE SPIELWERTE. Sie sind an reale Zusammenhaenge angelehnt, aber
//     nicht gemessen und ersetzen keine Verfahrenspruefung oder Norm.
#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace fzb {

// ---------------------------------------------------------------------------
// Grundgroessen
// ---------------------------------------------------------------------------

/// Draht-Spezifikation (Massivdraht, z. B. G3Si1).
struct WireSpec {
    double diameterMm = 1.0;
    /// Abschmelzwirkungsgrad ohne Spritzerverluste (Spielwert).
    double depositEfficiency = 0.95;
};

/// Am Geraet eingestellte Parameter fuer MAG.
struct MagSettings {
    double wireFeedMPerMin = 4.0;   ///< Drahtvorschub
    double voltageV = 21.0;         ///< Lichtbogenspannung (bei Synergie: Kennlinie + Korrektur)
    double gasFlowLPerMin = 12.0;   ///< Schutzgasmenge
};

/// Bedingungen an der Fuege­stelle an einer Stelle s der Naht.
struct JointConditions {
    double thicknessMm = 5.0;   ///< massgebliche Blechdicke t
    double cleanliness = 1.0;   ///< 0 = Walzhaut/Rost/Oel, 1 = metallisch blank
    double gapMm = 0.0;         ///< Spalt zwischen Steg und Grundblech
    double draft = 0.0;         ///< Luftzug 0..1 (z. B. offenes Rolltor)
};

/// Ein Messpunkt der Brennerfuehrung, so wie ihn der Spieler erzeugt.
struct TorchSample {
    double sMm = 0.0;              ///< Position entlang der Naht
    double lateralOffsetMm = 0.0;  ///< Abweichung von der Nahtwurzel (+ = Richtung Steg)
    double ctwdMm = 12.0;          ///< Kontaktrohrabstand (freie Drahtlaenge + Lichtbogen)
    double workAngleDeg = 45.0;    ///< Anstellwinkel quer zur Naht (Kehlnaht ideal 45 Grad)
    double travelAngleDeg = 10.0;  ///< Neigung in Schweissrichtung (+ = stechend, - = schleppend)
    double dtS = 0.0;              ///< Zeitschritt dieses Samples mit brennendem Lichtbogen
};

// ---------------------------------------------------------------------------
// Kennlinien
// ---------------------------------------------------------------------------

/// Synergiekennlinie Strom ueber Drahtvorschub fuer 1,0 mm G3Si1 / M21.
/// SPIELWERT (Naeherung an typische Herstellertabellen-Groessenordnungen).
double synergicCurrentA(double wireFeedMPerMin);

/// Normalspannung (Faustformel MAG Mischgas): U = 14 + 0,05 * I.
double idealVoltageV(double currentA);

/// Waermeeinbringung in kJ/mm nach EN 1011-1: Q = k * U * I / v.
double heatInputKJPerMm(double k, double voltageV, double currentA, double travelSpeedMmPerS);

/// Stromabfall durch laengeren Kontaktrohrabstand (Widerstandserwaermung der freien Drahtlaenge).
double ctwdCurrentFactor(double ctwdMm);

/// Erforderliche Waermeeinbringung fuer sicheren Einbrand bei Blechdicke t (Spielwert).
double requiredHeatInputKJPerMm(double thicknessMm);

// ---------------------------------------------------------------------------
// Nahtaufzeichnung
// ---------------------------------------------------------------------------

/// Ergebnis eines Nahtsegments (Standard: 5 mm Laenge).
struct SegmentResult {
    int index = 0;
    double s0Mm = 0.0;
    double s1Mm = 0.0;
    bool welded = false;
    double arcTimeS = 0.0;
    double travelSpeedMmPerS = 0.0;
    double effectiveCurrentA = 0.0;
    double voltageV = 0.0;
    double voltageDeviationV = 0.0;   ///< U - Normalspannung(I_eff): + = Lichtbogen zu lang
    double heatInputKJPerMm = 0.0;
    double throatMm = 0.0;            ///< a-Mass
    double legAsymmetryMm = 0.0;      ///< Ungleichschenkligkeit
    double beadWidthMm = 0.0;
    double fusionRatio = 0.0;         ///< >= 1: Einbrand ausreichend
    double gasCoverage = 0.0;         ///< 0..1
    double poreIndex = 0.0;           ///< 0..1
    double undercutMm = 0.0;          ///< Tiefe Einbrandkerbe
    double spatterIndex = 0.0;        ///< 0..1
    double meanLateralOffsetMm = 0.0;
    double meanCtwdMm = 0.0;
    double meanWorkAngleDeg = 0.0;
    double meanTravelAngleDeg = 0.0;
    bool lackOfFusion = false;
    bool burnThrough = false;
};

/// Sammelt Brennersamples in feste Segmente und berechnet daraus die Naht.
class SeamRecorder {
public:
    SeamRecorder(double seamLengthMm, double segmentLengthMm = 5.0);

    void addSample(const TorchSample& sample);
    /// Verweilzeit am Nahtende (Endkrater fuellen). Wird beim Loslassen des Brenners gesetzt.
    void setEndDwellS(double dwellS) { endDwellS_ = dwellS; }

    /// Berechnet alle Segmente. jointAt(s) liefert die Bedingungen an der Stelle s.
    template <typename JointFn>
    std::vector<SegmentResult> evaluate(const MagSettings& settings, const WireSpec& wire,
                                        JointFn jointAt) const;

    double seamLengthMm() const { return seamLengthMm_; }
    double segmentLengthMm() const { return segmentLengthMm_; }
    int segmentCount() const { return static_cast<int>(acc_.size()); }
    double endDwellS() const { return endDwellS_; }
    double totalArcTimeS() const;

private:
    struct Acc {
        double t = 0.0;
        double offsetT = 0.0, ctwdT = 0.0, workT = 0.0, travelT = 0.0;
    };
    double seamLengthMm_;
    double segmentLengthMm_;
    double endDwellS_ = 0.0;
    std::vector<Acc> acc_;

    SegmentResult computeSegment(int i, const MagSettings& settings, const WireSpec& wire,
                                 const JointConditions& joint) const;
};

template <typename JointFn>
std::vector<SegmentResult> SeamRecorder::evaluate(const MagSettings& settings, const WireSpec& wire,
                                                  JointFn jointAt) const {
    std::vector<SegmentResult> out;
    out.reserve(acc_.size());
    for (int i = 0; i < static_cast<int>(acc_.size()); ++i) {
        const double sMid = (i + 0.5) * segmentLengthMm_;
        out.push_back(computeSegment(i, settings, wire, jointAt(sMid)));
    }
    return out;
}

}  // namespace fzb
