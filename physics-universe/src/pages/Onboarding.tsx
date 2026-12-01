import { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../lib/store';

export default function Onboarding() {
  const { setName, setGoal } = useStore();
  const [name, setN] = useState('');
  const [goal, setG] = useState<15 | 30 | 60 | 90>(30);
  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass w-full max-w-lg p-6 sm:p-8">
        <div className="text-center">
          <div className="text-5xl">🌌</div>
          <h1 className="mt-3 font-display text-3xl font-bold text-white">Willkommen bei Physics Universe</h1>
          <p className="mt-2 text-slate-400">Deine interaktive Lernplattform für das erste Semester Physik – von den Mathe-Grundlagen bis zur Klausur.</p>
        </div>
        <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); setGoal(goal); setName(name || 'Physiker:in'); }}>
          <label className="block">
            <span className="mb-1 block text-sm text-slate-300">Wie dürfen wir dich nennen?</span>
            <input className="input" value={name} onChange={(e) => setN(e.target.value)} placeholder="Dein Vorname (optional)" maxLength={40} />
          </label>
          <div>
            <span className="mb-1 block text-sm text-slate-300">Wie viel Zeit möchtest du täglich lernen?</span>
            <div className="grid grid-cols-4 gap-2">
              {([15, 30, 60, 90] as const).map((m) => (
                <button key={m} type="button" onClick={() => setG(m)}
                  className={`min-h-[56px] rounded-xl border text-sm font-semibold transition ${goal === m ? 'border-neon-blue bg-neon-blue/20 text-white' : 'border-white/10 bg-white/5 text-slate-300'}`}>
                  {m}<span className="block text-xs font-normal text-slate-400">Min.</span>
                </button>
              ))}
            </div>
          </div>
          <button type="submit" className="btn-primary w-full text-base">Los geht’s 🚀</button>
          <p className="text-center text-xs text-slate-500">Kein Konto nötig. Dein Fortschritt wird nur lokal in diesem Browser gespeichert.</p>
        </form>
      </motion.div>
    </div>
  );
}
