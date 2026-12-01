import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { MODULES, moduleById } from '../data/modules';
import { LESSONS, QUESTIONS, lessonById } from '../data/lessons';
import { GENERATORS } from '../data/problems';
import { useStore } from '../lib/store';
import { makeRng, shuffle } from '../lib/rng';
import { isClose, parseNum, sig } from '../lib/format';
import { analyzeAnswer } from '../lib/analysis';
import { FormulaBox, LevelPill, PageHeader, ProgressBar, Rich, Tex } from '../components/ui';
import type { McQuestion, Problem, Rng } from '../lib/types';
import NotFound from './NotFound';

type Item = { kind: 'mc'; q: McQuestion } | { kind: 'num'; p: Problem };

function pickN<T>(arr: T[], n: number, r: Rng) { return shuffle(arr, r).slice(0, n); }

function build(kind: string, arg: string | undefined, r: Rng): { title: string; items: Item[]; minutes: number | null; key: string } | null {
  if (kind === 'modul' && arg) {
    const m = MODULES.find((x) => x.id === arg); if (!m) return null;
    const lids = new Set(LESSONS.filter((l) => l.module === m.id).map((l) => l.id));
    const mc = pickN(QUESTIONS.filter((q) => lids.has(q.lesson)), 8, r).map((q) => ({ kind: 'mc' as const, q }));
    const num = pickN(GENERATORS.filter((g) => lids.has(g.lesson)), 4, r).map((g) => ({ kind: 'num' as const, p: g.make(r) }));
    return { title: `Abschlusstest: ${m.title}`, items: shuffle([...mc, ...num], r), minutes: null, key: `modul:${m.id}` };
  }
  if (kind === 'gemischt') {
    const mc = pickN(QUESTIONS, 8, r).map((q) => ({ kind: 'mc' as const, q }));
    const num = pickN(GENERATORS, 7, r).map((g) => ({ kind: 'num' as const, p: g.make(r) }));
    return { title: 'Gemischte Prüfung', items: shuffle([...mc, ...num], r), minutes: null, key: 'gemischt' };
  }
  if (kind === 'klausur') {
    const mc = pickN(QUESTIONS.filter((q) => q.level >= 2), 6, r).map((q) => ({ kind: 'mc' as const, q }));
    // je Modul höchstens 2 Rechenaufgaben, bevorzugt Uni-/Prüfungsniveau
    const hard = shuffle(GENERATORS.filter((g) => g.level >= 3), r);
    const per: Record<string, number> = {}; const num: Item[] = [];
    for (const g of hard) { const mod = lessonById(g.lesson)!.module; if ((per[mod] ?? 0) < 2 && num.length < 10) { per[mod] = (per[mod] ?? 0) + 1; num.push({ kind: 'num', p: g.make(r) }); } }
    return { title: 'Klausursimulation · 1. Semester', items: [...num, ...mc], minutes: 60, key: 'klausur' };
  }
  return null;
}

const GRADES: [number, string][] = [[95, '1,0'], [90, '1,3'], [85, '1,7'], [80, '2,0'], [75, '2,3'], [70, '2,7'], [65, '3,0'], [60, '3,3'], [55, '3,7'], [50, '4,0'], [0, '5,0']];
const grade = (pct: number) => GRADES.find(([g]) => pct >= g)![1];

