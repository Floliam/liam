import { lazy, Suspense, useCallback, type ComponentType, type LazyExoticComponent } from 'react';
import { GAMES } from '../games/meta';
import { useStore } from '../lib/store';
import { PageHeader } from '../components/ui';
import NotFound from './NotFound';

const COMPONENTS: Record<string, LazyExoticComponent<ComponentType<{ onFinish: (score: number) => void }>>> = {
  quiz: lazy(() => import('../games/QuizArena')),
  formel: lazy(() => import('../games/FormelMeister')),
  lab: lazy(() => import('../games/PhysicsLab')),
  kraefte: lazy(() => import('../games/ForceChallenge')),
  speed: lazy(() => import('../games/SpeedCalc')),
  detektiv: lazy(() => import('../games/Detective')),
  puzzle: lazy(() => import('../games/Puzzle')),
};

export default function GamePage({ id }: { id: string }) {
  const { recordGame, s } = useStore();
  const g = GAMES.find((x) => x.id === id);
  const onFinish = useCallback((score: number) => recordGame(id, Math.round(score)), [id, recordGame]);
  const Comp = COMPONENTS[id];
  if (!g || !Comp) return <NotFound />;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader back={{ href: '/spiele', label: 'Spiele' }} title={`${g.icon} ${g.title}`} subtitle={g.desc}
        right={s.games[id] && <span className="chip">Bestwert: {s.games[id].best} {g.scoreLabel}</span>} />
      <Suspense fallback={<div className="glass grid h-64 place-items-center text-slate-400">Spiel wird geladen …</div>}>
        <Comp onFinish={onFinish} />
      </Suspense>
    </div>
  );
}
