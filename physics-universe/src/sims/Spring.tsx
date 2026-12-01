import { useRef, useState } from 'react';
import { Result, Slider } from '../components/ui';
import { COLORS, PlayButtons, SimLayout, useCanvas, useLoop } from './common';
import { fix } from '../lib/format';

export default function Spring({ onUse }: { onUse: () => void }) {
  const [m, setM] = useState(1);
  const [D, setD] = useState(40);
  const [b, setB] = useState(0.3);
  const [A, setA] = useState(0.15);
  const [run, setRun] = useState(true);
  const st = useRef({ x: 0.15, v: 0, t: 0, hist: [] as { t: number; x: number }[], zc: [] as number[] });
  const [, force] = useState(0);

  const w0 = Math.sqrt(D / m), delta = b / (2 * m);
  const wd = delta < w0 ? Math.sqrt(w0 * w0 - delta * delta) : 0;
  const T = 2 * Math.PI / w0;
  const regime = delta < w0 * 0.999 ? 'Schwingfall' : delta <= w0 * 1.001 ? 'Aperiodischer Grenzfall' : 'Kriechfall';

  const reset = (amp = A) => { st.current = { x: amp, v: 0, t: 0, hist: [], zc: [] }; force((n) => n + 1); };

  useLoop((dt) => {
    const s = st.current; const steps = 20, h = dt / steps;
    for (let i = 0; i < steps; i++) {
      // RK4
      const f = (x: number, v: number) => (-D * x - b * v) / m;
      const k1x = s.v, k1v = f(s.x, s.v);
      const k2x = s.v + 0.5 * h * k1v, k2v = f(s.x + 0.5 * h * k1x, s.v + 0.5 * h * k1v);
      const k3x = s.v + 0.5 * h * k2v, k3v = f(s.x + 0.5 * h * k2x, s.v + 0.5 * h * k2v);
      const k4x = s.v + h * k3v, k4v = f(s.x + h * k3x, s.v + h * k3v);
      const xo = s.x;
      s.x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
      s.v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
      s.t += h;
      if (xo > 0 && s.x <= 0) s.zc.push(s.t);
    }
    s.hist.push({ t: s.t, x: s.x });
    if (s.hist.length > 600) s.hist.shift();
    if (s.zc.length > 6) s.zc.shift();
    force((n) => (n + 1) % 1e6);
  }, run);

  const s = st.current;
  const Tmeas = s.zc.length >= 2 ? (s.zc[s.zc.length - 1] - s.zc[0]) / (s.zc.length - 1) : null;
  const Ekin = 0.5 * m * s.v * s.v, Epot = 0.5 * D * s.x * s.x;

  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = Math.min(140, w * 0.25), top = 20, rest = h * 0.5, scale = (h * 0.32) / 0.3;
    // Decke
    ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(cx - 50, top - 8, 100, 8);
    const y = rest + s.x * scale;
    // Feder (Zickzack)
    ctx.strokeStyle = '#a5b4fc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, top);
    const coils = 14, len = y - 26 - top;
    for (let i = 1; i <= coils; i++) ctx.lineTo(cx + (i % 2 ? 14 : -14), top + 6 + (len - 12) * (i / coils));
    ctx.lineTo(cx, y - 26); ctx.stroke();
    // Masse
    const size = 30 + 16 * Math.cbrt(m);
    const grd = ctx.createLinearGradient(cx - size / 2, y - 26, cx + size / 2, y + size);
    grd.addColorStop(0, COLORS.blue); grd.addColorStop(1, COLORS.violet);
    ctx.fillStyle = grd; ctx.beginPath(); ctx.roundRect(cx - size / 2, y - 26, size, size, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '600 12px Inter'; ctx.textAlign = 'center'; ctx.fillText(`${fix(m, 1)} kg`, cx, y - 26 + size / 2 + 4); ctx.textAlign = 'left';
    // Ruhelage
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.moveTo(cx - 70, rest); ctx.lineTo(w - 10, rest); ctx.stroke(); ctx.setLineDash([]);
    // x(t)-Plot
    const px = cx + 90, pw = w - px - 10;
    ctx.fillStyle = COLORS.dim; ctx.font = '11px Inter'; ctx.fillText('x(t)', px, 16);
    if (s.hist.length > 1) {
      const t1 = s.hist[s.hist.length - 1].t, span = 8;
      ctx.strokeStyle = COLORS.cyan; ctx.lineWidth = 2; ctx.beginPath();
      s.hist.forEach((p, i) => { const X = px + pw * (1 - (t1 - p.t) / span); const Y = rest + p.x * scale; if (X >= px) { i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } });
      ctx.stroke();
      if (delta > 0 && regime === 'Schwingfall') {
        ctx.strokeStyle = 'rgba(255,193,77,.5)'; ctx.setLineDash([3, 4]); ctx.beginPath();
        for (let i = 0; i <= 80; i++) { const tt = t1 - span + (span * i) / 80; if (tt < 0) continue; const X = px + pw * (i / 80); const Y = rest - A * Math.exp(-delta * tt) * scale; ctx.lineTo(X, Y); }
        ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // Energiebalken
    const E0 = 0.5 * D * A * A || 1, bw = 70;
    ctx.fillStyle = COLORS.dim; ctx.fillText('E_kin', 10, h - 30); ctx.fillText('E_pot', 10, h - 12);
    ctx.fillStyle = COLORS.amber; ctx.fillRect(50, h - 40, (bw * Ekin) / E0, 10);
    ctx.fillStyle = COLORS.green; ctx.fillRect(50, h - 22, (bw * Epot) / E0, 10);
  }, [s.t, m, D, b, A]);

  return (
    <SimLayout
      canvas={<canvas ref={ref} className="block w-full rounded-xl" />}
      toolbar={<PlayButtons running={run} onToggle={() => { setRun((r) => !r); onUse(); }} onReset={() => { reset(); onUse(); }} labels={['▶ Weiter', 'Neu auslenken']} />}
      controls={<>
        <Slider label="Masse" tex="m" value={m} min={0.1} max={5} step={0.1} unit="kg" onChange={setM} />
        <Slider label="Federkonstante" tex="D" value={D} min={5} max={200} step={1} unit="N/m" onChange={setD} />
        <Slider label="Dämpfung" tex="b" value={b} min={0} max={40} step={0.1} unit="kg/s" onChange={setB} />
        <Slider label="Amplitude" tex="A" value={A} min={0.02} max={0.3} step={0.01} unit="m" onChange={(v) => { setA(v); reset(v); }} />
        <button type="button" className="btn-ghost w-full text-sm" onClick={() => setB(+(2 * Math.sqrt(m * D)).toFixed(1))}>Aperiodischen Grenzfall einstellen</button>
      </>}
      results={<>
        <Result label="T (Theorie, ungedämpft)" value={fix(T, 3)} unit="s" />
        <Result label="T (gemessen)" value={Tmeas ? fix(Tmeas, 3) : '…'} unit="s" />
        <Result label="ω₀ = √(D/m)" value={fix(w0, 2)} unit="1/s" />
        <Result label="δ = b/2m" value={fix(delta, 2)} unit="1/s" />
        <Result label="ω_d" value={regime === 'Schwingfall' ? fix(wd, 2) : '–'} unit="1/s" />
        <Result label="Fall" value={regime} />
      </>}
      formulas={['m\\ddot x + b\\dot x + Dx = 0', 'T_0 = 2\\pi\\sqrt{m/D}', 'x(t) = Ae^{-\\delta t}\\cos(\\omega_d t)', '\\omega_d = \\sqrt{\\omega_0^2 - \\delta^2},\\; \\delta = \\tfrac{b}{2m}']}
      explanation={[
        'Die Federkraft $F = -Dx$ zieht die Masse stets zur Ruhelage zurück – die Bewegungsgleichung wird hier mit dem Runge-Kutta-Verfahren (RK4) numerisch gelöst.',
        'Vervierfachst du die Masse, verdoppelt sich die Periodendauer ($T \\propto \\sqrt m$). Die Amplitude hat keinen Einfluss auf $T$ (Isochronie).',
        'Mit Dämpfung zerfällt die Amplitude exponentiell (gestrichelte Hüllkurve $Ae^{-\\delta t}$) und die Frequenz sinkt leicht auf $\\omega_d$.',
        'Bei $\\delta = \\omega_0$ (aperiodischer Grenzfall) kehrt die Masse am schnellsten ohne Überschwingen zurück – Prinzip jedes Stoßdämpfers.',
        'Die Energiebalken zeigen den ständigen Austausch zwischen kinetischer und potentieller Energie.',
      ]}
    />
  );
}
