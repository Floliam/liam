import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { McQuestion, Problem } from '../lib/types';
import { Rich, Tex, FormulaBox, LevelPill } from './ui';
import { isClose, parseNum, sig } from '../lib/format';
import { analyzeAnswer } from '../lib/analysis';
import { lessonById } from '../data/lessons';

/** Multiple-Choice-Frage mit sofortigem Feedback */
export function McCard({ q, onAnswer, disabled, showLesson = true, compact }: {
  q: Pick<McQuestion, 'q' | 'options' | 'correct' | 'why' | 'level'> & { lesson?: string };
  onAnswer?: (correct: boolean, idx: number) => void; disabled?: boolean; showLesson?: boolean; compact?: boolean;
}) {
  const [pick, setPick] = useState<number | null>(null);
  useEffect(() => setPick(null), [q]);
  const answered = pick !== null;
  const lesson = q.lesson ? lessonById(q.lesson) : undefined;

  return (
    <div className={compact ? '' : 'glass p-4 sm:p-5'}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <LevelPill level={q.level} />
        {showLesson && lesson && <span className="chip">{lesson.title}</span>}
      </div>
      <div className="mb-4 text-base leading-relaxed text-white sm:text-lg">
        <Rich text={q.q} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o, i) => {
          const state = !answered ? 'idle' : i === q.correct ? 'right' : i === pick ? 'wrong' : 'dim';
          return (
            <motion.button key={i} type="button" whileTap={{ scale: 0.98 }} disabled={answered || disabled}
              onClick={() => { setPick(i); onAnswer?.(i === q.correct, i); }}
              className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm transition sm:text-base
                ${state === 'idle' ? 'border-white/10 bg-white/[0.04] hover:border-neon-blue/50 hover:bg-neon-blue/10' : ''}
                ${state === 'right' ? 'border-emerald-400/60 bg-emerald-400/15 text-white' : ''}
                ${state === 'wrong' ? 'border-rose-400/60 bg-rose-400/15 text-white' : ''}
                ${state === 'dim' ? 'border-white/5 bg-white/[0.02] opacity-50' : ''}`}>
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${state === 'right' ? 'bg-emerald-400 text-space-950' : state === 'wrong' ? 'bg-rose-400 text-space-950' : 'bg-white/10 text-slate-300'}`}>
                {state === 'right' ? '✓' : state === 'wrong' ? '✕' : String.fromCharCode(65 + i)}
              </span>
              <Rich text={o} />
            </motion.button>
          );
        })}
      </div>
      {answered && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
          className={`mt-4 rounded-xl border p-3 text-sm leading-relaxed ${pick === q.correct ? 'border-emerald-400/30 bg-emerald-400/10' : 'border-amber-400/30 bg-amber-400/10'}`}>
          <div className="mb-1 font-semibold text-white">{pick === q.correct ? 'Richtig! 🎉' : 'Nicht ganz.'}</div>
          <Rich text={q.why} className="text-slate-200" />
          {pick !== q.correct && lesson && (
            <a href={`#/lektion/${lesson.id}`} className="mt-2 block text-neon-blue hover:underline">→ Lektion „{lesson.title}“ wiederholen</a>
          )}
        </motion.div>
      )}
    </div>
  );
}

