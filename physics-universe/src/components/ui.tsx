import { memo, useMemo, type ReactNode } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { motion } from 'framer-motion';

const cache = new Map<string, string>();
function renderTex(tex: string, display: boolean) {
  const key = (display ? 'D' : 'I') + tex;
  let html = cache.get(key);
  if (!html) {
    html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'html' });
    cache.set(key, html);
  }
  return html;
}

/** LaTeX-Formel */
export const Tex = memo(function Tex({ tex, display = false, className = '' }: { tex: string; display?: boolean; className?: string }) {
  const html = useMemo(() => renderTex(tex, display), [tex, display]);
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});

/** Fließtext mit $…$-Mathematik und **fett** */
export const Rich = memo(function Rich({ text, className = '' }: { text: string; className?: string }) {
  const parts = useMemo(() => text.split(/(\$[^$]+\$|\*\*[^*]+\*\*)/g).filter(Boolean), [text]);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.startsWith('$') && p.endsWith('$') && p.length > 1 ? (
          <Tex key={i} tex={p.slice(1, -1)} />
        ) : p.startsWith('**') ? (
          <strong key={i} className="font-semibold text-white">{p.slice(2, -2)}</strong>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </span>
  );
});

export function Card({ children, className = '', onClick, as = 'div' }: { children: ReactNode; className?: string; onClick?: () => void; as?: 'div' | 'button' }) {
  const cls = `glass p-4 sm:p-5 ${onClick ? 'cursor-pointer text-left transition hover:border-white/20 hover:bg-white/[0.07]' : ''} ${className}`;
  if (as === 'button' || onClick)
    return (
      <button type="button" onClick={onClick} className={`${cls} block w-full`}>
        {children}
      </button>
    );
  return <div className={cls}>{children}</div>;
}

export function ProgressBar({ value, color = '#5b8cff', className = '', height = 8 }: { value: number; color?: string; className?: string; height?: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={`w-full overflow-hidden rounded-full bg-white/10 ${className}`} style={{ height }} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${color}, ${color}cc)` }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
    </div>
  );
}

export function Ring({ value, size = 64, stroke = 7, color = '#5b8cff', children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.1)" strokeWidth={stroke} fill="none" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v) }} transition={{ duration: 0.8, ease: 'easeOut' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Slider({ label, value, min, max, step, unit, onChange, tex, digits }: {
  label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void; tex?: string; digits?: number;
}) {
  const p = ((value - min) / (max - min)) * 100;
  const d = digits ?? (step < 0.01 ? 3 : step < 0.1 ? 2 : step < 1 ? 1 : 0);
  return (
    <label className="block">
      <div className="mb-0.5 flex items-baseline justify-between gap-2 text-sm">
        <span className="text-slate-300">
          {label} {tex && <Tex tex={tex} className="text-slate-400" />}
        </span>
        <span className="font-mono text-white">
          {value.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d })} {unit}
        </span>
      </div>
      <input type="range" className="slider" min={min} max={max} step={step} value={value} style={{ ['--p' as string]: `${p}%` }}
        onChange={(e) => onChange(parseFloat(e.target.value))} aria-label={label} />
    </label>
  );
}

export function Stat({ label, value, sub, icon }: { label: string; value: ReactNode; sub?: ReactNode; icon?: string }) {
  return (
    <div className="glass flex min-w-0 flex-col gap-1 p-3 sm:p-4">
      <div className="flex items-center gap-1.5 text-xs text-slate-400">
        {icon && <span aria-hidden>{icon}</span>}
        <span className="truncate">{label}</span>
      </div>
      <div className="font-display text-xl font-semibold text-white sm:text-2xl">{value}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, back, right }: { title: string; subtitle?: ReactNode; back?: { href: string; label: string }; right?: ReactNode }) {
  return (
    <header className="mb-5 sm:mb-7">
      {back && (
        <a href={`#${back.href}`} className="mb-2 inline-flex min-h-[36px] items-center gap-1 text-sm text-slate-400 hover:text-white">
          ← {back.label}
        </a>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-400 sm:text-base">{subtitle}</p>}
        </div>
        {right}
      </div>
    </header>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange, className = '' }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={`flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-white/5 p-1 scrollbar-none ${className}`} role="tablist">
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}
          className={`min-h-[38px] flex-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition ${o.value === value ? 'bg-white/15 text-white shadow' : 'text-slate-400 hover:text-white'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function FormulaBox({ tex, label }: { tex: string; label?: string }) {
  return (
    <div className="formula-box overflow-x-auto rounded-xl border border-neon-blue/20 bg-neon-blue/[0.06] px-3 py-2">
      {label && <div className="mb-1 text-xs text-slate-400">{label}</div>}
      <Tex tex={tex} display />
    </div>
  );
}

export function Result({ label, value, unit, tex }: { label: string; value: string; unit?: string; tex?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
      <div className="text-xs text-slate-400">
        {label} {tex && <Tex tex={tex} />}
      </div>
      <div className="font-mono text-base text-white">
        {value} <span className="text-slate-400">{unit}</span>
      </div>
    </div>
  );
}

export const LEVEL_COLORS = ['', '#3ef0a8', '#3ee0ff', '#5b8cff', '#9b6bff', '#ff5fd2'];

export function LevelPill({ level }: { level: number }) {
  const names = ['', 'Anfänger', 'Grundlagen', 'Fortgeschritten', 'Universität', 'Prüfung'];
  return (
    <span className="chip" style={{ borderColor: LEVEL_COLORS[level] + '55', color: LEVEL_COLORS[level] }}>
      {'●'.repeat(level)}
      <span className="ml-0.5">{names[level]}</span>
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">{children}</div>;
}
