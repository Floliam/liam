import { useState } from 'react';
import { Result, Segmented, Slider } from '../components/ui';
import { SimLayout, useLoop } from './common';
import { fix } from '../lib/format';

type Mode = 'reihe' | 'parallel' | 'gemischt';

export function solve(mode: Mode, U: number, R: [number, number, number]) {
  const [R1, R2, R3] = R;
  if (mode === 'reihe') {
    const Rg = R1 + R2 + R3, I = U / Rg;
    return { Rg, I, parts: R.map((r) => ({ R: r, I, U: I * r })) };
  }
  if (mode === 'parallel') {
    const Rg = 1 / (1 / R1 + 1 / R2 + 1 / R3), I = U / Rg;
    return { Rg, I, parts: R.map((r) => ({ R: r, I: U / r, U })) };
  }
  // R1 in Reihe mit (R2 ∥ R3)
  const Rp = (R2 * R3) / (R2 + R3), Rg = R1 + Rp, I = U / Rg, Up = I * Rp;
  return { Rg, I, parts: [{ R: R1, I, U: I * R1 }, { R: R2, I: Up / R2, U: Up }, { R: R3, I: Up / R3, U: Up }] };
}

const C = ['#5b8cff', '#ff5fd2', '#3ef0a8'];

function pathLength(p: [number, number][]) {
  let L = 0;
  for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return L;
}
function pointAt(p: [number, number][], d: number): [number, number] {
  for (let i = 1; i < p.length; i++) {
    const seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (d <= seg) { const f = d / seg; return [p[i - 1][0] + f * (p[i][0] - p[i - 1][0]), p[i - 1][1] + f * (p[i][1] - p[i - 1][1])]; }
    d -= seg;
  }
  return p[p.length - 1];
}

function Resistor({ x, y, vertical, color, label }: { x: number; y: number; vertical?: boolean; color: string; label: string }) {
  return (
    <g transform={`translate(${x} ${y}) ${vertical ? 'rotate(90)' : ''}`}>
      <rect x={-26} y={-10} width={52} height={20} rx={4} fill="#0a0c1d" stroke={color} strokeWidth={2.5} />
      <text x={0} y={vertical ? -16 : -16} textAnchor="middle" fill={color} fontSize={13} fontWeight={600} transform={vertical ? 'rotate(-90) translate(26 18)' : ''}>{label}</text>
    </g>
  );
}

