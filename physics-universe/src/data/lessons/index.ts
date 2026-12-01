import type { Lesson, McQuestion, ModuleId } from '../../lib/types';
import { MATHE } from './mathe';
import { MECHANIK } from './mechanik';
import { ELEKTRO } from './elektro';
import { THERMO } from './thermo';
import { WELLEN } from './wellen';
import { OPTIK } from './optik';
import { MODERN } from './modern';
import { EXPERIMENT } from './experiment';

export const LESSONS: Lesson[] = [...MATHE, ...MECHANIK, ...ELEKTRO, ...THERMO, ...WELLEN, ...OPTIK, ...MODERN, ...EXPERIMENT];

const byId = new Map(LESSONS.map((l) => [l.id, l]));
export const lessonById = (id: string) => byId.get(id);
export const lessonsOf = (m: ModuleId) => LESSONS.filter((l) => l.module === m);

/** Alle Verständnisfragen als Fragenpool (Quiz-Arena, Tests, Wiederholung). */
export const QUESTIONS: McQuestion[] = LESSONS.flatMap((l) =>
  l.check.map((c, i) => ({ ...c, id: `${l.id}#${i}`, lesson: l.id })),
);
const qById = new Map(QUESTIONS.map((q) => [q.id, q]));
export const questionById = (id: string) => qById.get(id);