/** Rechenaufgabe mit Eingabe, gestuften Hinweisen, Fehleranalyse und Musterlösung */
export function ProblemCard({ p, onResult, onNext, timed }: {
  p: Problem; onResult?: (correct: boolean, hintsUsed: number) => void; onNext?: () => void; timed?: boolean;
}) {
  const [input, setInput] = useState('');
  const [hints, setHints] = useState(0);
  const [state, setState] = useState<'open' | 'right' | 'wrong' | 'revealed'>('open');
  const [tries, setTries] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  useEffect(() => { setInput(''); setHints(0); setState('open'); setTries(0); setFeedback(null); }, [p]);
  const lesson = useMemo(() => lessonById(p.lesson), [p]);
  const done = state !== 'open';

  const check = () => {
    const v = parseNum(input);
    if (!isFinite(v)) { setFeedback('Bitte eine Zahl eingeben (Dezimalkomma oder -punkt, z. B. 3,5 oder 1,6e-19).'); return; }
    if (isClose(v, p.answer, p.tol ?? 0.02)) {
      setState('right'); setFeedback(null); onResult?.(true, hints);
    } else {
      const t = tries + 1; setTries(t);
      const a = analyzeAnswer(v, p.answer);
      if (t >= 2 || timed) { setState('wrong'); setFeedback(a); onResult?.(false, hints); }
      else setFeedback((a ?? 'Leider falsch.') + ' Du hast noch einen Versuch – nutze ggf. einen Hinweis.');
    }
  };

  return (
    <div className="glass p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <LevelPill level={p.level} />
        {lesson && <a href={`#/lektion/${lesson.id}`} className="chip hover:text-white">{lesson.title}</a>}
      </div>
      <h3 className="font-display text-lg font-semibold text-white">{p.title}</h3>
      <p className="mt-2 leading-relaxed text-slate-200"><Rich text={p.text} /></p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {p.given.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
            <div className="mb-1 text-xs uppercase tracking-wide text-slate-400">Gegeben</div>
            <ul className="space-y-0.5">
              {p.given.map((g, i) => (
                <li key={i}><Tex tex={`${g.sym} = ${g.value}${g.unit ? `\\,\\text{${g.unit.replace(/%/g, '\\%')}}` : ''}`} /></li>
              ))}
            </ul>
          </div>
        )}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
          <div className="mb-1 text-xs uppercase tracking-wide text-slate-400">Gesucht</div>
          <Tex tex={p.find} /> {p.unit && <span className="text-slate-400">in {p.unit}</span>}
        </div>
      </div>

      {hints > 0 && !done && (
        <div className="mt-3 space-y-2">
          {p.hints.slice(0, hints).map((h, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="rounded-xl border border-neon-violet/30 bg-neon-violet/10 p-3 text-sm text-slate-200">
              <span className="mr-1 font-semibold text-neon-violet">Hinweis {i + 1}:</span><Rich text={h} />
            </motion.div>
          ))}
        </div>
      )}

      {!done && (
        <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); check(); }}>
          <div className="relative flex-1">
            <input className="input pr-16 font-mono" inputMode="decimal" autoComplete="off" placeholder="Ergebnis eingeben" value={input} onChange={(e) => setInput(e.target.value)} aria-label="Ergebnis" />
            {p.unit && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{p.unit}</span>}
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1 sm:flex-none">Prüfen</button>
            {!timed && (
              <button type="button" className="btn-ghost" disabled={hints >= p.hints.length} onClick={() => setHints((h) => h + 1)}>💡 Hinweis</button>
            )}
            {!timed && (
              <button type="button" className="btn-ghost" onClick={() => { setState('revealed'); onResult?.(false, hints); }}>Lösung</button>
            )}
          </div>
        </form>
      )}
      {feedback && (
        <div className={`mt-3 rounded-xl border p-3 text-sm ${state === 'wrong' ? 'border-rose-400/30 bg-rose-400/10' : 'border-amber-400/30 bg-amber-400/10'}`}>
          <span className="font-semibold text-white">Fehleranalyse: </span><Rich text={feedback} />
        </div>
      )}

      {done && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-3">
          <div className={`rounded-xl border p-3 ${state === 'right' ? 'border-emerald-400/40 bg-emerald-400/10' : 'border-white/10 bg-white/[0.04]'}`}>
            <div className="font-semibold text-white">
              {state === 'right' ? '✓ Richtig gelöst!' : state === 'wrong' ? '✕ Leider falsch – hier ist der Lösungsweg:' : 'Musterlösung:'}
            </div>
            <div className="mt-1 text-sm text-slate-300">Ergebnis: <span className="font-mono text-white">{sig(p.answer, 4)} {p.unit}</span></div>
          </div>
          <FormulaBox tex={p.formula} label="Relevante Formel" />
          <ol className="space-y-1.5 text-sm leading-relaxed text-slate-200">
            {p.steps.map((st, i) => (
              <li key={i} className="flex gap-2"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-[11px]">{i + 1}</span><Rich text={st} /></li>
            ))}
          </ol>
          <p className="text-sm text-slate-400"><span className="text-slate-300">Erklärung:</span> <Rich text={p.explanation} /></p>
          {onNext && <button type="button" className="btn-primary w-full sm:w-auto" onClick={onNext}>Nächste Aufgabe →</button>}
        </motion.div>
      )}
    </div>
  );
}
