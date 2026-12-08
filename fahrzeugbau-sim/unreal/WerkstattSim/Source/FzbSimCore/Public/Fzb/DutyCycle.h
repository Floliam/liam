// Einschaltdauer (ED) eines Schweissgeraets.
// Bezugszeit 10 Minuten. Zulaessige Lichtbogenzeit bei Strom I nach der ueblichen
// Naeherung I^2 * t = konst.:  ED(I) = ED(Imax) * (Imax / I)^2, hoechstens 100 %.
// Die Geraetewerte (ED bei Imax) kommen aus den Geraetedaten und sind im
// Prototyp Spielwerte.
#pragma once

#include <deque>

namespace fzb {

class DutyCycleTracker {
public:
    DutyCycleTracker(double maxCurrentA, double dutyCycleAtMaxPct, double periodS = 600.0)
        : maxCurrentA_(maxCurrentA), dutyAtMax_(dutyCycleAtMaxPct / 100.0), periodS_(periodS) {}

    /// Zulaessige Einschaltdauer (0..1) bei Strom I.
    double allowedDuty(double currentA) const;

    /// Zeit fortschreiben. arcOn: Lichtbogen brennt mit currentA.
    void advance(double dtS, bool arcOn, double currentA);

    /// Waermelast 0..1 (1 = Thermoschutz loest aus).
    double load() const { return load_; }
    bool overheated() const { return overheated_; }

private:
    double maxCurrentA_;
    double dutyAtMax_;
    double periodS_;
    double load_ = 0.0;
    bool overheated_ = false;
};

}  // namespace fzb
