import { useMemo, useState } from 'react';
import { Result, Slider } from '../components/ui';
import { COLORS, PlayButtons, SimLayout, grid, niceStep, useCanvas, useLoop } from './common';
import { fix, sig } from '../lib/format';

function path(v0: number, deg: number, h0: number, g: number) {
  const a = (deg * Math.PI) / 180, vx = v0 * Math.cos(a), vy = v0 * Math.sin(a);
  const T = (vy + Math.sqrt(vy * vy + 2 * g * h0)) / g;
  const H = h0 + (vy > 0 ? (vy * vy) / (2 * g) : 0);
  return { vx, vy, T, W: vx * T, H, tH: Math.max(0, vy / g), vEnd: Math.hypot(vx, vy - g * T) };
}

export default function Projectile({ onUse }: { onUse: () => void }) {
  const [v0, setV0] = useState(20);
  const [ang, setAng] = useState(45);
  const [h0, setH0] = useState(0);
  const [g, setG] = useState(9.81);
  const [cmp, setCmp] = useState(true);
  const [t, setT] = useState(0);
  const [run, setRun] = useState(false);
  const p = useMemo(() => path(v0, ang, h0, g), [v0, ang, h0, g]);
  const ref45 = useMemo(() => path(v0, 45, h0, g), [v0, h0, g]);
  const best = useMemo(() => { let b = { a: 45, W: 0 }; for (let a = 1; a < 90; a += 0.5) { const W = path(v0, a, h0, g).W; if (W > b.W) b = { a, W }; } return b; }, [v0, h0, g]);

  useLoop((dt) => setT((x) => { const n = x + dt * Math.max(1, p.T / 4); if (n >= p.T) { setRun(false); return p.T; } return n; }), run);

  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); grid(ctx, w, h);
    const maxX = Math.max(p.W, cmp ? ref45.W : 0, 5) * 1.08, maxY = Math.max(p.H, cmp ? ref45.H : 0, 3) * 1.15;
    const L = 46, B = h - 28, sx = (w - L - 14) / maxX, sy = (B - 14) / maxY, s = Math.min(sx, sy);
    const X = (x: number) => L + x * s, Y = (y: number) => B - y * s;
    // Achsen
    ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L, 8); ctx.lineTo(L, B); ctx.lineTo(w - 8, B); ctx.stroke();
    ctx.fillStyle = COLORS.dim; ctx.font = '11px Inter';
    const sxs = niceStep(maxX); for (let x = 0; x <= maxX; x += sxs) { ctx.fillText(sig(x, 3), X(x) - 6, B + 16); }
    const sys = niceStep((B - 14) / s); for (let y = sys; y <= (B - 14) / s; y += sys) { ctx.fillText(sig(y, 3), 6, Y(y) + 4); }
    ctx.fillText('x / m', w - 40, B - 6); ctx.fillText('y / m', L + 6, 18);
    const drawPath = (q: ReturnType<typeof path>, color: string, dash: number[]) => {
      ctx.strokeStyle = color; ctx.setLineDash(dash); ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 100; i++) { const tt = (q.T * i) / 100; const x = q.vx * tt, y = h0 + q.vy * tt - 0.5 * g * tt * tt; i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); }
      ctx.stroke(); ctx.setLineDash([]);
    };
    if (cmp && ang !== 45) drawPath(ref45, 'rgba(155,107,255,.6)', [6, 6]);
    drawPath(p, 'rgba(91,140,255,.35)', [2, 5]);
    // gelaufene Bahn
    ctx.strokeStyle = COLORS.cyan; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const tt = (t * i) / 60; const x = p.vx * tt, y = h0 + p.vy * tt - 0.5 * g * tt * tt; i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); }
    ctx.stroke();
    // Abwurfplattform
    if (h0 > 0) { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(L - 14, Y(h0), 14, B - Y(h0)); }
    // Gipfel & Landepunkt
    ctx.fillStyle = COLORS.amber; ctx.beginPath(); ctx.arc(X(p.vx * p.tH), Y(p.H), 4, 0, 7); ctx.fill();
    ctx.fillText(`H = ${fix(p.H, 1)} m`, X(p.vx * p.tH) + 6, Y(p.H) - 8);
    ctx.fillStyle = COLORS.green; ctx.beginPath(); ctx.arc(X(p.W), B, 4, 0, 7); ctx.fill();
    ctx.fillText(`W = ${fix(p.W, 1)} m`, Math.min(X(p.W) - 20, w - 90), B - 10);
    // Ball + Geschwindigkeitskomponenten
    const x = p.vx * t, y = h0 + p.vy * t - 0.5 * g * t * t, vy = p.vy - g * t;
    const bx = X(x), by = Y(y), k = 2.2;
    ctx.strokeStyle = COLORS.pink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + p.vx * k, by); ctx.stroke();
    ctx.strokeStyle = COLORS.amber; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - vy * k); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 7, 0, 7); ctx.fill();
    ctx.fillStyle = COLORS.text; ctx.font = '600 12px Inter'; ctx.fillText(`t = ${fix(t, 2)} s`, w - 90, 22);
    ctx.fillStyle = COLORS.pink; ctx.fillText('vₓ', w - 90, 40); ctx.fillStyle = COLORS.amber; ctx.fillText('v_y', w - 64, 40);
  }, [p, t, cmp, ref45, ang, h0, g]);

  const reset = () => { setRun(false); setT(0); };
  return (
    <SimLayout
      canvas={<canvas ref={ref} className="block w-full rounded-xl" />}
      toolbar={<>
        <PlayButtons running={run} onToggle={() => { if (t >= p.T) setT(0); setRun((r) => !r); onUse(); }} onReset={reset} labels={['▶ Werfen', 'Zurück']} />
        <label className="flex min-h-[44px] items-center gap-2 px-2 text-sm text-slate-300"><input type="checkbox" className="h-5 w-5 accent-violet-500" checked={cmp} onChange={(e) => setCmp(e.target.checked)} /> 45°-Vergleich</label>
      </>}
      controls={<>
        <Slider label="Abwurfwinkel" tex="\alpha" value={ang} min={0} max={90} step={1} unit="°" onChange={(v) => { setAng(v); reset(); }} />
        <Slider label="Geschwindigkeit" tex="v_0" value={v0} min={1} max={50} step={0.5} unit="m/s" onChange={(v) => { setV0(v); reset(); }} />
        <Slider label="Abwurfhöhe" tex="h_0" value={h0} min={0} max={50} step={0.5} unit="m" onChange={(v) => { setH0(v); reset(); }} />
        <Slider label="Fallbeschleunigung" tex="g" value={g} min={1} max={25} step={0.01} unit="m/s²" onChange={(v) => { setG(v); reset(); }} />
      </>}
      results={<>
        <Result label="Wurfweite" value={fix(p.W, 2)} unit="m" />
        <Result label="Max. Höhe" value={fix(p.H, 2)} unit="m" />
        <Result label="Flugzeit" value={fix(p.T, 2)} unit="s" />
        <Result label="Aufprall-v" value={fix(p.vEnd, 2)} unit="m/s" />
        <Result label="vₓ (konstant)" value={fix(p.vx, 2)} unit="m/s" />
        <Result label="Optimaler Winkel" value={fix(best.a, 1)} unit="°" />
      </>}
      formulas={['x(t) = v_0\\cos\\alpha\\;t', 'y(t) = h_0 + v_0\\sin\\alpha\\;t - \\tfrac12gt^2', 'W\\big|_{h_0=0} = \\frac{v_0^2\\sin 2\\alpha}{g}', 'H = h_0 + \\frac{(v_0\\sin\\alpha)^2}{2g}']}
      explanation={[
        'Die Bewegung zerfällt in zwei unabhängige Teile: **horizontal gleichförmig** (rosa Pfeil bleibt gleich lang) und **vertikal frei fallend** (gelber Pfeil schrumpft, kehrt um und wächst).',
        'Für $h_0 = 0$ liefert $45^\\circ$ die maximale Weite. Komplementäre Winkel (z. B. 30° und 60°) ergeben dieselbe Weite – probiere es aus!',
        'Mit Abwurfhöhe $h_0 > 0$ liegt der optimale Winkel **unter** 45° (siehe „Optimaler Winkel“), wie beim Kugelstoßen.',
        'Die Weite wächst mit $v_0^2$: doppelte Geschwindigkeit, vierfache Weite.',
        'Luftwiderstand ist hier vernachlässigt – reale Bälle fliegen kürzer und die Bahn ist keine exakte Parabel.',
      ]}
    />
  );
}
