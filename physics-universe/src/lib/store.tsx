import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { localAdapter, type StorageAdapter } from './storage';
import { addDays, streakOf, today } from './dates';
import { levelOf } from './levels';
import { BADGES, type BadgeDef } from '../data/badges';
import type { ModuleId } from './types';

export interface LessonProgress {
  /** gelesene Abschnitte (Index 0–10) */
  read: number[];
  done: boolean;
  checkBest?: number;
  completedAt?: string;
}

export interface ReviewItem {
  box: number;
  due: string;
  lesson: string;
}

export interface ProgressState {
  v: 1;
  name: string;
  onboarded: boolean;
  createdAt: string;
  xp: number;
  xpByDay: Record<string, number>;
  activeDays: string[];
  goalMinutes: 15 | 30 | 60 | 90;
  planWeeks: 8 | 10 | 12;
  planStart: string;
  lessons: Record<string, LessonProgress>;
  topic: Record<string, { c: number; n: number; last: string }>;
  correctTotal: number;
  answeredTotal: number;
  quizScores: number[];
  tests: Record<string, number>;
  review: Record<string, ReviewItem>;
  mastered: string[];
  games: Record<string, { plays: number; best: number }>;
  sims: string[];
  badges: Record<string, string>;
  tutorQuestions: number;
  lastLesson?: string;
}

const KEY = 'physics-universe:v1';

export function initialState(): ProgressState {
  return {
    v: 1, name: '', onboarded: false, createdAt: today(), xp: 0, xpByDay: {}, activeDays: [], goalMinutes: 30, planWeeks: 12,
    planStart: today(), lessons: {}, topic: {}, correctTotal: 0, answeredTotal: 0, quizScores: [], tests: {}, review: {},
    mastered: [], games: {}, sims: [], badges: {}, tutorQuestions: 0,
  };
}

const BOX_DAYS = [1, 2, 4, 7, 14];

export interface Toast { id: number; title: string; text: string; icon: string }

interface Ctx {
  s: ProgressState;
  toasts: Toast[];
  dismiss(id: number): void;
  setName(name: string): void;
  setGoal(m: ProgressState['goalMinutes']): void;
  setPlanWeeks(w: ProgressState['planWeeks']): void;
  addXp(amount: number, reason?: string): void;
  readSection(lesson: string, idx: number): void;
  completeLesson(lesson: string, checkPct: number): void;
  /** Antwort auf Frage/Aufgabe protokollieren (Statistik, Wiederholung, XP) */
  answer(lesson: string, correct: boolean, reviewKey?: string, xp?: number): void;
  recordQuiz(pct: number): void;
  recordTest(key: string, pct: number): void;
  recordGame(id: string, score: number): void;
  markSim(id: string): void;
  master(ids: string[]): void;
  tutorAsked(): void;
  importState(json: string): boolean;
  reset(): void;
}

const StoreCtx = createContext<Ctx | null>(null);

function touch(s: ProgressState): ProgressState {
  const d = today();
  return s.activeDays.includes(d) ? s : { ...s, activeDays: [...s.activeDays, d].slice(-400) };
}

