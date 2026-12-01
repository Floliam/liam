import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { QUESTIONS } from '../data/lessons';
import { MODULES } from '../data/modules';
import { useStore } from '../lib/store';
import { makeRng, shuffle } from '../lib/rng';
import { LevelPill, ProgressBar, Rich, Segmented } from '../components/ui';
import { EndScreen, HUD, StartScreen } from './common';
import type { McQuestion, ModuleId } from '../lib/types';

const DIFF = { leicht: { lv: [1, 2], time: 25, mult: 1 }, mittel: { lv: [2, 3], time: 20, mult: 1.5 }, schwer: { lv: [3, 4, 5], time: 15, mult: 2 } } as const;
type Diff = keyof typeof DIFF;
const N = 10;

export default function QuizArena({ onFinish }: { onFinish: (s: number) => void }) {
  const { answer, recordQuiz } = useStore();
  const [diff, setDiff] = useState<Diff>('mittel');
  const [mod, setMod] = useState<ModuleId | 'alle'>('alle');
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [qs, setQs] = useState<McQuestion[]>([]);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [points, setPoints] = useState(0);
  const [right, setRight] = useState(0);
  const cfg = DIFF[diff];

  const pool = useMemo(() => QUESTIONS.filter((q) => (cfg.lv as readonly number[]).includes(q.level) && (mod === 'alle' || q.lesson.startsWith(MODULE_PREFIX[mod]))), [cfg, mod]);

  const start = () => {
    const r = makeRng();
    let p = shuffle(pool, r).slice(0, N);
    if (p.length < N) p = [...p, ...shuffle(QUESTIONS.filter((q) => mod === 'alle' || q.lesson.startsWith(MODULE_PREFIX[mod])), r)].slice(0, N);
    setQs(p); setI(0); setPick(null); setPoints(0); setRight(0); setLeft(cfg.time); setPhase('play');
  };

  const q = qs[i];
  const answered = pick !== null;
  const choose = (k: number) => {
    if (answered || !q) return;
    setPick(k);
    const ok = k === q.correct;
    if (ok) { setRight((x) => x + 1); setPoints((p) => p + Math.round((100 + left * 5) * cfg.mult)); }
    answer(q.lesson, ok, `mc:${q.id}`, ok ? Math.round(8 * cfg.mult) : undefined);
  };

  useEffect(() => {
    if (phase !== 'play' || answered) return;
    if (left <= 0) { choose(-1); return; }
    const id = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase, answered]);

  const next = () => {
    if (i + 1 >= qs.length) {
      const pct = Math.round((right / qs.length) * 100);
      recordQuiz(pct); onFinish(pct); setPhase('end'); return;
    }
    setI((x) => x + 1); setPick(null); setLeft(cfg.time);
  };

  if (phase === 'start') return (
    <StartScreen title="Bereit für die Arena?" onStart={start} rules={[`${N} Fragen, ${cfg.time} Sekunden pro Frage`, 'Punkte: 100 + 5 pro verbleibender Sekunde × Schwierigkeitsfaktor', 'Nach jeder Antwort gibt es eine Erklärung', 'Falsche Antworten landen in deiner Wiederholung']}>
      <Segmented value={diff} onChange={setDiff} options={[{ value: 'leicht', label: '🟢 Leicht' }, { value: 'mittel', label: '🟡 Mittel' }, { value: 'schwer', label: '🔴 Schwer' }]} />
      <select className="input" value={mod} onChange={(e) => setMod(e.target.value as ModuleId | 'alle')} aria-label="Gebiet">
        <option value="alle">Alle Gebiete</option>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
      </select>
      <p className="text-xs text-slate-500">{pool.length} passende Fragen im Pool.</p>
    </StartScreen>
  );
  if (phase === 'end') return <EndScreen emoji={right === qs.length ? '👑' : right >= qs.length * 0.6 ? '🎉' : '💪'} title={`${points} Punkte`} lines={[`${right} von ${qs.length} richtig (${Math.round((right / qs.length) * 100)} %)`, `Schwierigkeit: ${diff}`]} onAgain={() => setPhase('start')} />;

  return (
    <div>
      <HUD items={[['Frage', `${i + 1}/${qs.length}`], ['Punkte', points], ['Richtig', right]]} />
      <div className="mb-3 flex items-center gap-3">
        <ProgressBar value={left / cfg.time} color={left <= 5 ? '#ff6b81' : '#3ef0a8'} />
        <span className={`w-10 text-right font-mono text-lg ${left <= 5 ? 'text-rose-300' : 'text-white'}`}>{left}</span>
      </div>
      <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass p-5">
        <LevelPill level={q.level} />
        <p className="my-4 text-lg text-white"><Rich text={q.q} /></p>
        <div className="grid gap-2 sm:grid-cols-2">
          {q.options.map((o, k) => {
            const st = !answered ? '' : k === q.correct ? 'border-emerald-400/70 bg-emerald-400/15' : k === pick ? 'border-rose-400/70 bg-rose-400/15' : 'opacity-50';
            return <button key={k} type="button" disabled={answered} onClick={() => choose(k)} className={`flex min-h-[54px] items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-left transition hover:border-neon-blue/50 ${st}`}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 text-xs font-bold">{String.fromCharCode(65 + k)}</span><Rich text={o} /></button>;
          })}
        </div>
        {answered && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 space-y-3">
            <div className={`rounded-xl p-3 text-sm ${pick === q.correct ? 'bg-emerald-400/10' : 'bg-amber-400/10'}`}>
              <b className="text-white">{pick === q.correct ? 'Richtig!' : pick === -1 ? '⏰ Zeit abgelaufen.' : 'Falsch.'}</b> <Rich text={q.why} className="text-slate-200" />
            </div>
            <button type="button" className="btn-primary" onClick={next}>{i + 1 < qs.length ? 'Nächste Frage →' : 'Ergebnis anzeigen'}</button>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}

const MODULE_PREFIX: Record<ModuleId, string> = { mathe: 'm-', mechanik: 'k-', elektro: 'e-', thermo: 't-', wellen: 'w-', optik: 'o-', modern: 'mo-', experiment: 'x-' };
