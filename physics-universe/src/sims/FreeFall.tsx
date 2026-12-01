import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Result, Segmented, Slider } from '../components/ui';
import { COLORS, PlayButtons, SimLayout, grid, useCanvas, useLoop, niceStep } from './common';
import { fix, sig } from '../lib/format';

const BODIES = [{ v: 9.81, l: 'Erde' }, { v: 1.62, l: 'Mond' }, { v: 3.71, l: 'Mars' }, { v: 24.79, l: 'Jupiter' }];

export default function FreeFall({ onUse }: { onUse: () => void }) {
  const [h0, setH0] = useState(50);
  const [g, setG] = useState(9.81);
  const [drag, setDrag] = useState(false);
  const [vt, setVt] = useState(30);
  const [t, setT] = useState(0);
  const [run, setRun] = useState(false);

  // numerische Bahn (Euler-Cromer, dt = 1 ms) – mit optionalem quadratischem Luftwiderstand a = g(1 − v²/v_T²)
  const traj = useMemo(() => {
    const pts: { t: number; h: number; v: number }[] = [];
    let y = h0, v = 0, tt = 0; const dt = 0.001;
    pts.push({ t: 0, h: y, v: 0 });
    while (y > 0 && tt < 200) {
      const a = drag ? g * (1 - (v * v) / (vt * vt)) : g;
      v += a * dt; y -= v * dt; tt += dt;
      if (Math.round(tt * 1000) % 20 === 0) pts.push({ t: +tt.toFixed(3), h: Math.max(0, y), v });
    }
    pts.push({ t: tt, h: 0, v });
    return { pts, T: tt, vEnd: v };
  }, [h0, g, drag, vt]);

  const tTheo = Math.sqrt((2 * h0) / g), vTheo = Math.sqrt(2 * g * h0);
  const cur = traj.pts.find((p) => p.t >= t) ?? traj.pts[traj.pts.length - 1];

  useLoop((dt) => {
    setT((x) => {
      const n = x + dt;
      if (n >= traj.T) { setRun(false); return traj.T; }
      return n;
    });
  }, run);

  const { ref } = useCanvas((ctx, w, hh) => {
    ctx.clearRect(0, 0, w, hh);
    grid(ctx, w, hh);
    const top = 24, bottom = hh - 30, scale = (bottom - top) / h0;
    const x = w * 0.35;
    // Skala
    ctx.fillStyle = COLORS.dim; ctx.font = '11px Inter'; ctx.strokeStyle = 'rgba(255,255,255,.2)';
    const st = niceStep(h0);
    for (let m = 0; m <= h0 + 1e-9; m += st) { const y = bottom - m * scale; ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(48, y); ctx.stroke(); ctx.fillText(`${sig(m, 3)} m`, 4, y + 4); }
    ctx.beginPath(); ctx.moveTo(48, top); ctx.lineTo(48, bottom); ctx.stroke();
    // Boden
    ctx.fillStyle = 'rgba(62,240,168,.15)'; ctx.fillRect(0, bottom, w, hh - bottom);
    // Turm
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(x - 60, top, 30, bottom - top);
    // Spur (Stroboskop alle 0,1·T)
    for (let k = 0; k <= 10; k++) {
      const p = traj.pts.find((q) => q.t >= (traj.T * k) / 10);
      if (p && p.t <= t) { ctx.fillStyle = 'rgba(91,140,255,.3)'; ctx.beginPath(); ctx.arc(x, bottom - p.h * scale, 5, 0, 7); ctx.fill(); }
    }
    const y = bottom - cur.h * scale;
    const grd = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, 12);
    grd.addColorStop(0, '#fff'); grd.addColorStop(1, COLORS.blue);
    ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
    // Geschwindigkeitspfeil
    if (cur.v > 0.01) {
      const L = Math.min(120, cur.v * 3);
      ctx.strokeStyle = COLORS.amber; ctx.fillStyle = COLORS.amber; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x + 22, y); ctx.lineTo(x + 22, y + L); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 22, y + L + 2); ctx.lineTo(x + 17, y + L - 7); ctx.lineTo(x + 27, y + L - 7); ctx.fill();
      ctx.font = '600 12px Inter'; ctx.fillText(`v = ${fix(cur.v, 1)} m/s`, x + 32, y + Math.min(L, 40));
    }
    ctx.fillStyle = COLORS.text; ctx.font = '600 13px Inter';
    ctx.fillText(`t = ${fix(t, 2)} s`, w - 110, 30); ctx.fillText(`h = ${fix(cur.h, 1)} m`, w - 110, 50);
  }, [t, traj, h0]);

  const reset = () => { setRun(false); setT(0); };
  const chart = traj.pts.filter((_, i) => i % Math.max(1, Math.floor(traj.pts.length / 120)) === 0);

  return (
    <SimLayout
      canvas={<canvas ref={ref} className="block w-full rounded-xl" />}
      toolbar={<PlayButtons running={run} onToggle={() => { if (t >= traj.T) setT(0); setRun((r) => !r); onUse(); }} onReset={reset} labels={['▶ Fallen lassen', 'Zurück']} />}
      controls={<>
        <Slider label="Anfangshöhe" tex="h_0" value={h0} min={1} max={200} step={1} unit="m" onChange={(v) => { setH0(v); reset(); }} />
        <Segmented value={g} onChange={(v) => { setG(v); reset(); }} options={BODIES.map((b) => ({ value: b.v, label: b.l }))} />
        <Slider label="Fallbeschleunigung" tex="g" value={g} min={0.5} max={30} step={0.01} unit="m/s²" onChange={(v) => { setG(v); reset(); }} />
        <label className="flex min-h-[44px] items-center gap-3 text-sm text-slate-300">
          <input type="checkbox" className="h-5 w-5 accent-violet-500" checked={drag} onChange={(e) => { setDrag(e.target.checked); reset(); }} /> Luftwiderstand (quadratisch)
        </label>
        {drag && <Slider label="Endgeschwindigkeit" tex="v_T" value={vt} min={3} max={80} step={1} unit="m/s" onChange={(v) => { setVt(v); reset(); }} />}
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chart} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="rgba(255,255,255,.06)" />
              <XAxis dataKey="t" type="number" domain={[0, 'dataMax']} tickFormatter={(v) => fix(v, 1)} stroke="#64748b" fontSize={10} />
              <YAxis yAxisId="h" stroke={COLORS.blue} fontSize={10} />
              <YAxis yAxisId="v" orientation="right" stroke={COLORS.amber} fontSize={10} />
              <Tooltip contentStyle={{ background: '#11142b', border: 'none', borderRadius: 8, fontSize: 12 }} labelFormatter={(v) => `t = ${fix(+v, 2)} s`} formatter={(v: number, n) => [fix(v, 2), n === 'h' ? 'h / m' : 'v / (m/s)']} />
              <Line yAxisId="h" dataKey="h" stroke={COLORS.blue} dot={false} strokeWidth={2} isAnimationActive={false} />
              <Line yAxisId="v" dataKey="v" stroke={COLORS.amber} dot={false} strokeWidth={2} isAnimationActive={false} />
              <ReferenceLine yAxisId="h" x={+cur.t.toFixed(3)} stroke="#fff" strokeDasharray="3 3" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </>}
      results={<>
        <Result label="Fallzeit (Theorie)" value={fix(tTheo, 2)} unit="s" />
        <Result label="Fallzeit (Simulation)" value={fix(traj.T, 2)} unit="s" />
        <Result label="Aufprall (Theorie)" value={fix(vTheo, 1)} unit="m/s" />
        <Result label="Aufprall (Simulation)" value={fix(traj.vEnd, 1)} unit="m/s" />
        <Result label="Aufprall in km/h" value={fix(traj.vEnd * 3.6, 0)} unit="km/h" />
        <Result label="Aktuell v" value={fix(cur.v, 1)} unit="m/s" />
      </>}
      formulas={['h(t) = h_0 - \\tfrac12 g t^2', 'v(t) = g\\,t', 't_F = \\sqrt{2h_0/g},\\quad v = \\sqrt{2gh_0}', drag ? 'a = g\\left(1 - v^2/v_T^2\\right)' : 'a = g = \\text{const.}']}
      explanation={[
        'Ohne Luftwiderstand ist die Beschleunigung konstant: Die Geschwindigkeit wächst **linear** (gelbe Kurve), die Höhe nimmt **quadratisch** ab (blaue Parabel).',
        'Die Stroboskop-Punkte haben gleiche Zeitabstände – ihr Abstand wächst, weil der Körper immer schneller wird.',
        'Verdoppelst du $h_0$, steigt die Fallzeit nur um den Faktor $\\sqrt 2 \\approx 1{,}41$.',
        'Mit Luftwiderstand nähert sich $v$ der Endgeschwindigkeit $v_T$, bei der Luftwiderstand und Gewichtskraft gleich groß sind. Simulation und ideale Theorie weichen dann ab.',
        'Auf dem Mond ($g = 1{,}62$ m/s²) dauert derselbe Fall etwa 2,5-mal so lange.',
      ]}
    />
  );
}
