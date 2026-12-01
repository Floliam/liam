import { useRef, useState, type PointerEvent } from 'react';
import { Result } from '../components/ui';
import { COLORS, SimLayout, arrow, grid, useCanvas } from './common';
import { fix } from '../lib/format';

type V = { x: number; y: number };
const COLS = [COLORS.blue, COLORS.pink, COLORS.green];

export default function Forces({ onUse }: { onUse: () => void }) {
  const [vs, setVs] = useState<V[]>([{ x: 4, y: 2 }, { x: -1, y: 3 }, { x: 0, y: 0 }]);
  const [count, setCount] = useState(2);
  const [drag, setDrag] = useState<number | null>(null);
  const geo = useRef({ cx: 0, cy: 0, s: 30 });
  const active = vs.slice(0, count);
  const R = active.reduce((a, v) => ({ x: a.x + v.x, y: a.y + v.y }), { x: 0, y: 0 });
  const Rmag = Math.hypot(R.x, R.y), Rang = (Math.atan2(R.y, R.x) * 180) / Math.PI;

  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); grid(ctx, w, h, 30);
    const s = Math.min(w, h) / 16, cx = w / 2, cy = h / 2;
    geo.current = { cx, cy, s };
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
    ctx.fillStyle = COLORS.dim; ctx.font = '11px Inter';
    for (let k = -7; k <= 7; k++) if (k) { ctx.fillText(String(k), cx + k * s - 3, cy + 14); ctx.fillText(String(-k), cx + 4, cy + k * s + 4); }
    // Kräfteparallelogramm / Kette (Spitze an Fuß)
    let px = cx, py = cy;
    active.forEach((v, i) => {
      const nx = px + v.x * s, ny = py - v.y * s;
      if (i > 0) { ctx.setLineDash([4, 4]); arrow(ctx, px, py, nx, ny, COLS[i] + '88', undefined, 1.5); ctx.setLineDash([]); }
      px = nx; py = ny;
    });
    active.forEach((v, i) => {
      arrow(ctx, cx, cy, cx + v.x * s, cy - v.y * s, COLS[i], `F${i + 1}`, 3);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + v.x * s, cy - v.y * s, 9, 0, 7); ctx.globalAlpha = 0.25; ctx.fill(); ctx.globalAlpha = 1;
    });
    if (Rmag > 0.05) arrow(ctx, cx, cy, cx + R.x * s, cy - R.y * s, COLORS.amber, 'F_res', 3.5);
    else { ctx.fillStyle = COLORS.green; ctx.font = '600 14px Inter'; ctx.fillText('✓ Kräftegleichgewicht!', 12, 24); }
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill();
  }, [vs, count]);

  const toWorld = (e: PointerEvent<HTMLCanvasElement>): V => {
    const r = (e.target as HTMLCanvasElement).getBoundingClientRect(); const { cx, cy, s } = geo.current;
    return { x: Math.round(((e.clientX - r.left - cx) / s) * 4) / 4, y: Math.round((-(e.clientY - r.top - cy) / s) * 4) / 4 };
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const p = toWorld(e); let best = -1, bd = 1.2;
    active.forEach((v, i) => { const d = Math.hypot(v.x - p.x, v.y - p.y); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) { setDrag(best); (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId); onUse(); }
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (drag === null) return; const p = toWorld(e);
    setVs((a) => a.map((v, i) => (i === drag ? { x: Math.max(-7.5, Math.min(7.5, p.x)), y: Math.max(-7.5, Math.min(7.5, p.y)) } : v)));
  };

  const balance = () => {
    const others = vs.slice(0, 2).reduce((a, v) => ({ x: a.x + v.x, y: a.y + v.y }), { x: 0, y: 0 });
    setVs((a) => [a[0], a[1], { x: -others.x, y: -others.y }]); setCount(3); onUse();
  };

  return (
    <SimLayout
      canvas={<canvas ref={ref} className="block w-full touch-none select-none rounded-xl" onPointerDown={down} onPointerMove={move} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)} />}
      toolbar={<>
        <button type="button" className="btn-ghost" onClick={() => setCount((c) => (c === 2 ? 3 : 2))}>{count === 2 ? '+ Dritte Kraft' : '− Dritte Kraft'}</button>
        <button type="button" className="btn-primary" onClick={balance}>Gleichgewicht herstellen</button>
        <span className="self-center text-xs text-slate-400">Pfeilspitzen mit Maus oder Finger ziehen (Raster 0,25 N)</span>
      </>}
      controls={<div className="space-y-2 text-sm">
        {active.map((v, i) => (
          <div key={i} className="rounded-xl border border-white/10 p-2">
            <div className="mb-1 font-semibold" style={{ color: COLS[i] }}>F{i + 1}</div>
            <div className="grid grid-cols-2 gap-2">
              {(['x', 'y'] as const).map((k) => (
                <label key={k} className="flex items-center gap-1 text-slate-400">{k}:
                  <input type="number" step={0.25} className="input min-h-[36px] py-1 font-mono text-sm" value={v[k]}
                    onChange={(e) => { const n = parseFloat(e.target.value) || 0; setVs((a) => a.map((q, j) => (j === i ? { ...q, [k]: n } : q))); onUse(); }} />
                </label>
              ))}
            </div>
            <div className="mt-1 font-mono text-xs text-slate-400">|F| = {fix(Math.hypot(v.x, v.y), 2)} N · φ = {fix((Math.atan2(v.y, v.x) * 180) / Math.PI, 1)}°</div>
          </div>
        ))}
      </div>}
      results={<>
        <Result label="Rₓ = ΣFₓ" value={fix(R.x, 2)} unit="N" />
        <Result label="R_y = ΣF_y" value={fix(R.y, 2)} unit="N" />
        <Result label="|F_res|" value={fix(Rmag, 2)} unit="N" />
        <Result label="Richtung" value={Rmag > 0.01 ? fix(Rang, 1) : '–'} unit="°" />
      </>}
      formulas={['\\vec F_{\\text{res}} = \\sum_i \\vec F_i', 'R_x = \\sum F_{i,x},\\; R_y = \\sum F_{i,y}', '|\\vec F_{\\text{res}}| = \\sqrt{R_x^2 + R_y^2}', '\\varphi = \\operatorname{atan2}(R_y, R_x)']}
      explanation={[
        'Kräfte sind Vektoren: Man addiert sie **komponentenweise** – oder grafisch, indem man die Pfeile Spitze an Fuß hängt (gestrichelte Kette).',
        'Der Betrag der Resultierenden ist fast nie die Summe der Beträge. Nur bei gleicher Richtung addieren sich die Beträge.',
        'Gleichgewicht ($\\vec F_{\\text{res}} = 0$) bedeutet nach dem 1. Newtonschen Gesetz: Der Körper ruht oder bewegt sich gleichförmig.',
        'Drei Kräfte im Gleichgewicht bilden ein geschlossenes Dreieck – probiere „Gleichgewicht herstellen“.',
      ]}
    />
  );
}
