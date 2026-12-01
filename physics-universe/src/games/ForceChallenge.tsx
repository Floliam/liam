import { useRef, useState, type PointerEvent } from 'react';
import { motion } from 'framer-motion';
import { makeRng } from '../lib/rng';
import { fix, isClose, parseNum } from '../lib/format';
import { Rich } from '../components/ui';
import { arrow, grid, useCanvas, COLORS } from '../sims/common';
import { EndScreen, HUD, StartScreen } from './common';
import { useStore } from '../lib/store';
import type { Rng } from '../lib/types';

type V = { x: number; y: number };
type Task =
  | { kind: 'balance'; f: V[] }
  | { kind: 'decompose'; F: number; a: number }
  | { kind: 'predict'; m: number; right: number; left: number; fric: number; options: string[]; correct: number; why: string }
  | { kind: 'incline'; a: number; mu: number };

function makeTask(r: Rng): Task {
  const k = r.int(0, 3);
  if (k === 0) return { kind: 'balance', f: [{ x: r.int(-4, 4) || 2, y: r.int(-4, 4) }, { x: r.int(-4, 4), y: r.int(-4, 4) || -3 }] };
  if (k === 1) return { kind: 'decompose', F: r.int(10, 100), a: r.pick([20, 30, 37, 45, 53, 60, 70]) };
  if (k === 2) {
    const m = r.pick([2, 4, 5, 10]), right = r.int(5, 40), left = r.int(0, 30), fric = r.int(0, 8);
    const net = right - left, mag = Math.max(0, Math.abs(net) - fric);
    const dir = mag === 0 ? 0 : Math.sign(net);
    const a = mag / m;
    const fmt = (d: number, v: number) => (d === 0 || v === 0 ? 'bleibt in Ruhe (a = 0)' : `${d > 0 ? 'nach rechts' : 'nach links'}, a = ${fix(v, 2)} m/s²`);
    const correctStr = fmt(dir, a);
    const opts = new Set<string>([correctStr, fmt(-dir || 1, a || Math.abs(net) / m), fmt(dir || 1, Math.abs(net) / m), fmt(dir || -1, (right + left) / m), 'bleibt in Ruhe (a = 0)']);
    const options = [...opts].slice(0, 4);
    if (!options.includes(correctStr)) options[3] = correctStr;
    const sorted = options.sort(() => r.next() - 0.5);
    return { kind: 'predict', m, right, left, fric, options: sorted, correct: sorted.indexOf(correctStr), why: `Resultierende ohne Reibung: ${right} − ${left} = ${net} N. ${fric ? `Die Reibung (max. ${fric} N, als ruhender Körper angenommen) wirkt entgegen: ${mag} N netto.` : ''} a = F/m = ${fix(a, 2)} m/s².` };
  }
  return { kind: 'incline', a: r.pick([10, 15, 20, 25, 30, 35, 40, 45]), mu: r.pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) };
}

const N = 8;

export default function ForceChallenge({ onFinish }: { onFinish: (s: number) => void }) {
  const { addXp, answer } = useStore();
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<null | { ok: boolean; text: string }>(null);
  const start = () => { const r = makeRng(); setTasks(Array.from({ length: N }, () => makeTask(r))); setI(0); setScore(0); setResult(null); setPhase('play'); };
  const done = (ok: boolean, text: string) => { setResult({ ok, text }); if (ok) setScore((s) => s + 1); answer('k-kraefte', ok, undefined, ok ? 10 : undefined); };
  const next = () => { if (i + 1 >= tasks.length) { onFinish(score); addXp(score * 4); setPhase('end'); return; } setI((x) => x + 1); setResult(null); };

  if (phase === 'start') return <StartScreen title="Kräfte-Challenge" onStart={start} rules={[`${N} Aufgaben aus vier Typen:`, 'Gleichgewicht: dritte Kraft so einzeichnen, dass ΣF = 0 (Pfeilspitze ziehen)', 'Zerlegen: Kraft in x- und y-Komponente zerlegen', 'Vorhersage: Wie bewegt sich der Körper?', 'Schiefe Ebene: Rutscht der Klotz oder haftet er?']} />;
  if (phase === 'end') return <EndScreen emoji="🏹" title={`${score}/${tasks.length} Punkte`} lines={[score === tasks.length ? 'Perfekte Kräftebilanz!' : 'Freikörperbilder sind der Schlüssel zur Mechanik.']} onAgain={() => setPhase('start')} />;
  const t = tasks[i];
  return (
    <div>
      <HUD items={[['Aufgabe', `${i + 1}/${tasks.length}`], ['Punkte', score]]} />
      <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass space-y-4 p-5">
        {t.kind === 'balance' && <Balance t={t} locked={!!result} onCheck={done} />}
        {t.kind === 'decompose' && <Decompose t={t} locked={!!result} onCheck={done} />}
        {t.kind === 'predict' && <Predict t={t} locked={!!result} onCheck={done} />}
        {t.kind === 'incline' && <InclineQ t={t} locked={!!result} onCheck={done} />}
        {result && (
          <div className="space-y-3">
            <div className={`rounded-xl p-3 text-sm ${result.ok ? 'bg-emerald-400/10' : 'bg-rose-400/10'}`}><b className="text-white">{result.ok ? '✔ Richtig! ' : '✘ Nicht ganz. '}</b><Rich text={result.text} className="text-slate-200" /></div>
            <button type="button" className="btn-primary" onClick={next}>{i + 1 < tasks.length ? 'Nächste Aufgabe →' : 'Ergebnis'}</button>
          </div>
        )}
      </motion.div>
    </div>
  );
}

