import { useRef, useState } from 'react';
import { Result, Slider } from '../components/ui';
import { COLORS, PlayButtons, SimLayout, useCanvas, useLoop } from './common';
import { fix } from '../lib/format';

/** Exakte Periodendauer über das arithmetisch-geometrische Mittel: T = T₀ / AGM(1, cos(θ₀/2)) */
function exactPeriod(L: number, g: number, th0: number) {
  let a = 1, b = Math.cos(th0 / 2);
  for (let i = 0; i < 20; i++) { const an = (a + b) / 2; b = Math.sqrt(a * b); a = an; }
  return (2 * Math.PI * Math.sqrt(L / g)) / a;
}

export default function Pendulum({ onUse }: { onUse: () => void }) {
  const [L, setL] = useState(1);
  const [g, setG] = useState(9.81);
  const [deg, setDeg] = useState(30);
  const [damp, setDamp] = useState(0);
  const [run, setRun] = useState(true);
  const st = useRef({ th: (30 * Math.PI) / 180, w: 0, t: 0, hist: [] as { t: number; th: number }[], zc: [] as number[] });
  const [, force] = useState(0);
  const th0 = (deg * Math.PI) / 180;
  const T0 = 2 * Math.PI * Math.sqrt(L / g), Tex = exactPeriod(L, g, th0);

  const reset = (d = deg) => { st.current = { th: (d * Math.PI) / 180, w: 0, t: 0, hist: [], zc: [] }; force((n) => n + 1); };

  useLoop((dt) => {
    const s = st.current, steps = 20, h = dt / steps;
    const f = (th: number, w: number) => -(g / L) * Math.sin(th) - damp * w;
    for (let i = 0; i < steps; i++) {
      const k1t = s.w, k1w = f(s.th, s.w);
      const k2t = s.w + 0.5 * h * k1w, k2w = f(s.th + 0.5 * h * k1t, s.w + 0.5 * h * k1w);
      const k3t = s.w + 0.5 * h * k2w, k3w = f(s.th + 0.5 * h * k2t, s.w + 0.5 * h * k2w);
      const k4t = s.w + h * k3w, k4w = f(s.th + h * k3t, s.w + h * k3w);
      const o = s.th;
      s.th += (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
      s.w += (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w);
      s.t += h;
      if (o > 0 && s.th <= 0) s.zc.push(s.t);
    }
    s.hist.push({ t: s.t, th: s.th });
    if (s.hist.length > 600) s.hist.shift();
    if (s.zc.length > 5) s.zc.shift();
    force((n) => (n + 1) % 1e6);
  }, run);

  const s = st.current;
  const Tm = s.zc.length >= 2 ? (s.zc[s.zc.length - 1] - s.zc[0]) / (s.zc.length - 1) : null;

  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const ox = Math.min(w * 0.3, 200), oy = 24, R = Math.min(h * 0.62, ox * 1.4) * Math.min(1, 0.45 + L / 4);
    ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(ox - 40, oy - 6, 80, 6);
    // Bogen der Anfangsauslenkung
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(ox, oy, R, Math.PI / 2 - th0, Math.PI / 2 + th0); ctx.stroke(); ctx.setLineDash([]);
    const bx = ox + R * Math.sin(s.th), by = oy + R * Math.cos(s.th);
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(bx, by); ctx.stroke();
    const grd = ctx.createRadialGradient(bx - 4, by - 4, 2, bx, by, 16); grd.addColorStop(0, '#fff'); grd.addColorStop(1, COLORS.violet);
    ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(bx, by, 15, 0, 7); ctx.fill();
    // θ(t) vs. Kleinwinkel-Lösung
    const px = ox + Math.min(w * 0.12, 90) + 40, pw = w - px - 10, cy = h * 0.55, sc = (h * 0.35) / Math.max(th0, 0.2);
    if (px < w - 80) {
      ctx.fillStyle = COLORS.dim; ctx.font = '11px Inter'; ctx.fillText('θ(t): exakt (cyan) · Kleinwinkelnäherung (gelb)', px, 16);
      ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(w - 10, cy); ctx.stroke();
      const t1 = s.t, span = 3 * T0;
      ctx.strokeStyle = 'rgba(255,193,77,.7)'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= 150; i++) { const tt = t1 - span + (span * i) / 150; if (tt < 0) continue; ctx.lineTo(px + (pw * i) / 150, cy - th0 * Math.exp(-damp * tt / 2) * Math.cos((2 * Math.PI * tt) / T0) * sc); }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = COLORS.cyan; ctx.lineWidth = 2; ctx.beginPath();
      let first = true;
      for (const p of s.hist) { const X = px + pw * (1 - (t1 - p.t) / span); if (X < px) continue; const Y = cy - p.th * sc; if (first) { ctx.moveTo(X, Y); first = false; } else ctx.lineTo(X, Y); }
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.text; ctx.font = '600 12px Inter'; ctx.fillText(`θ = ${fix((s.th * 180) / Math.PI, 1)}°`, 10, h - 12);
  }, [s.t, L, th0, T0, damp]);

  return (
    <SimLayout
      canvas={<canvas ref={ref} className="block w-full rounded-xl" />}
      toolbar={<PlayButtons running={run} onToggle={() => { setRun((r) => !r); onUse(); }} onReset={() => { reset(); onUse(); }} labels={['▶ Weiter', 'Neu starten']} />}
      controls={<>
        <Slider label="Pendellänge" tex="L" value={L} min={0.1} max={5} step={0.05} unit="m" onChange={(v) => { setL(v); reset(); }} />
        <Slider label="Fallbeschleunigung" tex="g" value={g} min={1} max={25} step={0.01} unit="m/s²" onChange={(v) => { setG(v); reset(); }} />
        <Slider label="Anfangsauslenkung" tex="\theta_0" value={deg} min={1} max={170} step={1} unit="°" onChange={(v) => { setDeg(v); reset(v); }} />
        <Slider label="Dämpfung" tex="\gamma" value={damp} min={0} max={1} step={0.01} unit="1/s" onChange={setDamp} />
      </>}
      results={<>
        <Result label="T₀ (Kleinwinkel)" value={fix(T0, 3)} unit="s" />
        <Result label="T (exakt)" value={fix(Tex, 3)} unit="s" />
        <Result label="T (gemessen)" value={Tm ? fix(Tm, 3) : '…'} unit="s" />
        <Result label="Abweichung T/T₀" value={`+${fix((Tex / T0 - 1) * 100, 2)}`} unit="%" />
        <Result label="Frequenz f₀" value={fix(1 / T0, 3)} unit="Hz" />
        <Result label="v_max (exakt)" value={fix(Math.sqrt(2 * g * L * (1 - Math.cos(th0))), 2)} unit="m/s" />
      </>}
      formulas={['\\ddot\\theta = -\\frac gL\\sin\\theta', '\\sin\\theta\\approx\\theta \\Rightarrow T_0 = 2\\pi\\sqrt{L/g}', 'T \\approx T_0\\left(1 + \\tfrac{\\theta_0^2}{16} + \\dots\\right)']}
      explanation={[
        'Die exakte, nichtlineare Bewegungsgleichung $\\ddot\\theta = -(g/L)\\sin\\theta$ wird numerisch (RK4) gelöst; die gelbe Kurve zeigt die Kleinwinkelnäherung.',
        'Bis etwa 15° sind beide praktisch identisch (Fehler < 0,5 %). Bei großen Winkeln wird die echte Periode **länger** – die Kurven laufen auseinander.',
        'Die Masse spielt keine Rolle: Schwere und träge Masse kürzen sich.',
        'Viermal so lang ⇒ doppelte Periodendauer. Auf dem Mond schwingt dasselbe Pendel 2,46-mal langsamer.',
        'Die exakte Periode wird über das arithmetisch-geometrische Mittel berechnet: $T = T_0/\\mathrm{AGM}(1, \\cos\\tfrac{\\theta_0}{2})$.',
      ]}
    />
  );
}
