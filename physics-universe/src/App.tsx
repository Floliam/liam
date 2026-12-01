import { lazy, Suspense } from 'react';
import { useRoute } from './lib/router';
import { useStore } from './lib/store';
import { Layout } from './components/Layout';
import Dashboard from './pages/Dashboard';
import Onboarding from './pages/Onboarding';
import Learn from './pages/Learn';
import ModulePage from './pages/ModulePage';
import LessonPage from './pages/LessonPage';
import NotFound from './pages/NotFound';

const Practice = lazy(() => import('./pages/Practice'));
const TestPage = lazy(() => import('./pages/TestPage'));
const Games = lazy(() => import('./pages/Games'));
const GamePage = lazy(() => import('./pages/GamePage'));
const Lab = lazy(() => import('./pages/Lab'));
const SimPage = lazy(() => import('./pages/SimPage'));
const Formulas = lazy(() => import('./pages/Formulas'));
const Tutor = lazy(() => import('./pages/Tutor'));
const Plan = lazy(() => import('./pages/Plan'));
const Profile = lazy(() => import('./pages/Profile'));

function Page({ route }: { route: string[] }) {
  const [a, b, c] = route;
  switch (a) {
    case undefined: return <Dashboard />;
    case 'lernen': return <Learn />;
    case 'modul': return <ModulePage id={b} />;
    case 'lektion': return <LessonPage id={b} />;
    case 'ueben': return <Practice mode={b} arg={c} />;
    case 'test': return <TestPage kind={b} arg={c} />;
    case 'spiele': return <Games />;
    case 'spiel': return <GamePage id={b} />;
    case 'labor': return <Lab />;
    case 'sim': return <SimPage id={b} />;
    case 'formeln': return <Formulas />;
    case 'tutor': return <Tutor key={b ?? ''} topic={b} />;
    case 'plan': return <Plan />;
    case 'profil': return <Profile />;
    default: return <NotFound />;
  }
}

export default function App() {
  const route = useRoute();
  const { s } = useStore();
  if (!s.onboarded) return <div className="cosmos min-h-screen"><Onboarding /></div>;
  return (
    <Layout route={route}>
      <Suspense fallback={<div className="grid min-h-[40vh] place-items-center text-slate-400">Lade …</div>}>
        <Page route={route} />
      </Suspense>
    </Layout>
  );
}
