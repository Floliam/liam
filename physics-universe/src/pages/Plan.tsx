import { useMemo } from 'react';
import { useStore, dueReviews } from '../lib/store';
import { buildPlan, currentWeek, todaySession, weakTopics } from '../lib/plan';
import { moduleById } from '../data/modules';
import { PageHeader, ProgressBar, Segmented } from '../components/ui';

export default function Plan() {
  const { s, setGoal, setPlanWeeks } = useStore();
  const plan = useMemo(() => buildPlan(s.planWeeks), [s.planWeeks]);
  const cw = Math.min(currentWeek(s), plan.length - 1);
  const session = todaySession(s, s.goalMinutes);
  const weak = weakTopics(s);
  const due = dueReviews(s).length;

  return (
    <div>
      <PageHeader title="Persönlicher Lernplan" subtitle="Strukturierter Semesterpfad: Mathe zuerst, dann schrittweise aufbauend – mit eingeplanten Wiederholungen, Kapiteltests und automatisch häufigerem Training schwacher Themen." />
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <div className="glass p-4">
          <div className="mb-2 text-sm text-slate-400">Tägliche Lernzeit</div>
          <Segmented value={s.goalMinutes} onChange={setGoal} options={[15, 30, 60, 90].map((m) => ({ value: m as 15 | 30 | 60 | 90, label: `${m} min` }))} />
        </div>
        <div className="glass p-4">
          <div className="mb-2 text-sm text-slate-400">Dauer des Lernpfads</div>
          <Segmented value={s.planWeeks} onChange={setPlanWeeks} options={[8, 10, 12].map((w) => ({ value: w as 8 | 10 | 12, label: `${w} Wochen` }))} />
        </div>
      </div>

      <h2 className="h-section mb-3">Heute ({s.goalMinutes} Minuten)</h2>
      <div className="mb-8 grid gap-2 sm:grid-cols-2">
        {session.map((it, i) => (
          <a key={i} href={`#${it.href}`} className="glass flex items-center justify-between gap-3 p-3 hover:border-white/20">
            <span className="min-w-0"><span className="block truncate font-medium text-white">{it.title}</span><span className="text-xs text-slate-400">{it.detail}</span></span>
            <span className="chip shrink-0">{it.minutes} min</span>
          </a>
        ))}
      </div>

      {(weak.length > 0 || due > 0) && (
        <div className="glass mb-8 p-4">
          <h2 className="h-section mb-2">Automatische Wiederholung</h2>
          <p className="text-sm text-slate-400">{due} Wiederholungen sind fällig. Schwache Themen werden in deiner täglichen Einheit bevorzugt eingeplant:</p>
          <div className="mt-2 flex flex-wrap gap-2">{weak.slice(0, 8).map((w) => <a key={w.lesson.id} href={`#/ueben/thema/${w.lesson.id}`} className="chip hover:text-white">🎯 {w.lesson.title} · {Math.round(w.acc * 100)} %</a>)}</div>
        </div>
      )}

      <h2 className="h-section mb-3">{s.planWeeks}-Wochen-Lernpfad</h2>
      <ol className="relative space-y-3 border-l border-white/10 pl-5">
        {plan.map((w, i) => {
          const done = w.lessons.filter((l) => s.lessons[l.id]?.done).length;
          const p = w.lessons.length ? done / w.lessons.length : (w.tests.every((t) => s.tests[`modul:${t}`] !== undefined) && w.exam ? (s.tests['klausur'] ? 1 : 0) : 0);
          const mins = w.lessons.reduce((a, l) => a + l.minutes, 0);
          return (
            <li key={w.week} className="relative">
              <span className={`absolute -left-[29px] top-4 grid h-4 w-4 place-items-center rounded-full border-2 ${i === cw ? 'border-neon-blue bg-neon-blue' : p >= 1 ? 'border-emerald-400 bg-emerald-400' : 'border-white/30 bg-space-950'}`} />
              <details className={`glass p-4 ${i === cw ? 'border-neon-blue/40 shadow-glow' : ''}`} open={i === cw}>
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                  <span><span className="font-display font-semibold text-white">Woche {w.week}</span>{i === cw && <span className="chip ml-2 text-neon-blue">aktuell</span>}<span className="block text-sm text-slate-400">{w.focus}</span></span>
                  <span className="flex items-center gap-3 text-xs text-slate-400"><span>{w.lessons.length} Lektionen · ≈ {Math.round(mins / 60 * 10) / 10} h Stoff</span><span className="w-20"><ProgressBar value={p} height={5} /></span></span>
                </summary>
                <div className="mt-3 space-y-1.5">
                  {w.lessons.map((l) => (
                    <a key={l.id} href={`#/lektion/${l.id}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-white/5">
                      <span className={s.lessons[l.id]?.done ? 'text-emerald-300' : 'text-slate-500'}>{s.lessons[l.id]?.done ? '✓' : '○'}</span>
                      <span style={{ color: moduleById(l.module).color }}>{moduleById(l.module).icon}</span>
                      <span className="text-slate-200">{l.title}</span>
                    </a>
                  ))}
                  {w.review && <div className="px-2 py-1 text-sm text-slate-400">🔁 Wiederholung der Vorwoche + fällige Spaced-Repetition-Aufgaben</div>}
                  {w.tests.map((t) => <a key={t} href={`#/test/modul/${t}`} className="block px-2 py-1 text-sm text-neon-blue hover:underline">📝 Kapiteltest {moduleById(t).title}{s.tests[`modul:${t}`] !== undefined && ` (Bestwert ${s.tests[`modul:${t}`]} %)`}</a>)}
                  {w.exam && <a href="#/test/klausur" className="block px-2 py-1 text-sm text-neon-pink hover:underline">🎓 Klausursimulation (60 min){s.tests['klausur'] !== undefined && ` – Bestwert ${s.tests['klausur']} %`}</a>}
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
