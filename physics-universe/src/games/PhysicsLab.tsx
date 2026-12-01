import { useMemo, useState } from 'react';
import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts';
import { makeRng } from '../lib/rng';
import { fix, parseNum, sig } from '../lib/format';
import { FormulaBox, Rich, Slider } from '../components/ui';
import { EndScreen, StartScreen } from './common';
import { useStore } from '../lib/store';

interface Exp {
  id: string; title: string; icon: string; goal: string; sym: string; unit: string;
  hidden: (r: () => number) => number;
  slider: { label: string; tex: string; min: number; max: number; step: number; unit: string; init: number };
  /** Messung: (Einstellung, verborgener Wert, Rauschen) → Messwert */
  measure: (x: number, k: number, noise: () => number) => number;
  /** Linearisierung: (x, Messwert) → [X, Y] */
  lin: (x: number, y: number) => [number, number];
  axes: [string, string];
  /** aus Steigung → gesuchte Größe */
  fromSlope: (m: number) => number;
  measLabel: (y: number) => string;
  theory: string[];
}

const randn = (r: () => number) => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

const EXPS: Exp[] = [
  {
    id: 'g', title: 'Erdbeschleunigung mit dem Fadenpendel', icon: '🕰️', goal: 'Ein unbekannter Planet! Bestimme die Fallbeschleunigung g.', sym: 'g', unit: 'm/s²',
    hidden: (r) => +(2 + r() * 20).toFixed(2),
    slider: { label: 'Pendellänge', tex: 'L', min: 0.2, max: 2, step: 0.05, unit: 'm', init: 0.5 },
    measure: (L, g, nz) => 10 * 2 * Math.PI * Math.sqrt(L / g) + 0.15 * nz(), // Zeit für 10 Perioden, Reaktionszeit-Streuung
    lin: (L, t10) => [L, (t10 / 10) ** 2], axes: ['L / m', 'T² / s²'],
    fromSlope: (m) => (4 * Math.PI * Math.PI) / m,
    measLabel: (y) => `10 T = ${fix(y, 2)} s`,
    theory: ['T = 2\\pi\\sqrt{L/g}\\;\\Rightarrow\\; T^2 = \\frac{4\\pi^2}{g}L', 'g = \\frac{4\\pi^2}{\\text{Steigung}}'],
  },
  {
    id: 'R', title: 'Unbekannter Widerstand', icon: '🔌', goal: 'Bestimme den Widerstand R aus einer U-I-Kennlinie.', sym: 'R', unit: 'Ω',
    hidden: (r) => Math.round(20 + r() * 480),
    slider: { label: 'Spannung', tex: 'U', min: 0.5, max: 12, step: 0.5, unit: 'V', init: 2 },
    measure: (U, R, nz) => (U / R) * (1 + 0.015 * nz()) + 0.0002 * nz(),
    lin: (U, I) => [I * 1000, U], axes: ['I / mA', 'U / V'],
    fromSlope: (m) => m * 1000,
    measLabel: (I) => `I = ${fix(I * 1000, 2)} mA`,
    theory: ['U = R\\cdot I', 'R = \\text{Steigung der } U(I)\\text{-Geraden}'],
  },
  {
    id: 'n', title: 'Brechungsindex eines Glases', icon: '🔺', goal: 'Bestimme den Brechungsindex n eines unbekannten Materials (Licht aus Luft).', sym: 'n', unit: '',
    hidden: (r) => +(1.3 + r() * 0.6).toFixed(3),
    slider: { label: 'Einfallswinkel', tex: '\\alpha_1', min: 5, max: 80, step: 1, unit: '°', init: 20 },
    measure: (a, n, nz) => (Math.asin(Math.sin((a * Math.PI) / 180) / n) * 180) / Math.PI + 0.4 * nz(),
    lin: (a, b) => [Math.sin((b * Math.PI) / 180), Math.sin((a * Math.PI) / 180)], axes: ['sin α₂', 'sin α₁'],
    fromSlope: (m) => m,
    measLabel: (b) => `α₂ = ${fix(b, 1)}°`,
    theory: ['\\sin\\alpha_1 = n\\,\\sin\\alpha_2', 'n = \\text{Steigung der } \\sin\\alpha_1(\\sin\\alpha_2)\\text{-Geraden}'],
  },
  {
    id: 'D', title: 'Federkonstante', icon: '🌀', goal: 'Bestimme die Federkonstante D durch Anhängen von Massen.', sym: 'D', unit: 'N/m',
    hidden: (r) => Math.round(10 + r() * 190),
    slider: { label: 'Angehängte Masse', tex: 'm', min: 50, max: 1000, step: 50, unit: 'g', init: 100 },
    measure: (mg, D, nz) => ((mg / 1000) * 9.81) / D + 0.0015 * nz(),
    lin: (mg, x) => [x * 100, (mg / 1000) * 9.81], axes: ['x / cm', 'F / N'],
    fromSlope: (m) => m * 100,
    measLabel: (x) => `x = ${fix(x * 100, 2)} cm`,
    theory: ['F = mg = D\\,x', 'D = \\text{Steigung der } F(x)\\text{-Geraden}'],
  },
];

