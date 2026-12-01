import { useMemo, useState } from 'react';
import { FORMULAS } from '../data/formulas';
import { MODULES } from '../data/modules';
import { FormulaBox, PageHeader, Rich, Tex, Empty } from '../components/ui';
import type { ModuleId } from '../lib/types';

const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default function Formulas() {
  const [q, setQ] = useState('');
  const [mod, setMod] = useState<ModuleId | 'alle'>('alle');
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => {
    const nq = norm(q.trim());
    return FORMULAS.filter((f) => (mod === 'alle' || f.module === mod) && (!nq || norm(`${f.name} ${f.meaning} ${f.scope} ${f.vars.map((v) => v[1]).join(' ')}`).includes(nq)));
  }, [q, mod]);

  return (
    <div>
      <PageHeader title="Formelsammlung" subtitle={`${FORMULAS.length} Formeln mit Bedeutung, Variablen, SI-Einheiten, Gültigkeitsbereich und Beispiel.`} />
      <div className="sticky top-[53px] z-20 -mx-4 mb-4 space-y-2 bg-space-950/85 px-4 py-2 backdrop-blur-xl lg:top-0">
        <input className="input" type="search" placeholder="🔍 Suchen: z. B. Energie, Kondensator, Brechung …" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Formel suchen" />
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {[{ id: 'alle' as const, short: 'Alle', icon: '★', color: '#fff' }, ...MODULES].map((m) => (
            <button key={m.id} type="button" onClick={() => setMod(m.id)}
              className={`min-h-[36px] shrink-0 rounded-full border px-3 text-sm ${mod === m.id ? 'border-white/30 bg-white/15 text-white' : 'border-white/10 text-slate-400'}`}>
              <span style={{ color: m.color }}>{m.icon}</span> {m.short}
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 && <Empty>Keine Formel gefunden. Versuche einen anderen Suchbegriff.</Empty>}
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((f) => {
          const m = MODULES.find((x) => x.id === f.module)!;
          const isOpen = open === f.id;
          return (
            <article key={f.id} className="glass p-4">
              <button type="button" className="w-full text-left" onClick={() => setOpen(isOpen ? null : f.id)} aria-expanded={isOpen}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="font-semibold text-white">{f.name}</h2>
                  <span className="chip shrink-0" style={{ color: m.color }}>{m.icon} {m.short}</span>
                </div>
                <FormulaBox tex={f.tex} />
                <p className="mt-2 text-sm text-slate-300">{f.meaning}</p>
              </button>
              {isOpen ? (
                <div className="mt-3 space-y-3 border-t border-white/10 pt-3 text-sm">
                  <table className="w-full text-left">
                    <thead><tr className="text-xs text-slate-400"><th className="pb-1 font-medium">Variable</th><th className="pb-1 font-medium">Bedeutung</th><th className="pb-1 font-medium">SI-Einheit</th></tr></thead>
                    <tbody>{f.vars.map(([s, mean, u], i) => <tr key={i} className="border-t border-white/5"><td className="py-1.5 pr-2 text-white">{s && <Tex tex={s} />}</td><td className="py-1.5 pr-2 text-slate-300">{mean}</td><td className="py-1.5 font-mono text-slate-300">{u}</td></tr>)}</tbody>
                  </table>
                  <p><span className="text-slate-400">Anwendungsbereich: </span><span className="text-slate-200">{f.scope}</span></p>
                  <p className="rounded-lg bg-white/[0.04] p-2"><span className="text-slate-400">Beispiel: </span><Rich text={f.example} className="text-slate-200" /></p>
                </div>
              ) : (
                <button type="button" className="mt-2 text-xs text-neon-blue" onClick={() => setOpen(f.id)}>Details, Einheiten & Beispiel ▾</button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
