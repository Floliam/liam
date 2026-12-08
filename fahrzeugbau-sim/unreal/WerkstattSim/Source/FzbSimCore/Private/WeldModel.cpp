#include "Fzb/WeldModel.h"

#include <algorithm>
#include <cmath>

namespace fzb {

namespace {
constexpr double kPi = 3.14159265358979323846;
inline double clamp(double v, double lo, double hi) { return std::max(lo, std::min(hi, v)); }
inline double pos(double v) { return v > 0.0 ? v : 0.0; }
}  // namespace

double synergicCurrentA(double wireFeedMPerMin) {
    const double w = clamp(wireFeedMPerMin, 0.0, 20.0);
    // Spielwert: 2 m/min ~ 83 A, 4 ~ 137 A, 6 ~ 187 A, 8 ~ 233 A, 10 ~ 275 A
    return 25.0 + 30.0 * w - 0.5 * w * w;
}

double idealVoltageV(double currentA) { return 14.0 + 0.05 * currentA; }

double heatInputKJPerMm(double k, double voltageV, double currentA, double travelSpeedMmPerS) {
    if (travelSpeedMmPerS <= 1e-9) return 0.0;
    return k * voltageV * currentA / travelSpeedMmPerS / 1000.0;
}

double ctwdCurrentFactor(double ctwdMm) { return clamp(1.0 - 0.012 * (ctwdMm - 12.0), 0.7, 1.15); }

double requiredHeatInputKJPerMm(double thicknessMm) { return 0.10 + 0.07 * thicknessMm; }

SeamRecorder::SeamRecorder(double seamLengthMm, double segmentLengthMm)
    : seamLengthMm_(seamLengthMm), segmentLengthMm_(segmentLengthMm) {
    const int n = std::max(1, static_cast<int>(std::ceil(seamLengthMm / segmentLengthMm - 1e-9)));
    acc_.resize(static_cast<size_t>(n));
}

void SeamRecorder::addSample(const TorchSample& s) {
    if (s.dtS <= 0.0) return;
    if (s.sMm < 0.0 || s.sMm >= seamLengthMm_) return;  // ausserhalb der Naht: kein Beitrag
    const int i = std::min(static_cast<int>(s.sMm / segmentLengthMm_), segmentCount() - 1);
    Acc& a = acc_[static_cast<size_t>(i)];
    a.t += s.dtS;
    a.offsetT += s.lateralOffsetMm * s.dtS;
    a.ctwdT += s.ctwdMm * s.dtS;
    a.workT += s.workAngleDeg * s.dtS;
    a.travelT += s.travelAngleDeg * s.dtS;
}

double SeamRecorder::totalArcTimeS() const {
    double t = 0.0;
    for (const Acc& a : acc_) t += a.t;
    return t;
}

SegmentResult SeamRecorder::computeSegment(int i, const MagSettings& set, const WireSpec& wire,
                                           const JointConditions& j) const {
    SegmentResult r;
    r.index = i;
    r.s0Mm = i * segmentLengthMm_;
    r.s1Mm = std::min(seamLengthMm_, (i + 1) * segmentLengthMm_);
    const Acc& a = acc_[static_cast<size_t>(i)];
    const double L = r.s1Mm - r.s0Mm;
    r.arcTimeS = a.t;
    if (a.t < 0.02 || L <= 0.0) {  // weniger als 20 ms Lichtbogen: Segment gilt als nicht geschweisst
        r.welded = false;
        return r;
    }
    r.welded = true;
    r.meanLateralOffsetMm = a.offsetT / a.t;
    r.meanCtwdMm = a.ctwdT / a.t;
    r.meanWorkAngleDeg = a.workT / a.t;
    r.meanTravelAngleDeg = a.travelT / a.t;
    r.travelSpeedMmPerS = L / a.t;

    const double iSet = synergicCurrentA(set.wireFeedMPerMin);
    r.effectiveCurrentA = iSet * ctwdCurrentFactor(r.meanCtwdMm);
    r.voltageV = set.voltageV;
    r.voltageDeviationV = set.voltageV - idealVoltageV(r.effectiveCurrentA);
    const double dU = r.voltageDeviationV;

    // Schutzgasabdeckung
    double flow;
    const double q = set.gasFlowLPerMin;
    if (q < 6.0) flow = 0.3;
    else if (q < 10.0) flow = 0.3 + 0.7 * (q - 6.0) / 4.0;
    else if (q <= 18.0) flow = 1.0;
    else flow = std::max(0.5, 1.0 - 0.3 * (q - 18.0) / 7.0);  // Turbulenz
    double cover = flow;
    cover -= 0.04 * pos(r.meanCtwdMm - 15.0);
    cover -= 0.02 * pos(-r.meanTravelAngleDeg - 15.0);   // stark schleppend
    cover -= 0.02 * pos(std::fabs(r.meanTravelAngleDeg) - 30.0);
    cover *= (1.0 - 0.6 * clamp(j.draft, 0.0, 1.0));
    r.gasCoverage = clamp(cover, 0.0, 1.0);

    // Spritzer
    r.spatterIndex = clamp(0.12 * std::fabs(dU) + 0.03 * pos(r.meanCtwdMm - 15.0) +
                               0.2 * (1.0 - clamp(j.cleanliness, 0.0, 1.0)),
                           0.0, 1.0);

    // Abgeschmolzenes Volumen -> a-Mass
    const double wireArea = kPi * wire.diameterMm * wire.diameterMm / 4.0;
    const double wireMmPerS = set.wireFeedMPerMin * 1000.0 / 60.0;
    const double eta = wire.depositEfficiency * (1.0 - 0.15 * r.spatterIndex);
    const double volume = eta * wireArea * wireMmPerS * a.t;  // mm^3
    const double area = volume / L;                           // mm^2 Nahtquerschnitt
    const double gapFill = pos(j.gapMm) * j.thicknessMm * 0.5;
    const double filletArea = pos(area - gapFill);
    r.throatMm = std::sqrt(filletArea);  // gleichschenklige Kehlnaht: A = a^2
    r.legAsymmetryMm = 0.8 * std::fabs(r.meanLateralOffsetMm);
    r.beadWidthMm = std::max(0.0, 2.0 * r.throatMm + 0.3 * dU);

    // Waermeeinbringung und Einbrand
    r.heatInputKJPerMm = heatInputKJPerMm(0.8, set.voltageV, r.effectiveCurrentA, r.travelSpeedMmPerS);
    const double qRel = r.heatInputKJPerMm / requiredHeatInputKJPerMm(j.thicknessMm);
    const double fAngle = 1.0 - std::min(0.5, pos(std::fabs(r.meanWorkAngleDeg - 45.0) - 10.0) / 50.0);
    const double fTravel = 1.0 - std::min(0.5, pos(std::fabs(r.meanTravelAngleDeg - 10.0) - 15.0) / 60.0);
    const double fOffset = clamp(1.0 - pos(std::fabs(r.meanLateralOffsetMm) - 1.0) / 3.0, 0.0, 1.0);
    const double fShortArc = clamp(1.0 - 0.05 * pos(-dU - 1.5), 0.5, 1.0);
    const double fClean = 0.7 + 0.3 * clamp(j.cleanliness, 0.0, 1.0);
    const double fGap = clamp(1.0 - 0.2 * pos(j.gapMm - 1.0), 0.5, 1.0);
    r.fusionRatio = qRel * fAngle * fTravel * fOffset * fShortArc * fClean * fGap;
    r.lackOfFusion = r.fusionRatio < 0.8 || std::fabs(r.meanLateralOffsetMm) > 2.5;
    r.burnThrough = (qRel > 2.6 && j.thicknessMm <= 3.0) || (j.gapMm > 2.0 && qRel > 1.4);

    // Poren
    r.poreIndex = clamp(1.3 * (1.0 - r.gasCoverage) + 0.9 * (1.0 - clamp(j.cleanliness, 0.0, 1.0)) +
                            0.06 * pos(dU - 2.0),
                        0.0, 1.0);

    // Einbrandkerben
    const double vRef = 5.0;  // 30 cm/min Referenz fuer diese Naht (Spielwert)
    r.undercutMm = 0.07 * pos(dU - 1.0) + 0.25 * pos(r.travelSpeedMmPerS / vRef - 1.3) +
                   0.02 * pos(std::fabs(r.meanWorkAngleDeg - 45.0) - 15.0) +
                   0.002 * pos(r.effectiveCurrentA - 220.0);
    return r;
}

}  // namespace fzb
