import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { BoasVindasCard } from './components/BoasVindasCard';
import { UpdateBanner } from './components/UpdateBanner';
import { AbaCriar } from './components/AbaCriar';
import { AbaProjetos } from './components/AbaProjetos';
import { AbaMissoes } from './components/AbaMissoes';
import { AbaGuia } from './components/AbaGuia';
import { DownloadLandingPage } from './pages/DownloadLandingPage';
import { useAppStore } from './store/useAppStore';
import { useFloorplanStore } from './store/useFloorplanStore';
import { useDriveSyncStore } from './store/useDriveSyncStore';
import {
  checkForAppUpdate,
  type ReadyAppUpdate,
} from './services/otaUpdater';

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
    void checkForAppUpdate().then((update) => {
      if (active && update) {
        setReadyUpdate(update);
      }
    });
    return () => {
      active = false;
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
      <MotionConfig reducedMotion="user">
        <DownloadLandingPage onOpenWebApp={handleOpenWebApp} />
      </MotionConfig>
    );
  }

  const modoPrancheta = abaAtiva === 'criar';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh flex flex-col">
        <UpdateBanner
          update={readyUpdate}
          onDismiss={() => setReadyUpdate(null)}
        />

        {!modoPrancheta && <TopBar />}

        {modoPrancheta ? (
          <main className="w-full flex-1 px-0 pt-0">
            <AbaCriar />
          </main>
        ) : (
          <main
            className="mx-auto w-full max-w-lg flex-1 px-4 pt-3"
            style={{ paddingBottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={abaAtiva}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                {abaAtiva === 'projetos' && <AbaProjetos />}
                {abaAtiva === 'missoes' && <AbaMissoes />}
                {abaAtiva === 'guia' && <AbaGuia />}
              </motion.div>
            </AnimatePresence>
          </main>
        )}

        <BottomNav />
        <BoasVindasCard />
      </div>
    </MotionConfig>
  );
}

export default App;
