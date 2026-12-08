#include "Fzb/DutyCycle.h"

#include <algorithm>

namespace fzb {

double DutyCycleTracker::allowedDuty(double currentA) const {
    if (currentA <= 1e-6) return 1.0;
    const double r = maxCurrentA_ / currentA;
    return std::min(1.0, dutyAtMax_ * r * r);
}

void DutyCycleTracker::advance(double dtS, bool arcOn, double currentA) {
    // Waermelast steigt mit 1/(zulaessige Lichtbogenzeit je Periode) und faellt in
    // den Pausen mit 1/(Pausenzeit je Periode). Bei genau zulaessiger ED bleibt die
    // Last im Mittel konstant.
    const double duty = allowedDuty(currentA);
    if (arcOn) {
        load_ += dtS / (duty * periodS_);
    } else {
        const double pauseDuty = std::max(0.05, 1.0 - dutyAtMax_);
        load_ -= dtS / (pauseDuty * periodS_);
    }
    load_ = std::max(0.0, std::min(1.0, load_));
    if (load_ >= 1.0) overheated_ = true;
    if (overheated_ && load_ <= 0.6) overheated_ = false;  // Hysterese: Luefter kuehlt ab
}

}  // namespace fzb
