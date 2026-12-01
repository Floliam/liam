import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { makeRng } from '../lib/rng';
import { isClose, parseNum, sig } from '../lib/format';
import { Rich } from '../components/ui';
import { EndScreen, HUD, StartScreen } from './common';
import { useStore } from '../lib/store';
import type { Rng } from '../lib/types';

interface Q { text: string; answer: number; unit: string }

/** Kopfrechentaugliche Aufgaben; Stufe steigt mit jeder Runde */
export function quickQuestion(r: Rng, lv: number): Q {
  const k = Math.min(lv, 4);
  const gens: ((r: Rng) => Q)[] = [
    (r) => { const v = r.int(2, 10 * k), t = r.int(2, 5 + k); return { text: `Ein Auto fährt ${v} m/s für ${t} s. Strecke?`, answer: v * t, unit: 'm' }; },
    (r) => { const m = r.int(2, 10 * k), a = r.int(2, 3 + 2 * k); return { text: `$F = m\\cdot a$ mit $m = ${m}$ kg, $a = ${a}$ m/s². $F$ = ?`, answer: m * a, unit: 'N' }; },
    (r) => { const U = r.pick([6, 12, 24, 48, 230]), R = r.pick([2, 3, 4, 6, 12]); return { text: `$U = ${U}$ V, $R = ${R}\\,\\Omega$. Strom $I$?`, answer: U / R, unit: 'A' }; },
    (r) => { const m = r.int(1, 5 * k), h = r.int(2, 10 * k); return { text: `$E_{\\text{pot}}$ von ${m} kg in ${h} m Höhe ($g = 10$)?`, answer: m * 10 * h, unit: 'J' }; },
    (r) => { const T = r.pick([0.5, 0.25, 0.2, 0.1, 0.02, 2, 4]); return { text: `Periodendauer $T = ${String(T).replace('.', ',')}$ s. Frequenz?`, answer: 1 / T, unit: 'Hz' }; },
    (r) => { const m = r.pick([2, 4, 10, 20]), v = r.int(2, 4 + 2 * k); return { text: `$E_{\\text{kin}} = \\tfrac12mv^2$ mit $m = ${m}$ kg, $v = ${v}$ m/s?`, answer: 0.5 * m * v * v, unit: 'J' }; },
    (r) => { const U = r.pick([12, 230, 5, 24]), I = r.pick([2, 0.5, 10, 4]); return { text: `$P = U\\cdot I$ mit $U = ${U}$ V und $I = ${String(I).replace('.', ',')}$ A?`, answer: U * I, unit: 'W' }; },
    (r) => { const v = r.pick([18, 36, 72, 90, 108, 144]); return { text: `${v} km/h in m/s?`, answer: v / 3.6, unit: 'm/s' }; },
    (r) => { const m = r.int(2, 8), v = r.int(2, 6 * k); return { text: `Impuls $p = mv$: ${m} kg mit ${v} m/s?`, answer: m * v, unit: 'kg·m/s' }; },
    (r) => { const c = r.pick([340, 300]), f = r.pick([10, 20, 100, 170, 680]); return { text: `Welle: $c = ${c}$ m/s, $f = ${f}$ Hz. Wellenlänge?`, answer: c / f, unit: 'm' }; },
    (r) => { const t = r.int(1, 2 + k); return { text: `Freier Fall aus Ruhe ($g = 10$): Geschwindigkeit nach ${t} s?`, answer: 10 * t, unit: 'm/s' }; },
    (r) => { const R1 = r.pick([2, 4, 6, 10, 12]), R2 = R1; return { text: `Zwei gleiche Widerstände von je ${R1} Ω parallel. $R_{\\text{ges}}$?`, answer: (R1 * R2) / (R1 + R2), unit: 'Ω' }; },
    (r) => { const c = r.int(-20, 80); return { text: `${c} °C in Kelvin (ganzzahlig, 273)?`, answer: c + 273, unit: 'K' }; },
    (r) => { const s = r.pick([100, 200, 400, 1000]), t = r.pick([10, 20, 25, 50]); return { text: `Durchschnittsgeschwindigkeit: ${s} m in ${t} s?`, answer: s / t, unit: 'm/s' }; },
  ];
  const pool = gens.slice(0, Math.min(gens.length, 6 + k * 2));
  return r.pick(pool)(r);
}

export default function SpeedCalc({ onFinish }: { onFinish: (s: number) => void }) {
  const { addXp } = useStore();
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [left, setLeft] = useState(60);
  const [q, setQ] = useState<Q | null>(null);
  const [input, setInput] = useState('');
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [last, setLast] = useState<string>('');
  const rng = useRef(makeRng());
  const inputRef = useRef<HTMLInputElement>(null);
  const level = 1 + Math.floor(correct / 3);

  const start = () => { rng.current = makeRng(); setCorrect(0); setWrong(0); setLeft(60); setQ(quickQuestion(rng.current, 1)); setInput(''); setLast(''); setPhase('play'); setTimeout(() => inputRef.current?.focus(), 50); };

  useEffect(() => {
    if (phase !== 'play') return;
    if (left <= 0) { onFinish(correct); addXp(correct * 3); setPhase('end'); return; }
    const id = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase]);

  const submit = () => {
    if (!q) return;
    const v = parseNum(input);
    if (!isFinite(v)) return;
    const ok = isClose(v, q.answer, 0.02);
    if (ok) { setCorrect((c) => c + 1); setLeft((l) => l + 2); setLast(''); }
    else { setWrong((w) => w + 1); setLast(`Richtig wäre ${sig(q.answer, 4)} ${q.unit}`); }
    setFlash(ok ? 'ok' : 'bad'); setTimeout(() => setFlash(null), 300);
    setQ(quickQuestion(rng.current, 1 + Math.floor((correct + (ok ? 1 : 0)) / 3))); setInput('');
  };

  if (phase === 'start') return <StartScreen title="Speed Calculation" onStart={start} rules={['60 Sekunden Countdown – jede richtige Antwort bringt +2 s', 'Alle 3 richtigen Antworten steigt die Schwierigkeit', 'Rechne im Kopf; Toleranz ±2 %', 'Enter drückt „Prüfen“']} />;
  if (phase === 'end') return <EndScreen emoji="⚡" title={`${correct} richtig`} lines={[`${wrong} falsch · erreichte Stufe ${level}`, `Trefferquote ${correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : 0} %`]} onAgain={() => setPhase('start')} />;

  return (
    <div>
      <HUD items={[['Zeit', `${left}s`], ['Richtig', correct], ['Stufe', level]]} />
      <motion.div animate={{ backgroundColor: flash === 'ok' ? 'rgba(62,240,168,.15)' : flash === 'bad' ? 'rgba(255,107,129,.15)' : 'rgba(255,255,255,.04)' }} className="glass space-y-4 p-6 text-center">
        <div className="text-xl leading-relaxed text-white sm:text-2xl">{q && <Rich text={q.text} />}</div>
        <form className="mx-auto flex max-w-sm gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className="relative flex-1">
            <input ref={inputRef} className="input pr-14 text-center font-mono text-xl" inputMode="decimal" autoComplete="off" value={input} onChange={(e) => setInput(e.target.value)} aria-label="Antwort" />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{q?.unit}</span>
          </div>
          <button type="submit" className="btn-primary">Prüfen</button>
        </form>
        <div className="h-5 text-sm text-rose-300">{last}</div>
      </motion.div>
    </div>
  );
}
