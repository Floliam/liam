#include "Fzb/Scenario.h"

#include <cmath>
#include <cstdlib>
#include <sstream>

namespace fzb {

namespace {
constexpr double kPi = 3.14159265358979323846;

std::vector<std::string> split(const std::string& line, char sep) {
    std::vector<std::string> out;
    std::string cur;
    for (char c : line) {
        if (c == sep) {
            out.push_back(cur);
            cur.clear();
        } else if (c != '\r') {
            cur += c;
        }
    }
    out.push_back(cur);
    return out;
}
}  // namespace

std::vector<Scenario> parseScenarioCsv(const std::string& csv) {
    std::vector<Scenario> out;
    std::istringstream in(csv);
    std::string line;
    bool header = true;
    while (std::getline(in, line)) {
        if (line.empty() || line[0] == '#') continue;
        if (header) {
            header = false;
            continue;
        }
        const auto f = split(line, ',');
        if (f.size() < 16) continue;
        auto d = [&](size_t i) { return std::strtod(f[i].c_str(), nullptr); };
        Scenario s;
        s.name = f[0];
        s.wireFeed = d(1);
        s.voltage = d(2);
        s.gasFlow = d(3);
        s.speedMmS = d(4);
        s.offsetMm = d(5);
        s.ctwdMm = d(6);
        s.workDeg = d(7);
        s.travelDeg = d(8);
        s.cleanliness = d(9);
        s.gapMm = d(10);
        s.draft = d(11);
        s.endDwellS = d(12);
        s.wobble = d(13);
        s.skipFromMm = d(14);
        s.skipToMm = d(15);
        out.push_back(s);
    }
    return out;
}

ScenarioResult runScenario(const Scenario& sc, double seamLengthMm, double thicknessMm, double nominalThroatMm) {
    SeamRecorder rec(seamLengthMm);
    const double dt = 1.0 / 60.0;
    double s = 0.0;
    int guard = 0;
    while (s < seamLengthMm && guard++ < 1000000) {
        const double phase = 2.0 * kPi * s / 40.0;
        const double sp = sc.speedMmS * (1.0 + sc.wobble * std::sin(phase));
        const double off = sc.offsetMm + sc.wobble * 2.0 * std::sin(phase * 1.7);
        const bool skip = s >= sc.skipFromMm && s < sc.skipToMm;
        if (!skip) {
            TorchSample t;
            t.sMm = s;
            t.lateralOffsetMm = off;
            t.ctwdMm = sc.ctwdMm;
            t.workAngleDeg = sc.workDeg;
            t.travelAngleDeg = sc.travelDeg;
            t.dtS = dt;
            rec.addSample(t);
        }
        s += sp * dt;
    }
    rec.setEndDwellS(sc.endDwellS);

    MagSettings set;
    set.wireFeedMPerMin = sc.wireFeed;
    set.voltageV = sc.voltage;
    set.gasFlowLPerMin = sc.gasFlow;
    WireSpec wire;
    JointConditions j;
    j.thicknessMm = thicknessMm;
    j.cleanliness = sc.cleanliness;
    j.gapMm = sc.gapMm;
    j.draft = sc.draft;

    ScenarioResult r;
    r.segments = rec.evaluate(set, wire, [&](double) { return j; });
    WeldRequirement req;
    req.nominalThroatMm = nominalThroatMm;
    req.seamLengthMm = seamLengthMm;
    req.thicknessMm = thicknessMm;
    r.assessment = assessWeld(r.segments, req, rec.endDwellS(), false);
    return r;
}

}  // namespace fzb
