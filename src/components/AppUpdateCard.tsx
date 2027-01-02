import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CheckCircle2, Download, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import {
  APK_DOWNLOAD_URL,
  applyReadyAppUpdate,
  checkForAppUpdateDetailed,
  getCurrentAppVersion,
  type ReadyAppUpdate,
} from '../services/otaUpdater';
import { useFloorplanStore } from '../store/useFloorplanStore';

type CardState =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'applying'
  | 'up-to-date'
  | 'new-apk'
  | 'error';

export function AppUpdateCard() {
  const currentVersion = getCurrentAppVersion();
  const isNative = Capacitor.isNativePlatform();
  const [state, setState] = useState<CardState>('idle');
  const [feedback, setFeedback] = useState('');
  const [readyUpdate, setReadyUpdate] = useState<ReadyAppUpdate | null>(null);

  const handleCheckOrApply = async () => {
    if (state === 'new-apk' && !isNative) {
      window.location.reload();
      return;
    }

    if (state === 'ready' && readyUpdate) {
      setState('applying');
      setFeedback('Aplicando novidades...');
      try {
        await useFloorplanStore.getState().saveNow();
        await applyReadyAppUpdate(readyUpdate.bundle);
      } catch {
        setState('error');
        setFeedback('Não deu para reiniciar agora. Feche e abra o aplicativo.');
      }
      return;
    }

    setState('checking');
    setFeedback('Verificando...');
    const result = await checkForAppUpdateDetailed((phase) => {
      if (phase === 'downloading') {
        setState('downloading');
        setFeedback('Baixando novidades...');
      }
    });

    if (result.status === 'ready') {
      setReadyUpdate(result.update);
      setState('ready');
      setFeedback(
        result.update.notes
          ? `Versão ${result.update.version} pronta: ${result.update.notes}`
          : `Versão ${result.update.version} pronta — toque para reiniciar`,
      );
      return;
    }

    if (result.status === 'up-to-date') {
      setState('up-to-date');
      setFeedback('Seu TraçoLab já está na versão mais nova');
      return;
    }

    if (result.status === 'new-apk-available') {
      setState('new-apk');
      setFeedback(
        isNative
          ? `Nova versão ${result.version} disponível! Toque em "Baixar instalador" abaixo.`
          : `Nova versão ${result.version} disponível! Toque em "Recarregar página" para atualizar.`,
      );
      return;
    }

    setState('error');
    setFeedback(result.message);
  };

  const isBusy = state === 'checking' || state === 'downloading' || state === 'applying';

  const buttonLabel =
    state === 'checking'
      ? 'Verificando...'
      : state === 'downloading'
        ? 'Baixando novidades...'
        : state === 'applying'
          ? 'Reiniciando...'
          : state === 'ready'
            ? 'Atualização pronta — tocar para reiniciar'
            : state === 'new-apk' && !isNative
              ? 'Recarregar página'
              : 'Procurar atualização';

  return (
    <section
      id="cartao-atualizacao-app"
      className="card-papel rounded-2xl p-4"
      aria-labelledby="titulo-atualizacao-app"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor:
                state === 'ready' || state === 'up-to-date'
                  ? 'var(--musgo-suave)'
                  : 'var(--primaria-suave)',
              color:
                state === 'ready' || state === 'up-to-date'
                  ? 'var(--musgo)'
                  : 'var(--primaria)',
            }}
            aria-hidden="true"
          >
            {state === 'ready' ? (
              <Sparkles className="h-5 w-5" />
            ) : state === 'up-to-date' ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <RefreshCw className={`h-5 w-5 ${isBusy ? 'animate-spin' : ''}`} />
            )}
          </span>
          <div>
            <h2 id="titulo-atualizacao-app" className="text-sm font-bold leading-snug">
              Versão do aplicativo
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--texto-suave)' }}>
              Instalada agora:{' '}
              <span className="numero-medida font-bold" style={{ color: 'var(--texto)' }}>
                v{currentVersion}
              </span>
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          aria-live="polite"
          className="mt-3 rounded-xl px-3 py-2 text-xs font-semibold leading-relaxed"
          style={{
            backgroundColor:
              state === 'ready' || state === 'up-to-date'
                ? 'var(--musgo-suave)'
                : state === 'error'
                  ? 'var(--terracota-suave)'
                  : 'var(--bg-app)',
            color:
              state === 'ready' || state === 'up-to-date'
                ? 'var(--musgo)'
                : state === 'error'
                  ? 'var(--terracota)'
                  : 'var(--texto-suave)',
          }}
        >
          {feedback}
        </p>
      )}

      <div className="mt-3 flex flex-col gap-2">
        <button
          id="botao-procurar-atualizacao"
          type="button"
          onClick={() => void handleCheckOrApply()}
          disabled={isBusy}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition active:scale-[0.98] disabled:opacity-70"
          style={{
            backgroundColor: state === 'ready' ? 'var(--musgo)' : 'var(--primaria)',
            color: state === 'ready' ? '#FFFFFF' : 'var(--primaria-texto)',
          }}
        >
          {isBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : state === 'ready' ? (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{buttonLabel}</span>
        </button>

        {isNative && (
          <a
            id="link-baixar-apk-atualizacao"
            href={APK_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--borda)',
              color: 'var(--primaria)',
            }}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Baixar instalador mais recente</span>
          </a>
        )}
      </div>
    </section>
  );
}