export default function TestPage({ kind, arg }: { kind: string; arg?: string }) {
  const { answer, recordTest } = useStore();
  const [seed] = useState(() => Date.now());
  const test = useMemo(() => build(kind, arg, makeRng(seed)), [kind, arg, seed]);
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [ans, setAns] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [left, setLeft] = useState((test?.minutes ?? 0) * 60);
  const [warn, setWarn] = useState(false);

  useEffect(() => {
    if (!started || submitted || !test?.minutes) return;
    const id = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(id);
  }, [started, submitted, test]);

  const items = test?.items ?? [];
  const isRight = (it: Item, a: string | undefined) => (a === undefined || a === '' ? false : it.kind === 'mc' ? Number(a) === it.q.correct : isClose(parseNum(a), it.p.answer, it.p.tol ?? 0.02));

  const submit = () => {
    if (submitted || !test) return;
    setSubmitted(true);
    let ok = 0;
    items.forEach((it, i) => {
      const r = isRight(it, ans[i]); if (r) ok++;
      if (it.kind === 'mc') answer(it.q.lesson, r, `mc:${it.q.id}`, 8);
      else answer(it.p.lesson, r, `gen:${it.p.genId}`, 10 + 3 * it.p.level);
    });
    recordTest(test.key, (ok / items.length) * 100);
    window.scrollTo({ top: 0 });
  };
  useEffect(() => { if (left <= 0 && started && test?.minutes && !submitted) submit(); });

  if (!test) return <NotFound />;

  const back = kind === 'modul' && arg ? { href: `/modul/${arg}`, label: moduleById(arg as never)?.title ?? 'Modul' } : { href: '/ueben', label: 'Üben' };

  if (!started) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader back={back} title={test.title} />
        <div className="glass space-y-4 p-6">
          <ul className="space-y-2 text-slate-300">
            <li>📝 {items.length} Aufgaben: {items.filter((i) => i.kind === 'num').length} Rechenaufgaben, {items.filter((i) => i.kind === 'mc').length} Verständnisfragen</li>
            <li>{test.minutes ? `⏱ Zeitlimit: ${test.minutes} Minuten – bei Ablauf wird automatisch abgegeben` : '⏱ Kein Zeitlimit'}</li>
            <li>🧮 Zahlenwerte sind zufällig – jeder Durchlauf ist anders. Toleranz: ±2 %.</li>
            <li>🚫 Keine Hinweise. Antworten bis zur Abgabe änderbar.</li>
            <li>📊 Danach: Punktzahl{test.minutes ? ', Note' : ''}, Musterlösungen und Fehleranalyse.</li>
          </ul>
          <button type="button" className="btn-primary w-full" onClick={() => setStarted(true)}>Test starten</button>
        </div>
      </div>
    );
  }

  if (submitted) {
    const results = items.map((it, i) => isRight(it, ans[i]));
    const ok = results.filter(Boolean).length, pct = Math.round((ok / items.length) * 100);
    const byLesson: Record<string, { ok: number; n: number }> = {};
    items.forEach((it, i) => { const l = it.kind === 'mc' ? it.q.lesson : it.p.lesson; byLesson[l] ??= { ok: 0, n: 0 }; byLesson[l].n++; if (results[i]) byLesson[l].ok++; });
    const weak = Object.entries(byLesson).filter(([, v]) => v.ok < v.n).map(([l]) => lessonById(l)!);
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <PageHeader back={back} title="Auswertung" subtitle={test.title} />
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass p-6 text-center">
          <div className="text-5xl">{pct >= 90 ? '🏆' : pct >= 50 ? '🎉' : '📚'}</div>
          <div className="mt-2 font-display text-4xl font-bold text-white">{pct} %</div>
          <div className="text-slate-300">{ok} von {items.length} richtig{test.minutes ? ` · Note ${grade(pct)}` : ''}</div>
          <ProgressBar value={pct / 100} className="mx-auto mt-4 max-w-sm" color={pct >= 50 ? '#3ef0a8' : '#ff6b81'} />
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-primary" onClick={() => location.reload()}>Neuer Durchlauf</button>
            <a href="#/ueben" className="btn-ghost">Zum Üben</a>
          </div>
        </motion.div>
        {weak.length > 0 && (
          <div className="glass p-4">
            <h2 className="h-section mb-2">Fehleranalyse: Diese Themen wiederholen</h2>
            <div className="flex flex-wrap gap-2">{weak.map((l) => <a key={l.id} href={`#/lektion/${l.id}`} className="chip hover:text-white">📖 {l.title}</a>)}</div>
            <p className="mt-2 text-xs text-slate-400">Falsch beantwortete Aufgaben wurden in deine Wiederholung aufgenommen.</p>
          </div>
        )}
        {items.map((it, i) => <ReviewItem key={i} n={i + 1} it={it} a={ans[i]} ok={results[i]} />)}
      </div>
    );
  }

  const it = items[idx];
  const answered = Object.keys(ans).filter((k) => ans[+k] !== '').length;
  const mm = Math.floor(Math.max(0, left) / 60), ss = Math.max(0, left) % 60;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="sticky top-[53px] z-20 -mx-4 mb-4 flex items-center justify-between gap-3 border-b border-white/5 bg-space-950/85 px-4 py-2 backdrop-blur-xl lg:top-0">
        <span className="text-sm text-slate-300">Aufgabe <span className="font-mono text-white">{idx + 1}/{items.length}</span> · {answered} beantwortet</span>
        {test.minutes && <span className={`font-mono text-lg ${left < 300 ? 'text-rose-300' : 'text-white'}`}>⏱ {mm}:{String(ss).padStart(2, '0')}</span>}
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {items.map((_, i) => (
          <button key={i} type="button" onClick={() => setIdx(i)} aria-label={`Aufgabe ${i + 1}`}
            className={`h-9 w-9 rounded-lg text-xs font-semibold ${i === idx ? 'bg-neon-blue text-white' : ans[i] !== undefined && ans[i] !== '' ? 'bg-white/15 text-white' : 'bg-white/5 text-slate-400'}`}>{i + 1}</button>
        ))}
      </div>
      <div className="glass p-5">
        <div className="mb-3 flex flex-wrap gap-2"><LevelPill level={it.kind === 'mc' ? it.q.level : it.p.level} /></div>
        {it.kind === 'mc' ? (
          <>
            <p className="mb-4 text-lg text-white"><Rich text={it.q.q} /></p>
            <div className="grid gap-2">
              {it.q.options.map((o, oi) => (
                <button key={oi} type="button" onClick={() => setAns((a) => ({ ...a, [idx]: String(oi) }))}
                  className={`flex min-h-[50px] items-center gap-3 rounded-xl border px-3 text-left ${ans[idx] === String(oi) ? 'border-neon-blue bg-neon-blue/15 text-white' : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-white/25'}`}>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 text-xs">{String.fromCharCode(65 + oi)}</span><Rich text={o} />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h3 className="font-display text-lg font-semibold text-white">{it.p.title}</h3>
            <p className="mt-2 text-slate-200"><Rich text={it.p.text} /></p>
            <p className="mt-2 text-sm text-slate-400">Gesucht: <Tex tex={it.p.find} /> {it.p.unit && `in ${it.p.unit}`}</p>
            <div className="relative mt-4">
              <input className="input pr-16 font-mono" inputMode="decimal" placeholder="Ergebnis" value={ans[idx] ?? ''} onChange={(e) => setAns((a) => ({ ...a, [idx]: e.target.value }))} aria-label="Ergebnis" />
              {it.p.unit && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{it.p.unit}</span>}
            </div>
          </>
        )}
      </div>
      <div className="mt-4 flex justify-between gap-2">
        <button type="button" className="btn-ghost" disabled={idx === 0} onClick={() => setIdx((i) => i - 1)}>← Zurück</button>
        {idx < items.length - 1 ? <button type="button" className="btn-primary" onClick={() => setIdx((i) => i + 1)}>Weiter →</button>
          : answered < items.length && !warn
            ? <button type="button" className="btn-primary" onClick={() => setWarn(true)}>Abgeben ✓</button>
            : <button type="button" className="btn-primary" onClick={submit}>{answered < items.length ? `Trotzdem abgeben (${items.length - answered} offen)` : 'Abgeben ✓'}</button>}
      </div>
    </div>
  );
}

function ReviewItem({ n, it, a, ok }: { n: number; it: Item; a?: string; ok: boolean }) {
  const [open, setOpen] = useState(!ok);
  const user = it.kind === 'num' && a ? parseNum(a) : NaN;
  const diag = it.kind === 'num' && !ok && a ? analyzeAnswer(user, it.p.answer) : null;
  return (
    <div className={`glass border-l-4 p-4 ${ok ? 'border-l-emerald-400' : 'border-l-rose-400'}`}>
      <button type="button" className="flex w-full items-start justify-between gap-3 text-left" onClick={() => setOpen((o) => !o)}>
        <span className="min-w-0"><span className="mr-2 font-mono text-slate-400">{n}.</span><span className="text-white">{it.kind === 'mc' ? <Rich text={it.q.q} /> : it.p.title}</span></span>
        <span className="shrink-0">{ok ? '✅' : '❌'}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2 text-sm">
          {it.kind === 'mc' ? (
            <>
              <p className="text-slate-300">Deine Antwort: {a !== undefined ? <Rich text={it.q.options[+a]} /> : '—'}</p>
              <p className="text-emerald-300">Richtig: <Rich text={it.q.options[it.q.correct]} /></p>
              <p className="text-slate-400"><Rich text={it.q.why} /></p>
            </>
          ) : (
            <>
              <p className="text-slate-300"><Rich text={it.p.text} /></p>
              <p className="text-slate-300">Deine Antwort: <span className="font-mono">{a || '—'}</span> · Richtig: <span className="font-mono text-emerald-300">{sig(it.p.answer, 4)} {it.p.unit}</span></p>
              {diag && <p className="rounded-lg bg-amber-400/10 p-2 text-amber-100"><Rich text={diag} /></p>}
              <FormulaBox tex={it.p.formula} />
              <ol className="list-decimal space-y-1 pl-5 text-slate-300">{it.p.steps.map((s, i) => <li key={i}><Rich text={s} /></li>)}</ol>
            </>
          )}
          <a href={`#/lektion/${it.kind === 'mc' ? it.q.lesson : it.p.lesson}`} className="text-neon-blue hover:underline">→ zur Lektion</a>
        </div>
      )}
    </div>
  );
}
