import { useMemo, useState } from 'react';
import { MODULES, LEVEL_NAMES } from '../data/modules';
import { LESSONS, lessonById, questionById, lessonsOf } from '../data/lessons';
import { GENERATORS, genById } from '../data/problems';
import { useStore, dueReviews } from '../lib/store';
import { makeRng } from '../lib/rng';
import { McCard, ProblemCard } from '../components/Questions';
import { Card, Empty, PageHeader, Segmented } from '../components/ui';
import type { Level, ModuleId } from '../lib/types';

export default function Practice({ mode, arg }: { mode?: string; arg?: string }) {
  if (mode === 'wiederholung') return <Review />;
  if (mode === 'thema' && arg) return <Trainer lessonFilter={arg} />;
  if (mode === 'training') return <Trainer />;
  return <Hub />;
}

function Hub() {
  const { s } = useStore();
  const due = dueReviews(s).length;
  return (
    <div>
      <PageHeader title="Aufgaben & Prüfungstraining" subtitle={`${GENERATORS.length} parametrisierte Aufgabentypen mit zufälligen Zahlenwerten in 5 Schwierigkeitsstufen – plus ${LESSONS.reduce((a, l) => a + l.check.length, 0)} Verständnisfragen.`} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Card onClick={() => (location.hash = '/ueben/training')}>
          <div className="text-3xl">🏋️</div>
          <h2 className="mt-2 font-display text-lg font-semibold text-white">Freies Aufgabentraining</h2>
          <p className="text-sm text-slate-400">Gebiet und Schwierigkeit wählen, unbegrenzt rechnen – mit Hinweisen, Fehleranalyse und Musterlösung.</p>
        </Card>
        <Card onClick={() => (location.hash = '/ueben/wiederholung')}>
          <div className="text-3xl">🔁</div>
          <h2 className="mt-2 font-display text-lg font-semibold text-white">Wiederholung <span className="chip ml-1">{due} fällig</span></h2>
          <p className="text-sm text-slate-400">Falsch beantwortete Fragen kommen nach 1, 2, 4, 7 und 14 Tagen wieder (Spaced Repetition).</p>
        </Card>
        <Card onClick={() => (location.hash = '/test/gemischt')}>
          <div className="text-3xl">🎲</div>
          <h2 className="mt-2 font-display text-lg font-semibold text-white">Gemischte Prüfung</h2>
          <p className="text-sm text-slate-400">15 Aufgaben quer durch alle Gebiete, sofortige Auswertung mit Fehleranalyse.</p>
        </Card>
        <Card onClick={() => (location.hash = '/test/klausur')}>
          <div className="text-3xl">🎓</div>
          <h2 className="mt-2 font-display text-lg font-semibold text-white">Klausursimulation <span className="chip ml-1">60 min</span></h2>
          <p className="text-sm text-slate-400">Zeitbegrenzt, Rechenaufgaben auf Universitäts- und Prüfungsniveau, Note und Detailanalyse am Ende.</p>
        </Card>
      </div>
      <h2 className="h-section mb-3 mt-8">Kapiteltests</h2>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {MODULES.map((m) => {
          const best = s.tests[`modul:${m.id}`];
          return (
            <a key={m.id} href={`#/test/modul/${m.id}`} className="glass flex items-center gap-3 p-3 hover:border-white/20">
              <span className="text-xl" style={{ color: m.color }}>{m.icon}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm text-white">{m.short}</span><span className="text-xs text-slate-400">{best !== undefined ? `Bestwert ${best} %` : 'noch nicht absolviert'}</span></span>
            </a>
          );
        })}
      </div>
    </div>
  );
}

