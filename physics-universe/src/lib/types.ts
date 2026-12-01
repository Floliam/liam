// Zentrale Datentypen der Lernplattform.

export type ModuleId = 'mathe' | 'mechanik' | 'elektro' | 'thermo' | 'wellen' | 'optik' | 'modern' | 'experiment';

/** 1 Anfänger · 2 Grundlagen · 3 Fortgeschritten · 4 Universität · 5 Prüfung */
export type Level = 1 | 2 | 3 | 4 | 5;

export interface Worked {
  q: string;
  steps: string[];
  a: string;
}

export interface McQuestion {
  id: string;
  lesson: string;
  level: Level;
  q: string;
  options: string[];
  correct: number;
  why: string;
}

export interface Lesson {
  id: string;
  module: ModuleId;
  title: string;
  covers: string[];
  minutes: number;
  /** 1. Einführung: Was ist das? */
  intro: string;
  /** 2. Intuitive Erklärung */
  intuition: string;
  /** 3. Physikalischer Hintergrund */
  background: string;
  /** 4. Mathematische Herleitung (Schritte) */
  derivation: string[];
  /** 5. Wichtige Formeln (LaTeX) */
  formulas: { name: string; tex: string }[];
  /** 6. Formelzeichen: [Symbol (TeX), Bedeutung, Einheit] */
  symbols: [string, string, string][];
  /** 7. Einfaches Beispiel */
  example: Worked;
  /** 8. Universitätsbeispiel */
  uniExample: Worked;
  /** 9. Typische Fehler */
  mistakes: string[];
  /** 11. Verständnischeck */
  check: Omit<McQuestion, 'id' | 'lesson'>[];
  /** Verweise auf Simulationen */
  sims?: string[];
  keywords?: string[];
}

export interface ModuleInfo {
  id: ModuleId;
  title: string;
  short: string;
  icon: string;
  color: string;
  description: string;
  prerequisites: ModuleId[];
}

export interface Given {
  sym: string;
  value: string;
  unit: string;
}

/** Eine konkret erzeugte Rechenaufgabe */
export interface Problem {
  genId: string;
  lesson: string;
  level: Level;
  title: string;
  text: string;
  given: Given[];
  find: string;
  formula: string;
  steps: string[];
  answer: number;
  unit: string;
  /** relative Toleranz, Standard 2 % */
  tol?: number;
  explanation: string;
  hints: string[];
}

export interface ProblemGen {
  id: string;
  lesson: string;
  level: Level;
  make: (r: Rng) => Problem;
}

export interface Rng {
  next(): number;
  int(a: number, b: number): number;
  pick<T>(arr: readonly T[]): T;
  range(a: number, b: number, step?: number): number;
}

export interface Formula {
  id: string;
  module: ModuleId;
  name: string;
  tex: string;
  meaning: string;
  vars: [string, string, string][];
  scope: string;
  example: string;
}
