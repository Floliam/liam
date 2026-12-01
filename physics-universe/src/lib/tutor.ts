/**
 * Regelbasierter Tutor – KEINE echte KI.
 * Erkennt Thema und Absicht über Schlüsselwörter und antwortet mit vorbereiteten
 * Inhalten aus den Lektionen, den Aufgabengeneratoren und der Fehleranalyse.
 *
 * Erweiterbarkeit: Eine echte KI-Anbindung implementiert dasselbe Interface
 * `TutorEngine` (z. B. als API-Aufruf) und wird in pages/Tutor.tsx ausgetauscht.
 */
import type { Lesson, Problem } from './types';
import { LESSONS, lessonById } from '../data/lessons';
import { FORMULAS } from '../data/formulas';
import { gensForLesson } from '../data/problems';
import { makeRng } from './rng';
import { isClose, parseNum, sig } from './format';
import { analyzeAnswer } from './analysis';

export type TutorLevel = 'einfach' | 'standard' | 'uni';

export interface TutorMsg {
  from: 'user' | 'tutor';
  text: string;
  formulas?: string[];
  steps?: string[];
  links?: { href: string; label: string }[];
}

export interface TutorCtx {
  lesson?: string;
  level: TutorLevel;
  alt: number;
  problem?: Problem;
  hint: number;
  tries: number;
}

export interface TutorEngine {
  respond(input: string, ctx: TutorCtx): { msgs: TutorMsg[]; ctx: TutorCtx };
}

const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');

export function detectLesson(text: string): Lesson | undefined {
  const t = norm(text);
  let best: Lesson | undefined, score = 0;
  for (const l of LESSONS) {
    let sc = 0;
    for (const k of l.keywords ?? []) if (t.includes(norm(k))) sc += 3 + k.length / 6;
    for (const c of l.covers) if (t.includes(norm(c))) sc += 4;
    for (const w of norm(l.title).split(/[^a-z0-9]+/)) if (w.length > 4 && t.includes(w)) sc += 1;
    if (sc > score) { score = sc; best = l; }
  }
  return score >= 3 ? best : undefined;
}

const has = (t: string, ...ws: string[]) => ws.some((w) => t.includes(w));

function explain(l: Lesson, level: TutorLevel): TutorMsg {
  const f = l.formulas.slice(0, level === 'einfach' ? 1 : 2).map((x) => x.tex);
  if (level === 'einfach') return { from: 'tutor', text: `**${l.title}** – ganz anschaulich:\n\n${l.intuition}`, formulas: f, links: [{ href: `/lektion/${l.id}`, label: 'Zur Lektion' }] };
  if (level === 'uni') return { from: 'tutor', text: `**${l.title}** (Uni-Niveau):\n\n${l.background}`, steps: l.derivation, formulas: l.formulas.map((x) => x.tex), links: [{ href: `/lektion/${l.id}`, label: 'Zur Lektion' }] };
  return { from: 'tutor', text: `**${l.title}**\n\n${l.intro}\n\n${l.background}`, formulas: f, links: [{ href: `/lektion/${l.id}`, label: 'Zur Lektion' }] };
}

function alternative(l: Lesson, k: number): TutorMsg {
  const variants: TutorMsg[] = [
    { from: 'tutor', text: `Versuchen wir es mit einem Bild:\n\n${l.intuition}` },
    { from: 'tutor', text: `Am konkreten Beispiel: ${l.example.q}`, steps: [...l.example.steps, `Ergebnis: ${l.example.a}`] },
    { from: 'tutor', text: `Von der anderen Seite – worauf man achten muss. Typische Fehler bei „${l.title}“:`, steps: l.mistakes },
    { from: 'tutor', text: `Formal betrachtet (Herleitung):`, steps: l.derivation },
    { from: 'tutor', text: `Ein anspruchsvolleres Beispiel: ${l.uniExample.q}`, steps: [...l.uniExample.steps, `Ergebnis: ${l.uniExample.a}`] },
  ];
  return variants[k % variants.length];
}

function newProblem(l: Lesson, level: TutorLevel): Problem | undefined {
  const gens = gensForLesson(l.id);
  if (!gens.length) return undefined;
  const sorted = [...gens].sort((a, b) => a.level - b.level);
  const g = level === 'einfach' ? sorted[0] : level === 'uni' ? sorted[sorted.length - 1] : sorted[Math.floor(sorted.length / 2)];
  return g.make(makeRng());
}

