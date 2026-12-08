#include "Fzb/Evaluation.h"

#include <algorithm>
#include <cmath>
#include <cstdio>

namespace fzb {

namespace {
constexpr double kPi = 3.14159265358979323846;
constexpr double kSteelDensityKgPerMm3 = 7.85e-6;

inline double clamp(double v, double lo, double hi) { return std::max(lo, std::min(hi, v)); }

/// Zahl mit deutschem Dezimalkomma.
std::string num(double v, int decimals = 1) {
    char buf[64];
    std::snprintf(buf, sizeof(buf), "%.*f", decimals, v);
    std::string s(buf);
    for (char& c : s)
        if (c == '.') c = ',';
    return s;
}

QualityLevel levelFor(double value, double limB, double limC, double limD) {
    if (value <= limB + 1e-9) return QualityLevel::B;
    if (value <= limC + 1e-9) return QualityLevel::C;
    if (value <= limD + 1e-9) return QualityLevel::D;
    return QualityLevel::NotAcceptable;
}

QualityLevel worse(QualityLevel a, QualityLevel b) {
    return static_cast<int>(a) > static_cast<int>(b) ? a : b;
}

std::string limits(double b, double c, double d, const char* unit) {
    return "Grenzwerte B/C/D: " + num(b, 2) + " / " + num(c, 2) + " / " + num(d, 2) + " " + unit;
}

double levelPenalty(QualityLevel l) {
    switch (l) {
        case QualityLevel::B: return 0.0;
        case QualityLevel::C: return 6.0;
        case QualityLevel::D: return 15.0;
        default: return 35.0;
    }
}
}  // namespace

const char* qualityLevelName(QualityLevel level) {
    switch (level) {
        case QualityLevel::B: return "B";
        case QualityLevel::C: return "C";
        case QualityLevel::D: return "D";
        default: return "nicht zulässig";
    }
}

const char* verdictName(Verdict v) {
    switch (v) {
        case Verdict::Accepted: return "Abgenommen";
        case Verdict::Rework: return "Nacharbeit";
        default: return "Abgelehnt";
    }
}

WeldAssessment assessWeld(const std::vector<SegmentResult>& segs, const WeldRequirement& req,
                          double endDwellS, bool spatterRemoved) {
    WeldAssessment w;
    const double a = req.nominalThroatMm;
    const double t = req.thicknessMm;
    if (segs.empty()) {
        w.level = QualityLevel::NotAcceptable;
        return w;
    }

    // --- Durchgehende Naht ------------------------------------------------
    int welded = 0;
    int firstGap = -1, lastGap = -1;
    for (const auto& s : segs) {
        if (s.welded) ++welded;
        else {
            if (firstGap < 0) firstGap = s.index;
            lastGap = s.index;
        }
    }
    w.coverage = static_cast<double>(welded) / static_cast<double>(segs.size());
    if (welded == 0) {
        w.level = QualityLevel::NotAcceptable;
        Finding f{"WELD_MISSING", "Keine Naht vorhanden", "Es wurde nicht geschweißt.", "", QualityLevel::NotAcceptable};
        w.findings.push_back(f);
        return w;
    }
    if (firstGap >= 0) {
        Finding f;
        f.code = "WELD_INTERRUPTED";
        f.title = "Naht nicht durchgehend";
        f.detail = num((1.0 - w.coverage) * req.seamLengthMm, 0) + " mm ohne Naht (Zeichnung fordert " +
                   num(req.seamLengthMm, 0) + " mm durchgehend).";
        f.hint = "Brenner ohne Unterbrechung führen; bei Absetzen den Neuansatz im Krater beginnen.";
        f.level = QualityLevel::NotAcceptable;
        f.s0Mm = segs[static_cast<size_t>(firstGap)].s0Mm;
        f.s1Mm = segs[static_cast<size_t>(lastGap)].s1Mm;
        w.findings.push_back(f);
    }

    // --- Kennwerte über geschweißte Segmente ------------------------------
    double sumA = 0, sumA2 = 0, sumQ = 0, sumSp = 0;
    w.minThroatMm = 1e9;
    w.maxThroatMm = 0;
    const SegmentResult *minA = nullptr, *maxA = nullptr, *maxU = nullptr, *maxAs = nullptr;
    int firstPore = -1, lastPore = -1, nest = 0;
    int firstLof = -1, lastLof = -1, firstBt = -1;
    for (const auto& s : segs) {
        if (!s.welded) continue;
        sumA += s.throatMm;
        sumA2 += s.throatMm * s.throatMm;
        sumQ += s.heatInputKJPerMm;
        sumSp += s.spatterIndex;
        if (!minA || s.throatMm < minA->throatMm) minA = &s;
        if (!maxA || s.throatMm > maxA->throatMm) maxA = &s;
        if (!maxU || s.undercutMm > maxU->undercutMm) maxU = &s;
        if (!maxAs || s.legAsymmetryMm > maxAs->legAsymmetryMm) maxAs = &s;
        if (s.poreIndex >= 0.35) {
            ++w.poreSegments;
            if (firstPore < 0) firstPore = s.index;
            lastPore = s.index;
            if (s.poreIndex >= 0.7) ++nest;
        }
        if (s.lackOfFusion) {
            ++w.lackOfFusionSegments;
            if (firstLof < 0) firstLof = s.index;
            lastLof = s.index;
        }
        if (s.burnThrough) {
            ++w.burnThroughSegments;
            if (firstBt < 0) firstBt = s.index;
        }
    }
    const double n = static_cast<double>(welded);
    w.meanThroatMm = sumA / n;
    w.minThroatMm = minA->throatMm;
    w.maxThroatMm = maxA->throatMm;
    const double var = std::max(0.0, sumA2 / n - w.meanThroatMm * w.meanThroatMm);
    w.throatVariation = w.meanThroatMm > 1e-9 ? std::sqrt(var) / w.meanThroatMm : 0.0;
    w.maxUndercutMm = maxU->undercutMm;
    w.maxAsymmetryMm = maxAs->legAsymmetryMm;
    w.meanHeatInputKJPerMm = sumQ / n;
    w.meanSpatter = sumSp / n;

    auto addLevelFinding = [&](const char* code, const char* title, double value, double lb, double lc,
                               double ld, const char* unit, const std::string& measured,
                               const char* hint, const SegmentResult* at) {
        const QualityLevel l = levelFor(value, lb, lc, ld);
        if (l == QualityLevel::B) return;
        Finding f;
        f.code = code;
        f.title = title;
        f.detail = measured + " – " + limits(lb, lc, ld, unit);
        f.hint = hint;
        f.level = l;
        if (at) {
            f.s0Mm = at->s0Mm;
            f.s1Mm = at->s1Mm;
        }
        w.findings.push_back(f);
    };

    // a-Maß zu klein / zu groß
    addLevelFinding("WELD_THROAT_SMALL", "a-Maß zu klein", a - w.minThroatMm, 0.3, 0.6, 1.0, "mm",
                    "kleinstes a = " + num(w.minThroatMm, 2) + " mm (Soll a" + num(a, 0) + ")",
                    "Zu schnell geschweißt oder zu wenig Drahtvorschub. Langsamer und gleichmäßig führen.",
                    minA);
    addLevelFinding("WELD_THROAT_LARGE", "a-Maß zu groß (Materialverschwendung, Verzug)",
                    w.maxThroatMm - a, 1.0 + 0.15 * a, 1.0 + 0.2 * a, 1.0 + 0.3 * a, "mm",
                    "größtes a = " + num(w.maxThroatMm, 2) + " mm (Soll a" + num(a, 0) + ")",
                    "Zu langsam geschweißt oder verweilt. Schweißgeschwindigkeit erhöhen.", maxA);
    // Einbrandkerben
    addLevelFinding("WELD_UNDERCUT", "Einbrandkerbe", w.maxUndercutMm, std::min(0.05 * t, 0.5),
                    std::min(0.1 * t, 0.5), std::min(0.2 * t, 1.0), "mm",
                    "Kerbtiefe bis " + num(w.maxUndercutMm, 2) + " mm",
                    "Spannung zu hoch (Lichtbogen zu lang), zu schnell oder falscher Anstellwinkel.", maxU);
    // Ungleichschenkligkeit
    addLevelFinding("WELD_ASYMMETRY", "Ungleichschenklige Kehlnaht", w.maxAsymmetryMm, 1.5 + 0.15 * a,
                    2.0 + 0.15 * a, 2.0 + 0.2 * a, "mm",
                    "Schenkeldifferenz bis " + num(w.maxAsymmetryMm, 2) + " mm",
                    "Drahtelektrode genau in die Nahtwurzel richten, Anstellwinkel 45° halten.", maxAs);
    // Gleichmäßigkeit
    addLevelFinding("WELD_IRREGULAR", "Unregelmäßige Nahtzeichnung", w.throatVariation, 0.08, 0.15,
                    1e9, "", "Schwankung des a-Maßes " + num(w.throatVariation * 100.0, 0) + " %",
                    "Gleichmäßige Geschwindigkeit und gleichbleibenden Brennerabstand halten.", nullptr);
    // Ungleichmäßigkeit kann laut Spielregel höchstens auf D abwerten.

    // Poren
    if (w.poreSegments > 0) {
        const double per100 = w.poreSegments * 100.0 / req.seamLengthMm;
        QualityLevel l = per100 <= 1.0 ? QualityLevel::C : per100 <= 3.0 ? QualityLevel::D : QualityLevel::NotAcceptable;
        if (nest > 0) l = worse(l, QualityLevel::D);
        if (w.poreSegments > 0.3 * n) l = QualityLevel::NotAcceptable;
        Finding f;
        f.code = nest > 0 ? "WELD_PORE_NEST" : "WELD_PORES";
        f.title = nest > 0 ? "Porennest" : "Poren";
        f.detail = std::to_string(w.poreSegments) + " Abschnitte mit Poren (" + num(per100, 1) +
                   " je 100 mm) – Spielgrenzwerte B/C/D: 0 / 1 / 3 je 100 mm, Porennest höchstens D";
        f.hint = "Schutzgas prüfen (10–15 l/min), Zugluft vermeiden (Rolltor), Schweißzone metallisch blank "
                 "schleifen, Kontaktrohrabstand kurz halten.";
        f.level = l;
        f.s0Mm = segs[static_cast<size_t>(firstPore)].s0Mm;
        f.s1Mm = segs[static_cast<size_t>(lastPore)].s1Mm;
        w.findings.push_back(f);
    }
    // Bindefehler
    if (w.lackOfFusionSegments > 0) {
        Finding f;
        f.code = "WELD_LACK_OF_FUSION";
        f.title = "Bindefehler";
        f.detail = std::to_string(w.lackOfFusionSegments) +
                   " Abschnitte ohne ausreichende Bindung – Spielregel: 1 kurzer Abschnitt (5 mm) höchstens D, "
                   "mehr nicht zulässig";
        f.hint = "Wärmeeinbringung zu gering (zu schnell, Strom zu niedrig) oder Draht neben der Wurzel. "
                 "Lichtbogen auf die Nahtwurzel richten.";
        f.level = w.lackOfFusionSegments <= 1 ? QualityLevel::D : QualityLevel::NotAcceptable;
        f.s0Mm = segs[static_cast<size_t>(firstLof)].s0Mm;
        f.s1Mm = segs[static_cast<size_t>(lastLof)].s1Mm;
        w.findings.push_back(f);
    }
    // Durchbrand
    if (w.burnThroughSegments > 0) {
        Finding f;
        f.code = "WELD_BURN_THROUGH";
        f.title = "Durchbrand";
        f.detail = std::to_string(w.burnThroughSegments) + " Abschnitte durchgebrannt – nicht zulässig";
        f.hint = "Spalt zu groß oder zu viel Wärme. Spalt beim Heften schließen, Strom reduzieren.";
        f.level = QualityLevel::NotAcceptable;
        f.s0Mm = segs[static_cast<size_t>(firstBt)].s0Mm;
        f.s1Mm = segs[static_cast<size_t>(firstBt)].s1Mm;
        w.findings.push_back(f);
    }
    // Endkrater
    w.craterDepthMm = endDwellS >= 0.3 ? 0.0 : (endDwellS >= 0.15 ? 0.4 : 0.8);
    if (w.craterDepthMm > 0.0) {
        Finding f;
        f.code = "WELD_END_CRATER";
        f.title = "Endkrater nicht gefüllt";
        const QualityLevel l = levelFor(w.craterDepthMm, 0.0, 0.1 * t, 0.2 * t);
        f.detail = "Kratertiefe ca. " + num(w.craterDepthMm, 1) + " mm – " +
                   limits(0.0, 0.1 * t, 0.2 * t, "mm");
        f.hint = "Am Nahtende kurz verweilen (ca. 0,5 s), bevor der Brennertaster losgelassen wird.";
        f.level = l;
        f.s0Mm = segs.back().s0Mm;
        f.s1Mm = segs.back().s1Mm;
        w.findings.push_back(f);
    }
    // Spritzer (kosmetisch)
    if (w.meanSpatter > 0.25 && !spatterRemoved) {
        Finding f;
        f.code = "WELD_SPATTER";
        f.title = "Schweißspritzer nicht entfernt";
        f.detail = "Spritzerindex " + num(w.meanSpatter * 100.0, 0) + " %";
        f.hint = "Spannung passend zur Kennlinie einstellen. Spritzer mit Drahtbürste/Meißel entfernen.";
        f.level = QualityLevel::B;
        f.cosmetic = true;
        w.findings.push_back(f);
    }

    // --- Gesamtgruppe und Punktzahl -------------------------------------
    w.level = QualityLevel::B;
    double score = 100.0;
    for (const auto& f : w.findings) {
        if (f.cosmetic) continue;
        w.level = worse(w.level, f.level);
        score -= levelPenalty(f.level);
    }
    if (!spatterRemoved) score -= 25.0 * w.meanSpatter;
    w.score = clamp(score, 0.0, 100.0);
    return w;
}

double angularDistortionDeg(double meanHeatInputKJPerMm, double thicknessMm, const AssemblySetup& setup) {
    const double base = 1.2 * meanHeatInputKJPerMm / requiredHeatInputKJPerMm(thicknessMm);
    double restraint;
    if (setup.tackCount <= 0) restraint = 3.0;
    else if (setup.tackCount >= 2 && setup.tackedBothEnds) restraint = 1.0;
    else restraint = 1.8;
    return base * restraint;
}

AssemblyAssessment assessAssembly(const AssemblySetup& setup, const AssemblyTolerance& tol,
                                  double meanHeatInputKJPerMm, double thicknessMm) {
    AssemblyAssessment r;
    r.distortionDeg = angularDistortionDeg(meanHeatInputKJPerMm, thicknessMm, setup);
    r.finalAngleDeg = setup.setAngleDeg - r.distortionDeg;
    double score = 100.0;

    if (std::fabs(setup.webOffsetMm) > tol.offsetTolMm) {
        Finding f;
        f.code = "ASM_OFFSET";
        f.title = "Steg außerhalb der Anrisslinie";
        f.detail = "Abweichung " + num(setup.webOffsetMm, 1) + " mm, zulässig ±" + num(tol.offsetTolMm, 1) + " mm";
        f.hint = "Steg vor dem Heften an der Anrisslinie ausrichten und mit dem Messschieber prüfen.";
        f.level = QualityLevel::NotAcceptable;
        r.findings.push_back(f);
        score -= 40.0;
    }
    const double dAngle = r.finalAngleDeg - tol.angleNominalDeg;
    if (std::fabs(dAngle) > tol.angleTolDeg) {
        Finding f;
        f.code = "ASM_ANGLE";
        f.title = "Winkel außer Toleranz";
        f.detail = "Winkel nach dem Schweißen " + num(r.finalAngleDeg, 1) + "° (Verzug " +
                   num(r.distortionDeg, 1) + "°), Soll " + num(tol.angleNominalDeg, 0) + "° ±" +
                   num(tol.angleTolDeg, 0) + "°";
        f.hint = "Beide Enden heften und den Steg leicht gegen die Schrumpfrichtung vorstellen "
                 "(z. B. 91°). Wärmeeinbringung nicht unnötig erhöhen.";
        f.level = QualityLevel::NotAcceptable;
        r.findings.push_back(f);
        score -= 40.0;
    } else {
        score -= 5.0 * std::fabs(dAngle);
    }
    if (setup.gapMm > tol.gapMaxMm) {
        Finding f;
        f.code = "ASM_GAP";
        f.title = "Spalt zu groß";
        f.detail = "Spalt " + num(setup.gapMm, 1) + " mm, zulässig max. " + num(tol.gapMaxMm, 1) + " mm";
        f.hint = "Steg vor dem Heften satt auf das Grundblech drücken.";
        f.level = QualityLevel::D;
        r.findings.push_back(f);
        score -= 15.0;
    }
    if (setup.tackCount == 0) {
        Finding f;
        f.code = "ASM_NO_TACK";
        f.title = "Ohne Heftung geschweißt";
        f.detail = "Das Bauteil konnte sich beim Schweißen frei verziehen.";
        f.hint = "Vor dem Durchschweißen an beiden Enden heften.";
        f.level = QualityLevel::B;
        f.cosmetic = true;
        r.findings.push_back(f);
        score -= 10.0;
    }
    r.withinTolerance = true;
    for (const auto& f : r.findings)
        if (f.level == QualityLevel::NotAcceptable) r.withinTolerance = false;
    r.score = clamp(score, 0.0, 100.0);
    return r;
}

double preparationScore(const PreparationState& p, std::vector<Finding>& findings) {
    double score = 100.0 * (0.6 * clamp(p.meanCleanliness, 0, 1) + 0.4 * clamp(p.minCleanliness, 0, 1));
    if (p.meanCleanliness < 0.9) {
        Finding f;
        f.code = "PREP_NOT_CLEAN";
        f.title = "Schweißzone nicht ausreichend blank";
        f.detail = "Mittlere Sauberkeit " + num(p.meanCleanliness * 100.0, 0) + " %, kleinster Wert " +
                   num(p.minCleanliness * 100.0, 0) + " %";
        f.hint = "Walzhaut und Rost im Nahtbereich (ca. 20 mm breit) mit dem Winkelschleifer entfernen.";
        f.level = QualityLevel::B;
        f.cosmetic = true;
        findings.push_back(f);
    }
    if (!p.edgesDeburred) {
        Finding f;
        f.code = "PREP_BURR";
        f.title = "Kanten nicht entgratet";
        f.detail = "Schnittgrat an den Zuschnittkanten vorhanden.";
        f.hint = "Kanten mit Feile oder Fächerscheibe entgraten – Verletzungsgefahr und schlechte Passung.";
        f.level = QualityLevel::B;
        f.cosmetic = true;
        findings.push_back(f);
        score -= 15.0;
    }
    return clamp(score, 0.0, 100.0);
}

double safetyScore(const SafetyLog& log, std::vector<Finding>& findings) {
    double score = 100.0;
    if (log.arcTimeWithoutHelmetS > 0.05) {
        Finding f;
        f.code = "SAFETY_NO_HELMET";
        f.title = "Lichtbogen ohne Schweißhelm";
        f.detail = num(log.arcTimeWithoutHelmetS, 1) + " s ungeschützt in den Lichtbogen gesehen.";
        f.hint = "UV-Strahlung des Lichtbogens verursacht Verblitzen der Augen. Helm immer vor dem Zünden schließen.";
        f.level = QualityLevel::B;
        f.cosmetic = true;
        findings.push_back(f);
        score -= 60.0;
    }
    if (log.arcTimeWithoutGlovesS > 0.05) {
        Finding f;
        f.code = "SAFETY_NO_GLOVES";
        f.title = "Ohne Schweißerhandschuhe geschweißt";
        f.detail = num(log.arcTimeWithoutGlovesS, 1) + " s ohne Handschuhe.";
        f.hint = "UV-Strahlung und Spritzer verursachen Verbrennungen an den Händen.";
        f.level = QualityLevel::B;
        f.cosmetic = true;
        findings.push_back(f);
        score -= 20.0;
    }
    if (log.grindingWithoutGlassesS > 0.05) {
        Finding f;
        f.code = "SAFETY_GRIND_EYES";
        f.title = "Ohne Augenschutz geschliffen";
        f.detail = num(log.grindingWithoutGlassesS, 1) + " s ohne Schutzbrille.";
        f.hint = "Beim Schleifen immer Schutzbrille tragen (Funkenflug, Splitter).";
        f.level = QualityLevel::B;
        f.cosmetic = true;
        findings.push_back(f);
        score -= 30.0;
    }
    return clamp(score, 0.0, 100.0);
}

CostResult computeCosts(const CostInput& in, const CostRates& rates) {
    CostResult c;
    const double wireArea = kPi * in.wireDiameterMm * in.wireDiameterMm / 4.0;
    const double wireMm = in.wireFeedMPerMin * 1000.0 / 60.0 * in.arcTimeS;
    c.wireKg = wireArea * wireMm * kSteelDensityKgPerMm3;
    c.gasL = in.gasFlowLPerMin * (in.arcTimeS + in.gasPreflowPostflowS) / 60.0;
    c.energyKWh = in.voltageV * in.currentA * in.arcTimeS / std::max(0.1, in.deviceEfficiency) / 3.6e6;
    c.material = in.plateMassKg * rates.steelPerKg;
    c.wire = c.wireKg * rates.wirePerKg;
    c.gas = c.gasL * rates.gasPerL;
    c.energy = c.energyKWh * rates.energyPerKWh;
    c.consumables = in.discWear * rates.grindingDisc;
    c.labor = in.laborMinutes / 60.0 * rates.laborPerHour;
    c.total = c.material + c.wire + c.gas + c.energy + c.consumables + c.labor;
    return c;
}

JobReport buildJobReport(const JobContext& ctx, const WeldAssessment& weld, const AssemblySetup& setup,
                         const PreparationState& prep, const SafetyLog& safety, const CostResult& costs) {
    JobReport r;
    r.weld = weld;
    r.assembly = assessAssembly(setup, ctx.tolerance, weld.meanHeatInputKJPerMm, ctx.requirement.thicknessMm);
    r.preparationScore = preparationScore(prep, r.otherFindings);
    r.safetyScore = safetyScore(safety, r.otherFindings);
    r.costs = costs;
    r.budget = ctx.budget;

    const double ratio = ctx.budget > 0 ? costs.total / ctx.budget : 2.0;
    r.economyScore = clamp((1.2 - ratio) / 0.7 * 100.0, 0.0, 100.0);

    r.overallScore = 0.5 * weld.score + 0.15 * r.assembly.score + 0.15 * r.preparationScore +
                     0.1 * r.safetyScore + 0.1 * r.economyScore;

    if (weld.level == QualityLevel::NotAcceptable || !r.assembly.withinTolerance) r.verdict = Verdict::Rejected;
    else if (static_cast<int>(weld.level) <= static_cast<int>(ctx.requirement.requiredLevel)) r.verdict = Verdict::Accepted;
    else r.verdict = Verdict::Rework;

    switch (r.verdict) {
        case Verdict::Accepted:
            r.payment = ctx.budget;
            r.reputationDelta = 1 + (r.overallScore >= 85 ? 2 : r.overallScore >= 70 ? 1 : 0);
            break;
        case Verdict::Rework:
            r.payment = 0.6 * ctx.budget;
            r.reputationDelta = -1;
            break;
        default:
            r.payment = 0.0;
            r.reputationDelta = -3;
    }
    r.profit = r.payment - costs.total;
    return r;
}

}  // namespace fzb
