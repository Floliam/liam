// Erzeugt die Referenzergebnisse (JSON) fuer den Paritaetstest des Browser-Prototyps.
//   fzbcore_golden <scenarios.csv> > weld_golden.json
#include <cstdio>
#include <fstream>
#include <sstream>

#include "Fzb/Scenario.h"

using namespace fzb;

int main(int argc, char** argv) {
    if (argc < 2) {
        std::fprintf(stderr, "Aufruf: fzbcore_golden scenarios.csv\n");
        return 2;
    }
    std::ifstream f(argv[1]);
    std::stringstream ss;
    ss << f.rdbuf();
    const auto scs = parseScenarioCsv(ss.str());
    std::printf("{\n  \"generator\": \"fzbcore_golden (C++)\",\n  \"scenarios\": [\n");
    for (size_t k = 0; k < scs.size(); ++k) {
        const auto r = runScenario(scs[k]);
        const auto& w = r.assessment;
        std::printf("    {\"name\": \"%s\", \"level\": %d, \"score\": %.9g, \"coverage\": %.9g,\n", scs[k].name.c_str(),
                    static_cast<int>(w.level), w.score, w.coverage);
        std::printf("     \"minThroat\": %.9g, \"maxThroat\": %.9g, \"meanThroat\": %.9g, \"variation\": %.9g,\n",
                    w.minThroatMm, w.maxThroatMm, w.meanThroatMm, w.throatVariation);
        std::printf("     \"maxUndercut\": %.9g, \"maxAsymmetry\": %.9g, \"meanHeat\": %.9g, \"meanSpatter\": %.9g,\n",
                    w.maxUndercutMm, w.maxAsymmetryMm, w.meanHeatInputKJPerMm, w.meanSpatter);
        std::printf("     \"poreSegments\": %d, \"lofSegments\": %d, \"burnSegments\": %d, \"crater\": %.9g,\n",
                    w.poreSegments, w.lackOfFusionSegments, w.burnThroughSegments, w.craterDepthMm);
        std::printf("     \"codes\": [");
        for (size_t i = 0; i < w.findings.size(); ++i)
            std::printf("%s\"%s\"", i ? ", " : "", w.findings[i].code.c_str());
        std::printf("],\n     \"segments\": [");
        for (size_t i = 0; i < r.segments.size(); ++i) {
            const auto& s = r.segments[i];
            std::printf("%s\n       [%d, %.9g, %.9g, %.9g, %.9g, %.9g]", i ? "," : "", s.welded ? 1 : 0, s.throatMm,
                        s.heatInputKJPerMm, s.fusionRatio, s.poreIndex, s.undercutMm);
        }
        std::printf("]}%s\n", k + 1 < scs.size() ? "," : "");
    }
    std::printf("  ]\n}\n");
    return 0;
}
