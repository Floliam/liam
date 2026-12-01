import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ruleTutor, type TutorCtx, type TutorMsg, type TutorLevel } from '../lib/tutor';
import { lessonById } from '../data/lessons';
import { useStore } from '../lib/store';
import { FormulaBox, PageHeader, Rich, Segmented } from '../components/ui';

const engine = ruleTutor;

export default function Tutor({ topic }: { topic?: string }) {
  const { tutorAsked, answer } = useStore();
  const start = topic ? lessonById(topic) : undefined;
  const [ctx, setCtx] = useState<TutorCtx>({ lesson: start?.id, level: 'standard', alt: 0, hint: 0, tries: 0 });
  const [msgs, setMsgs] = useState<TutorMsg[]>(() => [
    { from: 'tutor', text: start
      ? `Hallo! Wir sprechen über **${start.title}**. Was möchtest du wissen? Du kannst nach einer Erklärung, Formeln, Beispielen, typischen Fehlern oder einer Übungsaufgabe fragen.`
      : 'Hallo! 👋 Ich bin dein Physik-Tutor. Stell mir eine Frage zu einem Thema aus dem 1. Semester – oder lass dir eine Aufgabe geben. Ich gebe dir lieber **Hinweise** als sofort die Lösung.' },
  ]);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);

  const send = (text: string) => {
    const q = text.trim(); if (!q) return;
    const hadProblem = ctx.problem;
    const { msgs: reply, ctx: nctx } = engine.respond(q, ctx);
    // gelöste Tutor-Aufgabe zählt für die Statistik
    if (hadProblem && !nctx.problem && reply.some((m) => m.text.startsWith('✅'))) answer(hadProblem.lesson, true, undefined, 10 + 3 * hadProblem.level);
    setMsgs((m) => [...m, { from: 'user', text: q }, ...reply]);
    setCtx(nctx); setInput(''); tutorAsked();
  };

  const lesson = ctx.lesson ? lessonById(ctx.lesson) : undefined;
  const quick = ctx.problem
    ? ['Hinweis', 'Lösung zeigen', 'Erklär es einfacher']
    : lesson
      ? ['Erklär das Thema', 'Formeln', 'Beispiel', 'Typische Fehler', 'Anders erklären', 'Gib mir eine Aufgabe']
      : ['Was ist der Impuls?', 'Formeln zum Kondensator', 'Aufgabe zum schrägen Wurf', 'Welche Einheit hat die Kapazität?'];

  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <PageHeader title="Physik-Tutor" subtitle={<span>Regelbasierter Tutor mit vorbereiteten Erklärungen, Hinweisen und Fehleranalyse. <span className="text-amber-300">Keine KI-Anbindung</span> – er erkennt Themen über Fachbegriffe.</span>} />
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Segmented value={ctx.level} onChange={(v: TutorLevel) => setCtx((c) => ({ ...c, level: v }))} className="sm:w-80"
          options={[{ value: 'einfach', label: 'Einfach' }, { value: 'standard', label: 'Standard' }, { value: 'uni', label: 'Uni-Niveau' }]} />
        {lesson && <span className="chip">Thema: {lesson.title}</span>}
      </div>
      <div className="glass flex min-h-[50vh] flex-col gap-3 p-3 sm:p-4" aria-live="polite">
        {msgs.map((m, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[92%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed sm:max-w-[80%] ${m.from === 'user' ? 'rounded-br-sm bg-gradient-to-br from-neon-blue to-neon-violet text-white' : 'rounded-bl-sm border border-white/10 bg-white/[0.05] text-slate-100'}`}>
              <div className="whitespace-pre-line"><Rich text={m.text} /></div>
              {m.formulas && <div className="mt-2 space-y-2">{m.formulas.map((f) => <FormulaBox key={f} tex={f} />)}</div>}
              {m.steps && <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-200">{m.steps.map((s, j) => <li key={j}><Rich text={s} /></li>)}</ol>}
              {m.links && <div className="mt-2 flex flex-wrap gap-2">{m.links.map((l) => <a key={l.href} href={`#${l.href}`} className="chip hover:text-white">→ {l.label}</a>)}</div>}
            </div>
          </motion.div>
        ))}
        <div ref={endRef} />
      </div>
      <div className="sticky bottom-[64px] z-10 mt-3 space-y-2 bg-space-950/80 py-2 backdrop-blur lg:bottom-0">
        <div className="flex gap-1.5 overflow-x-auto scrollbar-none">
          {quick.map((q) => <button key={q} type="button" className="chip min-h-[36px] shrink-0 hover:border-white/30 hover:text-white" onClick={() => send(q)}>{q}</button>)}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={ctx.problem ? 'Dein Ergebnis (z. B. 19,8) oder „Hinweis“' : 'Frage stellen …'} aria-label="Nachricht an den Tutor" />
          <button type="submit" className="btn-primary shrink-0">Senden</button>
        </form>
      </div>
    </div>
  );
}
