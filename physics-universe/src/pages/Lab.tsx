import { SIM_META } from '../sims/meta';
import { useStore } from '../lib/store';
import { PageHeader } from '../components/ui';

export default function Lab() {
  const { s } = useStore();
  return (
    <div>
      <PageHeader title="Physik-Labor" subtitle="Zehn interaktive Simulationen mit echten physikalischen Rechnungen. Verändere Parameter, beobachte, vergleiche mit der Theorie." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Object.entries(SIM_META).map(([id, m]) => (
          <a key={id} href={`#/sim/${id}`} className="glass group flex gap-4 p-4 transition hover:-translate-y-0.5 hover:border-white/20">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-neon-blue/25 to-neon-violet/25 text-3xl">{m.icon}</span>
            <span className="min-w-0">
              <span className="flex items-center gap-2"><span className="font-display text-lg font-semibold text-white">{m.title}</span>{s.sims.includes(id) && <span className="text-emerald-300" title="ausprobiert">✓</span>}</span>
              <span className="mt-0.5 block text-sm text-slate-400">{m.desc}</span>
              <span className="chip mt-2">{m.module}</span>
            </span>
          </a>
        ))}
      </div>
      <a href="#/spiel/lab" className="glass mt-6 flex items-center gap-4 p-4 hover:border-white/20">
        <span className="text-3xl">🧑‍🔬</span>
        <span><span className="block font-semibold text-white">Physics Lab – Messaufträge</span><span className="text-sm text-slate-400">Bestimme g, R oder n aus eigenen Messreihen mit Regression – als Lernspiel.</span></span>
      </a>
    </div>
  );
}
