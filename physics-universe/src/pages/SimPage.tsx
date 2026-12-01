import { lazy, Suspense, useCallback, useMemo } from 'react';
import { SIM_META } from '../sims/meta';
import { useStore } from '../lib/store';
import { lessonById } from '../data/lessons';
import { PageHeader } from '../components/ui';
import NotFound from './NotFound';

const SIMS = {
  freefall: lazy(() => import('../sims/FreeFall')),
  projectile: lazy(() => import('../sims/Projectile')),
  spring: lazy(() => import('../sims/Spring')),
  pendulum: lazy(() => import('../sims/Pendulum')),
  forces: lazy(() => import('../sims/Forces')),
  incline: lazy(() => import('../sims/Incline')),
  circuit: lazy(() => import('../sims/Circuit')),
  capacitor: lazy(() => import('../sims/Capacitor')),
  waves: lazy(() => import('../sims/Waves')),
  gas: lazy(() => import('../sims/Gas')),
} as const;

export default function SimPage({ id }: { id: string }) {
  const { markSim } = useStore();
  const onUse = useCallback(() => markSim(id), [id, markSim]);
  const Comp = useMemo(() => (SIMS as Record<string, (typeof SIMS)[keyof typeof SIMS]>)[id], [id]);
  const meta = SIM_META[id];
  if (!Comp || !meta) return <NotFound />;
  const lesson = lessonById(meta.lesson);
  return (
    <div>
      <PageHeader back={{ href: '/labor', label: 'Labor' }} title={`${meta.icon} ${meta.title}`} subtitle={meta.desc}
        right={lesson && <a href={`#/lektion/${lesson.id}`} className="btn-ghost text-sm">📖 Zur Lektion</a>} />
      <Suspense fallback={<div className="glass grid h-80 place-items-center text-slate-400">Simulation wird geladen …</div>}>
        <Comp onUse={onUse} />
      </Suspense>
    </div>
  );
}
