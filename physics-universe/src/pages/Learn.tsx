import { MODULES } from '../data/modules';
import { lessonsOf } from '../data/lessons';
import { useStore, moduleProgress, accuracy } from '../lib/store';
import { PageHeader, ProgressBar } from '../components/ui';

export default function Learn() {
  const { s } = useStore();
  return (
    <div>
      <PageHeader title="Lernmodule" subtitle="Acht Module – vom mathematischen Werkzeugkasten bis zur modernen Physik. Jede Lektion folgt derselben 11-Schritte-Struktur." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {MODULES.map((m, i) => {
          const ls = lessonsOf(m.id);
          const ids = ls.map((l) => l.id);
          const p = moduleProgress(s, ids);
          const acc = accuracy(s, ids);
          const mins = ls.reduce((a, l) => a + l.minutes, 0);
          const prereqOpen = m.prerequisites.filter((pid) => moduleProgress(s, lessonsOf(pid).map((l) => l.id)) < 0.5);
          return (
            <a key={m.id} href={`#/modul/${m.id}`} className="glass group relative flex flex-col overflow-hidden p-5 transition hover:-translate-y-0.5 hover:border-white/20">
              <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl" style={{ background: m.color + '33' }} />
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl text-2xl" style={{ background: m.color + '22', color: m.color }}>{m.icon}</span>
                <span className="chip">Modul {i + 1}</span>
              </div>
              <h2 className="mt-4 font-display text-xl font-semibold text-white">{m.title}</h2>
              <p className="mt-1 flex-1 text-sm text-slate-400">{m.description}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-400">
                <span className="chip">{ls.length} Lektionen</span>
                <span className="chip">≈ {Math.round(mins / 6) / 10} h</span>
                {acc !== null && <span className="chip">{Math.round(acc * 100)} % richtig</span>}
              </div>
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs text-slate-400"><span>Fortschritt</span><span>{Math.round(p * 100)} %</span></div>
                <ProgressBar value={p} color={m.color} height={6} />
              </div>
              {prereqOpen.length > 0 && p === 0 && (
                <p className="mt-3 text-xs text-amber-300/80">Empfohlene Voraussetzung: {prereqOpen.map((x) => MODULES.find((mm) => mm.id === x)!.short).join(', ')}</p>
              )}
            </a>
          );
        })}
      </div>
    </div>
  );
}