export default function Circuit({ onUse }: { onUse: () => void }) {
  const [mode, setMode] = useState<Mode>('reihe');
  const [U, setU] = useState(12);
  const [R, setR] = useState<[number, number, number]>([10, 20, 30]);
  const [phase, setPhase] = useState(0);
  const sol = solve(mode, U, R);
  useLoop((dt) => setPhase((p) => (p + dt) % 1000), true);
  const setRi = (i: number, v: number) => { setR((r) => r.map((x, j) => (j === i ? v : x)) as [number, number, number]); onUse(); };
  const Ptot = U * sol.I;

  // Stromschleifen als Polygonzüge (SVG-Koordinaten, viewBox 400×260), Umlauf in technischer Stromrichtung
  const loop = (xr: number): [number, number][] => [[40, 200], [40, 40], [xr, 40], [xr, 200], [40, 200]];
  const loops: { pts: [number, number][]; I: number }[] =
    mode === 'reihe'
      ? [{ pts: loop(360), I: sol.I }]
      : mode === 'parallel'
        ? sol.parts.map((p, i) => ({ pts: loop(120 + i * 90), I: p.I }))
        : [{ pts: loop(240), I: sol.parts[1].I }, { pts: loop(330), I: sol.parts[2].I }];
  const maxI = Math.max(...loops.map((l) => l.I));

  return (
    <SimLayout
      canvas={
        <svg viewBox="0 0 400 260" className="block w-full rounded-xl" role="img" aria-label="Schaltplan">
          {/* Leitungen */}
          {mode === 'reihe' && <path d="M40 200 L40 40 L360 40 L360 200 L40 200" fill="none" stroke="#475569" strokeWidth={3} />}
          {mode === 'parallel' && <>
            <path d="M40 200 L40 40 L300 40 M40 200 L300 200" fill="none" stroke="#475569" strokeWidth={3} />
            {[120, 210, 300].map((x) => <line key={x} x1={x} y1={40} x2={x} y2={200} stroke="#475569" strokeWidth={3} />)}
          </>}
          {mode === 'gemischt' && <>
            <path d="M40 200 L40 40 L330 40 M40 200 L330 200" fill="none" stroke="#475569" strokeWidth={3} />
            {[240, 330].map((x) => <line key={x} x1={x} y1={40} x2={x} y2={200} stroke="#475569" strokeWidth={3} />)}
          </>}
          {/* Ladungsträger (technische Stromrichtung) */}
          {loops.map((l, li) => {
            const len = pathLength(l.pts), n = Math.max(3, Math.round(len / 45));
            return Array.from({ length: n }, (_, k) => {
              const [x, y] = pointAt(l.pts, ((k / n) * len + phase * 70 * (l.I / maxI)) % len);
              return <circle key={`${li}-${k}`} cx={x} cy={y} r={3.2} fill="#ffc14d" opacity={0.9} />;
            });
          })}
          {/* Batterie */}
          <g transform="translate(40 120)">
            <rect x={-16} y={-22} width={32} height={44} fill="#05060f" />
            <line x1={-14} y1={-6} x2={14} y2={-6} stroke="#fff" strokeWidth={3} />
            <line x1={-8} y1={6} x2={8} y2={6} stroke="#fff" strokeWidth={5} />
            <text x={22} y={4} fill="#cbd5e1" fontSize={13}>{fix(U, 1)} V</text>
            <text x={-12} y={-12} fill="#cbd5e1" fontSize={11}>+</text>
          </g>
          {/* Widerstände */}
          {mode === 'reihe' && [[130, 40], [250, 40], [360, 120]].map(([x, y], i) => <Resistor key={i} x={x} y={y} vertical={i === 2} color={C[i]} label={`R${i + 1}`} />)}
          {mode === 'parallel' && [120, 210, 300].map((x, i) => <Resistor key={i} x={x} y={120} vertical color={C[i]} label={`R${i + 1}`} />)}
          {mode === 'gemischt' && <>
            <Resistor x={140} y={40} color={C[0]} label="R1" />
            <Resistor x={240} y={120} vertical color={C[1]} label="R2" />
            <Resistor x={330} y={120} vertical color={C[2]} label="R3" />
          </>}
          <text x={200} y={248} textAnchor="middle" fill="#94a3b8" fontSize={12}>I_ges = {fix(sol.I * 1000, 1)} mA · R_ges = {fix(sol.Rg, 2)} Ω</text>
        </svg>
      }
      controls={<>
        <Segmented value={mode} onChange={(v) => { setMode(v); onUse(); }} options={[{ value: 'reihe', label: 'Reihe' }, { value: 'parallel', label: 'Parallel' }, { value: 'gemischt', label: 'Gemischt' }]} />
        <Slider label="Spannung" tex="U" value={U} min={1} max={24} step={0.5} unit="V" onChange={(v) => { setU(v); onUse(); }} />
        {R.map((r, i) => <Slider key={i} label={`Widerstand R${i + 1}`} value={r} min={1} max={100} step={1} unit="Ω" onChange={(v) => setRi(i, v)} />)}
      </>}
      results={<>
        <Result label="R_ges" value={fix(sol.Rg, 2)} unit="Ω" />
        <Result label="I_ges" value={fix(sol.I, 3)} unit="A" />
        {sol.parts.map((p, i) => <Result key={i} label={`R${i + 1}: U · I`} value={`${fix(p.U, 2)} V · ${fix(p.I, 3)}`} unit="A" />)}
        <Result label="P_ges" value={fix(Ptot, 2)} unit="W" />
        <Result label="Kirchhoff-Check" value={mode === 'reihe' ? `ΣU = ${fix(sol.parts.reduce((a, p) => a + p.U, 0), 2)} V` : mode === 'parallel' ? `ΣI = ${fix(sol.parts.reduce((a, p) => a + p.I, 0), 3)} A` : `I₂+I₃ = ${fix(sol.parts[1].I + sol.parts[2].I, 3)} A`} />
      </>}
      formulas={mode === 'reihe' ? ['R_{\\text{ges}} = R_1 + R_2 + R_3', 'I = U/R_{\\text{ges}},\\; U_i = R_iI', '\\textstyle\\sum U_i = U'] : mode === 'parallel' ? ['\\frac1{R_{\\text{ges}}} = \\frac1{R_1} + \\frac1{R_2} + \\frac1{R_3}', 'U_i = U,\\; I_i = U/R_i', '\\textstyle\\sum I_i = I_{\\text{ges}}'] : ['R_{\\text{ges}} = R_1 + \\frac{R_2R_3}{R_2 + R_3}', 'U_p = I\\,R_{23},\\; I_{2,3} = U_p/R_{2,3}', 'P = UI']}
      explanation={[
        '**Reihenschaltung:** Ein einziger Stromweg – überall fließt derselbe Strom, die Spannung teilt sich im Verhältnis der Widerstände auf (Maschenregel).',
        '**Parallelschaltung:** An jedem Zweig liegt die volle Spannung; die Ströme addieren sich (Knotenregel). Der Gesamtwiderstand ist kleiner als der kleinste Einzelwiderstand.',
        '**Gemischt:** Erst den Parallelteil zusammenfassen, dann in Reihe addieren – die Standardstrategie für Klausuraufgaben.',
        'Die gelben Punkte zeigen die technische Stromrichtung (+ → −); ihre Geschwindigkeit ist proportional zur Stromstärke im jeweiligen Zweig.',
      ]}
    />
  );
}
