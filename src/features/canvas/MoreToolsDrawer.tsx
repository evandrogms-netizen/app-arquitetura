import { useEffect } from 'react';
import {
  CheckSquare,
  FileImage,
  FilePlus2,
  HelpCircle,
  Moon,
  Pencil,
  Ruler,
  Stamp,
  Sun,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface MoreToolsDrawerProps {
  open: boolean;
  onClose: () => void;
  estaEscuro: boolean;
  sunEnabled: boolean;
  showDimensions: boolean;
  apelido: string;
  onOpenPrint: () => void;
  onOpenReview: () => void;
  onToggleSun: () => void;
  onToggleDimensions: () => void;
  onOpenMeasures: () => void;
  onToggleTheme: () => void;
  onEditStamp: () => void;
  onRename: () => void;
  onNewSheet: () => void;
}

/** Gaveta limpa "Mais opções" da prancheta 2D, extraída de AbaCriar.tsx */
export function MoreToolsDrawer({
  open,
  onClose,
  estaEscuro,
  sunEnabled,
  showDimensions,
  apelido,
  onOpenPrint,
  onOpenReview,
  onToggleSun,
  onToggleDimensions,
  onOpenMeasures,
  onToggleTheme,
  onEditStamp,
  onRename,
  onNewSheet,
}: MoreToolsDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-40 flex items-end justify-center">
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/40"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Mais opções da prancheta"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="relative z-10 w-full max-w-lg rounded-t-3xl border-t p-4 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-superficie)',
              borderColor: 'var(--borda)',
              paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))',
            }}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full" style={{ backgroundColor: 'var(--borda-forte)' }} />
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold">Mais opções</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar mais opções"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl"
                style={{ color: 'var(--texto-suave)' }}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <button
                id="menu-prancha-gif"
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPrint();
                }}
                className="flex min-h-[50px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-sm font-bold shadow-sm transition active:scale-[0.99]"
                style={{ backgroundColor: 'var(--terracota)', color: '#FFFFFF' }}
              >
                <FileImage className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="flex-1">Prancha Pronta &amp; GIF</span>
              </button>

              <button
                id="menu-analisar"
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReview();
                }}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl border px-3.5 text-left text-xs font-bold transition active:scale-[0.99]"
                style={{
                  backgroundColor: 'var(--musgo-suave)',
                  borderColor: 'color-mix(in srgb, var(--musgo) 30%, transparent)',
                  color: 'var(--musgo)',
                }}
              >
                <CheckSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1">Analisar minha planta</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  id="menu-sol"
                  type="button"
                  onClick={() => {
                    onToggleSun();
                    onClose();
                  }}
                  className="flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 text-left text-xs font-bold active:scale-[0.98]"
                  style={{
                    backgroundColor: sunEnabled ? 'var(--terracota-suave)' : 'var(--bg-app)',
                    borderColor: sunEnabled ? 'var(--terracota)' : 'var(--borda)',
                    color: sunEnabled ? 'var(--terracota)' : 'var(--texto)',
                  }}
                >
                  <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="leading-tight">
                    Simulador de Sol
                    <span className="block text-[10px] font-medium opacity-80">
                      {sunEnabled ? 'Ligado' : 'Desligado'}
                    </span>
                  </span>
                </button>

                <button
                  id="menu-medidas"
                  type="button"
                  onClick={() => {
                    onToggleDimensions();
                    onClose();
                  }}
                  className="flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 text-left text-xs font-bold active:scale-[0.98]"
                  style={{
                    backgroundColor: showDimensions ? 'var(--primaria-suave)' : 'var(--bg-app)',
                    borderColor: showDimensions ? 'var(--primaria)' : 'var(--borda)',
                    color: showDimensions ? 'var(--primaria)' : 'var(--texto)',
                  }}
                >
                  <Ruler className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="leading-tight">
                    Medidas na planta
                    <span className="block text-[10px] font-medium opacity-80">
                      {showDimensions ? 'Visíveis' : 'Escondidas'}
                    </span>
                  </span>
                </button>

                <button
                  id="menu-cola-medidas"
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMeasures();
                  }}
                  className="flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 text-left text-xs font-bold active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda)',
                    color: 'var(--texto)',
                  }}
                >
                  <HelpCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
                  <span>Cola de medidas</span>
                </button>

                <button
                  id="menu-tema"
                  type="button"
                  onClick={() => {
                    onToggleTheme();
                    onClose();
                  }}
                  className="flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 text-left text-xs font-bold active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda)',
                    color: 'var(--texto)',
                  }}
                >
                  {estaEscuro ? (
                    <Sun className="h-4 w-4 shrink-0" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4 shrink-0" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
                  )}
                  <span className="leading-tight">
                    {estaEscuro ? 'Modo Papel' : 'Planta Azul Escuro'}
                  </span>
                </button>

                <button
                  id="menu-carimbo"
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditStamp();
                  }}
                  className="flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 text-left text-xs font-bold active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda)',
                    color: 'var(--texto)',
                  }}
                >
                  <Stamp className="h-4 w-4 shrink-0" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
                  <span className="truncate">Carimbo ({apelido || 'Editar'})</span>
                </button>

                <button
                  id="menu-renomear"
                  type="button"
                  onClick={() => {
                    onClose();
                    onRename();
                  }}
                  className="flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 text-left text-xs font-bold active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda)',
                    color: 'var(--texto)',
                  }}
                >
                  <Pencil className="h-4 w-4 shrink-0" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
                  <span>Renomear folha</span>
                </button>
              </div>

              <button
                id="menu-nova-folha"
                type="button"
                onClick={() => {
                  onClose();
                  onNewSheet();
                }}
                className="mt-1 flex min-h-[48px] w-full items-center gap-3 rounded-2xl border px-3.5 text-left text-xs font-bold transition active:scale-[0.99]"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'color-mix(in srgb, var(--terracota) 35%, transparent)',
                  color: 'var(--terracota)',
                }}
              >
                <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Nova folha em branco</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
