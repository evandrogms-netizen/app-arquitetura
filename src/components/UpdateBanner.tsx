import { useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import {
  applyReadyAppUpdate,
  type ReadyAppUpdate,
} from '../services/otaUpdater';
import { useFloorplanStore } from '../store/useFloorplanStore';

interface UpdateBannerProps {
  update: ReadyAppUpdate | null;
  onDismiss: () => void;
}

export function UpdateBanner({ update, onDismiss }: UpdateBannerProps) {
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState('');

  if (!update) return null;

  const handleApply = async () => {
    setApplyError('');
    setApplying(true);
    try {
      await useFloorplanStore.getState().saveNow();
      await applyReadyAppUpdate(update.bundle);
    } catch {
      setApplying(false);
      setApplyError('Não deu para atualizar agora. Tente de novo em instantes.');
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-2 right-3 left-3 z-50 mx-auto max-w-md rounded-2xl border p-3 shadow-lg"
      style={{
        backgroundColor: 'var(--musgo)',
        borderColor: 'var(--musgo)',
        color: '#FFFFFF',
        top: 'max(0.5rem, env(safe-area-inset-top, 0px))',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => void handleApply()}
          disabled={applying}
          className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          {applying ? (
            <RefreshCw className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <span className="min-w-0">
            <span className="block text-xs font-bold leading-snug">
              {applying
                ? 'Atualizando o TraçoLab...'
                : 'Novidades do TraçoLab prontas! Toque para atualizar'}
            </span>
            {applyError ? (
              <span className="block text-[11px] opacity-95">
                {applyError}
              </span>
            ) : (
              update.notes &&
              !applying && (
                <span className="block truncate text-[11px] opacity-90">
                  {update.notes}
                </span>
              )
            )}
          </span>
        </button>

        {!applying && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Atualizar mais tarde"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
