import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { LESSONS, QUESTIONS } from '../src/data/lessons';
import { GENERATORS } from '../src/data/problems';
import { FORMULAS } from '../src/data/formulas';
import { BLANKS, REARRANGE, DETECTIVE } from '../src/games/data';
import { makeRng } from '../src/lib/rng';
import { analyzeAnswer } from '../src/lib/analysis';
import { parseNum, isClose } from '../src/lib/format';
import { buildPlan, ORDERED_LESSONS } from '../src/lib/plan';
import { solve } from '../src/sims/Circuit';
import { ruleTutor, detectLesson } from '../src/lib/tutor';
import { quickQuestion } from '../src/games/SpeedCalc';

/** Prüft alle $…$-Abschnitte eines Textes mit KaTeX im strikten Fehlermodus */
function checkInline(text: string, where: string) {
  const parts = text.match(/\$[^$]+\$/g) ?? [];
  for (const p of parts) {
    try { katex.renderToString(p.slice(1, -1), { throwOnError: true, strict: 'ignore' }); }
    catch (e) { throw new Error(`${where}: ${p} → ${(e as Error).message}`); }
  }
  expect((text.match(/\$/g) ?? []).length % 2, `${where}: ungerade Anzahl $ in "${text}"`).toBe(0);
}
function checkTex(tex: string, where: string) {
  try { katex.renderToString(tex, { throwOnError: true, strict: 'ignore', displayMode: true }); }
  catch (e) { throw new Error(`${where}: ${tex} → ${(e as Error).message}`); }
}

describe('Lehrplan-Inhalte', () => {
  it('hat alle 8 Module mit vollständigen Lektionen', () => {
    expect(new Set(LESSONS.map((l) => l.module)).size).toBe(8);
    expect(LESSONS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      for (const k of ['intro', 'intuition', 'background'] as const) expect(l[k].length, `${l.id}.${k}`).toBeGreaterThan(40);
      expect(l.derivation.length, l.id).toBeGreaterThan(0);
      expect(l.formulas.length, l.id).toBeGreaterThan(0);
      expect(l.symbols.length, l.id).toBeGreaterThan(0);
      expect(l.mistakes.length, l.id).toBeGreaterThan(1);
      expect(l.check.length, l.id).toBeGreaterThanOrEqual(3);
      for (const c of l.check) { expect(c.correct).toBeLessThan(c.options.length); expect(c.options.length).toBeGreaterThanOrEqual(2); }
    }
  });

  it('rendert jede Formel und jeden Inline-Ausdruck fehlerfrei mit KaTeX', () => {
    for (const l of LESSONS) {
      const texts = [l.intro, l.intuition, l.background, ...l.derivation, l.example.q, ...l.example.steps, l.example.a, l.uniExample.q, ...l.uniExample.steps, l.uniExample.a, ...l.mistakes,
        ...l.check.flatMap((c) => [c.q, c.why, ...c.options])];
      texts.forEach((t, i) => checkInline(t, `${l.id}[${i}]`));
      l.formulas.forEach((f) => checkTex(f.tex, `${l.id}:${f.name}`));
      l.symbols.forEach(([s]) => checkTex(s, `${l.id}:symbol`));
    }
    for (const f of FORMULAS) { checkTex(f.tex, f.id); checkInline(f.example, f.id); f.vars.forEach(([s]) => s && checkTex(s, f.id)); }
    BLANKS.forEach((b) => { checkTex(b.tex, b.name); b.options.forEach((o) => checkTex(o, b.name)); });
    REARRANGE.forEach((r) => { checkTex(r.from, r.from); r.options.forEach((o) => checkTex(o, r.from)); });
    DETECTIVE.forEach((d) => [d.task, d.why, ...d.steps].forEach((t) => checkInline(t, d.title)));
  });
});