type CB = (ok: boolean, text: string) => void;

function Balance({ t, locked, onCheck }: { t: Extract<Task, { kind: 'balance' }>; locked: boolean; onCheck: CB }) {
  const [f3, setF3] = useState<V>({ x: 0, y: 2 });
  const [drag, setDrag] = useState(false);
  const geo = useRef({ cx: 0, cy: 0, s: 1 });
  const sum = { x: t.f[0].x + t.f[1].x + f3.x, y: t.f[0].y + t.f[1].y + f3.y };
  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); grid(ctx, w, h, 30);
    const s = Math.min(w, h) / 14, cx = w / 2, cy = h / 2; geo.current = { cx, cy, s };
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
    arrow(ctx, cx, cy, cx + t.f[0].x * s, cy - t.f[0].y * s, COLORS.blue, 'F1', 3);
    arrow(ctx, cx, cy, cx + t.f[1].x * s, cy - t.f[1].y * s, COLORS.pink, 'F2', 3);
    arrow(ctx, cx, cy, cx + f3.x * s, cy - f3.y * s, COLORS.green, 'F3', 3);
    ctx.fillStyle = 'rgba(62,240,168,.3)'; ctx.beginPath(); ctx.arc(cx + f3.x * s, cy - f3.y * s, 12, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill();
  }, [t, f3], 0.7);
  const pos = (e: PointerEvent<HTMLCanvasElement>): V => { const r = (e.target as HTMLCanvasElement).getBoundingClientRect(); const { cx, cy, s } = geo.current; return { x: Math.round(((e.clientX - r.left - cx) / s) * 2) / 2, y: Math.round((-(e.clientY - r.top - cy) / s) * 2) / 2 }; };
  return (
    <>
      <p className="text-white">Ziehe die grüne Kraft <b>F3</b> so, dass sich alle drei Kräfte aufheben (Raster 0,5 N).</p>
      <canvas ref={ref} className="block w-full touch-none rounded-xl" onPointerDown={(e) => { if (locked) return; setDrag(true); (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId); setF3(pos(e)); }} onPointerMove={(e) => drag && !locked && setF3(pos(e))} onPointerUp={() => setDrag(false)} />
      <p className="font-mono text-sm text-slate-300">F1 = ({t.f[0].x}, {t.f[0].y}) N · F2 = ({t.f[1].x}, {t.f[1].y}) N · F3 = ({f3.x}, {f3.y}) N</p>
      {!locked && <button type="button" className="btn-primary" onClick={() => { const ok = Math.hypot(sum.x, sum.y) <= 0.5; onCheck(ok, `Für Gleichgewicht gilt $\\vec F_3 = -(\\vec F_1 + \\vec F_2) = (${-(t.f[0].x + t.f[1].x)}, ${-(t.f[0].y + t.f[1].y)})$ N. Deine Summe: (${fix(sum.x, 1)}, ${fix(sum.y, 1)}) N.`); }}>Prüfen</button>}
    </>
  );
}

