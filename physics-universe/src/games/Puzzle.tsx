import { useState } from 'react';
import { motion } from 'framer-motion';
import { PAIRS_CONCEPT, QUANTITIES, BASE_UNITS } from './data';
import { FORMULAS } from '../data/formulas';
import { makeRng, shuffle } from '../lib/rng';
import { Segmented, Tex } from '../components/ui';
import { EndScreen, HUD, StartScreen } from './common';
import { useStore } from '../lib/store';

type Mode = 'zuordnen' | 'einheiten';
type Pair = { a: string; b: string; aTex?: boolean; bTex?: boolean };

function makePairs(): Pair[] {
  const r = makeRng();
  const kind = r.int(0, 2);
  if (kind === 0) return shuffle(PAIRS_CONCEPT, r).slice(0, 6).map(([a, b]) => ({ a, b }));
  if (kind === 1) return shuffle(FORMULAS.filter((f) => f.tex.length < 60), r).slice(0, 6).map((f) => ({ a: f.name, b: f.tex, bTex: true }));
  return shuffle(QUANTITIES, r).slice(0, 6).map((q) => ({ a: q.name, b: q.unit }));
}

export default function Puzzle({ onFinish }: { onFinish: (s: number) => void }) {
  const { addXp, master } = useStore();
  const [mode, setMode] = useState<Mode>('zuordnen');
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  // Zuordnen
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [right, setRight] = useState<number[]>([]);
  const [selA, setSelA] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [miss, setMiss] = useState(0);
  const [shake, setShake] = useState<number | null>(null);
  // Einheiten-Baukasten
  const [qi, setQi] = useState<number[]>([]);
  const [exp, setExp] = useState([0, 0, 0, 0, 0]);
  const [checked, setChecked] = useState<boolean | null>(null);
  const ROUNDS = 3, UNITS = 6;

  const newRound = () => { const p = makePairs(); setPairs(p); setRight(shuffle(p.map((_, k) => k), makeRng())); setMatched([]); setSelA(null); };
  const start = () => {
    setScore(0); setRound(0); setMiss(0);
    if (mode === 'zuordnen') newRound();
    else { setQi(shuffle(QUANTITIES.map((_, k) => k), makeRng()).slice(0, UNITS)); setExp([0, 0, 0, 0, 0]); setChecked(null); }
    setPhase('play');
  };
  const finish = (s: number) => { onFinish(s); addXp(Math.round(s / 2)); setPhase('end'); };

  const clickB = (k: number) => {
    if (selA === null || matched.includes(k)) return;
    if (selA === k) {
      const m = [...matched, k]; setMatched(m); setScore((s) => s + 10); setSelA(null);
      if (m.length === pairs.length) setTimeout(() => { if (round + 1 >= ROUNDS) finish(score + 10); else { setRound((x) => x + 1); newRound(); } }, 500);
    } else { setMiss((x) => x + 1); setScore((s) => Math.max(0, s - 3)); setShake(k); setTimeout(() => setShake(null), 400); }
  };

  if (phase === 'start') return (
    <StartScreen title="Physics Puzzle" onStart={start} rules={mode === 'zuordnen' ? [`${ROUNDS} Runden à 6 Paare: Begriff ↔ Gesetz, Formelname ↔ Formel oder Größe ↔ Einheit`, 'Tippe links, dann das passende Gegenstück rechts', '+10 pro Paar, −3 pro Fehlgriff'] : [`${UNITS} Größen: Baue die SI-Einheit aus den Basiseinheiten kg, m, s, A, K`, 'Stelle die Exponenten mit + und − ein', 'Beispiel: Newton = kg¹·m¹·s⁻²', '+20 pro richtige Einheit']}>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'zuordnen', label: '🔗 Zuordnen' }, { value: 'einheiten', label: '🧱 Einheiten-Baukasten' }]} />
    </StartScreen>
  );
  if (phase === 'end') return <EndScreen emoji="🧩" title={`${score} Punkte`} lines={[mode === 'zuordnen' ? `${miss} Fehlgriffe` : 'Einheiten-Baukasten abgeschlossen']} onAgain={() => setPhase('start')} />;

  if (mode === 'einheiten') {
    const q = QUANTITIES[qi[round]];
    const ok = exp.every((e, j) => e === q.base[j]);
    const unitTex = BASE_UNITS.map((u, j) => (exp[j] ? `\\text{${u}}^{${exp[j]}}` : '')).filter(Boolean).join('\\cdot ') || '1';
    return (
      <div>
        <HUD items={[['Größe', `${round + 1}/${UNITS}`], ['Punkte', score]]} />
        <motion.div key={round} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass space-y-5 p-5">
          <p className="text-lg text-white">Baue die Einheit von <b>{q.name}</b> ({q.sym}) – angegeben als <span className="font-mono">{q.unit}</span> – aus SI-Basiseinheiten.</p>
          <div className="grid grid-cols-5 gap-2">
            {BASE_UNITS.map((u, j) => (
              <div key={u} className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-2">
                <button type="button" className="btn-ghost h-10 w-full px-0" disabled={checked !== null} onClick={() => setExp((e) => e.map((x, i) => (i === j ? Math.min(4, x + 1) : x)))}>+</button>
                <div className="font-mono text-lg text-white">{u}<sup>{exp[j]}</sup></div>
                <button type="button" className="btn-ghost h-10 w-full px-0" disabled={checked !== null} onClick={() => setExp((e) => e.map((x, i) => (i === j ? Math.max(-4, x - 1) : x)))}>−</button>
              </div>
            ))}
          </div>
          <div className="text-center text-xl"><Tex tex={`[${q.sym}] = ${unitTex}`} /></div>
          {checked === null ? <button type="button" className="btn-primary" onClick={() => { setChecked(ok); if (ok) { setScore((s) => s + 20); master([`unit:${q.name}`]); } }}>Prüfen</button> : (
            <div className="space-y-3">
              <div className={`rounded-xl p-3 text-sm ${checked ? 'bg-emerald-400/10' : 'bg-rose-400/10'}`}>{checked ? '✔ Richtig!' : <>✘ Richtig wäre: <Tex tex={BASE_UNITS.map((u, j) => (q.base[j] ? `\\text{${u}}^{${q.base[j]}}` : '')).filter(Boolean).join('\\cdot ')} /></>}</div>
              <button type="button" className="btn-primary" onClick={() => { if (round + 1 >= UNITS) finish(score); else { setRound((x) => x + 1); setExp([0, 0, 0, 0, 0]); setChecked(null); } }}>{round + 1 < UNITS ? 'Nächste Größe →' : 'Ergebnis'}</button>
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div>
      <HUD items={[['Runde', `${round + 1}/${ROUNDS}`], ['Punkte', score], ['Paare', `${matched.length}/${pairs.length}`]]} />
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <div className="space-y-2">
          {pairs.map((p, k) => (
            <button key={k} type="button" disabled={matched.includes(k)} onClick={() => setSelA(k)}
              className={`flex min-h-[56px] w-full items-center rounded-xl border px-3 py-2 text-left text-sm transition ${matched.includes(k) ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200' : selA === k ? 'border-neon-blue bg-neon-blue/20 text-white' : 'border-white/10 bg-white/[0.04] text-slate-100 hover:border-white/25'}`}>
              {p.aTex ? <Tex tex={p.a} /> : p.a}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {right.map((k) => {
            const p = pairs[k];
            return (
              <motion.button key={k} type="button" animate={shake === k ? { x: [0, -6, 6, -4, 0] } : {}} disabled={matched.includes(k)} onClick={() => clickB(k)}
                className={`flex min-h-[56px] w-full items-center overflow-x-auto rounded-xl border px-3 py-2 text-left text-sm transition ${matched.includes(k) ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200' : 'border-white/10 bg-white/[0.04] text-slate-100 hover:border-white/25'}`}>
                {p.bTex ? <Tex tex={p.b} /> : p.b}
              </motion.button>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">{selA === null ? 'Wähle zuerst links ein Element.' : 'Jetzt das passende Gegenstück rechts antippen.'}</p>
    </div>
  );
}
