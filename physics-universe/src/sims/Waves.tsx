import { useRef, useState } from 'react';
import { Result, Segmented, Slider } from '../components/ui';
import { COLORS, PlayButtons, SimLayout, useCanvas, useLoop } from './common';
import { fix } from '../lib/format';

type Mode = 'super' | 'stehend' | 'interferenz';

export default function Waves({ onUse }: { onUse: () => void }) {
  const [mode, setMode] = useState<Mode>('super');
  const [A1, setA1] = useState(1);
  const [A2, setA2] = useState(1);
  const [f1, setF1] = useState(1);
  const [f2, setF2] = useState(1);
  const [phi, setPhi] = useState(0);
  const [lam, setLam] = useState(1);
  const [d, setD] = useState(3);
  const [run, setRun] = useState(true);
  const [t, setT] = useState(0);
  const img = useRef<ImageData | null>(null);
  useLoop((dt) => setT((x) => x + dt), run);
  const c = 2; // Ausbreitungsgeschwindigkeit in Einheiten/s
  const phiRad = (phi * Math.PI) / 180;
  const Asum = Math.sqrt(A1 * A1 + A2 * A2 + 2 * A1 * A2 * Math.cos(phiRad));

  const { ref } = useCanvas((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    if (mode === 'interferenz') {
      // 2D-Zwei-Quellen-Interferenz, Momentaufnahme des Wellenfelds
      const res = 3, W = Math.ceil(w / res), H = Math.ceil(h / res);
      if (!img.current || img.current.width !== W || img.current.height !== H) img.current = new ImageData(W, H);
      const data = img.current.data, scale = 12 / w; // 12 Einheiten über die Breite
      const s1 = { x: w / 2 / res - (d / 2) / scale / res, y: 6 }, s2 = { x: w / 2 / res + (d / 2) / scale / res, y: 6 };
      const k = (2 * Math.PI) / lam, om = (2 * Math.PI * c) / lam;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const r1 = Math.hypot(i - s1.x, j - s1.y) * res * scale, r2 = Math.hypot(i - s2.x, j - s2.y) * res * scale;
        const y = (Math.sin(k * r1 - om * t) / Math.sqrt(0.3 + r1) + Math.sin(k * r2 - om * t) / Math.sqrt(0.3 + r2)) * 0.9;
        const v = Math.max(-1, Math.min(1, y)), o = (j * W + i) * 4;
        data[o] = v > 0 ? 40 + 120 * v : 40; data[o + 1] = 60 + 80 * Math.abs(v); data[o + 2] = v < 0 ? 90 - 160 * v : 90; data[o + 3] = 255;
      }
      const off = document.createElement('canvas'); off.width = W; off.height = H; off.getContext('2d')!.putImageData(img.current, 0, 0);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(off, 0, 0, w, h);
      // Linien konstruktiver Interferenz (Maxima-Richtungen)
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([4, 6]);
      for (let m = -Math.floor(d / lam); m <= Math.floor(d / lam); m++) {
        const s = (m * lam) / d; if (Math.abs(s) > 1) continue; const th = Math.asin(s);
        ctx.beginPath(); ctx.moveTo(w / 2, 18); ctx.lineTo(w / 2 + Math.sin(th) * h * 1.5, 18 + Math.cos(th) * h * 1.5); ctx.stroke();
      }
      ctx.setLineDash([]);
      [s1, s2].forEach((s) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x * res, s.y * res, 5, 0, 7); ctx.fill(); });
      return;
    }
    const L = 6, sx = w / L, rows = mode === 'super' ? [h * 0.2, h * 0.42, h * 0.75] : [h * 0.2, h * 0.42, h * 0.75];
    const amp = h * 0.075;
    const y1 = (x: number) => A1 * Math.sin((2 * Math.PI * f1 / c) * x - 2 * Math.PI * f1 * t);
    const y2 = (x: number) => mode === 'stehend' ? A1 * Math.sin((2 * Math.PI * f1 / c) * x + 2 * Math.PI * f1 * t) : A2 * Math.sin((2 * Math.PI * f2 / c) * x - 2 * Math.PI * f2 * t + phiRad);
    const draw = (fn: (x: number) => number, y0: number, col: string, k: number, label: string) => {
      ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(w, y0); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let px = 0; px <= w; px += 2) { const y = y0 - fn(px / sx) * amp * k; px ? ctx.lineTo(px, y) : ctx.moveTo(px, y); }
      ctx.stroke(); ctx.fillStyle = col; ctx.font = '600 12px Inter'; ctx.fillText(label, 8, y0 - amp * 1.6);
    };
    draw(y1, rows[0], COLORS.blue, 0.8, mode === 'stehend' ? 'y₁: nach rechts laufend' : 'y₁');
    draw(y2, rows[1], COLORS.pink, 0.8, mode === 'stehend' ? 'y₂: nach links laufend' : 'y₂');
    draw((x) => y1(x) + y2(x), rows[2], COLORS.green, 0.8, 'y = y₁ + y₂');
    if (mode === 'stehend') {
      const lamS = c / f1; ctx.fillStyle = COLORS.amber;
      for (let x = 0; x <= L; x += lamS / 2) { ctx.beginPath(); ctx.arc(x * sx, rows[2], 4, 0, 7); ctx.fill(); }
      ctx.font = '11px Inter'; ctx.fillText('● Knoten (Abstand λ/2)', w - 150, h - 10);
    }
  }, [t, mode, A1, A2, f1, f2, phi, lam, d]);

  const lam1 = c / f1;
  return (
    <SimLayout
      canvas={<canvas ref={ref} className="block w-full rounded-xl" />}
      toolbar={<PlayButtons running={run} onToggle={() => { setRun((r) => !r); onUse(); }} onReset={() => setT(0)} labels={['▶ Weiter', 't = 0']} />}
      controls={<>
        <Segmented value={mode} onChange={(v) => { setMode(v); onUse(); }} options={[{ value: 'super', label: 'Überlagerung' }, { value: 'stehend', label: 'Stehend' }, { value: 'interferenz', label: '2 Quellen' }]} />
        {mode === 'interferenz' ? <>
          <Slider label="Wellenlänge" tex="\lambda" value={lam} min={0.3} max={3} step={0.05} unit="" onChange={setLam} />
          <Slider label="Quellenabstand" tex="d" value={d} min={0.5} max={8} step={0.1} unit="" onChange={setD} />
        </> : <>
          <Slider label="Amplitude 1" tex="A_1" value={A1} min={0} max={1.5} step={0.05} unit="" onChange={setA1} />
          <Slider label="Frequenz 1" tex="f_1" value={f1} min={0.2} max={3} step={0.05} unit="Hz" onChange={setF1} />
          {mode === 'super' && <>
            <Slider label="Amplitude 2" tex="A_2" value={A2} min={0} max={1.5} step={0.05} unit="" onChange={setA2} />
            <Slider label="Frequenz 2" tex="f_2" value={f2} min={0.2} max={3} step={0.05} unit="Hz" onChange={setF2} />
            <Slider label="Phasendifferenz" tex="\Delta\varphi" value={phi} min={0} max={360} step={5} unit="°" onChange={setPhi} />
            <div className="flex gap-2">
              <button type="button" className="btn-ghost flex-1 text-xs" onClick={() => { setF2(f1); setPhi(0); }}>konstruktiv</button>
              <button type="button" className="btn-ghost flex-1 text-xs" onClick={() => { setF2(f1); setPhi(180); setA2(A1); }}>destruktiv</button>
              <button type="button" className="btn-ghost flex-1 text-xs" onClick={() => { setF2(+(f1 * 1.1).toFixed(2)); setPhi(0); }}>Schwebung</button>
            </div>
          </>}
        </>}
      </>}
      results={mode === 'interferenz' ? <>
        <Result label="Maxima-Ordnungen" value={`|m| ≤ ${Math.floor(d / lam)}`} />
        <Result label="Winkel 1. Maximum" value={d >= lam ? fix((Math.asin(lam / d) * 180) / Math.PI, 1) : '–'} unit="°" />
        <Result label="d/λ" value={fix(d / lam, 2)} />
        <Result label="Bedingung" value="d·sinθ = mλ" />
      </> : <>
        <Result label="Wellenlänge λ₁" value={fix(lam1, 2)} unit="Einh." />
        <Result label="Periode T₁" value={fix(1 / f1, 2)} unit="s" />
        {mode === 'super' && <Result label="Amplitude Summe" value={f1 === f2 ? fix(Asum, 2) : 'variiert'} />}
        {mode === 'super' && <Result label="Schwebungsfrequenz" value={fix(Math.abs(f1 - f2), 2)} unit="Hz" />}
        {mode === 'stehend' && <Result label="Knotenabstand λ/2" value={fix(lam1 / 2, 2)} unit="Einh." />}
        {mode === 'stehend' && <Result label="max. Amplitude" value={fix(2 * A1, 2)} />}
      </>}
      formulas={mode === 'interferenz' ? ['d\\sin\\theta = m\\lambda\\;\\text{(Maxima)}', 'd\\sin\\theta = (m + \\tfrac12)\\lambda\\;\\text{(Minima)}'] : mode === 'stehend' ? ['y = A\\sin(kx - \\omega t) + A\\sin(kx + \\omega t)', '= 2A\\sin(kx)\\cos(\\omega t)', 'x_{\\text{Knoten}} = n\\lambda/2'] : ['y = y_1 + y_2', 'A = \\sqrt{A_1^2 + A_2^2 + 2A_1A_2\\cos\\Delta\\varphi}', 'f_S = |f_1 - f_2|', 'c = \\lambda f']}
      explanation={mode === 'interferenz' ? [
        'Zwei phasengleiche Quellen senden Kreiswellen aus. Wo der Gangunterschied ein Vielfaches von $\\lambda$ ist, entsteht Verstärkung (helle Bänder entlang der gestrichelten Linien).',
        'Größerer Quellenabstand $d$ oder kleinere Wellenlänge ⇒ mehr und engere Interferenzstreifen.',
        'Dasselbe Prinzip erklärt den Doppelspalt-Versuch mit Licht und Elektronen.',
      ] : mode === 'stehend' ? [
        'Zwei gleiche, gegenläufige Wellen ergeben eine **stehende Welle**: Das Muster wandert nicht, es schwingt nur auf der Stelle.',
        'An den **Knoten** (gelbe Punkte, Abstand $\\lambda/2$) ist die Auslenkung immer null, dazwischen liegen die Bäuche mit Amplitude $2A$.',
        'So entstehen Eigenschwingungen von Saiten und Luftsäulen – Grundlage aller Musikinstrumente.',
      ] : [
        'Das **Superpositionsprinzip**: Die Auslenkungen der Einzelwellen addieren sich an jedem Ort zu jedem Zeitpunkt.',
        'Gleiche Frequenz, $\\Delta\\varphi = 0$: konstruktive Interferenz, Amplituden addieren sich. Bei $\\Delta\\varphi = 180^\\circ$ und gleicher Amplitude: vollständige Auslöschung.',
        'Leicht unterschiedliche Frequenzen erzeugen eine **Schwebung**: Die Hüllkurve schwankt mit $f_S = |f_1 - f_2|$ – so stimmt man Instrumente.',
      ]}
    />
  );
}
