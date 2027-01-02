import { lazy, Suspense, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from 'motion/react';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { BoasVindasCard } from './components/BoasVindasCard';
import { UpdateBanner } from './components/UpdateBanner';
import { useAppStore } from './store/useAppStore';
import { useFloorplanStore } from './store/useFloorplanStore';
import { useDriveSyncStore } from './store/useDriveSyncStore';
import {
  checkForAppUpdate,
  type ReadyAppUpdate,
} from './services/otaUpdater';

const DownloadLandingPage = lazy(() =>
  import('./pages/DownloadLandingPage').then((m) => ({
    default: m.DownloadLandingPage,
  })),
);
const AbaCriar = lazy(() =>
  import('./components/AbaCriar').then((m) => ({ default: m.AbaCriar })),
);
const AbaProjetos = lazy(() =>
  import('./components/AbaProjetos').then((m) => ({ default: m.AbaProjetos })),
);
const AbaMissoes = lazy(() =>
  import('./components/AbaMissoes').then((m) => ({ default: m.AbaMissoes })),
);
const AbaGuia = lazy(() =>
  import('./components/AbaGuia').then((m) => ({ default: m.AbaGuia })),
);

function PaperLoadingShell() {
  return (
    <div
      className="flex min-h-dvh items-center justify-center p-6"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--texto-suave)' }}
      aria-busy="true"
    >
      <p className="text-xs font-semibold">Abrindo prancheta...</p>
    </div>
  );
}

function TabLoadingShell() {
  return (
    <div
      className="flex min-h-[40dvh] items-center justify-center p-6"
      style={{ color: 'var(--texto-suave)' }}
      aria-busy="true"
    >
      <p className="text-xs font-semibold">Carregando...</p>
    </div>
  );
}

function shouldShowAppDirectly(): boolean {
  if (Capacitor.isNativePlatform()) return true;
  if (typeof window === 'undefined') return true;
  const search = new URLSearchParams(window.location.search);
  return search.get('app') === '1' || window.location.hash === '#app';
}

export function App() {
  const [showApp, setShowApp] = useState<boolean>(() => shouldShowAppDirectly());
  const [readyUpdate, setReadyUpdate] = useState<ReadyAppUpdate | null>(null);

  const abaAtiva = useAppStore((s) => s.abaAtiva);
  const hydrateLastProject = useFloorplanStore((s) => s.hydrateLastProject);

  useEffect(() => {
    const syncRoute = () => {
      if (Capacitor.isNativePlatform()) {
        setShowApp(true);
        return;
      }
      setShowApp(shouldShowAppDirectly());
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  useEffect(() => {
    if (!showApp) return;
    void hydrateLastProject().then(() => {
      useDriveSyncStore.getState().initListenersAndSync();
    });
  }, [hydrateLastProject, showApp]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    let lastCheckAt = 0;

    const runCheck = (force = false) => {
      const now = Date.now();
      if (!force && now - lastCheckAt < 30_000) return;
      lastCheckAt = now;
      void checkForAppUpdate().then((update) => {
        if (active && update) {
          setReadyUpdate(update);
        }
      });
    };

    runCheck(true);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runCheck(false);
      }
    };

    const onAppStateChange = (event: Event) => {
      const detail = (event as CustomEvent<{ isActive?: boolean }>).detail;
      if (detail?.isActive !== false) {
        runCheck(false);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('appStateChange', onAppStateChange);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('appStateChange', onAppStateChange);
    };
  }, []);

  const handleOpenWebApp = () => {
    if (typeof window !== 'undefined') {
      window.location.hash = 'app';
    }
    setShowApp(true);
  };

  if (!showApp) {
    return (
      <LazyMotion features={domAnimation}>
        <MotionConfig reducedMotion="user">
          <Suspense fallback={<PaperLoadingShell />}>
            <DownloadLandingPage onOpenWebApp={handleOpenWebApp} />
          </Suspense>
        </MotionConfig>
      </LazyMotion>
    );
  }

  const modoPrancheta = abaAtiva === 'criar';

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className="min-h-dvh flex flex-col">
          <UpdateBanner
            update={readyUpdate}
            onDismiss={() => setReadyUpdate(null)}
          />

          {!modoPrancheta && <TopBar />}

          {modoPrancheta ? (
            <main className="w-full flex-1 px-0 pt-0">
              <Suspense fallback={<PaperLoadingShell />}>
                <AbaCriar />
              </Suspense>
            </main>
          ) : (
            <main
              className="mx-auto w-full max-w-lg flex-1 px-4 pt-3"
              style={{ paddingBottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <AnimatePresence mode="wait">
                <m.div
                  key={abaAtiva}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                >
                  <Suspense fallback={<TabLoadingShell />}>
                    {abaAtiva === 'projetos' && <AbaProjetos />}
                    {abaAtiva === 'missoes' && <AbaMissoes />}
                    {abaAtiva === 'guia' && <AbaGuia />}
                  </Suspense>
                </m.div>
              </AnimatePresence>
            </main>
          )}

          <BottomNav />
          <BoasVindasCard />
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}

export default App;