describe('Aufgabengeneratoren', () => {
  it('liefern für 150 Zufallsseeds endliche Ergebnisse, gültiges LaTeX und vollständige Lösungswege', () => {
    expect(GENERATORS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(GENERATORS.map((g) => g.id)).size).toBe(GENERATORS.length);
    const lessonIds = new Set(LESSONS.map((l) => l.id));
    for (const g of GENERATORS) {
      expect(lessonIds.has(g.lesson), `${g.id} → ${g.lesson}`).toBe(true);
      for (let s = 1; s <= 150; s++) {
        const p = g.make(makeRng(s * 7919));
        expect(Number.isFinite(p.answer), `${g.id} seed ${s}`).toBe(true);
        expect(p.steps.length).toBeGreaterThan(0);
        expect(p.hints.length).toBeGreaterThan(0);
        if (s <= 5) {
          checkInline(p.text, g.id); p.steps.forEach((t) => checkInline(t, g.id)); checkTex(p.formula, g.id); checkTex(p.find, g.id);
          p.given.forEach((x) => checkTex(`${x.sym} = ${x.value}`, g.id));
        }
      }
    }
  });

  it('rechnen physikalisch korrekt (Stichproben gegen unabhängige Werte)', () => {
    const find = (id: string) => GENERATORS.find((g) => g.id === id)!;
    // Freier Fall: t = sqrt(2h/g)
    const p = find('fall-time').make(makeRng(3));
    const h = parseNum(p.given[0].value.replace('{,}', ','));
    expect(p.answer).toBeCloseTo(Math.sqrt((2 * h) / 9.81), 6);
    // Carnot zwischen T_H und T_K
    const c = find('carnot').make(makeRng(5));
    const [TH, TK] = c.given.map((x) => parseNum(x.value.replace('{,}', ',')));
    expect(c.answer).toBeCloseTo(1 - TK / TH, 9);
    // Photonenenergie 500 nm ≈ 2,48 eV
    for (let s = 0; s < 40; s++) { const q = find('photon-eV').make(makeRng(s)); const l = parseNum(q.given[0].value); expect(q.answer * l).toBeCloseTo(1239.84, 1); }
  });
});

describe('Hilfsfunktionen', () => {
  it('parst deutsche und wissenschaftliche Zahlen', () => {
    expect(parseNum('3,5')).toBe(3.5);
    expect(parseNum('1.6e-19')).toBeCloseTo(1.6e-19);
    expect(parseNum('2,5·10^-3')).toBeCloseTo(0.0025);
    expect(parseNum('-4')).toBe(-4);
    expect(Number.isNaN(parseNum('abc'))).toBe(true);
    expect(isClose(9.8, 9.81)).toBe(true);
    expect(isClose(9.0, 9.81)).toBe(false);
  });
  it('erkennt typische Fehlermuster', () => {
    expect(analyzeAnswer(-5, 5)).toMatch(/Vorzeichen/);
    expect(analyzeAnswer(500, 5)).toMatch(/10\^\{2\}/);
    expect(analyzeAnswer(10, 5)).toMatch(/doppelt/);
    expect(analyzeAnswer(25, 5)).toMatch(/Wurzel|quadriert/);
    expect(analyzeAnswer(0.2, 5)).toMatch(/Kehrwert/);
  });
  it('baut einen vollständigen Lernplan', () => {
    for (const w of [8, 10, 12]) {
      const plan = buildPlan(w);
      expect(plan).toHaveLength(w);
      expect(plan.flatMap((x) => x.lessons)).toHaveLength(ORDERED_LESSONS.length);
      expect(plan[w - 1].exam).toBe(true);
      expect(plan[0].lessons[0].module).toBe('mathe');
    }
  });
  it('löst Stromkreise nach Kirchhoff', () => {
    const r = solve('reihe', 12, [10, 20, 30]); expect(r.I).toBeCloseTo(0.2); expect(r.parts.reduce((a, p) => a + p.U, 0)).toBeCloseTo(12);
    const p = solve('parallel', 12, [6, 3, 2]); expect(p.Rg).toBeCloseTo(1); expect(p.I).toBeCloseTo(12);
    const g = solve('gemischt', 24, [4, 6, 12]); expect(g.I).toBeCloseTo(3); expect(g.parts[2].I).toBeCloseTo(1);
  });
  it('Tutor erkennt Themen und gibt Hinweise statt sofort Lösungen', () => {
    expect(detectLesson('Was ist die Lorentzkraft?')?.id).toBe('e-magnet');
    expect(detectLesson('Erkläre den Doppler-Effekt')?.id).toBe('w-schall');
    expect(detectLesson('Wie funktioniert der Carnot-Prozess')?.id).toBe('t-carnot');
    let ctx = { level: 'standard' as const, alt: 0, hint: 0, tries: 0 } as Parameters<typeof ruleTutor.respond>[1];
    let r = ruleTutor.respond('Gib mir eine Aufgabe zum freien Fall', ctx); ctx = r.ctx;
    expect(ctx.problem).toBeDefined();
    r = ruleTutor.respond('Hinweis', ctx); ctx = r.ctx;
    expect(r.msgs[0].text).toMatch(/Hinweis 1/);
    r = ruleTutor.respond(String(ctx.problem!.answer * 10), ctx); ctx = r.ctx;
    expect(r.msgs[0].text).toMatch(/Noch nicht richtig/);
    r = ruleTutor.respond(String(ctx.problem!.answer).replace('.', ','), ctx);
    expect(r.msgs[0].text).toMatch(/Richtig/);
  });
  it('Speed-Calculation-Fragen sind endlich', () => {
    const rng = makeRng(1);
    for (let i = 0; i < 500; i++) { const q = quickQuestion(rng, 1 + (i % 5)); expect(Number.isFinite(q.answer)).toBe(true); checkInline(q.text, 'speed'); }
  });
  it('Fragenpool ist eindeutig', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  });
});
