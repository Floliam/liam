import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { lessonById, lessonsOf } from '../data/lessons';
import { moduleById } from '../data/modules';
import { gensForLesson } from '../data/problems';
import { useStore } from '../lib/store';
import { makeRng } from '../lib/rng';
import { FormulaBox, Rich, Segmented, Tex, PageHeader, ProgressBar } from '../components/ui';
import { McCard, ProblemCard } from '../components/Questions';
import { SIM_META } from '../sims/meta';
import NotFound from './NotFound';
import type { Lesson, Worked } from '../lib/types';

const SECTIONS = [
  { t: 'Einführung', icon: '🚪' },
  { t: 'Intuition', icon: '💡' },
  { t: 'Hintergrund', icon: '🔭' },
  { t: 'Herleitung', icon: '📐' },
  { t: 'Formeln', icon: '∫' },
  { t: 'Formelzeichen', icon: '🔤' },
  { t: 'Beispiel', icon: '✏️' },
  { t: 'Uni-Beispiel', icon: '🎓' },
  { t: 'Typische Fehler', icon: '⚠️' },
  { t: 'Übungen', icon: '🏋️' },
  { t: 'Verständnischeck', icon: '✅' },
];

type Depth = 'einfach' | 'standard' | 'uni';
const SKIP_EASY = [3, 7];

export default function LessonPage({ id }: { id: string }) {
  const l = lessonById(id);
  const { s, readSection } = useStore();
  const [step, setStep] = useState(0);
  const [depth, setDepth] = useState<Depth>(() => (localStorage.getItem('pu:depth') as Depth) || 'standard');
  useEffect(() => { try { localStorage.setItem('pu:depth', depth); } catch { /* ignore */ } }, [depth]);
  useEffect(() => setStep(0), [id]);
  useEffect(() => { if (l) readSection(l.id, step); }, [l, step, readSection]);

  if (!l) return <NotFound />;
  const m = moduleById(l.module);
  const siblings = lessonsOf(l.module);
  const idx = siblings.findIndex((x) => x.id === l.id);
  const nextL = siblings[idx + 1];
  const visible = SECTIONS.map((_, i) => i).filter((i) => depth !== 'einfach' || !SKIP_EASY.includes(i));
  const pos = visible.indexOf(step);
  const go = (d: number) => {
    const np = Math.max(0, Math.min(visible.length - 1, (pos < 0 ? 0 : pos) + d));
    setStep(visible[np]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const lp = s.lessons[l.id];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ href: `/modul/${m.id}`, label: m.title }} title={l.title}
        subtitle={<span className="flex flex-wrap items-center gap-2">{l.covers.map((c) => <span key={c} className="chip">{c}</span>)}{lp?.done && <span className="chip border-emerald-400/40 text-emerald-300">✓ abgeschlossen</span>}</span>} />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented value={depth} onChange={setDepth} className="sm:w-80"
          options={[{ value: 'einfach', label: 'Einfach' }, { value: 'standard', label: 'Standard' }, { value: 'uni', label: 'Uni-Niveau' }]} />
        <a href={`#/tutor/${l.id}`} className="btn-ghost text-sm">💬 Frage an den Tutor</a>
      </div>

      {/* Schritt-Navigation */}
      <div className="sticky top-[53px] z-20 -mx-4 mb-4 border-y border-white/5 bg-space-950/80 px-4 py-2 backdrop-blur-xl lg:top-0">
        <div className="flex gap-1.5 overflow-x-auto scrollbar-none">
          {visible.map((i) => (
            <button key={i} type="button" onClick={() => setStep(i)}
              className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition ${step === i ? 'bg-white/15 text-white' : lp?.read.includes(i) ? 'text-slate-300 hover:bg-white/5' : 'text-slate-500 hover:bg-white/5'}`}>
              <span aria-hidden>{SECTIONS[i].icon}</span>{i + 1}. {SECTIONS[i].t}
            </button>
          ))}
        </div>
        <ProgressBar value={(pos + 1) / visible.length} height={3} className="mt-1.5" color={m.color} />
      </div>

      <AnimatePresence mode="wait">
        <motion.section key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }} className="glass p-5 sm:p-7">
          <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-semibold text-white"><span>{SECTIONS[step].icon}</span>{step + 1}. {SECTION_TITLES[step]}</h2>
          <SectionBody l={l} step={step} depth={depth} />
        </motion.section>
      </AnimatePresence>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button type="button" className="btn-ghost" disabled={pos <= 0} onClick={() => go(-1)}>← Zurück</button>
        {pos < visible.length - 1 ? (
          <button type="button" className="btn-primary" onClick={() => go(1)}>Weiter: {SECTIONS[visible[pos + 1]].t} →</button>
        ) : nextL ? (
          <a href={`#/lektion/${nextL.id}`} className="btn-primary">Nächste Lektion →</a>
        ) : (
          <a href={`#/modul/${m.id}`} className="btn-primary">Zum Modul →</a>
        )}
      </div>
    </div>
  );
}