function findUnit(t: string): TutorMsg | undefined {
  const m = /einheit (?:von|der|des|fur|für)?\s*(?:der |die |das |dem )?([a-zäöü\- ]{3,30})/.exec(t);
  if (!m) return undefined;
  const q = m[1].trim().replace(/\?$/, '');
  for (const f of FORMULAS) for (const [sym, mean, unit] of f.vars) {
    if (unit && unit !== '–' && norm(mean).includes(q)) return { from: 'tutor', text: `Die Größe **${mean}** ($${sym}$) hat die SI-Einheit **${unit}**. Sie taucht z. B. in „${f.name}“ auf:`, formulas: [f.tex] };
  }
  for (const l of LESSONS) for (const [sym, mean, unit] of l.symbols) {
    if (unit && unit !== '–' && norm(mean).includes(q)) return { from: 'tutor', text: `**${mean}** ($${sym}$) wird in **${unit}** gemessen (Lektion „${l.title}“).` };
  }
  return undefined;
}

export const ruleTutor: TutorEngine = {
  respond(input, ctx0) {
    const t = norm(input.trim());
    let ctx = { ...ctx0 };
    const out: TutorMsg[] = [];
    const say = (m: Omit<TutorMsg, 'from'>) => out.push({ from: 'tutor', ...m });

    // Schwierigkeit anpassen
    if (has(t, 'einfacher', 'leichter', 'zu schwer', 'kompliziert')) {
      ctx.level = ctx.level === 'uni' ? 'standard' : 'einfach';
      say({ text: `Okay, ich erkläre ab jetzt **${ctx.level === 'einfach' ? 'einfacher' : 'auf Standardniveau'}**.` });
      const l = ctx.lesson ? lessonById(ctx.lesson) : undefined;
      if (l) out.push(explain(l, ctx.level));
      return { msgs: out, ctx };
    }
    if (has(t, 'schwerer', 'anspruchsvoller', 'genauer', 'tiefer', 'uni-niveau', 'uniniveau', 'herleitung')) {
      ctx.level = 'uni';
      const l = ctx.lesson ? lessonById(ctx.lesson) : undefined;
      say({ text: 'Gern – jetzt auf **Universitätsniveau** mit Herleitung.' });
      if (l) out.push(explain(l, 'uni'));
      return { msgs: out, ctx };
    }

    // Aktive Aufgabe: Zahl, Hinweis, Lösung
    const p = ctx.problem;
    const num = parseNum(input.replace(/[a-zA-Zµ°%²³/·]+$/g, ''));
    if (p && isFinite(num) && /^[\s\d.,eE+\-−·×*^()]+[a-zA-Zµ°%²³/·]*$/.test(input.trim())) {
      if (isClose(num, p.answer, p.tol ?? 0.02)) {
        say({ text: `✅ **Richtig!** ${sig(p.answer, 4)} ${p.unit}. ${p.explanation}`, steps: p.steps });
        ctx = { ...ctx, problem: undefined, hint: 0, tries: 0 };
        say({ text: 'Möchtest du eine **neue Aufgabe** oder soll ich etwas anderes erklären?' });
      } else {
        ctx.tries++;
        const a = analyzeAnswer(num, p.answer);
        say({ text: `Noch nicht richtig. ${a ?? 'Prüfe deinen Rechenweg Schritt für Schritt.'}${ctx.tries >= 2 ? ' Tipp: Frag nach einem **Hinweis** oder lass dir die **Lösung** zeigen.' : ''}` });
      }
      return { msgs: out, ctx };
    }
    if (p && has(t, 'hinweis', 'tipp', 'hilfe', 'weiss nicht', 'keine ahnung', 'wie fange')) {
      if (ctx.hint < p.hints.length) { say({ text: `💡 Hinweis ${ctx.hint + 1}: ${p.hints[ctx.hint]}` }); ctx.hint++; }
      else say({ text: 'Mehr Hinweise habe ich nicht – du kannst dir jetzt die **Lösung** zeigen lassen.' });
      return { msgs: out, ctx };
    }
    if (p && has(t, 'losung', 'loesung', 'auflosen', 'aufgeben', 'zeig')) {
      say({ text: `Hier ist der vollständige Lösungsweg. Ergebnis: **${sig(p.answer, 4)} ${p.unit}**`, formulas: [p.formula], steps: p.steps });
      say({ text: p.explanation });
      ctx = { ...ctx, problem: undefined, hint: 0, tries: 0 };
      return { msgs: out, ctx };
    }

    // Thema erkennen
    const found = detectLesson(input);
    if (found && found.id !== ctx.lesson) ctx = { ...ctx, lesson: found.id, alt: 0 };
    const l = ctx.lesson ? lessonById(ctx.lesson) : undefined;

    const unit = has(t, 'einheit') ? findUnit(t) : undefined;
    if (unit) { out.push(unit); return { msgs: out, ctx }; }

    if (has(t, 'aufgabe', 'ubung', 'uebung', 'uben', 'trainieren', 'rechnen', 'teste mich', 'abfragen')) {
      if (!l) { say({ text: 'Zu welchem Thema möchtest du eine Aufgabe? Zum Beispiel „Aufgabe zum freien Fall“ oder „Übung Kondensator“.' }); return { msgs: out, ctx }; }
      const np = newProblem(l, ctx.level);
      if (!np) { say({ text: `Zu „${l.title}“ habe ich keine Rechenaufgaben, aber eine Verständnisfrage: ${l.check[0].q}`, steps: l.check[0].options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`) }); say({ text: `Auflösung: ${l.check[0].why}` }); return { msgs: out, ctx }; }
      ctx = { ...ctx, problem: np, hint: 0, tries: 0 };
      say({ text: `📝 **${np.title}** (${['', 'Anfänger', 'Grundlagen', 'Fortgeschritten', 'Uni', 'Prüfung'][np.level]})\n\n${np.text}\n\nGesucht: $${np.find}$${np.unit ? ` in ${np.unit}` : ''}. Schreib mir dein Ergebnis als Zahl – oder frag nach einem **Hinweis**.` });
      return { msgs: out, ctx };
    }
    if (l && has(t, 'anders', 'alternativ', 'versteh', 'nochmal', 'noch mal', 'nicht klar', 'verwirr', 'bild', 'analogie')) {
      out.push(alternative(l, ctx.alt)); ctx.alt++;
      return { msgs: out, ctx };
    }
    if (l && has(t, 'formel', 'gleichung', 'berechne ich', 'berechnet man')) {
      say({ text: `Die wichtigsten Formeln zu **${l.title}**:`, formulas: l.formulas.map((f) => f.tex), steps: l.symbols.map(([s, m, u]) => `$${s}$: ${m} [${u}]`) });
      return { msgs: out, ctx };
    }
    if (l && has(t, 'fehler', 'falle', 'achten', 'aufpassen')) {
      say({ text: `Typische Fehler bei **${l.title}**:`, steps: l.mistakes });
      return { msgs: out, ctx };
    }
    if (l && has(t, 'beispiel')) {
      const ex = ctx.level === 'uni' ? l.uniExample : l.example;
      say({ text: `Beispiel: ${ex.q}`, steps: [...ex.steps, `**Ergebnis:** ${ex.a}`] });
      return { msgs: out, ctx };
    }
    if (l && has(t, 'herleit', 'warum', 'wieso', 'beweis')) {
      say({ text: `Warum gilt das? Herleitung zu **${l.title}**:`, steps: l.derivation });
      return { msgs: out, ctx };
    }
    if (found || (l && has(t, 'erklar', 'was ist', 'was sind', 'wie funktioniert', 'was bedeutet', 'was heisst'))) {
      out.push(explain(l!, ctx.level));
      say({ text: 'Du kannst nachfragen: **Formeln**, **Beispiel**, **typische Fehler**, **Herleitung**, **anders erklären** oder **Aufgabe**.' });
      return { msgs: out, ctx };
    }
    if (has(t, 'hallo', 'hi ', 'hey', 'servus', 'moin', 'guten')) {
      say({ text: 'Hallo! 👋 Ich bin der regelbasierte Physik-Tutor. Frag mich z. B. „Was ist Impulserhaltung?“, „Formeln zum Kondensator“ oder „Gib mir eine Aufgabe zum schrägen Wurf“.' });
      return { msgs: out, ctx };
    }
    if (has(t, 'danke')) { say({ text: 'Gern geschehen! Weiter so. 🚀' }); return { msgs: out, ctx }; }
    say({
      text: 'Das habe ich leider nicht verstanden. Ich bin ein regelbasierter Tutor und erkenne Themen über Fachbegriffe. Versuche z. B.:',
      steps: ['„Erkläre mir die Lorentzkraft“', '„Formeln zur schiefen Ebene“', '„Aufgabe zum Ohmschen Gesetz“', '„Welche Einheit hat die Kapazität?“', '„Erklär es einfacher“ / „anders erklären“'],
    });
    return { msgs: out, ctx };
  },
};