function Decompose({ t, locked, onCheck }: { t: Extract<Task, { kind: 'decompose' }>; locked: boolean; onCheck: CB }) {
  const [fx, setFx] = useState(''); const [fy, setFy] = useState('');
  const ax = t.F * Math.cos((t.a * Math.PI) / 180), ay = t.F * Math.sin((t.a * Math.PI) / 180);
  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); const x0 = 40, y0 = h - 30, L = Math.min(w - 80, h - 50) / 1.05;
    const ex = x0 + L * Math.cos((t.a * Math.PI) / 180), ey = y0 - L * Math.sin((t.a * Math.PI) / 180);
    ctx.setLineDash([4, 4]); arrow(ctx, x0, y0, ex, y0, COLORS.dim, 'Fₓ ?', 1.5); arrow(ctx, ex, y0, ex, ey, COLORS.dim, 'F_y ?', 1.5); ctx.setLineDash([]);
    arrow(ctx, x0, y0, ex, ey, COLORS.amber, `F = ${t.F} N`, 3);
    ctx.strokeStyle = COLORS.text; ctx.beginPath(); ctx.arc(x0, y0, 34, -(t.a * Math.PI) / 180, 0); ctx.stroke();
    ctx.fillStyle = COLORS.text; ctx.font = '12px Inter'; ctx.fillText(`${t.a}°`, x0 + 40, y0 - 8);
  }, [t], 0.5);
  return (
    <>
      <p className="text-white"><Rich text="Zerlege die Kraft $F$ in ihre Komponenten $F_x$ und $F_y$ (in N)." /></p>
      <canvas ref={ref} className="block w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-2">
        <input className="input font-mono" inputMode="decimal" placeholder="Fₓ" value={fx} disabled={locked} onChange={(e) => setFx(e.target.value)} aria-label="F x" />
        <input className="input font-mono" inputMode="decimal" placeholder="F_y" value={fy} disabled={locked} onChange={(e) => setFy(e.target.value)} aria-label="F y" />
      </div>
      {!locked && <button type="button" className="btn-primary" onClick={() => onCheck(isClose(parseNum(fx), ax, 0.03) && isClose(parseNum(fy), ay, 0.03), `$F_x = F\\cos${t.a}^\\circ = ${fix(ax, 1)}$ N, $F_y = F\\sin${t.a}^\\circ = ${fix(ay, 1)}$ N.`)}>Prüfen</button>}
    </>
  );
}

function Predict({ t, locked, onCheck }: { t: Extract<Task, { kind: 'predict' }>; locked: boolean; onCheck: CB }) {
  const [pick, setPick] = useState<number | null>(null);
  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); const cx = w / 2, cy = h / 2 + 10, k = Math.min(4, (w / 2 - 60) / 45);
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(0, cy + 30, w, 4);
    const g = ctx.createLinearGradient(cx - 30, cy - 30, cx + 30, cy + 30); g.addColorStop(0, COLORS.blue); g.addColorStop(1, COLORS.violet);
    ctx.fillStyle = g; ctx.fillRect(cx - 30, cy - 30, 60, 60); ctx.fillStyle = '#fff'; ctx.font = '600 13px Inter'; ctx.textAlign = 'center'; ctx.fillText(`${t.m} kg`, cx, cy + 5); ctx.textAlign = 'left';
    if (t.right) arrow(ctx, cx + 30, cy - 8, cx + 30 + t.right * k, cy - 8, COLORS.green, `${t.right} N`, 3);
    if (t.left) arrow(ctx, cx - 30, cy - 8, cx - 30 - t.left * k, cy - 8, COLORS.pink, `${t.left} N`, 3);
    if (t.fric) { ctx.fillStyle = COLORS.amber; ctx.font = '12px Inter'; ctx.fillText(`Reibung bis ${t.fric} N`, cx - 50, cy + 52); }
  }, [t], 0.4);
  return (
    <>
      <p className="text-white">Ein ruhender Klotz: Wie bewegt er sich?</p>
      <canvas ref={ref} className="block w-full rounded-xl" />
      <div className="grid gap-2 sm:grid-cols-2">
        {t.options.map((o, k) => (
          <button key={k} type="button" disabled={locked} onClick={() => { setPick(k); onCheck(k === t.correct, t.why); }}
            className={`min-h-[50px] rounded-xl border px-3 text-left text-sm ${locked && k === t.correct ? 'border-emerald-400/70 bg-emerald-400/15' : locked && k === pick ? 'border-rose-400/70 bg-rose-400/15' : 'border-white/10 bg-white/[0.04] text-slate-100'}`}>{o}</button>
        ))}
      </div>
    </>
  );
}

function InclineQ({ t, locked, onCheck }: { t: Extract<Task, { kind: 'incline' }>; locked: boolean; onCheck: CB }) {
  const slides = Math.tan((t.a * Math.PI) / 180) > t.mu;
  const why = `Haftgrenze: $\\tan${t.a}^\\circ = ${fix(Math.tan((t.a * Math.PI) / 180), 3)}$ ${slides ? '>' : '≤'} $\\mu_H = ${fix(t.mu, 2)}$ – der Klotz ${slides ? 'rutscht' : 'haftet'}. Die Masse spielt keine Rolle.`;
  return (
    <>
      <p className="text-lg text-white"><Rich text={`Ein Klotz liegt auf einer schiefen Ebene mit $\\alpha = ${t.a}^\\circ$, Haftreibungszahl $\\mu_H = ${fix(t.mu, 2)}$. Rutscht er?`} /></p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={locked} className="btn-ghost min-h-[56px]" onClick={() => onCheck(slides, why)}>⬇ Er rutscht</button>
        <button type="button" disabled={locked} className="btn-ghost min-h-[56px]" onClick={() => onCheck(!slides, why)}>✋ Er haftet</button>
      </div>
    </>
  );
}
