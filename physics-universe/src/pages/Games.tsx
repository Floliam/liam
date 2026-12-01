import { GAMES } from '../games/meta';
import { useStore } from '../lib/store';
import { PageHeader } from '../components/ui';

export default function Games() {
  const { s } = useStore();
  return (
    <div>
      <PageHeader title="Lernspiele" subtitle="Sieben Spiele, die Wissen festigen: Fakten, Formeln, Messen, Vektoren, Kopfrechnen, Fehlersuche und Logik." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {GAMES.map((g) => {
          const st = s.games[g.id];
          return (
            <a key={g.id} href={`#/spiel/${g.id}`} className="glass group relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:border-white/20">
              <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-neon-violet/20 blur-2xl transition group-hover:bg-neon-blue/30" />
              <div className="text-4xl">{g.icon}</div>
              <h2 className="mt-3 font-display text-xl font-semibold text-white">{g.title}</h2>
              <p className="mt-1 text-sm text-slate-400">{g.desc}</p>
              <div className="mt-4 flex gap-2 text-xs"><span className="chip">{st ? `Best: ${st.best} ${g.scoreLabel}` : 'Neu'}</span>{st && <span className="chip">{st.plays}× gespielt</span>}</div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
