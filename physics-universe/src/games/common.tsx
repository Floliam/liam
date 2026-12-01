import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

export function StartScreen({ title, rules, children, onStart, startLabel = 'Spiel starten' }: { title: string; rules: string[]; children?: ReactNode; onStart: () => void; startLabel?: string }) {
  return (
    <div className="glass space-y-4 p-5 sm:p-6">
      <h2 className="h-section">{title}</h2>
      <ul className="space-y-1.5 text-sm text-slate-300">{rules.map((r) => <li key={r} className="flex gap-2"><span className="text-neon-cyan">▸</span>{r}</li>)}</ul>
      {children}
      <button type="button" className="btn-primary w-full sm:w-auto" onClick={onStart}>{startLabel}</button>
    </div>
  );
}

export function EndScreen({ emoji, title, lines, onAgain }: { emoji: string; title: string; lines: ReactNode[]; onAgain: () => void }) {
  return (
    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass p-6 text-center">
      <div className="text-5xl">{emoji}</div>
      <div className="mt-2 font-display text-3xl font-bold text-white">{title}</div>
      <div className="mt-2 space-y-1 text-slate-300">{lines.map((l, i) => <div key={i}>{l}</div>)}</div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-primary" onClick={onAgain}>Nochmal spielen</button>
        <a href="#/spiele" className="btn-ghost">Andere Spiele</a>
      </div>
    </motion.div>
  );
}

export function HUD({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="mb-3 flex flex-wrap gap-2">
      {items.map(([k, v]) => <span key={k} className="chip text-sm"><span className="text-slate-400">{k}</span> <span className="font-mono text-white">{v}</span></span>)}
    </div>
  );
}
