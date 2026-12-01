/**
 * Regelbasierte Fehleranalyse numerischer Antworten.
 * Erkennt typische Fehlermuster, indem das Verhältnis zur richtigen Lösung untersucht wird.
 */
export function analyzeAnswer(user: number, truth: number): string | null {
  if (!isFinite(user)) return 'Die Eingabe ist keine gültige Zahl. Verwende Dezimalkomma oder -punkt, z. B. 3,25 oder 1,6e-19.';
  if (truth === 0) return null;
  const ratio = user / truth;
  const near = (x: number, y: number, tol = 0.03) => Math.abs(x - y) <= tol * Math.abs(y);

  if (near(ratio, -1)) return 'Der Betrag stimmt, aber das **Vorzeichen** ist falsch. Prüfe die Richtung (Koordinatensystem, Vorzeichenkonvention).';
  const lg = Math.log10(Math.abs(ratio));
  if (Math.abs(lg - Math.round(lg)) < 0.015 && Math.round(lg) !== 0) {
    const k = Math.round(lg);
    return `Dein Ergebnis ist um den Faktor $10^{${k}}$ ${k > 0 ? 'zu groß' : 'zu klein'}. Typisch: **Einheitenumrechnung** (cm→m, mm²→m², µ→10⁻⁶, km/h→m/s, g→kg) prüfen.`;
  }
  if (near(ratio, 2)) return 'Dein Ergebnis ist **doppelt so groß**. Hast du einen Faktor ½ vergessen (z. B. ½mv², ½at²)?';
  if (near(ratio, 0.5)) return 'Dein Ergebnis ist **halb so groß**. Fehlt ein Faktor 2 (z. B. 2h/g, Hin- und Rückweg)?';
  if (near(ratio, 4) || near(ratio, 0.25)) return 'Faktor 4 daneben – vermutlich wurde eine Größe **nicht oder doppelt quadriert**.';
  if (near(Math.abs(user), truth * truth, 0.03) || near(Math.abs(user) * Math.abs(user), Math.abs(truth), 0.03))
    return 'Es sieht aus, als wäre eine **Wurzel vergessen** oder zu viel gezogen worden.';
  if (near(user * truth, 1, 0.03)) return 'Du hast den **Kehrwert** berechnet. Prüfe, ob du nach der richtigen Größe umgestellt hast.';
  if (near(ratio, 180 / Math.PI) || near(ratio, Math.PI / 180)) return 'Verwechslung von **Grad und Bogenmaß** – Taschenrechnermodus prüfen!';
  if (near(ratio, 2 * Math.PI) || near(ratio, 1 / (2 * Math.PI))) return 'Faktor 2π daneben – **Frequenz f und Kreisfrequenz ω** verwechselt?';
  if (near(ratio, 9.81, 0.02) || near(ratio, 1 / 9.81, 0.02)) return 'Faktor g ≈ 9,81 daneben – **Masse und Gewichtskraft** verwechselt?';
  if (Math.abs(ratio - 1) < 0.08) return 'Sehr nah dran! Wahrscheinlich ein **Rundungsfehler** – runde erst am Ende.';
  if (Math.abs(user - truth) > 270 && Math.abs(user - truth - 273.15) < 1) return 'Differenz von 273 – **Celsius und Kelvin** verwechselt?';
  if (Math.abs(truth - user - 273.15) < 1) return 'Differenz von 273 – **Celsius und Kelvin** verwechselt?';
  return null;
}
