// Tests des Simulationskerns ohne externes Framework.
#include <cmath>
#include <cstdio>
#include <fstream>
#include <map>
#include <set>
#include <sstream>
#include <string>

#include "Fzb/DutyCycle.h"
#include "Fzb/Evaluation.h"
#include "Fzb/Scenario.h"
#include "Fzb/WeldModel.h"

using namespace fzb;

static int g_fail = 0, g_pass = 0;
#define CHECK(cond)                                                              \
    do {                                                                         \
        if (cond) ++g_pass;                                                      \
        else {                                                                   \
            ++g_fail;                                                            \
            std::printf("FEHLER %s:%d  %s\n", __FILE__, __LINE__, #cond);         \
        }                                                                        \
    } while (0)
#define CHECK_NEAR(a, b, eps) CHECK(std::fabs((a) - (b)) <= (eps))

static bool hasCode(const WeldAssessment& w, const std::string& code) {
    for (const auto& f : w.findings)
        if (f.code == code) return true;
    return false;
}

int main() {
    // --- Kennlinien ------------------------------------------------------
    CHECK_NEAR(synergicCurrentA(4.0), 137.0, 1e-9);
    CHECK_NEAR(idealVoltageV(137.0), 20.85, 1e-9);
    // EN 1011-1: Q = 0,8 * 20 V * 150 A / 5 mm/s = 480 J/mm = 0,48 kJ/mm
    CHECK_NEAR(heatInputKJPerMm(0.8, 20.0, 150.0, 5.0), 0.48, 1e-12);
    CHECK_NEAR(requiredHeatInputKJPerMm(5.0), 0.45, 1e-12);
    CHECK(ctwdCurrentFactor(20.0) < 1.0);

    // --- Szenarien -------------------------------------------------------
    std::ifstream f(std::string(FZB_TESTDATA) + "/scenarios.csv");
    std::stringstream ss;
    ss << f.rdbuf();
    const auto scenarios = parseScenarioCsv(ss.str());
    CHECK(scenarios.size() == 14);
    std::map<std::string, ScenarioResult> R;
    for (const auto& sc : scenarios) R[sc.name] = runScenario(sc);

    const auto& ideal = R["ideal"].assessment;
    std::printf("ideal: Gruppe %s, a=%.2f..%.2f, Q=%.3f kJ/mm, Punkte %.1f\n", qualityLevelName(ideal.level),
                ideal.minThroatMm, ideal.maxThroatMm, ideal.meanHeatInputKJPerMm, ideal.score);
    CHECK(ideal.level == QualityLevel::B);
    CHECK_NEAR(ideal.coverage, 1.0, 1e-9);
    CHECK(ideal.meanThroatMm > 2.8 && ideal.meanThroatMm < 3.6);
    CHECK(ideal.score > 90.0);

    CHECK(hasCode(R["zu_schnell"].assessment, "WELD_THROAT_SMALL"));
    CHECK(R["zu_schnell"].assessment.level == QualityLevel::NotAcceptable);
    CHECK(hasCode(R["zu_langsam"].assessment, "WELD_THROAT_LARGE"));
    CHECK(hasCode(R["ohne_gas"].assessment, "WELD_PORE_NEST"));
    CHECK(R["ohne_gas"].assessment.level == QualityLevel::NotAcceptable);
    CHECK(R["zugluft_rolltor"].assessment.poreSegments > 0);
    CHECK(hasCode(R["spannung_hoch"].assessment, "WELD_UNDERCUT"));
    CHECK(R["spannung_hoch"].assessment.meanSpatter > R["ideal"].assessment.meanSpatter);
    CHECK(R["spannung_niedrig"].assessment.meanSpatter > 0.25);
    CHECK(hasCode(R["versatz"].assessment, "WELD_LACK_OF_FUSION"));
    CHECK(hasCode(R["walzhaut"].assessment, "WELD_PORES") || hasCode(R["walzhaut"].assessment, "WELD_PORE_NEST"));
    CHECK(hasCode(R["unruhig"].assessment, "WELD_IRREGULAR"));
    CHECK(hasCode(R["unterbrochen"].assessment, "WELD_INTERRUPTED"));
    CHECK(hasCode(R["endkrater"].assessment, "WELD_END_CRATER"));
    CHECK(R["endkrater"].assessment.level == QualityLevel::D);
    CHECK(R["langer_draht"].assessment.poreSegments > 0);
    CHECK(hasCode(R["grosser_spalt"].assessment, "WELD_BURN_THROUGH") ||
          hasCode(R["grosser_spalt"].assessment, "WELD_THROAT_SMALL"));

    // --- Zusammenbau / Verzug --------------------------------------------
    AssemblySetup good;
    good.setAngleDeg = 90.5;
    good.tackCount = 2;
    good.tackedBothEnds = true;
    AssemblyTolerance tol;
    auto a1 = assessAssembly(good, tol, 0.5, 5.0);
    CHECK(a1.withinTolerance);
    AssemblySetup loose = good;
    loose.tackCount = 0;
    loose.tackedBothEnds = false;
    auto a2 = assessAssembly(loose, tol, 0.5, 5.0);
    CHECK(a2.distortionDeg > a1.distortionDeg * 2.5);
    CHECK(!a2.withinTolerance);
    AssemblySetup off = good;
    off.webOffsetMm = 2.0;
    CHECK(!assessAssembly(off, tol, 0.5, 5.0).withinTolerance);

    // --- Sicherheit / Vorbereitung ---------------------------------------
    std::vector<Finding> fs;
    SafetyLog log;
    CHECK_NEAR(safetyScore(log, fs), 100.0, 1e-9);
    log.arcTimeWithoutHelmetS = 1.0;
    CHECK(safetyScore(log, fs) <= 40.0);
    PreparationState prep{0.5, 0.2, false};
    CHECK(preparationScore(prep, fs) < 50.0);

    // --- Kosten ------------------------------------------------------------
    CostInput ci;
    ci.arcTimeS = 40.0;
    ci.wireFeedMPerMin = 4.0;
    ci.gasFlowLPerMin = 12.0;
    ci.voltageV = 20.85;
    ci.currentA = 137.0;
    ci.plateMassKg = 1.1;
    CostRates rates;
    auto c = computeCosts(ci, rates);
    // 40 s * 66,7 mm/s * 0,785 mm^2 * 7,85e-6 kg/mm^3 = 0,0164 kg Draht
    CHECK_NEAR(c.wireKg, 0.01644, 2e-4);
    CHECK_NEAR(c.gasL, 8.0, 1e-9);
    CHECK(c.total > 0.0);

    // --- Gesamtbericht -----------------------------------------------------
    JobContext ctx;
    ctx.budget = 85.0;
    PreparationState goodPrep{0.97, 0.9, true};
    auto rep = buildJobReport(ctx, ideal, good, goodPrep, SafetyLog{}, c);
    CHECK(rep.verdict == Verdict::Accepted);
    CHECK(rep.payment == 85.0);
    CHECK(rep.overallScore > 80.0);
    auto bad = buildJobReport(ctx, R["ohne_gas"].assessment, good, goodPrep, SafetyLog{}, c);
    CHECK(bad.verdict == Verdict::Rejected);
    CHECK(bad.payment == 0.0);
    auto rework = buildJobReport(ctx, R["endkrater"].assessment, good, goodPrep, SafetyLog{}, c);
    CHECK(rework.verdict == Verdict::Rework);

    // --- Einschaltdauer --------------------------------------------------
    DutyCycleTracker dc(200.0, 35.0);
    CHECK_NEAR(dc.allowedDuty(200.0), 0.35, 1e-12);
    CHECK_NEAR(dc.allowedDuty(100.0), 1.0, 1e-12);
    for (int i = 0; i < 6000 && !dc.overheated(); ++i) dc.advance(0.1, true, 200.0);
    CHECK(dc.overheated());  // nach 210 s Dauerlichtbogen bei Imax
    DutyCycleTracker dc2(200.0, 35.0);
    for (int i = 0; i < 6000; ++i) dc2.advance(0.1, true, 100.0);
    CHECK(!dc2.overheated());  // 100 % ED bei halbem Strom

    std::printf("%d Prüfungen bestanden, %d fehlgeschlagen\n", g_pass, g_fail);
    return g_fail == 0 ? 0 : 1;
}
