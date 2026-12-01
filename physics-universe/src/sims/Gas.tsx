import { useEffect, useRef, useState } from 'react';
import { CartesianGrid, Line, ResponsiveContainer, Scatter, ComposedChart, Tooltip, XAxis, YAxis } from 'recharts';
import { Result, Segmented, Slider } from '../components/ui';
import { COLORS, SimLayout, useCanvas, useLoop } from './common';
import { fix } from '../lib/format';

type Mode = 'isotherm' | 'isochor' | 'isobar';
const R = 8.314, N = 90;

interface P { x: number; y: number; vx: number; vy: number }

function speedFor(T: number) { return 0.55 * Math.sqrt(T / 300); }

export default function Gas({ onUse }: { onUse: () => void }) {
  const [mode, setMode] = useState<Mode>('isotherm');
  const [n, setN] = useState(1);
  const [T, setT] = useState(300);
  const [V, setV] = useState(25); // Liter
  const [pFix, setPFix] = useState(100); // kPa für isobar
  const [hist, setHist] = useState<{ V: number; p: number }[]>([]);
  const parts = useRef<P[]>([]);
  const meas = useRef({ imp: 0, time: 0, p2d: 0 });
  const [, force] = useState(0);
  const Tref = useRef(T);

  // Zustandsgrößen (3D, reale Einheiten)
  const Vm3 = V / 1000;
  const p = mode === 'isobar' ? pFix * 1000 : (n * R * T) / Vm3; // Pa
  const Vshown = mode === 'isobar' ? ((n * R * T) / (pFix * 1000)) * 1000 : V;

  useEffect(() => {
    const s = speedFor(T);
    parts.current = Array.from({ length: N }, () => {
      const a = Math.random() * 2 * Math.PI, v = s * Math.sqrt(-Math.log(1 - Math.random() * 0.999)) * 1.1;
      return { x: Math.random() * 0.9 + 0.05, y: Math.random() * 0.9 + 0.05, vx: v * Math.cos(a), vy: v * Math.sin(a) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Temperaturänderung: Geschwindigkeiten skalieren (Thermostat)
  useEffect(() => {
    const k = Math.sqrt(T / Tref.current); Tref.current = T;
    parts.current.forEach((q) => { q.vx *= k; q.vy *= k; });
  }, [T]);

  useEffect(() => { setHist((h) => [...h.slice(-40), { V: +Vshown.toFixed(2), p: +(p / 1000).toFixed(2) }]); }, [Vshown, p]);

  const boxW = Math.min(1.8, Math.max(0.25, (Vshown / 50) * 1.8));

  useLoop((dt) => {
    const ps = parts.current; let imp = 0;
    for (const q of ps) {
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.x < 0) { q.x = -q.x; q.vx = -q.vx; imp += 2 * Math.abs(q.vx); }
      if (q.x > boxW) { q.x = 2 * boxW - q.x; q.vx = -Math.abs(q.vx); imp += 2 * Math.abs(q.vx); }
      if (q.y < 0) { q.y = -q.y; q.vy = -q.vy; imp += 2 * Math.abs(q.vy); }
      if (q.y > 1) { q.y = 2 - q.y; q.vy = -q.vy; imp += 2 * Math.abs(q.vy); }
      if (q.x > boxW) q.x = boxW * Math.random();
    }
    // Paarstöße (grob) für Maxwell-Verteilung
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 < 0.0004 && d2 > 0) {
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) { a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny; }
      }
    }
    const m = meas.current; const decay = Math.exp(-dt / 2);
    m.imp = m.imp * decay + imp; m.time = m.time * decay + dt;
    m.p2d = m.imp / m.time / (2 * boxW + 2);
    force((x) => (x + 1) % 1e6);
  }, true);

  const v2 = parts.current.reduce((a, q) => a + q.vx * q.vx + q.vy * q.vy, 0) / Math.max(1, parts.current.length);
  const p2dTheo = (N * v2) / (2 * boxW * 1);

  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const pad = 20, H = h - 2 * pad, s = H, W = boxW * s, x0 = pad + 10;
    ctx.fillStyle = 'rgba(91,140,255,.06)'; ctx.fillRect(x0, pad, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 + W, pad); ctx.lineTo(x0, pad); ctx.lineTo(x0, pad + H); ctx.lineTo(x0 + W, pad + H); ctx.stroke();
    // Kolben
    const grd = ctx.createLinearGradient(x0 + W, 0, x0 + W + 18, 0); grd.addColorStop(0, '#94a3b8'); grd.addColorStop(1, '#475569');
    ctx.fillStyle = grd; ctx.fillRect(x0 + W, pad - 4, 16, H + 8); ctx.fillRect(x0 + W + 16, pad + H / 2 - 5, Math.max(0, w - x0 - W - 30), 10);
    const vs = speedFor(T);
    for (const q of parts.current) {
      const sp = Math.hypot(q.vx, q.vy) / vs, hue = 220 - Math.min(220, sp * 110);
      ctx.fillStyle = `hsl(${hue} 90% 62%)`; ctx.beginPath(); ctx.arc(x0 + q.x * s, pad + (1 - q.y) * s, 4, 0, 7); ctx.fill();
    }
    ctx.fillStyle = COLORS.text; ctx.font = '600 12px Inter';
    ctx.fillText(`T = ${fix(T, 0)} K`, x0 + 8, pad + 18); ctx.fillText(`V = ${fix(Vshown, 1)} L`, x0 + 8, pad + 36); ctx.fillText(`p = ${fix(p / 1000, 1)} kPa`, x0 + 8, pad + 54);
    ctx.font = '11px Inter'; ctx.fillStyle = COLORS.dim; ctx.fillText('Farbe: langsam (blau) → schnell (rot)', x0 + 8, pad + H - 8);
  }, [parts.current, boxW, T, Vshown, p]);

  const isoT = Array.from({ length: 40 }, (_, i) => { const Vx = 5 + i * 1.2; return { V: +Vx.toFixed(2), iso: +((n * R * T) / (Vx / 1000) / 1000).toFixed(2) }; });

  return (
    <SimLayout
      canvas={<>
        <canvas ref={ref} className="block w-full rounded-xl" />
        <div className="h-52 px-1">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={isoT} margin={{ top: 8, right: 8, bottom: 4, left: -10 }}>
              <CartesianGrid stroke="rgba(255,255,255,.06)" />
              <XAxis dataKey="V" type="number" domain={[0, 55]} stroke="#64748b" fontSize={10} label={{ value: 'V / L', position: 'insideBottomRight', fill: '#64748b', fontSize: 10, offset: -2 }} />
              <YAxis type="number" domain={[0, 'auto']} stroke="#64748b" fontSize={10} label={{ value: 'p / kPa', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 10, offset: 18 }} />
              <Tooltip contentStyle={{ background: '#11142b', border: 'none', borderRadius: 8, fontSize: 12 }} />
              <Line dataKey="iso" name="Isotherme bei T" stroke={COLORS.violet} dot={false} strokeDasharray="5 4" isAnimationActive={false} />
              <Scatter data={hist} dataKey="p" name="Zustand" fill={COLORS.amber} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </>}
      toolbar={<button type="button" className="btn-ghost" onClick={() => setHist([])}>pV-Spur löschen</button>}
      controls={<>
        <Segmented value={mode} onChange={(v) => { setMode(v); if (v === 'isobar') setPFix(Math.round(p / 1000)); onUse(); }}
          options={[{ value: 'isotherm', label: 'Isotherm' }, { value: 'isochor', label: 'Isochor' }, { value: 'isobar', label: 'Isobar' }]} />
        <Slider label="Stoffmenge" tex="n" value={n} min={0.2} max={3} step={0.1} unit="mol" onChange={(v) => { setN(v); onUse(); }} />
        {mode !== 'isotherm' && <Slider label="Temperatur" tex="T" value={T} min={100} max={1000} step={5} unit="K" onChange={(v) => { setT(v); onUse(); }} />}
        {mode === 'isotherm' && <Slider label="Volumen (Kolben)" tex="V" value={V} min={5} max={50} step={0.5} unit="L" onChange={(v) => { setV(v); onUse(); }} />}
        {mode === 'isotherm' && <Slider label="Temperatur (fest)" tex="T" value={T} min={100} max={1000} step={5} unit="K" onChange={(v) => { setT(v); onUse(); }} />}
        {mode === 'isochor' && <p className="text-xs text-slate-400">Volumen fest bei {fix(V, 1)} L – Temperatur ändern und Druck beobachten.</p>}
        {mode === 'isobar' && <Slider label="Druck (fest)" tex="p" value={pFix} min={20} max={500} step={5} unit="kPa" onChange={(v) => { setPFix(v); onUse(); }} />}
      </>}
      results={<>
        <Result label="Druck p" value={fix(p / 1000, 1)} unit="kPa" />
        <Result label="Volumen V" value={fix(Vshown, 2)} unit="L" />
        <Result label="pV" value={fix((p * Vshown) / 1000, 1)} unit="J" />
        <Result label="nRT" value={fix(n * R * T, 1)} unit="J" />
        <Result label="v_rms (N₂)" value={fix(Math.sqrt((3 * R * T) / 0.028), 0)} unit="m/s" />
        <Result label="Modell: p gemessen/erwartet" value={fix(meas.current.p2d / p2dTheo, 2)} />
      </>}
      formulas={['pV = nRT', 'p = \\frac{N}{3V}m\\langle v^2\\rangle', '\\langle E_{\\text{kin}}\\rangle = \\tfrac32k_BT', mode === 'isotherm' ? 'pV = \\text{const.}' : mode === 'isochor' ? 'p/T = \\text{const.}' : 'V/T = \\text{const.}']}
      explanation={[
        'Jedes Teilchen überträgt bei einem Wandstoß den Impuls $2mv_\\perp$. Viele Stöße pro Sekunde ergeben den Druck. Das 2D-Modell misst diesen Impulsübertrag direkt; das Verhältnis „gemessen/erwartet“ schwankt statistisch um 1.',
        '**Isotherm:** Kolben hineinschieben ⇒ häufigere Stöße ⇒ höherer Druck, $pV$ bleibt konstant (Hyperbel im pV-Diagramm).',
        '**Isochor:** Temperatur erhöhen ⇒ Teilchen werden schneller (Farbe!) ⇒ härtere und häufigere Stöße ⇒ $p \\propto T$.',
        '**Isobar:** Bei konstantem Druck muss sich das Gas beim Erwärmen ausdehnen: $V \\propto T$.',
        'Die Zahlenwerte $p$, $V$, $T$ sind echte SI-Werte des idealen Gases; die gezeigten Teilchen sind eine stark verkleinerte, zweidimensionale Stichprobe.',
      ]}
    />
  );
}
