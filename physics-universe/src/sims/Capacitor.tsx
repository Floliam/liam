import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Result, Segmented, Slider } from '../components/ui';
import { COLORS, PlayButtons, SimLayout, useCanvas, useLoop } from './common';
import { fix, sig } from '../lib/format';

export default function Capacitor({ onUse }: { onUse: () => void }) {
  const [U0, setU0] = useState(10);
  const [Rk, setRk] = useState(10); // kΩ
  const [Cu, setCu] = useState(100); // µF
  const [mode, setMode] = useState<'laden' | 'entladen'>('laden');
  const [t, setT] = useState(0);
  const [run, setRun] = useState(false);
  const R = Rk * 1e3, C = Cu * 1e-6, tau = R * C, tEnd = 5 * tau;
  const Uc = (tt: number) => (mode === 'laden' ? U0 * (1 - Math.exp(-tt / tau)) : U0 * Math.exp(-tt / tau));
  const I = (tt: number) => (U0 / R) * Math.exp(-tt / tau) * (mode === 'laden' ? 1 : -1);
  const data = useMemo(() => Array.from({ length: 101 }, (_, i) => { const tt = (tEnd * i) / 100; return { t: tt, U: Uc(tt), I: I(tt) * 1000 }; }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [U0, R, C, mode]);
  useLoop((dt) => setT((x) => { const n = x + (dt * tEnd) / 6; if (n >= tEnd) { setRun(false); return tEnd; } return n; }), run);
  const u = Uc(t), i = I(t), q = C * u, E = 0.5 * C * u * u;

  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, gap = 26, ph = Math.min(140, h * 0.6);
    // Leitungen
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - gap / 2, cy); ctx.lineTo(60, cy); ctx.lineTo(60, h - 30); ctx.lineTo(w - 60, h - 30); ctx.lineTo(w - 60, cy); ctx.lineTo(cx + gap / 2, cy); ctx.stroke();
    // Platten
    const frac = u / U0;
    ctx.fillStyle = `rgba(255,107,129,${0.25 + 0.6 * frac})`; ctx.fillRect(cx - gap / 2 - 8, cy - ph / 2, 8, ph);
    ctx.fillStyle = `rgba(91,140,255,${0.25 + 0.6 * frac})`; ctx.fillRect(cx + gap / 2, cy - ph / 2, 8, ph);
    // Ladungen
    const nq = Math.round(frac * 10);
    ctx.font = '700 13px Inter';
    for (let k = 0; k < nq; k++) { const y = cy - ph / 2 + 8 + (k * (ph - 16)) / 9; ctx.fillStyle = COLORS.red; ctx.fillText('+', cx - gap / 2 - 22, y + 4); ctx.fillStyle = COLORS.blue; ctx.fillText('−', cx + gap / 2 + 12, y + 4); }
    // Feldlinien
    ctx.strokeStyle = `rgba(255,193,77,${0.6 * frac})`; ctx.lineWidth = 1;
    for (let k = 0; k < 6; k++) { const y = cy - ph / 2 + 12 + (k * (ph - 24)) / 5; ctx.beginPath(); ctx.moveTo(cx - gap / 2, y); ctx.lineTo(cx + gap / 2, y); ctx.stroke(); }
    // Widerstand + Quelle
    ctx.fillStyle = '#0a0c1d'; ctx.strokeStyle = COLORS.violet; ctx.lineWidth = 2.5; ctx.fillRect(cx - 40, h - 42, 80, 24); ctx.strokeRect(cx - 40, h - 42, 80, 24);
    ctx.fillStyle = COLORS.violet; ctx.font = '600 12px Inter'; ctx.fillText(`R = ${fix(Rk, 1)} kΩ`, cx - 34, h - 50);
    if (mode === 'laden') { ctx.fillStyle = '#05060f'; ctx.fillRect(48, cy + 20, 24, 40); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(48, cy + 34); ctx.lineTo(72, cy + 34); ctx.stroke(); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(54, cy + 46); ctx.lineTo(66, cy + 46); ctx.stroke(); ctx.fillStyle = COLORS.text; ctx.font = '12px Inter'; ctx.fillText(`${U0} V`, 78, cy + 44); }
    ctx.fillStyle = COLORS.text; ctx.font = '600 13px Inter';
    ctx.fillText(`U_C = ${fix(u, 2)} V`, 16, 24); ctx.fillText(`I = ${sig(i * 1000, 3)} mA`, 16, 44); ctx.fillText(`t = ${sig(t, 3)} s  (${fix(t / tau, 2)} τ)`, w - 170, 24);
  }, [t, U0, Rk, Cu, mode]);

  const reset = () => { setRun(false); setT(0); };
  return (
    <SimLayout
      canvas={<>
        <canvas ref={ref} className="block w-full rounded-xl" />
        <div className="h-48 px-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
              <CartesianGrid stroke="rgba(255,255,255,.06)" />
              <XAxis dataKey="t" type="number" domain={[0, tEnd]} tickFormatter={(v) => sig(v, 2)} stroke="#64748b" fontSize={10} />
              <YAxis yAxisId="u" stroke={COLORS.cyan} fontSize={10} />
              <YAxis yAxisId="i" orientation="right" stroke={COLORS.amber} fontSize={10} />
              <Tooltip contentStyle={{ background: '#11142b', border: 'none', borderRadius: 8, fontSize: 12 }} labelFormatter={(v) => `t = ${sig(+v, 3)} s`} formatter={(v: number, n) => [sig(v, 3), n === 'U' ? 'U_C / V' : 'I / mA']} />
              <Line yAxisId="u" dataKey="U" stroke={COLORS.cyan} dot={false} strokeWidth={2} isAnimationActive={false} />
              <Line yAxisId="i" dataKey="I" stroke={COLORS.amber} dot={false} strokeWidth={2} isAnimationActive={false} />
              <ReferenceLine yAxisId="u" x={tau} stroke={COLORS.violet} strokeDasharray="4 4" label={{ value: 'τ', fill: COLORS.violet, fontSize: 12, position: 'top' }} />
              <ReferenceLine yAxisId="u" x={t} stroke="#fff" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </>}
      toolbar={<PlayButtons running={run} onToggle={() => { if (t >= tEnd) setT(0); setRun((r) => !r); onUse(); }} onReset={reset} labels={['▶ Schalter schließen', 'Zurück']} />}
      controls={<>
        <Segmented value={mode} onChange={(v) => { setMode(v); reset(); }} options={[{ value: 'laden', label: 'Laden' }, { value: 'entladen', label: 'Entladen' }]} />
        <Slider label="Spannung" tex="U_0" value={U0} min={1} max={24} step={0.5} unit="V" onChange={(v) => { setU0(v); reset(); }} />
        <Slider label="Widerstand" tex="R" value={Rk} min={0.1} max={100} step={0.1} unit="kΩ" onChange={(v) => { setRk(v); reset(); }} />
        <Slider label="Kapazität" tex="C" value={Cu} min={1} max={1000} step={1} unit="µF" onChange={(v) => { setCu(v); reset(); }} />
      </>}
      results={<>
        <Result label="τ = RC" value={sig(tau, 3)} unit="s" />
        <Result label="U_C(t)" value={fix(u, 2)} unit="V" />
        <Result label="I(t)" value={sig(i * 1000, 3)} unit="mA" />
        <Result label="Q = CU_C" value={sig(q * 1e6, 3)} unit="µC" />
        <Result label="E = ½CU²" value={sig(E * 1000, 3)} unit="mJ" />
        <Result label="Ladezustand" value={fix((u / U0) * 100, 1)} unit="%" />
      </>}
      formulas={mode === 'laden' ? ['U_C(t) = U_0\\left(1 - e^{-t/RC}\\right)', 'I(t) = \\frac{U_0}{R}e^{-t/RC}', '\\tau = RC'] : ['U_C(t) = U_0\\,e^{-t/RC}', 'I(t) = -\\frac{U_0}{R}e^{-t/RC}', '\\tau = RC']}
      explanation={[
        'Beim Schließen des Schalters ist der Kondensator leer: Die volle Spannung liegt am Widerstand, der Strom ist maximal $I_0 = U_0/R$.',
        'Je mehr Ladung sich sammelt, desto stärker wirkt die Kondensatorspannung der Quelle entgegen – der Strom fällt exponentiell.',
        'Nach einer Zeitkonstante $\\tau = RC$ ist der Kondensator zu **63 %** geladen (bzw. auf **37 %** entladen), nach $5\\tau$ zu über 99 %.',
        'Verdoppelst du $R$ oder $C$, dauert der Vorgang doppelt so lange. Die Endspannung hängt nur von $U_0$ ab.',
        'Die gespeicherte Energie $\\tfrac12CU^2$ ist genau die Hälfte der von der Quelle gelieferten Energie $QU_0$ – die andere Hälfte wird im Widerstand zu Wärme.',
      ]}
    />
  );
}