function Trainer({ lessonFilter }: { lessonFilter?: string }) {
  const { answer } = useStore();
  const fixedLesson = lessonFilter ? lessonById(lessonFilter) : undefined;
  const [mod, setMod] = useState<ModuleId | 'alle'>(fixedLesson?.module ?? 'alle');
  const [level, setLevel] = useState<Level | 0>(0);
  const [seed, setSeed] = useState(() => Date.now());
  const [kind, setKind] = useState<'rechnen' | 'fragen'>('rechnen');
  const [stats, setStats] = useState({ ok: 0, n: 0 });

  const pool = useMemo(() => GENERATORS.filter((g) => {
    if (fixedLesson) return g.lesson === fixedLesson.id;
    const l = lessonById(g.lesson)!;
    return (mod === 'alle' || l.module === mod) && (level === 0 || g.level === level);
  }), [mod, level, fixedLesson]);

  const qpool = useMemo(() => LESSONS.filter((l) => (fixedLesson ? l.id === fixedLesson.id : mod === 'alle' || l.module === mod))
    .flatMap((l) => l.check.map((c, i) => ({ ...c, id: `${l.id}#${i}`, lesson: l.id })))
    .filter((q) => fixedLesson || level === 0 || q.level === level), [mod, level, fixedLesson]);

  const r = useMemo(() => makeRng(seed), [seed]);
  const problem = useMemo(() => (pool.length ? r.pick(pool).make(r) : null), [pool, r]);
  const question = useMemo(() => (qpool.length ? r.pick(qpool) : null), [qpool, r]);
  const next = () => setSeed(Date.now());

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ href: '/ueben', label: 'Üben' }} title={fixedLesson ? `Training: ${fixedLesson.title}` : 'Aufgabentraining'}
        subtitle={<span>Sitzung: <span className="font-mono text-white">{stats.ok}/{stats.n}</span> richtig</span>} />
      <div className="mb-4 space-y-2">
        <Segmented value={kind} onChange={(v) => { setKind(v); next(); }} options={[{ value: 'rechnen', label: '🧮 Rechenaufgaben' }, { value: 'fragen', label: '❓ Verständnisfragen' }]} />
        {!fixedLesson && <>
          <select className="input" value={mod} onChange={(e) => { setMod(e.target.value as ModuleId | 'alle'); next(); }} aria-label="Gebiet">
            <option value="alle">Alle Gebiete</option>
            {MODULES.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
          <Segmented value={level} onChange={(v) => { setLevel(v); next(); }} options={[{ value: 0 as Level | 0, label: 'Alle' }, ...([1, 2, 3, 4, 5] as Level[]).map((l) => ({ value: l as Level | 0, label: LEVEL_NAMES[l].replace('Universitätsniveau', 'Uni').replace('Prüfungsniveau', 'Prüfung').replace('Fortgeschritten', 'Fortg.') }))]} />
        </>}
      </div>
      {kind === 'rechnen' ? (
        problem ? (
          <ProblemCard p={problem} onNext={next} onResult={(ok, h) => { setStats((s) => ({ ok: s.ok + (ok ? 1 : 0), n: s.n + 1 })); answer(problem.lesson, ok, `gen:${problem.genId}`, Math.max(5, 10 + 5 * problem.level - 5 * h)); }} />
        ) : <Empty>Für diese Auswahl gibt es keine Rechenaufgaben. Wähle eine andere Stufe oder wechsle zu den Verständnisfragen.</Empty>
      ) : question ? (
        <div className="space-y-3">
          <McCard q={question} onAnswer={(ok) => { setStats((s) => ({ ok: s.ok + (ok ? 1 : 0), n: s.n + 1 })); answer(question.lesson, ok, `mc:${question.id}`); }} />
          <button type="button" className="btn-primary" onClick={next}>Nächste Frage →</button>
        </div>
      ) : <Empty>Keine Fragen für diese Auswahl.</Empty>}
      {fixedLesson && <a href={`#/lektion/${fixedLesson.id}`} className="mt-4 inline-block text-sm text-neon-blue hover:underline">→ Lektion „{fixedLesson.title}“ öffnen</a>}
      {!fixedLesson && mod !== 'alle' && <p className="mt-4 text-xs text-slate-500">{lessonsOf(mod).length} Lektionen · {pool.length} Aufgabentypen in dieser Auswahl</p>}
    </div>
  );
}

function Review() {
  const { s, answer } = useStore();
  const [queue] = useState(() => dueReviews(s).map(([k]) => k));
  const [i, setI] = useState(0);
  const [seed, setSeed] = useState(() => Date.now());
  const [done, setDone] = useState(0);
  const key = queue[i];

  const item = useMemo(() => {
    if (!key) return null;
    if (key.startsWith('mc:')) { const q = questionById(key.slice(3)); return q ? { kind: 'mc' as const, q } : null; }
    const g = genById(key.slice(4)); return g ? { kind: 'gen' as const, p: g.make(makeRng(seed)) } : null;
  }, [key, seed]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ href: '/ueben', label: 'Üben' }} title="Wiederholung" subtitle={queue.length ? `Aufgabe ${Math.min(i + 1, queue.length)} von ${queue.length}` : undefined} />
      {!queue.length && <Empty>🎉 Keine Wiederholungen fällig. Falsch beantwortete Fragen und Aufgaben landen automatisch hier.</Empty>}
      {key && item && (
        <div className="space-y-3">
          {item.kind === 'mc'
            ? <McCard q={item.q} onAnswer={(ok) => { answer(item.q.lesson, ok, key); setDone((d) => d + 1); }} />
            : <ProblemCard p={item.p} onResult={(ok) => { answer(item.p.lesson, ok, key, 15); setDone((d) => d + 1); }} />}
          {done > i && <button type="button" className="btn-primary" onClick={() => { setI((x) => x + 1); setSeed(Date.now()); }}>{i + 1 < queue.length ? 'Nächste →' : 'Abschließen'}</button>}
        </div>
      )}
      {key && !item && <button type="button" className="btn-ghost" onClick={() => setI((x) => x + 1)}>Überspringen</button>}
      {queue.length > 0 && i >= queue.length && <Card className="text-center"><div className="text-4xl">✅</div><p className="mt-2 text-white">Wiederholung abgeschlossen!</p><a href="#/" className="btn-primary mt-4">Zum Dashboard</a></Card>}
    </div>
  );
}
