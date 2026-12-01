import type { ProgressState } from '../lib/store';
import { streakOf, longestStreak } from '../lib/dates';
import { levelOf } from '../lib/levels';
import { LESSONS } from './lessons';

export interface BadgeDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  xp: number;
  check: (s: ProgressState) => boolean;
}

const doneIn = (s: ProgressState, mod: string) => {
  const ls = LESSONS.filter((l) => l.module === mod);
  return ls.every((l) => s.lessons[l.id]?.done);
};
const doneCount = (s: ProgressState) => Object.values(s.lessons).filter((l) => l.done).length;
const best = (s: ProgressState) => Math.max(streakOf(s.activeDays), longestStreak(s.activeDays));

export const GAME_IDS = ['quiz', 'formel', 'lab', 'kraefte', 'speed', 'detektiv', 'puzzle'] as const;
export const SIM_IDS = ['freefall', 'projectile', 'spring', 'pendulum', 'forces', 'incline', 'circuit', 'capacitor', 'waves', 'gas'] as const;

export const BADGES: BadgeDef[] = [
  { id: 'first-lesson', name: 'Erster Schritt', desc: 'Erste Lektion abgeschlossen', icon: '🌱', xp: 20, check: (s) => doneCount(s) >= 1 },
  { id: 'tasks-10', name: 'Aufgabenlöser', desc: 'Erste 10 Aufgaben richtig gelöst', icon: '✅', xp: 30, check: (s) => s.correctTotal >= 10 },
  { id: 'tasks-100', name: 'Rechenmaschine', desc: '100 Aufgaben richtig gelöst', icon: '🧮', xp: 100, check: (s) => s.correctTotal >= 100 },
  { id: 'tasks-500', name: 'Unermüdlich', desc: '500 Aufgaben richtig gelöst', icon: '🏋️', xp: 250, check: (s) => s.correctTotal >= 500 },
  { id: 'perfect-test', name: 'Perfektion', desc: '100 % in einem Kapiteltest', icon: '💯', xp: 80, check: (s) => Object.entries(s.tests).some(([k, v]) => k.startsWith('modul:') && v >= 100) },
  { id: 'exam-pass', name: 'Klausurreif', desc: 'Klausursimulation mit ≥ 50 % bestanden', icon: '🎓', xp: 100, check: (s) => (s.tests['klausur'] ?? 0) >= 50 },
  { id: 'streak-3', name: 'Dranbleiber', desc: '3 Tage Lernserie', icon: '🔥', xp: 30, check: (s) => best(s) >= 3 },
  { id: 'streak-7', name: 'Wochenserie', desc: '7 Tage Lernserie', icon: '⚡', xp: 70, check: (s) => best(s) >= 7 },
  { id: 'streak-30', name: 'Eiserne Disziplin', desc: '30 Tage Lernserie', icon: '🏆', xp: 300, check: (s) => best(s) >= 30 },
  { id: 'formulas-50', name: 'Formel-Meister', desc: '50 Formeln gemeistert', icon: '📐', xp: 100, check: (s) => s.mastered.length >= 50 },
  { id: 'math-done', name: 'Mathe-Fundament', desc: 'Alle Mathe-Lektionen abgeschlossen', icon: '∑', xp: 120, check: (s) => doneIn(s, 'mathe') },
  { id: 'mech-done', name: 'Newtons Erbe', desc: 'Alle Mechanik-Level abgeschlossen', icon: '⚙️', xp: 150, check: (s) => doneIn(s, 'mechanik') },
  { id: 'elektro-done', name: 'Hochspannung', desc: 'Alle E-Lehre-Lektionen abgeschlossen', icon: '⚡', xp: 150, check: (s) => doneIn(s, 'elektro') },
  { id: 'all-done', name: 'Physik-Universum', desc: 'Alle Lektionen abgeschlossen', icon: '🌌', xp: 500, check: (s) => LESSONS.every((l) => s.lessons[l.id]?.done) },
  { id: 'sims-5', name: 'Experimentator', desc: '5 Simulationen ausprobiert', icon: '🧪', xp: 40, check: (s) => s.sims.length >= 5 },
  { id: 'sims-all', name: 'Laborleitung', desc: 'Alle 10 Simulationen ausprobiert', icon: '🔬', xp: 100, check: (s) => SIM_IDS.every((id) => s.sims.includes(id)) },
  { id: 'gamer', name: 'Spielkind', desc: 'Alle 7 Lernspiele gespielt', icon: '🎮', xp: 80, check: (s) => GAME_IDS.every((g) => (s.games[g]?.plays ?? 0) > 0) },
  { id: 'quiz-perfect', name: 'Quiz-Champion', desc: 'Physics Quiz Arena fehlerfrei', icon: '👑', xp: 60, check: (s) => (s.games['quiz']?.best ?? 0) >= 100 },
  { id: 'speed-15', name: 'Kopfrechen-Blitz', desc: '15 richtige in Speed Calculation', icon: '⏱️', xp: 60, check: (s) => (s.games['speed']?.best ?? 0) >= 15 },
  { id: 'level-5', name: 'Aufsteiger', desc: 'Level 5 erreicht', icon: '⭐', xp: 0, check: (s) => levelOf(s.xp).level >= 5 },
  { id: 'level-10', name: 'Sternenstaub', desc: 'Level 10 erreicht', icon: '🌟', xp: 0, check: (s) => levelOf(s.xp).level >= 10 },
  { id: 'curious', name: 'Neugierig', desc: '5 Fragen an den Tutor gestellt', icon: '💬', xp: 25, check: (s) => s.tutorQuestions >= 5 },
];
