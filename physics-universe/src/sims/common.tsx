import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FormulaBox, Rich } from '../components/ui';

/** Canvas mit automatischer Größenanpassung und HiDPI-Unterstützung. */
export function useCanvas(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[], aspect = 0.62) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 600, h: 372 });
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ro = new ResizeObserver(() => {
      const w = c.parentElement!.clientWidth;
      const h = Math.round(Math.min(w * aspect, 520));
      setSize({ w, h });
    });
    ro.observe(c.parentElement!);
    return () => ro.disconnect();
  }, [aspect]);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = size.w * dpr;
    c.height = size.h * dpr;
    c.style.width = size.w + 'px';
    c.style.height = size.h + 'px';
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRef.current(ctx, size.w, size.h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, ...deps]);
  return { ref, size };
}

/** requestAnimationFrame-Schleife mit dt in Sekunden */
export function useLoop(cb: (dt: number) => void, running: boolean) {
  const cbRef = useRef(cb);
  cbRef.current = cb;
  useEffect(() => {
    if (!running) return;
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      cbRef.current(dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);
}

export function SimLayout({ canvas, controls, results, formulas, explanation, toolbar }: {
  canvas: ReactNode; controls: ReactNode; results: ReactNode; formulas: string[]; explanation: string[]; toolbar?: ReactNode;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-4">
        <div className="glass overflow-hidden p-2 sm:p-3">
          {canvas}
          {toolbar && <div className="mt-2 flex flex-wrap gap-2 px-1 pb-1">{toolbar}</div>}
        </div>
        <div className="glass hidden p-4 sm:p-5 lg:block">
          <h3 className="h-section mb-3">Was passiert hier?</h3>
          <ul className="space-y-2 text-sm leading-relaxed text-slate-300">
            {explanation.map((e, i) => <li key={i} className="flex gap-2"><span className="text-neon-cyan">▸</span><Rich text={e} /></li>)}
          </ul>
        </div>
      </div>
      <div className="space-y-4">
        <div className="glass space-y-3 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Parameter</h3>
          {controls}
        </div>
        <div className="glass p-4">
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Berechnete Werte</h3>
          <div className="grid grid-cols-2 gap-2">{results}</div>
        </div>
        <div className="glass space-y-2 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Formeln</h3>
          {formulas.map((f) => <FormulaBox key={f} tex={f} />)}
        </div>
      </div>
      <div className="glass p-4 sm:p-5 lg:hidden">
        <h3 className="h-section mb-3">Was passiert hier?</h3>
        <ul className="space-y-2 text-sm leading-relaxed text-slate-300">
          {explanation.map((e, i) => <li key={i} className="flex gap-2"><span className="text-neon-cyan">▸</span><Rich text={e} /></li>)}
        </ul>
      </div>
    </div>
  );
}

/** Zeichenhilfen */
export function arrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, label?: string, width = 2.5) {
  const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  if (len > 6) {
    const hs = Math.min(10, len * 0.4);
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hs * Math.cos(a - 0.4), y2 - hs * Math.sin(a - 0.4));
    ctx.lineTo(x2 - hs * Math.cos(a + 0.4), y2 - hs * Math.sin(a + 0.4));
    ctx.closePath(); ctx.fill();
  }
  if (label) { ctx.font = '600 12px Inter, sans-serif'; ctx.fillText(label, x2 + 6 * Math.cos(a) + 4, y2 + 6 * Math.sin(a) + 4); }
}

export function grid(ctx: CanvasRenderingContext2D, w: number, h: number, step = 40) {
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < w; x += step) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
  for (let y = 0; y < h; y += step) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
  ctx.stroke();
}

export function niceStep(range: number, target = 6) {
  const raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

export const COLORS = { blue: '#5b8cff', violet: '#9b6bff', cyan: '#3ee0ff', pink: '#ff5fd2', green: '#3ef0a8', amber: '#ffc14d', red: '#ff6b81', text: '#cbd5e1', dim: '#64748b' };

export function PlayButtons({ running, onToggle, onReset, labels }: { running: boolean; onToggle: () => void; onReset: () => void; labels?: [string, string] }) {
  return (
    <>
      <button type="button" className="btn-primary" onClick={onToggle}>{running ? '⏸ Pause' : labels?.[0] ?? '▶ Start'}</button>
      <button type="button" className="btn-ghost" onClick={onReset}>↺ {labels?.[1] ?? 'Zurücksetzen'}</button>
    </>
  );
}
