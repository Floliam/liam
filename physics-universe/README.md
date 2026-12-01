# Physics Universe

Interaktive Physik-Lernplattform für das 1. Semester eines technischen Physikstudiums.
React 18 · TypeScript · Tailwind CSS · Framer Motion · Recharts · KaTeX · Vite.

**Öffnen (nach Pages-Deployment):** https://floliam.github.io/liam/physics/

## Umfang

| Bereich | Inhalt |
|---|---|
| Lernmodule | 8 Module, 66 Lektionen mit je 11 Abschnitten (Einführung → Verständnischeck), Darstellung *Einfach / Standard / Uni* |
| Aufgaben | 120+ parametrisierte Aufgabentypen in 5 Stufen mit Zufallswerten, gestuften Hinweisen, Fehleranalyse und Musterlösung; 200 Verständnisfragen |
| Prüfungen | Kapiteltests (Freischaltung ab 50 % der Lektionen), gemischte Prüfung, 60-min-Klausursimulation mit Note |
| Spiele | Quiz Arena, Formel-Meister, Physics Lab (Messreihen + Regression), Kräfte-Challenge, Speed Calculation, Fehlerdetektiv, Physics Puzzle |
| Simulationen | Freier Fall, schräger Wurf, Feder- und Fadenpendel (RK4), Kräfteaddition, schiefe Ebene, Stromkreise, Kondensator, Wellen/Interferenz, ideales Gas |
| Formelsammlung | 80 Formeln, durchsuchbar, nach Gebiet filterbar, mit Variablen, SI-Einheiten, Gültigkeitsbereich, Beispiel |
| Tutor | **regelbasiert, keine KI**: Themenerkennung über Fachbegriffe, Erklärungen in drei Niveaus, Hinweise statt Lösung, Fehleranalyse |
| Motivation | XP, Level & Ränge, Tagesziel, Lernserie, 22 Erfolge, Spaced Repetition (1/2/4/7/14 Tage), Schwächenanalyse |
| Lernplan | 8/10/12-Wochen-Pfad, 15/30/60/90 min pro Tag, schwache Themen werden automatisch bevorzugt |

Fortschritt liegt nur im `localStorage` des Browsers (Export/Import im Profil).

## Entwicklung

```sh
cd physics-universe
npm install
npm run dev        # Entwicklungsserver
npm test           # Inhalts- und Physiktests (Vitest)
npm run build      # Typprüfung + Build nach ../physics (für GitHub Pages)
```

## Erweiterungspunkte

- `src/lib/storage.ts` – `StorageAdapter`: localStorage heute, später Datenbank/Benutzerkonto.
- `src/lib/tutor.ts` – `TutorEngine`: eine echte KI-Anbindung implementiert dasselbe Interface.
- Inhalte sind reine Daten: `src/data/lessons/*`, `src/data/problems.ts`, `src/data/formulas.ts`, `src/games/data.ts`.

## Qualitätssicherung

`npm test` prüft u. a.: jede Formel und jeder Inline-Ausdruck rendert fehlerfrei mit KaTeX, jeder
Aufgabengenerator liefert für 150 Zufallsseeds endliche Ergebnisse, Stichproben gegen unabhängig
gerechnete Werte, Kirchhoff-Lösungen der Schaltungssimulation, Lernplan-Aufbau und Tutor-Dialog.
