import { lazy, Suspense, useMemo } from 'react';
import { useStore, streak, todayXp, dueReviews, accuracy, moduleProgress } from '../lib/store';
import { levelOf, GOAL_XP } from '../lib/levels';
import { MODULES } from '../data/modules';
import { LESSONS, lessonsOf, lessonById } from '../data/lessons';
import { BADGES } from '../data/badges';
import { nextLesson, todaySession, weakTopics, ORDERED_LESSONS } from '../lib/plan';
import { addDays, today } from '../lib/dates';
import { Card, ProgressBar, Ring, Stat } from '../components/ui';

const WeekChart = lazy(() => import('../components/WeekChart'));

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Hallo' : h < 22 ? 'Guten Abend' : 'Gute Nacht';
}

const KIND_ICON = { review: '🔁', weak: '🎯', lesson: '📖', practice: '✏️', test: '🎓' } as const;

export default function Dashboard() {
  const { s } = useStore();
  const lv = levelOf(s.xp);
  const goal = GOAL_XP[s.goalMinutes];
  const tx = todayXp(s);
  const st = streak(s);
  const done = LESSONS.filter((l) => s.lessons[l.id]?.done).length;
  const avgQuiz = s.quizScores.length ? Math.round(s.quizScores.reduce((a, b) => a + b, 0) / s.quizScores.length) : null;
  const next = nextLesson(s);
  const resume = s.lastLesson && !s.lessons[s.lastLesson]?.done ? lessonById(s.lastLesson) : next;
  const session = useMemo(() => todaySession(s, s.goalMinutes), [s]);
  const weak = weakTopics(s).slice(0, 4);
  const due = dueReviews(s).length;
  const recommended = ORDERED_LESSONS.filter((l) => !s.lessons[l.id]?.done).slice(0, 3);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today(), i - 6);
    const [y, m, dd] = d.split('-').map(Number);
    return { d: new Date(y, m - 1, dd).toLocaleDateString('de-DE', { weekday: 'short' }), xp: s.xpByDay[d] ?? 0 };
  });
  const recentBadges = BADGES.filter((b) => s.badges[b.id]).sort((a, b) => (s.badges[b.id] < s.badges[a.id] ? -1 : 1)).slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Begrüßung */}
      <section className="glass relative overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-neon-violet/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-slate-400">{greeting()},</p>
            <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">{s.name || 'Physiker:in'} 👋</h1>
            <p className="mt-2 max-w-xl text-slate-300">
              {done === 0 ? 'Starte mit den mathematischen Grundlagen – sie sind das Werkzeug für alles Weitere.' : `Du hast ${done} von ${LESSONS.length} Lektionen abgeschlossen. Weiter so!`}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {resume && (
                <a href={`#/lektion/${resume.id}`} className="btn-primary">
                  ▶ Weiterlernen: <span className="max-w-[12rem] truncate sm:max-w-xs">{resume.title}</span>
                </a>
              )}
              {due > 0 && <a href="#/ueben/wiederholung" className="btn-ghost">🔁 {due} Wiederholungen fällig</a>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <Ring value={tx / goal} size={104} stroke={9} color="#3ef0a8">
              <div>
                <div className="font-display text-xl font-bold text-white">{Math.min(100, Math.round((tx / goal) * 100))}%</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400">Tagesziel</div>
              </div>
            </Ring>
            <div className="text-sm text-slate-400">
              <div className="font-mono text-white">{tx} / {goal} XP</div>
              <div>{s.goalMinutes} Min. / Tag</div>
              <a href="#/profil" className="text-xs text-neon-blue hover:underline">Ziel ändern</a>
            </div>
          </div>
        </div>
      </section>

      {/* Kennzahlen */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat icon="⭐" label="Gesamt-XP" value={s.xp.toLocaleString('de-DE')} />
        <Stat icon="🚀" label="Level & Rang" value={`Lv ${lv.level}`} sub={<><span>{lv.rank}</span><ProgressBar value={lv.pct} height={4} className="mt-1" /></>} />
        <Stat icon="🔥" label="Lernserie" value={`${st} ${st === 1 ? 'Tag' : 'Tage'}`} />
        <Stat icon="📖" label="Lektionen" value={`${done}/${LESSONS.length}`} />
        <Stat icon="🎯" label="Ø Quiz-Punktzahl" value={avgQuiz === null ? '–' : `${avgQuiz} %`} sub={avgQuiz === null ? 'noch kein Quiz' : `${s.quizScores.length} Tests`} />
        <Stat icon="✅" label="Trefferquote" value={s.answeredTotal ? `${Math.round((s.correctTotal / s.answeredTotal) * 100)} %` : '–'} sub={`${s.correctTotal} richtig`} />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Heute */}
        <section className="space-y-3 lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <h2 className="h-section">Deine Lerneinheit heute</h2>
            <a href="#/plan" className="text-sm text-neon-blue hover:underline">Lernplan →</a>
          </div>
          <div className="grid gap-2">
            {session.map((it, i) => (
              <a key={i} href={`#${it.href}`} className="glass flex items-center gap-3 p-3 transition hover:border-white/20 hover:bg-white/[0.07] sm:p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 text-xl">{KIND_ICON[it.kind]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-white">{it.title}</span>
                  <span className="block truncate text-sm text-slate-400">{it.detail}</span>
                </span>
                <span className="chip shrink-0">{it.minutes} min</span>
              </a>
            ))}
          </div>

          <h2 className="h-section pt-3">Fortschritt nach Gebiet</h2>
          <div className="glass grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
            {MODULES.map((m) => {
              const ids = lessonsOf(m.id).map((l) => l.id);
              const p = moduleProgress(s, ids);
              const acc = accuracy(s, ids);
              return (
                <a key={m.id} href={`#/modul/${m.id}`} className="block rounded-xl p-2 transition hover:bg-white/5">
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2 text-white"><span style={{ color: m.color }}>{m.icon}</span><span className="truncate">{m.title}</span></span>
                    <span className="shrink-0 font-mono text-xs text-slate-400">{Math.round(p * 100)} %{acc !== null && ` · ${Math.round(acc * 100)} % ✓`}</span>
                  </div>
                  <ProgressBar value={p} color={m.color} height={6} />
                </a>
              );
            })}
          </div>
        </section>

        <aside className="space-y-6">
          <section>
            <h2 className="h-section mb-3">Schwächenanalyse</h2>
            <Card>
              {weak.length === 0 ? (
                <p className="text-sm text-slate-400">
                  {s.answeredTotal < 5 ? 'Beantworte ein paar Fragen – dann zeigt dir die Analyse, wo du noch üben solltest.' : 'Keine ausgeprägten Schwächen erkannt. Stark! 💪'}
                </p>
              ) : (
                <ul className="space-y-3">
                  {weak.map((w) => (
                    <li key={w.lesson.id}>
                      <a href={`#/ueben/thema/${w.lesson.id}`} className="block rounded-lg p-1 hover:bg-white/5">
                        <div className="flex justify-between gap-2 text-sm"><span className="truncate text-white">{w.lesson.title}</span><span className="font-mono text-rose-300">{Math.round(w.acc * 100)} %</span></div>
                        <ProgressBar value={w.acc} color="#ff6b81" height={4} className="mt-1" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>

          <section>
            <h2 className="h-section mb-3">Empfohlen als Nächstes</h2>
            <div className="space-y-2">
              {recommended.map((l) => {
                const m = MODULES.find((x) => x.id === l.module)!;
                return (
                  <a key={l.id} href={`#/lektion/${l.id}`} className="glass flex items-center gap-3 p-3 hover:border-white/20">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg" style={{ background: m.color + '22', color: m.color }}>{m.icon}</span>
                    <span className="min-w-0"><span className="block truncate text-sm font-medium text-white">{l.title}</span><span className="text-xs text-slate-400">{m.short} · {l.minutes} min</span></span>
                  </a>
                );
              })}
              {recommended.length === 0 && <Card><p className="text-sm text-slate-300">Alles geschafft! Zeit für die <a className="text-neon-blue" href="#/test/klausur">Klausursimulation</a>.</p></Card>}
            </div>
          </section>

          <section>
            <h2 className="h-section mb-3">XP der letzten 7 Tage</h2>
            <Card className="h-40">
              <Suspense fallback={null}><WeekChart data={week} /></Suspense>
            </Card>
          </section>

          {recentBadges.length > 0 && (
            <section>
              <h2 className="h-section mb-3">Neueste Erfolge</h2>
              <div className="grid grid-cols-4 gap-2">
                {recentBadges.map((b) => (
                  <a key={b.id} href="#/profil" title={b.desc} className="glass grid aspect-square place-items-center text-2xl">{b.icon}</a>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
