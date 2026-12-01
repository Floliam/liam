import { useEffect, useRef, useState } from 'react';
import { Result, Slider } from '../components/ui';
import { COLORS, PlayButtons, SimLayout, arrow, useCanvas, useLoop } from './common';
import { fix } from '../lib/format';

export default function Incline({ onUse }: { onUse: () => void }) {
  const [alpha, setAlpha] = useState(25);
  const [m, setM] = useState(2);
  const [muH, setMuH] = useState(0.5);
  const [muG, setMuG] = useState(0.3);
  const [run, setRun] = useState(false);
  const st = useRef({ s: 0, v: 0, t: 0 });
  const [, force] = useState(0);
  const g = 9.81, a = (alpha * Math.PI) / 180;
  const Fg = m * g, Fpar = Fg * Math.sin(a), FN = Fg * Math.cos(a), FHmax = muH * FN;
  const slides = Fpar > FHmax + 1e-9;
  const acc = slides ? g * (Math.sin(a) - muG * Math.cos(a)) : 0;
  const Ffric = slides ? muG * FN : Fpar;
  const crit = (Math.atan(muH) * 180) / Math.PI;
  const len = 6;

  useEffect(() => { st.current = { s: 0, v: 0, t: 0 }; setRun(false); force((n) => n + 1); }, [alpha, m, muH, muG]);
  useLoop((dt) => {
    const s = st.current;
    if (!slides || s.s >= len) { setRun(false); return; }
    s.v += acc * dt; s.s = Math.min(len, s.s + s.v * dt); s.t += dt; force((n) => (n + 1) % 1e6);
  }, run);

  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const x0 = 30, y0 = h - 30, base = w - 60, sc = Math.min(base / (len * Math.cos(a) + 1), (h - 70) / (len * Math.sin(a) + 0.5));
    const tx = x0 + len * Math.cos(a) * sc, ty = y0 - len * Math.sin(a) * sc;
    ctx.fillStyle = 'rgba(155,107,255,.15)'; ctx.strokeStyle = 'rgba(155,107,255,.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(tx, y0); ctx.lineTo(tx, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.text; ctx.font = '12px Inter'; ctx.fillText(`α = ${alpha}°`, x0 + 46, y0 - 8);
    ctx.strokeStyle = COLORS.text; ctx.beginPath(); ctx.arc(x0, y0, 36, -a, 0); ctx.stroke();
    // Klotz (startet oben, rutscht nach unten-links)
    const d = len - 0.6 - st.current.s * ((len - 1.2) / len);
    const bx = x0 + d * Math.cos(a) * sc, by = y0 - d * Math.sin(a) * sc, bs = 26 + 6 * Math.cbrt(m);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(-a);
    const grd = ctx.createLinearGradient(-bs / 2, -bs, bs / 2, 0); grd.addColorStop(0, COLORS.blue); grd.addColorStop(1, COLORS.violet);
    ctx.fillStyle = grd; ctx.fillRect(-bs / 2, -bs, bs, bs);
    ctx.restore();
    // Kraftpfeile im Schwerpunkt
    const cx = bx - (bs / 2) * Math.sin(a), cy = by - (bs / 2) * Math.cos(a), k = 70 / Fg;
    arrow(ctx, cx, cy, cx, cy + Fg * k, COLORS.red, 'F_G');
    arrow(ctx, cx, cy, cx - FN * k * Math.sin(a), cy - FN * k * Math.cos(a), COLORS.green, 'F_N');
    arrow(ctx, cx, cy, cx - Fpar * k * Math.cos(a), cy + Fpar * k * Math.sin(a), COLORS.amber, 'F_∥');
    arrow(ctx, cx, cy, cx + Ffric * k * Math.cos(a), cy - Ffric * k * Math.sin(a), COLORS.cyan, slides ? 'F_R' : 'F_H');
    ctx.font = '600 14px Inter'; ctx.fillStyle = slides ? COLORS.amber : COLORS.green;
    ctx.fillText(slides ? `rutscht: a = ${fix(acc, 2)} m/s²` : 'haftet (Haftreibung hält)', 12, 22);
    ctx.fillStyle = COLORS.text; ctx.font = '12px Inter';
    if (slides) ctx.fillText(`s = ${fix(st.current.s, 2)} m   v = ${fix(st.current.v, 2)} m/s   t = ${fix(st.current.t, 2)} s`, 12, 42);
  }, [alpha, m, muH, muG, st.current.s]);

  return (
    <SimLayout
      canvas={<canvas ref={ref} className="block w-full rounded-xl" />}
      toolbar={<PlayButtons running={run} onToggle={() => { if (st.current.s >= len) st.current = { s: 0, v: 0, t: 0 }; setRun((r) => !r); onUse(); }} onReset={() => { st.current = { s: 0, v: 0, t: 0 }; setRun(false); force((n) => n + 1); }} labels={['▶ Loslassen', 'Zurück']} />}
      controls={<>
        <Slider label="Neigungswinkel" tex="\alpha" value={alpha} min={0} max={60} step={1} unit="°" onChange={setAlpha} />
        <Slider label="Masse" tex="m" value={m} min={0.5} max={10} step={0.5} unit="kg" onChange={setM} />
        <Slider label="Haftreibungszahl" tex="\mu_H" value={muH} min={0} max={1} step={0.01} unit="" onChange={(v) => { setMuH(v); if (muG > v) setMuG(v); }} />
        <Slider label="Gleitreibungszahl" tex="\mu_G" value={muG} min={0} max={muH} step={0.01} unit="" onChange={setMuG} />
      </>}
      results={<>
        <Result label="Gewichtskraft" value={fix(Fg, 1)} unit="N" />
        <Result label="Hangabtrieb F∥" value={fix(Fpar, 1)} unit="N" />
        <Result label="Normalkraft" value={fix(FN, 1)} unit="N" />
        <Result label="max. Haftreibung" value={fix(FHmax, 1)} unit="N" />
        <Result label="Beschleunigung" value={fix(acc, 2)} unit="m/s²" />
        <Result label="Grenzwinkel" value={fix(crit, 1)} unit="°" />
      </>}
      formulas={['F_\\parallel = mg\\sin\\alpha,\\quad F_N = mg\\cos\\alpha', '\\text{Haften: } mg\\sin\\alpha \\le \\mu_H\\,mg\\cos\\alpha', '\\tan\\alpha_{\\max} = \\mu_H', 'a = g(\\sin\\alpha - \\mu_G\\cos\\alpha)']}
      explanation={[
        'Die Gewichtskraft (rot) wird in den Hangabtrieb $F_\\parallel$ (gelb) und die Normalkomponente zerlegt; die Ebene drückt mit $F_N$ (grün) zurück.',
        'Solange $F_\\parallel \\le \\mu_H F_N$, hält die Haftreibung den Klotz – sie ist dann **genau so groß wie nötig**, nicht maximal.',
        'Der Grenzwinkel $\\alpha_{\\max} = \\arctan\\mu_H$ ist **unabhängig von der Masse** – ändere $m$ und überzeuge dich!',
        'Rutscht der Klotz, wirkt die (meist kleinere) Gleitreibung; die Beschleunigung $a = g(\\sin\\alpha - \\mu_G\\cos\\alpha)$ hängt ebenfalls nicht von $m$ ab.',
      ]}
    />
  );
}
