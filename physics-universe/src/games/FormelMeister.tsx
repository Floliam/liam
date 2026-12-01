import { useState } from 'react';
import { motion } from 'framer-motion';
import { BLANKS, REARRANGE, QUANTITIES } from './data';
import { useStore } from '../lib/store';
import { makeRng, shuffle } from '../lib/rng';
import { FormulaBox, Segmented, Tex } from '../components/ui';
import { EndScreen, HUD, StartScreen } from './common';

type Mode = 'luecke' | 'umstellen' | 'einheit' | 'mix';
interface Task { id: string; kind: Exclude<Mode, 'mix'>; prompt: string; tex?: string; options: { label: string; tex: boolean }[]; correct: number }

function makeTasks(mode: Mode): Task[] {
  const r = makeRng();
  const blanks: Task[] = BLANKS.map((b, i) => ({ id: `blank:${i}`, kind: 'luecke', prompt: `Vervollständige: ${b.name}`, tex: b.tex, options: b.options.map((o) => ({ label: o, tex: true })), correct: b.correct }));
  const rearr: Task[] = REARRANGE.map((x, i) => ({ id: `rearr:${i}`, kind: 'umstellen', prompt: `Stelle nach ${x.target.replace('\\', '')} um:`, tex: x.from, options: x.options.map((o) => ({ label: o, tex: true })), correct: x.correct }));
  const units: Task[] = QUANTITIES.map((q) => {
    const wrong = shuffle(QUANTITIES.filter((o) => o.unit !== q.unit && o.name !== q.name), r).slice(0, 3).map((o) => o.unit);
    const opts = shuffle([q.unit, ...wrong], r);
    return { id: `unit:${q.name}`, kind: 'einheit', prompt: `Welche SI-Einheit hat die Größe „${q.name}“ (${q.sym})?`, options: opts.map((o) => ({ label: o, tex: false })), correct: opts.indexOf(q.unit) };
  });
  const pool = mode === 'luecke' ? blanks : mode === 'umstellen' ? rearr : mode === 'einheit' ? units : [...blanks, ...rearr, ...units];
  // Antwortoptionen mischen
  return shuffle(pool, r).slice(0, 10).map((tk) => {
    const order = shuffle(tk.options.map((_, k) => k), r);
    return { ...tk, options: order.map((k) => tk.options[k]), correct: order.indexOf(tk.correct) };
  });
}

export default function FormelMeister({ onFinish }: { onFinish: (s: number) => void }) {
  const { master, answer } = useStore();
  const [mode, setMode] = useState<Mode>('mix');
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [won, setWon] = useState<string[]>([]);

  const start = () => { setTasks(makeTasks(mode)); setI(0); setPick(null); setScore(0); setStreak(0); setWon([]); setPhase('play'); };
  const tk = tasks[i];
  const choose = (k: number) => {
    if (pick !== null) return;
    setPick(k);
    const ok = k === tk.correct;
    if (ok) { setScore((s) => s + 10 + streak * 2); setStreak((s) => s + 1); setWon((w) => [...w, tk.id]); } else setStreak(0);
    answer(tk.kind === 'einheit' ? 'm-einheiten' : 'm-algebra', ok, undefined, ok ? 6 : undefined);
  };
  const next = () => {
    if (i + 1 >= tasks.length) { master(won); onFinish(score); setPhase('end'); return; }
    setI((x) => x + 1); setPick(null);
  };

  if (phase === 'start') return (
    <StartScreen title="Formel-Meister" onStart={start} rules={['10 Aufgaben pro Runde', 'Serie richtiger Antworten gibt Bonuspunkte', 'Jede richtig gelöste Formel zählt als „gemeistert“ (Erfolg: 50 Formeln)']}>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'mix', label: 'Gemischt' }, { value: 'luecke', label: 'Lücke' }, { value: 'umstellen', label: 'Umstellen' }, { value: 'einheit', label: 'Einheiten' }]} />
    </StartScreen>
  );
  if (phase === 'end') return <EndScreen emoji="📐" title={`${score} Punkte`} lines={[`${won.length} von ${tasks.length} richtig`, `${won.length} Formeln/Einheiten als gemeistert markiert`]} onAgain={() => setPhase('start')} />;

  return (
    <div>
      <HUD items={[['Aufgabe', `${i + 1}/${tasks.length}`], ['Punkte', score], ['Serie', `🔥 ${streak}`]]} />
      <motion.div key={i} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="glass space-y-4 p-5">
        <p className="text-lg text-white">{tk.prompt}</p>
        {tk.tex && <FormulaBox tex={tk.tex} />}
        <div className="grid gap-2 sm:grid-cols-2">
          {tk.options.map((o, k) => {
            const st = pick === null ? '' : k === tk.correct ? 'border-emerald-400/70 bg-emerald-400/15' : k === pick ? 'border-rose-400/70 bg-rose-400/15' : 'opacity-50';
            return <button key={k} type="button" disabled={pick !== null} onClick={() => choose(k)} className={`min-h-[56px] rounded-xl border border-white/10 bg-white/[0.04] px-3 text-lg text-white transition hover:border-neon-blue/50 ${st}`}>{o.tex ? <Tex tex={o.label} /> : <span className="font-mono">{o.label}</span>}</button>;
          })}
        </div>
        {pick !== null && <button type="button" className="btn-primary" onClick={next}>{i + 1 < tasks.length ? 'Weiter →' : 'Ergebnis'}</button>}
      </motion.div>
    </div>
  );
}