export function StoreProvider({ children, adapter = localAdapter }: { children: ReactNode; adapter?: StorageAdapter }) {
  const [s, setS] = useState<ProgressState>(() => ({ ...initialState(), ...(adapter.load<ProgressState>(KEY) ?? {}) }));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(1);

  useEffect(() => adapter.save(KEY, s), [s, adapter]);

  const pushToast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = toastId.current++;
    setToasts((ts) => [...ts, { ...t, id }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 4200);
  }, []);

  /** Zentrale Update-Funktion: prüft danach Erfolge und Level-ups. */
  const update = useCallback(
    (fn: (p: ProgressState) => ProgressState) => {
      setS((prev) => {
        let next = fn(prev);
        const earned: BadgeDef[] = [];
        for (const b of BADGES) {
          if (!next.badges[b.id] && b.check(next)) earned.push(b);
        }
        if (earned.length) {
          const badges = { ...next.badges };
          let bonus = 0;
          for (const b of earned) { badges[b.id] = today(); bonus += b.xp; }
          next = { ...next, badges, xp: next.xp + bonus, xpByDay: { ...next.xpByDay, [today()]: (next.xpByDay[today()] ?? 0) + bonus } };
          setTimeout(() => earned.forEach((b) => pushToast({ icon: b.icon, title: `Erfolg: ${b.name}`, text: `${b.desc} (+${b.xp} XP)` })), 0);
        }
        const l0 = levelOf(prev.xp).level, l1 = levelOf(next.xp).level;
        if (l1 > l0) setTimeout(() => pushToast({ icon: '🚀', title: `Level ${l1} erreicht!`, text: `Neuer Rang: ${levelOf(next.xp).rank}` }), 0);
        return next;
      });
    },
    [pushToast],
  );

  const gain = (p: ProgressState, xp: number): ProgressState => {
    const d = today();
    return touch({ ...p, xp: p.xp + xp, xpByDay: { ...p.xpByDay, [d]: (p.xpByDay[d] ?? 0) + xp } });
  };

  const api = useMemo<Omit<Ctx, 's' | 'toasts'>>(
    () => ({
      dismiss: (id) => setToasts((ts) => ts.filter((x) => x.id !== id)),
      setName: (name) => update((p) => ({ ...p, name: name.trim().slice(0, 40), onboarded: true })),
      setGoal: (m) => update((p) => ({ ...p, goalMinutes: m })),
      setPlanWeeks: (w) => update((p) => ({ ...p, planWeeks: w })),
      addXp: (amount) => update((p) => gain(p, amount)),
      readSection: (lesson, idx) =>
        update((p) => {
          const lp = p.lessons[lesson] ?? { read: [], done: false };
          if (lp.read.includes(idx)) return { ...p, lastLesson: lesson };
          return gain({ ...p, lastLesson: lesson, lessons: { ...p.lessons, [lesson]: { ...lp, read: [...lp.read, idx] } } }, 3);
        }),
      completeLesson: (lesson, pct) =>
        update((p) => {
          const lp = p.lessons[lesson] ?? { read: [], done: false };
          const first = !lp.done;
          const nlp: LessonProgress = { ...lp, done: true, checkBest: Math.max(lp.checkBest ?? 0, pct), completedAt: lp.completedAt ?? today() };
          return gain({ ...p, lessons: { ...p.lessons, [lesson]: nlp } }, first ? 50 : 5);
        }),
      answer: (lesson, correct, reviewKey, xp) =>
        update((p) => {
          const st = p.topic[lesson] ?? { c: 0, n: 0, last: today() };
          const review = { ...p.review };
          if (reviewKey) {
            const cur = review[reviewKey];
            if (!correct) review[reviewKey] = { box: 0, due: addDays(today(), 1), lesson };
            else if (cur) {
              const box = cur.box + 1;
              if (box >= BOX_DAYS.length) delete review[reviewKey];
              else review[reviewKey] = { ...cur, box, due: addDays(today(), BOX_DAYS[box]) };
            }
          }
          const next: ProgressState = {
            ...p, review,
            topic: { ...p.topic, [lesson]: { c: st.c + (correct ? 1 : 0), n: st.n + 1, last: today() } },
            correctTotal: p.correctTotal + (correct ? 1 : 0), answeredTotal: p.answeredTotal + 1,
          };
          return gain(next, correct ? (xp ?? 10) : 2);
        }),
      recordQuiz: (pct) => update((p) => ({ ...p, quizScores: [...p.quizScores, Math.round(pct)].slice(-60) })),
      recordTest: (key, pct) =>
        update((p) => gain({ ...p, tests: { ...p.tests, [key]: Math.max(p.tests[key] ?? 0, Math.round(pct)) }, quizScores: [...p.quizScores, Math.round(pct)].slice(-60) }, Math.round(pct / 2))),
      recordGame: (id, score) =>
        update((p) => {
          const g = p.games[id] ?? { plays: 0, best: 0 };
          return gain({ ...p, games: { ...p.games, [id]: { plays: g.plays + 1, best: Math.max(g.best, score) } } }, 5);
        }),
      markSim: (id) => update((p) => (p.sims.includes(id) ? p : gain({ ...p, sims: [...p.sims, id] }, 15))),
      master: (ids) => update((p) => ({ ...p, mastered: [...new Set([...p.mastered, ...ids])] })),
      tutorAsked: () => update((p) => touch({ ...p, tutorQuestions: p.tutorQuestions + 1 })),
      importState: (json) => {
        try {
          const data = JSON.parse(json) as ProgressState;
          if (data.v !== 1 || typeof data.xp !== 'number') return false;
          setS({ ...initialState(), ...data });
          return true;
        } catch {
          return false;
        }
      },
      reset: () => setS({ ...initialState(), onboarded: true }),
    }),
    [update],
  );

  const value = useMemo(() => ({ s, toasts, ...api }), [s, toasts, api]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('StoreProvider fehlt');
  return c;
}

// ───────── abgeleitete Kennzahlen ─────────

export function streak(s: ProgressState) {
  return streakOf(s.activeDays);
}

export function todayXp(s: ProgressState) {
  return s.xpByDay[today()] ?? 0;
}

export function dueReviews(s: ProgressState) {
  const d = today();
  return Object.entries(s.review).filter(([, r]) => r.due <= d);
}

export function accuracy(s: ProgressState, lessonIds: string[]) {
  let c = 0, n = 0;
  for (const id of lessonIds) {
    const t = s.topic[id];
    if (t) { c += t.c; n += t.n; }
  }
  return n ? c / n : null;
}

export function moduleProgress(s: ProgressState, lessonIds: string[]) {
  if (!lessonIds.length) return 0;
  return lessonIds.filter((id) => s.lessons[id]?.done).length / lessonIds.length;
}

export type { ModuleId };
