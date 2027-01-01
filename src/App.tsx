import { useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { BoasVindasCard } from './components/BoasVindasCard';
import { AbaCriar } from './components/AbaCriar';
import { AbaProjetos } from './components/AbaProjetos';
import { AbaMissoes } from './components/AbaMissoes';
import { AbaGuia } from './components/AbaGuia';
import { useAppStore } from './store/useAppStore';
import { useFloorplanStore } from './store/useFloorplanStore';

export function App() {
  const abaAtiva = useAppStore((s) => s.abaAtiva);
  const hydrateLastProject = useFloorplanStore((s) => s.hydrateLastProject);

  useEffect(() => {
    void hydrateLastProject();
  }, [hydrateLastProject]);

  const modoPrancheta = abaAtiva === 'criar';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh flex flex-col">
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