const SECTION_TITLES = [
  'Einführung: Was ist das?', 'Intuitive Erklärung', 'Physikalischer Hintergrund', 'Mathematische Herleitung', 'Wichtige Formeln',
  'Formelzeichen & Einheiten', 'Einfaches Beispiel', 'Universitätsbeispiel', 'Typische Fehler', 'Übungsaufgaben', 'Verständnischeck',
];

function P({ text }: { text: string }) {
  return <p className="text-base leading-relaxed text-slate-200 sm:text-[17px]"><Rich text={text} /></p>;
}

function WorkedView({ w }: { w: Worked }) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4"><Rich text={w.q} className="text-slate-100" /></div>
      {!show ? (
        <button type="button" className="btn-soft" onClick={() => setShow(true)}>Erst selbst probieren – dann Lösung zeigen</button>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
          <ol className="space-y-2">
            {w.steps.map((st, i) => (
              <li key={i} className="flex gap-3 text-slate-200"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-neon-blue/20 text-xs text-neon-blue">{i + 1}</span><Rich text={st} /></li>
            ))}
          </ol>
          <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-white"><span className="text-emerald-300">Ergebnis: </span><Rich text={w.a} /></div>
        </motion.div>
      )}
    </div>
  );
}

function SectionBody({ l, step, depth }: { l: Lesson; step: number; depth: Depth }) {
  switch (step) {
    case 0: return <div className="space-y-4"><P text={l.intro} /><p className="text-sm text-slate-400">⏱ Geschätzte Lernzeit: {l.minutes} Minuten</p></div>;
    case 1: return <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-4"><P text={l.intuition} /></div>;
    case 2:
      return (
        <div className="space-y-4">
          <P text={l.background} />
          {l.sims && l.sims.length > 0 && (
            <div className="rounded-xl border border-neon-cyan/20 bg-neon-cyan/[0.05] p-3">
              <div className="mb-2 text-sm text-slate-300">🧪 Selbst ausprobieren in der Simulation:</div>
              <div className="flex flex-wrap gap-2">
                {l.sims.map((sid) => <a key={sid} href={`#/sim/${sid}`} className="btn-ghost text-sm">{SIM_META[sid]?.icon} {SIM_META[sid]?.title}</a>)}
              </div>
            </div>
          )}
        </div>
      );
    case 3:
      return (
        <div className="space-y-3">
          {depth === 'einfach' && <p className="text-sm text-amber-300">Im Einfach-Modus optional – lies sie, wenn du tiefer einsteigen willst.</p>}
          <ol className="space-y-3">
            {l.derivation.map((d, i) => (
              <li key={i} className="flex gap-3"><span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-neon-violet/20 text-sm font-semibold text-neon-violet">{i + 1}</span><div className="min-w-0 flex-1 overflow-x-auto leading-relaxed text-slate-200"><Rich text={d} /></div></li>
            ))}
          </ol>
        </div>
      );
    case 4:
      return <div className="grid gap-3">{l.formulas.map((f) => <FormulaBox key={f.name} tex={f.tex} label={f.name} />)}<a href="#/formeln" className="text-sm text-neon-blue hover:underline">→ Zur vollständigen Formelsammlung</a></div>;
    case 5:
      return (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead><tr className="border-b border-white/10 text-slate-400"><th className="py-2 pr-3 font-medium">Zeichen</th><th className="py-2 pr-3 font-medium">Bedeutung</th><th className="py-2 font-medium">SI-Einheit</th></tr></thead>
            <tbody>
              {l.symbols.map(([sym, mean, unit], i) => (
                <tr key={i} className="border-b border-white/5"><td className="py-2.5 pr-3 text-white"><Tex tex={sym} /></td><td className="py-2.5 pr-3 text-slate-200">{mean}</td><td className="py-2.5 font-mono text-slate-300">{unit}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 6: return <WorkedView w={l.example} />;
    case 7: return <WorkedView w={l.uniExample} />;
    case 8:
      return (
        <ul className="space-y-2">
          {l.mistakes.map((x, i) => <li key={i} className="flex gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] p-3 text-slate-200"><span>⚠️</span><Rich text={x} /></li>)}
        </ul>
      );
    case 9: return <Exercises l={l} depth={depth} />;
    case 10: return <Check l={l} />;
  }
  return null;
}

function Exercises({ l, depth }: { l: Lesson; depth: Depth }) {
  const { answer } = useStore();
  const gens = useMemo(() => {
    const g = gensForLesson(l.id).sort((a, b) => a.level - b.level);
    return depth === 'einfach' ? g.filter((x) => x.level <= 3).concat(g.filter((x) => x.level > 3)) : depth === 'uni' ? [...g].reverse() : g;
  }, [l.id, depth]);
  const [i, setI] = useState(0);
  const [seed, setSeed] = useState(() => Date.now());
  const p = useMemo(() => (gens.length ? gens[i % gens.length].make(makeRng(seed)) : null), [gens, i, seed]);
  if (!p) return <p className="text-slate-300">Für dieses Thema gibt es keine Rechenaufgaben – teste dein Verständnis im nächsten Schritt mit dem Verständnischeck und in der Quiz-Arena.</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-400">Aufgabe {(i % gens.length) + 1} von {gens.length} Aufgabentypen – Zahlenwerte werden jedes Mal neu erzeugt.</p>
      <ProblemCard p={p} onResult={(ok, h) => answer(l.id, ok, `gen:${p.genId}`, Math.max(5, 10 + 5 * p.level - 5 * h))} onNext={() => { setI((x) => x + 1); setSeed(Date.now()); }} />
      <button type="button" className="btn-ghost text-sm" onClick={() => setSeed(Date.now())}>🎲 Neue Zahlenwerte</button>
    </div>
  );
}

function Check({ l }: { l: Lesson }) {
  const { s, answer, completeLesson } = useStore();
  const [res, setRes] = useState<(boolean | null)[]>(() => l.check.map(() => null));
  const answered = res.filter((r) => r !== null).length;
  const right = res.filter((r) => r).length;
  const all = answered === l.check.length;
  const pct = Math.round((right / l.check.length) * 100);
  const lp = s.lessons[l.id];
  return (
    <div className="space-y-4">
      {l.check.map((q, i) => (
        <McCard key={i} q={{ ...q, lesson: l.id }} showLesson={false}
          onAnswer={(ok) => { setRes((r) => r.map((x, j) => (j === i ? ok : x))); answer(l.id, ok, `mc:${l.id}#${i}`); }} />
      ))}
      {all && (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="rounded-2xl border border-white/10 bg-gradient-to-br from-neon-blue/15 to-neon-violet/15 p-5 text-center">
          <div className="text-4xl">{pct === 100 ? '🏆' : pct >= 60 ? '🎉' : '💪'}</div>
          <div className="mt-2 font-display text-2xl font-bold text-white">{right} / {l.check.length} richtig</div>
          <p className="mt-1 text-slate-300">{pct >= 60 ? 'Du hast das Thema verstanden.' : 'Wiederhole Intuition und Beispiele – falsche Fragen landen automatisch in deiner Wiederholung.'}</p>
          <button type="button" className="btn-primary mt-4" onClick={() => completeLesson(l.id, pct)}>
            {lp?.done ? 'Ergebnis speichern' : 'Lektion abschließen (+50 XP)'}
          </button>
        </motion.div>
      )}
    </div>
  );
}
