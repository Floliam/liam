import type { Lesson, ModuleId } from './types';
import { LESSONS } from '../data/lessons';
import type { ProgressState } from './store';
import { daysBetween, today } from './dates';
import { dueReviews } from './store';

/** Didaktische Reihenfolge: Mathe → Mechanik → Experiment → Wellen → E-Lehre → Thermo → Optik → Moderne */
export const PLAN_ORDER: ModuleId[] = ['mathe', 'mechanik', 'experiment', 'wellen', 'elektro', 'thermo', 'optik', 'modern'];

export const ORDERED_LESSONS: Lesson[] = PLAN_ORDER.flatMap((m) => LESSONS.filter((l) => l.module === m));

export interface PlanWeek {
  week: number;
  lessons: Lesson[];
  tests: ModuleId[];
  review: boolean;
  exam: boolean;
  focus: string;
}

export function buildPlan(weeks: number): PlanWeek[] {
  // letzte Woche: Wiederholung + Klausursimulation, Rest: Stoff
  const contentWeeks = weeks - 1;
  const totalMin = ORDERED_LESSONS.reduce((a, l) => a + l.minutes, 0);
  const perWeek = totalMin / contentWeeks;
  const plan: PlanWeek[] = Array.from({ length: weeks }, (_, i) => ({ week: i + 1, lessons: [], tests: [], review: i > 0, exam: i === weeks - 1, focus: '' }));
  let acc = 0;
  for (const l of ORDERED_LESSONS) {
    const w = Math.min(contentWeeks - 1, Math.floor((acc + l.minutes / 2) / perWeek));
    plan[w].lessons.push(l);
    acc += l.minutes;
  }
  // Kapiteltest in der Woche, in der ein Modul endet
  for (const m of PLAN_ORDER) {
    const last = [...plan].reverse().find((w) => w.lessons.some((l) => l.module === m));
    if (last) last.tests.push(m);
  }
  for (const w of plan) {
    const mods = [...new Set(w.lessons.map((l) => l.module))];
    w.focus = w.exam ? 'Gesamtwiederholung & Klausursimulation' : mods.map((m) => MOD_SHORT[m]).join(' + ');
  }
  return plan;
}

const MOD_SHORT: Record<ModuleId, string> = {
  mathe: 'Mathematik', mechanik: 'Mechanik', elektro: 'E-Lehre', thermo: 'Thermodynamik', wellen: 'Schwingungen & Wellen', optik: 'Optik', modern: 'Moderne Physik', experiment: 'Experimentalphysik',
};

export function currentWeek(s: ProgressState): number {
  return Math.max(0, Math.floor(daysBetween(s.planStart, today()) / 7));
}

/** Nächste nicht abgeschlossene Lektion in Lernplan-Reihenfolge */
export function nextLesson(s: ProgressState): Lesson | undefined {
  return ORDERED_LESSONS.find((l) => !s.lessons[l.id]?.done);
}

/** Schwache Themen: Trefferquote < 65 % bei mindestens 2 Antworten */
export function weakTopics(s: ProgressState): { lesson: Lesson; acc: number; n: number }[] {
  return ORDERED_LESSONS.map((l) => ({ lesson: l, t: s.topic[l.id] }))
    .filter((x) => x.t && x.t.n >= 2 && x.t.c / x.t.n < 0.65)
    .map((x) => ({ lesson: x.lesson, acc: x.t!.c / x.t!.n, n: x.t!.n }))
    .sort((a, b) => a.acc - b.acc);
}

export interface SessionItem {
  kind: 'review' | 'weak' | 'lesson' | 'practice' | 'test';
  title: string;
  minutes: number;
  href: string;
  detail: string;
}

/** Heutige Lerneinheit für das gewählte Zeitbudget */
export function todaySession(s: ProgressState, budget: number): SessionItem[] {
  const items: SessionItem[] = [];
  let left = budget;
  const due = dueReviews(s);
  if (due.length) {
    const m = Math.min(10, Math.max(5, due.length * 2));
    items.push({ kind: 'review', title: `${due.length} Wiederholungsaufgaben`, minutes: m, href: '/ueben/wiederholung', detail: 'Spaced Repetition – fällige Fragen festigen' });
    left -= m;
  }
  const weak = weakTopics(s)[0];
  if (weak && left >= 10) {
    items.push({ kind: 'weak', title: `Schwäche trainieren: ${weak.lesson.title}`, minutes: 10, href: `/ueben/thema/${weak.lesson.id}`, detail: `Trefferquote bisher ${Math.round(weak.acc * 100)} %` });
    left -= 10;
  }
  const pending = ORDERED_LESSONS.filter((l) => !s.lessons[l.id]?.done);
  for (const l of pending) {
    if (left < Math.min(10, l.minutes * 0.6)) break;
    items.push({ kind: 'lesson', title: l.title, minutes: Math.min(l.minutes, left), href: `/lektion/${l.id}`, detail: left >= l.minutes ? 'Lektion komplett' : 'Lektion beginnen (Rest morgen)' });
    left -= l.minutes;
    if (items.filter((i) => i.kind === 'lesson').length >= 3) break;
  }
  if (left >= 10) {
    const last = ORDERED_LESSONS.filter((l) => s.lessons[l.id]?.done).slice(-1)[0];
    if (last) items.push({ kind: 'practice', title: `Übungsaufgaben: ${last.title}`, minutes: Math.min(left, 15), href: `/ueben/thema/${last.id}`, detail: 'Gelerntes direkt anwenden' });
  }
  if (!items.length && pending.length) {
    const l = pending[0];
    items.push({ kind: 'lesson', title: l.title, minutes: budget, href: `/lektion/${l.id}`, detail: 'Ersten Teil der Lektion bearbeiten' });
  }
  if (!items.length) items.push({ kind: 'test', title: 'Klausursimulation', minutes: budget, href: '/test/klausur', detail: 'Alle Lektionen erledigt – teste dich!' });
  return items;
}
