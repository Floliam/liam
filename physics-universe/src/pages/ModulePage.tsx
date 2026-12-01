import { moduleById, MODULES } from '../data/modules';
import { lessonsOf } from '../data/lessons';
import { gensForLesson } from '../data/problems';
import { useStore, moduleProgress, accuracy } from '../lib/store';
import { PageHeader, ProgressBar } from '../components/ui';
import NotFound from './NotFound';

export default function ModulePage({ id }: { id: string }) {
  const { s } = useStore();
  const m = MODULES.find((x) => x.id === id);
  if (!m) return <NotFound />;
  const ls = lessonsOf(m.id);
  const ids = ls.map((l) => l.id);
  const p = moduleProgress(s, ids);
  const acc = accuracy(s, ids);
  const unlocked = p >= 0.5;
  const best = s.tests[`modul:${m.id}`];

  return (
    <div>
      <PageHeader back={{ href: '/lernen', label: 'Alle Module' }} title={`${m.icon}  ${m.title}`} subtitle={m.description} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="glass p-4">
          <div className="text-xs text-slate-400">Fortschritt</div>
          <div className="font-display text-2xl font-bold text-white">{Math.round(p * 100)} %</div>
          <ProgressBar value={p} color={m.color} className="mt-2" height={6} />
        </div>
        <div className="glass p-4">
          <div className="text-xs text-slate-400">Trefferquote</div>
          <div className="font-display text-2xl font-bold text-white">{acc === null ? '–' : `${Math.round(acc * 100)} %`}</div>
          <div className="mt-1 text-xs text-slate-400">über alle Aufgaben des Moduls</div>
        </div>
        <div className="glass flex flex-col justify-between gap-2 p-4">
          <div>
            <div className="text-xs text-slate-400">Abschlusstest {best !== undefined && `· Bestwert ${best} %`}</div>
            <div className="text-sm text-slate-300">{unlocked ? '12 Fragen, gemischte Schwierigkeit' : `🔒 Freischaltung ab 50 % der Lektionen (${ls.filter((l) => s.lessons[l.id]?.done).length}/${Math.ceil(ls.length / 2)})`}</div>
          </div>
          {unlocked ? <a href={`#/test/modul/${m.id}`} className="btn-primary">Abschlusstest starten</a> : <a href={`#/test/modul/${m.id}`} className="btn-ghost text-xs">Trotzdem als Probe-Test starten</a>}
        </div>
      </div>

      <h2 className="h-section mb-3">Lektionen</h2>
      <ol className="space-y-2">
        {ls.map((l, i) => {
          const lp = s.lessons[l.id];
          const t = s.topic[l.id];
          const read = lp?.read.length ?? 0;
          return (
            <li key={l.id}>
              <a href={`#/lektion/${l.id}`} className="glass flex items-center gap-3 p-3 transition hover:border-white/20 sm:p-4">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl font-display font-bold ${lp?.done ? 'bg-emerald-400/20 text-emerald-300' : 'bg-white/5 text-slate-300'}`}>
                  {lp?.done ? '✓' : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-white">{l.title}</span>
                  <span className="block truncate text-xs text-slate-400">{l.covers.join(' · ')}</span>
                  {!lp?.done && read > 0 && <ProgressBar value={read / 11} height={3} className="mt-1.5 max-w-[200px]" color={m.color} />}
                </span>
                <span className="hidden shrink-0 flex-col items-end gap-1 text-xs text-slate-400 sm:flex">
                  <span>{l.minutes} min · {gensForLesson(l.id).length} Aufgabentypen</span>
                  {t && <span>{Math.round((t.c / t.n) * 100)} % richtig ({t.n})</span>}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      {moduleById(m.id).prerequisites.length > 0 && (
        <p className="mt-6 text-sm text-slate-500">Baut auf: {m.prerequisites.map((x) => moduleById(x).title).join(', ')}</p>
      )}
    </div>
  );
}
