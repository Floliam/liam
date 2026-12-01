import { useRef, useState } from 'react';
import { useStore, streak } from '../lib/store';
import { levelOf, xpForLevel, RANKS } from '../lib/levels';
import { longestStreak } from '../lib/dates';
import { BADGES, GAME_IDS } from '../data/badges';
import { LESSONS } from '../data/lessons';
import { MODULES } from '../data/modules';
import { PageHeader, ProgressBar, Segmented, Stat } from '../components/ui';
import { GAMES } from '../games/meta';

export default function Profile() {
  const st = useStore();
  const { s } = st;
  const lv = levelOf(s.xp);
  const [name, setName] = useState(s.name);
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const exportData = () => {
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `physics-universe-fortschritt.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  const nextRankLevel = (Math.floor((lv.level - 1) / 2) + 1) * 2 + 1;

  return (
    <div className="space-y-8">
      <PageHeader title="Profil & Erfolge" subtitle="Deine Statistiken, Abzeichen und Einstellungen." />
      <section className="glass flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
        <div className="grid h-20 w-20 shrink-0 place-items-center rounded-3xl bg-gradient-to-br from-neon-blue to-neon-violet font-display text-3xl font-bold text-white">{lv.level}</div>
        <div className="min-w-0 flex-1">
          <div className="font-display text-2xl font-bold text-white">{s.name || 'Physiker:in'}</div>
          <div className="text-slate-400">Rang: <span className="text-white">{lv.rank}</span>{lv.level < RANKS.length * 2 && <> · nächster Rang ab Level {nextRankLevel}</>}</div>
          <ProgressBar value={lv.pct} className="mt-3" />
          <div className="mt-1 text-xs text-slate-400">{lv.into} / {lv.span} XP bis Level {lv.level + 1} · gesamt {s.xp} XP (Level {lv.level + 1} ab {xpForLevel(lv.level + 1)} XP)</div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon="🔥" label="Aktuelle Serie" value={`${streak(s)} T.`} sub={`Rekord: ${longestStreak(s.activeDays)} Tage`} />
        <Stat icon="📅" label="Lerntage gesamt" value={s.activeDays.length} />
        <Stat icon="✅" label="Richtige Antworten" value={s.correctTotal} sub={`von ${s.answeredTotal}`} />
        <Stat icon="📐" label="Formeln gemeistert" value={s.mastered.length} />
        <Stat icon="📖" label="Lektionen" value={`${LESSONS.filter((l) => s.lessons[l.id]?.done).length}/${LESSONS.length}`} />
        <Stat icon="🧪" label="Simulationen" value={`${s.sims.length}/10`} />
        <Stat icon="🎮" label="Spiele gespielt" value={`${GAME_IDS.filter((g) => s.games[g]?.plays).length}/7`} />
        <Stat icon="🎓" label="Klausur-Bestwert" value={s.tests['klausur'] !== undefined ? `${s.tests['klausur']} %` : '–'} />
      </section>

      <section>
        <h2 className="h-section mb-3">Erfolge ({BADGES.filter((b) => s.badges[b.id]).length}/{BADGES.length})</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {BADGES.map((b) => {
            const got = s.badges[b.id];
            return (
              <div key={b.id} className={`glass flex items-center gap-3 p-3 ${got ? '' : 'opacity-45 grayscale'}`}>
                <span className="text-3xl">{b.icon}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-semibold text-white">{b.name}</span><span className="block text-xs text-slate-400">{b.desc}</span>{got && <span className="text-[10px] text-emerald-300">✓ {got.split('-').reverse().join('.')}</span>}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="h-section mb-3">Spiele-Bestwerte</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GAMES.map((g) => <div key={g.id} className="glass p-3 text-sm"><div className="text-white">{g.icon} {g.title}</div><div className="text-slate-400">Best: {s.games[g.id]?.best ?? '–'} · {s.games[g.id]?.plays ?? 0}× gespielt</div></div>)}
        </div>
      </section>

      <section>
        <h2 className="h-section mb-3">Kapiteltests</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {MODULES.map((m) => <div key={m.id} className="glass flex items-center justify-between p-3 text-sm"><span className="text-slate-200">{m.icon} {m.title}</span><span className="font-mono text-white">{s.tests[`modul:${m.id}`] !== undefined ? `${s.tests[`modul:${m.id}`]} %` : '–'}</span></div>)}
        </div>
      </section>

      <section className="glass space-y-4 p-5">
        <h2 className="h-section">Einstellungen</h2>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); st.setName(name); setMsg('Name gespeichert.'); }}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Dein Name" aria-label="Name" />
          <button type="submit" className="btn-primary shrink-0">Speichern</button>
        </form>
        <div>
          <div className="mb-1 text-sm text-slate-400">Tagesziel</div>
          <Segmented value={s.goalMinutes} onChange={st.setGoal} options={[15, 30, 60, 90].map((m) => ({ value: m as 15 | 30 | 60 | 90, label: `${m} min` }))} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" onClick={exportData}>⬇ Fortschritt exportieren</button>
          <button type="button" className="btn-ghost" onClick={() => file.current?.click()}>⬆ Fortschritt importieren</button>
          <input ref={file} type="file" accept="application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setMsg(st.importState(await f.text()) ? 'Fortschritt importiert.' : 'Datei ungültig.'); e.target.value = ''; }} />
          {!sure
            ? <button type="button" className="btn-ghost text-rose-300" onClick={() => setSure(true)}>🗑 Zurücksetzen</button>
            : <>
              <button type="button" className="btn-ghost border-rose-400/50 text-rose-300" onClick={() => { st.reset(); setSure(false); setMsg('Fortschritt zurückgesetzt.'); }}>Ja, alles löschen</button>
              <button type="button" className="btn-ghost" onClick={() => setSure(false)}>Abbrechen</button>
            </>}
        </div>
        {msg && <p className="text-sm text-emerald-300">{msg}</p>}
        <p className="text-xs text-slate-500">Alle Daten liegen ausschließlich lokal in deinem Browser (localStorage). Export/Import erlaubt das Übertragen auf andere Geräte.</p>
      </section>
    </div>
  );
}
