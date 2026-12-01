import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore, streak, todayXp } from '../lib/store';
import { levelOf, GOAL_XP } from '../lib/levels';
import { ProgressBar } from './ui';

const NAV = [
  { href: '/', label: 'Start', icon: '◎', key: '' },
  { href: '/lernen', label: 'Lernen', icon: '📚', key: 'lernen' },
  { href: '/ueben', label: 'Üben', icon: '✏️', key: 'ueben' },
  { href: '/spiele', label: 'Spiele', icon: '🎮', key: 'spiele' },
  { href: '/labor', label: 'Labor', icon: '🧪', key: 'labor' },
  { href: '/formeln', label: 'Formeln', icon: '∫', key: 'formeln' },
  { href: '/tutor', label: 'Tutor', icon: '💬', key: 'tutor' },
  { href: '/plan', label: 'Lernplan', icon: '🗓️', key: 'plan' },
  { href: '/profil', label: 'Profil', icon: '🏅', key: 'profil' },
];
const MOBILE_MAIN = ['', 'lernen', 'ueben', 'labor'];

const SECTION_OF: Record<string, string> = {
  modul: 'lernen', lektion: 'lernen', test: 'ueben', spiel: 'spiele', sim: 'labor',
};

export function Layout({ route, children }: { route: string[]; children: ReactNode }) {
  const { s } = useStore();
  const [more, setMore] = useState(false);
  const active = SECTION_OF[route[0]] ?? route[0] ?? '';
  const lv = levelOf(s.xp);
  const goal = GOAL_XP[s.goalMinutes];
  const tx = todayXp(s);
  const st = streak(s);

  return (
    <div className="cosmos min-h-screen">
      {/* Desktop-Seitenleiste */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-space-950/70 px-4 py-6 backdrop-blur-xl lg:flex">
        <a href="#/" className="mb-6 flex items-center gap-2.5 px-2">
          <Logo />
          <div>
            <div className="font-display text-lg font-bold leading-tight text-white">Physics Universe</div>
            <div className="text-xs text-slate-400">Lernplattform · 1. Semester</div>
          </div>
        </a>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((n) => (
            <a key={n.key} href={`#${n.href}`}
              className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${active === n.key ? 'bg-gradient-to-r from-neon-blue/25 to-neon-violet/15 text-white shadow-glow' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
              <span className="w-5 text-center" aria-hidden>{n.icon}</span>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="glass mt-4 p-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Level {lv.level} · {lv.rank}</span>
            <span>🔥 {st}</span>
          </div>
          <ProgressBar value={lv.pct} className="mt-2" height={6} />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span>Tagesziel</span>
            <span className="font-mono">{tx}/{goal} XP</span>
          </div>
          <ProgressBar value={tx / goal} color="#3ef0a8" className="mt-1" height={6} />
        </div>
      </aside>

      {/* Mobile Kopfzeile */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/10 bg-space-950/75 px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <a href="#/" className="flex min-w-0 items-center gap-2">
          <Logo small />
          <span className="truncate font-display font-bold text-white">Physics Universe</span>
        </a>
        <a href="#/profil" className="flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs">
          <span className="text-amber-300">🔥 {st}</span>
          <span className="text-slate-500">|</span>
          <span className="text-white">Lv {lv.level}</span>
        </a>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pl-72 lg:pr-8 lg:pt-8">
        <AnimatePresence mode="wait">
          <motion.div key={route.join('/')} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Tab-Leiste */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-space-950/90 backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.filter((n) => MOBILE_MAIN.includes(n.key)).map((n) => (
            <a key={n.key} href={`#${n.href}`} onClick={() => setMore(false)}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] ${active === n.key ? 'text-white' : 'text-slate-500'}`}>
              <span className={`text-lg ${active === n.key ? 'scale-110' : ''} transition`} aria-hidden>{n.icon}</span>
              {n.label}
            </a>
          ))}
          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more}
            className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] ${!MOBILE_MAIN.includes(active) || more ? 'text-white' : 'text-slate-500'}`}>
            <span className="text-lg" aria-hidden>☰</span>Mehr
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {more && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)} />
            <motion.div className="glass-strong safe-bottom fixed inset-x-3 bottom-[70px] z-50 grid grid-cols-3 gap-2 p-3 lg:hidden"
              initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}>
              {NAV.filter((n) => !MOBILE_MAIN.includes(n.key)).map((n) => (
                <a key={n.key} href={`#${n.href}`} onClick={() => setMore(false)}
                  className={`flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-xl border border-white/10 text-sm ${active === n.key ? 'bg-white/10 text-white' : 'bg-white/[0.03] text-slate-300'}`}>
                  <span className="text-xl" aria-hidden>{n.icon}</span>
                  {n.label}
                </a>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <Toasts />
    </div>
  );
}

function Logo({ small }: { small?: boolean }) {
  const s = small ? 28 : 36;
  const id = useId().replace(/:/g, '');
  return (
    <svg width={s} height={s} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id={`lg${id}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#3ee0ff" />
          <stop offset="1" stopColor="#9b6bff" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="4.5" fill={`url(#lg${id})`} />
      <ellipse cx="20" cy="20" rx="17" ry="6.5" fill="none" stroke={`url(#lg${id})`} strokeWidth="2" />
      <ellipse cx="20" cy="20" rx="17" ry="6.5" fill="none" stroke={`url(#lg${id})`} strokeWidth="2" transform="rotate(60 20 20)" />
      <ellipse cx="20" cy="20" rx="17" ry="6.5" fill="none" stroke={`url(#lg${id})`} strokeWidth="2" transform="rotate(120 20 20)" />
    </svg>
  );
}

function Toasts() {
  const { toasts, dismiss } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-14 z-[60] flex flex-col items-center gap-2 px-4 lg:top-4" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button key={t.id} type="button" onClick={() => dismiss(t.id)} layout
            initial={{ y: -20, opacity: 0, scale: 0.95 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
            className="glass-strong pointer-events-auto flex w-full max-w-sm items-center gap-3 p-3 text-left shadow-glow">
            <span className="text-2xl">{t.icon}</span>
            <span className="min-w-0">
              <span className="block font-semibold text-white">{t.title}</span>
              <span className="block text-sm text-slate-300">{t.text}</span>
            </span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