function regression(pts: [number, number][]) {
  const n = pts.length; const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
  let sxy = 0, sxx = 0, syy = 0; for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  const m = sxy / sxx, b = my - m * mx; return { m, b, r2: (sxy * sxy) / (sxx * syy) };
}

export default function PhysicsLab({ onFinish }: { onFinish: (s: number) => void }) {
  const { addXp, answer } = useStore();
  const [exp, setExp] = useState<Exp | null>(null);
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [secret, setSecret] = useState(0);
  const [x, setX] = useState(0);
  const [data, setData] = useState<{ x: number; y: number }[]>([]);
  const [guess, setGuess] = useState('');
  const [result, setResult] = useState<{ err: number; score: number } | null>(null);
  const rng = useMemo(() => makeRng(), [exp]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = (e: Exp) => { const r = makeRng(); setExp(e); setSecret(e.hidden(r.next)); setX(e.slider.init); setData([]); setGuess(''); setResult(null); setPhase('play'); };
  const measure = () => { if (!exp) return; setData((d) => [...d, { x, y: exp.measure(x, secret, () => randn(rng.next)) }]); };
  const lin = exp ? data.map((d) => exp.lin(d.x, d.y)) : [];
  const fit = lin.length >= 2 ? regression(lin) : null;
  const xs = lin.map((p) => p[0]);
  const fitLine = fit && xs.length ? [{ X: Math.min(0, ...xs), F: fit.m * Math.min(0, ...xs) + fit.b }, { X: Math.max(...xs) * 1.05, F: fit.m * Math.max(...xs) * 1.05 + fit.b }] : [];

  if (phase === 'start') return (
    <StartScreen title="Physics Lab – Messaufträge" onStart={() => begin(EXPS[0])} startLabel="Mit dem Pendel starten" rules={['Ein verborgener Wert soll experimentell bestimmt werden', 'Stelle Parameter ein, messe mehrfach (mit realistischem Messrauschen)', 'Die Messpunkte werden linearisiert, eine Ausgleichsgerade wird berechnet', 'Gib dein Ergebnis ein – Punkte gibt es für Genauigkeit (100 bei < 1 % Abweichung)']}>
      <div className="grid gap-2 sm:grid-cols-2">
        {EXPS.map((e) => <button key={e.id} type="button" className="btn-ghost justify-start text-left" onClick={() => begin(e)}>{e.icon} {e.title}</button>)}
      </div>
    </StartScreen>
  );
  if (phase === 'end' && exp && result) return (
    <EndScreen emoji={result.score >= 80 ? '🏅' : result.score >= 40 ? '👍' : '🔧'} title={`${result.score} Punkte`}
      lines={[`Wahrer Wert: ${exp.sym} = ${sig(secret, 4)} ${exp.unit}`, `Dein Ergebnis: ${guess} ${exp.unit} (Abweichung ${fix(result.err * 100, 1)} %)`, `${data.length} Messungen, R² = ${fit ? fix(fit.r2, 4) : '–'}`]}
      onAgain={() => setPhase('start')} />
  );
  if (!exp) return null;

  const submit = () => {
    const v = parseNum(guess); if (!isFinite(v)) return;
    const err = Math.abs(v - secret) / secret;
    const score = Math.max(0, Math.round(100 - Math.max(0, err - 0.01) * 1000));
    setResult({ err, score }); onFinish(score); addXp(Math.round(score / 4) + 10);
    answer('x-regression', err < 0.05, undefined, 15);
    setPhase('end');
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        <div className="glass p-4">
          <h2 className="h-section">{exp.icon} {exp.title}</h2>
          <p className="mt-1 text-sm text-slate-300">{exp.goal}</p>
        </div>
        <div className="glass h-72 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart margin={{ top: 8, right: 10, bottom: 12, left: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,.06)" />
              <XAxis dataKey="X" type="number" domain={['auto', 'auto']} stroke="#64748b" fontSize={11} label={{ value: exp.axes[0], position: 'insideBottomRight', offset: -6, fill: '#94a3b8', fontSize: 11 }} />
              <YAxis dataKey="Y" type="number" domain={['auto', 'auto']} stroke="#64748b" fontSize={11} label={{ value: exp.axes[1], angle: -90, position: 'insideLeft', fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#11142b', border: 'none', borderRadius: 8, fontSize: 12 }} formatter={(v: number) => sig(v, 4)} />
              <Scatter data={lin.map(([X, Y]) => ({ X, Y }))} fill="#ffc14d" isAnimationActive={false} name="Messpunkte" />
              {fit && <Line data={fitLine} dataKey="F" stroke="#9b6bff" dot={false} strokeWidth={2} isAnimationActive={false} name="Ausgleichsgerade" />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="glass overflow-x-auto p-3">
          <table className="w-full text-left text-sm">
            <thead><tr className="text-xs text-slate-400"><th className="py-1">#</th><th>Einstellung</th><th>Messwert</th><th>{exp.axes[0]}</th><th>{exp.axes[1]}</th></tr></thead>
            <tbody>{data.map((d, k) => <tr key={k} className="border-t border-white/5 font-mono text-slate-200"><td className="py-1">{k + 1}</td><td>{fix(d.x, 2)} {exp.slider.unit}</td><td>{exp.measLabel(d.y)}</td><td>{sig(lin[k][0], 4)}</td><td>{sig(lin[k][1], 4)}</td></tr>)}</tbody>
          </table>
          {!data.length && <p className="py-3 text-center text-sm text-slate-500">Noch keine Messungen.</p>}
        </div>
      </div>
      <div className="space-y-4">
        <div className="glass space-y-3 p-4">
          <Slider label={exp.slider.label} tex={exp.slider.tex} value={x} min={exp.slider.min} max={exp.slider.max} step={exp.slider.step} unit={exp.slider.unit} onChange={setX} />
          <button type="button" className="btn-primary w-full" onClick={measure}>📏 Messen</button>
          <button type="button" className="btn-ghost w-full text-sm" disabled={!data.length} onClick={() => setData((d) => d.slice(0, -1))}>Letzte Messung verwerfen</button>
          <p className="text-xs text-slate-500">Tipp: Miss über einen großen Bereich, mindestens 5 Punkte.</p>
        </div>
        <div className="glass space-y-2 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Auswertung</h3>
          {exp.theory.map((tx) => <FormulaBox key={tx} tex={tx} />)}
          <div className="font-mono text-sm text-slate-300">{fit ? <>Steigung = {sig(fit.m, 4)}<br />Achsenabschn. = {sig(fit.b, 3)}<br />R² = {fix(fit.r2, 4)}<br />→ {exp.sym} ≈ {sig(exp.fromSlope(fit.m), 4)} {exp.unit}</> : 'Mind. 2 Messungen für die Regression.'}</div>
        </div>
        <div className="glass space-y-2 p-4">
          <label className="block text-sm text-slate-300"><Rich text={`Dein Ergebnis für $${exp.sym}$ ${exp.unit ? `in ${exp.unit}` : ''}:`} /></label>
          <input className="input font-mono" inputMode="decimal" value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="z. B. 9,81" />
          <button type="button" className="btn-primary w-full" disabled={data.length < 3 || !guess} onClick={submit}>Ergebnis abgeben</button>
          {data.length < 3 && <p className="text-xs text-slate-500">Mindestens 3 Messungen nötig.</p>}
        </div>
      </div>
    </div>
  );
}
