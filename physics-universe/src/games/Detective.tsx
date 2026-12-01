import { useState } from 'react';
import { motion } from 'framer-motion';
import { DETECTIVE } from './data';
import { useStore } from '../lib/store';
import { makeRng, shuffle } from '../lib/rng';
import { Rich } from '../components/ui';
import { EndScreen, HUD, StartScreen } from './common';

const N = 8;

export default function Detective({ onFinish }: { onFinish: (s: number) => void }) {
  const { addXp } = useStore();
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [cases, setCases] = useState<typeof DETECTIVE>([]);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [solved, setSolved] = useState(0);
  const start = () => { setCases(shuffle(DETECTIVE, makeRng()).slice(0, N)); setI(0); setPick(null); setSolved(0); setPhase('play'); };
  const c = cases[i];
  const choose = (k: number) => { if (pick !== null) return; setPick(k); if (k === c.wrong) { setSolved((s) => s + 1); addXp(8); } };
  const next = () => { if (i + 1 >= cases.length) { onFinish(solved); setPhase('end'); return; } setI((x) => x + 1); setPick(null); };

  if (phase === 'start') return <StartScreen title="Fehlerdetektiv" onStart={start} rules={[`${N} Fälle: In jedem Lösungsweg steckt genau ein Fehler`, 'Tippe auf den fehlerhaften Schritt', 'Danach erfährst du den Denkfehler und die Korrektur', 'Trainiert das kritische Prüfen eigener Rechnungen – wichtig für Klausuren']} startLabel="Ermittlung starten" />;
  if (phase === 'end') return <EndScreen emoji="🕵️" title={`${solved}/${cases.length} Fälle gelöst`} lines={[solved === cases.length ? 'Meisterdetektiv!' : 'Typische Denkfehler erkannt – sie lauern auch in deinen Rechnungen.']} onAgain={() => setPhase('start')} />;

  return (
    <div>
      <HUD items={[['Fall', `${i + 1}/${cases.length}`], ['Gelöst', solved]]} />
      <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass space-y-4 p-5">
        <div><span className="chip">🗂 {c.title}</span><p className="mt-2 text-lg text-white"><Rich text={c.task} /></p></div>
        <p className="text-sm text-slate-400">Welcher Schritt ist falsch?</p>
        <ol className="space-y-2">
          {c.steps.map((s, k) => {
            const st = pick === null ? 'hover:border-neon-blue/50' : k === c.wrong ? 'border-rose-400/70 bg-rose-400/15' : k === pick ? 'border-amber-400/60' : 'opacity-70';
            return <li key={k}><button type="button" disabled={pick !== null} onClick={() => choose(k)} className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-left text-slate-100 ${st}`}><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-xs">{k + 1}</span><Rich text={s} /></button></li>;
          })}
        </ol>
        {pick !== null && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
            <div className={`rounded-xl p-3 text-sm ${pick === c.wrong ? 'bg-emerald-400/10' : 'bg-amber-400/10'}`}>
              <b className="text-white">{pick === c.wrong ? '✔ Fehler gefunden!' : `✘ Der Fehler steckt in Schritt ${c.wrong + 1}.`}</b> <Rich text={c.why} className="text-slate-200" />
            </div>
            <button type="button" className="btn-primary" onClick={next}>{i + 1 < cases.length ? 'Nächster Fall →' : 'Ergebnis'}</button>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
