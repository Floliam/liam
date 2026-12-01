export const SIM_META: Record<string, { title: string; icon: string; desc: string; module: string; lesson: string }> = {
  freefall: { title: 'Freier Fall', icon: '🪂', desc: 'Fallhöhe, Erdbeschleunigung und Luftwiderstand variieren.', module: 'Mechanik', lesson: 'k-beschleunigt' },
  projectile: { title: 'Schräger Wurf', icon: '🏀', desc: 'Winkel, Geschwindigkeit und Abwurfhöhe – Bahn, Weite und Höhe.', module: 'Mechanik', lesson: 'k-wurf' },
  spring: { title: 'Federpendel', icon: '🌀', desc: 'Masse, Federkonstante und Dämpfung – harmonische & gedämpfte Schwingung.', module: 'Mechanik', lesson: 'k-schwingung' },
  pendulum: { title: 'Fadenpendel', icon: '🕰️', desc: 'Länge, g und Auslenkung – exakte Lösung vs. Kleinwinkelnäherung.', module: 'Mechanik', lesson: 'k-schwingung' },
  forces: { title: 'Kräfteaddition', icon: '➕', desc: 'Kraftvektoren ziehen, Resultierende und Gleichgewicht finden.', module: 'Mechanik', lesson: 'k-kraefte' },
  incline: { title: 'Schiefe Ebene', icon: '📐', desc: 'Neigung, Haft- und Gleitreibung – rutscht der Klotz?', module: 'Mechanik', lesson: 'k-kraefte' },
  circuit: { title: 'Stromkreise', icon: '🔌', desc: 'Reihen-, Parallel- und gemischte Schaltungen mit Strömen und Spannungen.', module: 'E-Lehre', lesson: 'e-schaltungen' },
  capacitor: { title: 'Kondensator', icon: '🔋', desc: 'Laden und Entladen im RC-Kreis, Zeitkonstante τ = RC.', module: 'E-Lehre', lesson: 'e-kondensator' },
  waves: { title: 'Wellen & Interferenz', icon: '🌊', desc: 'Superposition, stehende Wellen und Zwei-Quellen-Interferenz.', module: 'Wellen', lesson: 'w-interferenz' },
  gas: { title: 'Ideales Gas', icon: '🎈', desc: 'Druck, Volumen, Temperatur – Teilchenmodell und pV-Diagramm.', module: 'Thermo', lesson: 't-gas' },
};
