import { useState } from 'react';
import {
  Cloud,
  CloudCheck,
  CloudOff,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useDriveSyncStore } from '../store/useDriveSyncStore';

function formatSyncTime(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function DriveBackupCard() {
  const status = useDriveSyncStore((s) => s.status);
  const accessToken = useDriveSyncStore((s) => s.accessToken);
  const lastSyncedAt = useDriveSyncStore((s) => s.lastSyncedAt);
  const message = useDriveSyncStore((s) => s.message);
  const connect = useDriveSyncStore((s) => s.connect);
  const disconnect = useDriveSyncStore((s) => s.disconnect);
  const syncNow = useDriveSyncStore((s) => s.syncNow);

  const [showHelp, setShowHelp] = useState(false);

  const isConnected = Boolean(accessToken);
  const isBusy = status === 'conectando' || status === 'sincronizando';
  const timeStr = formatSyncTime(lastSyncedAt);

  return (
    <section
      id="cartao-google-drive"
      className="card-papel rounded-2xl p-4"
      aria-labelledby="titulo-backup-drive"
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: isConnected
              ? 'var(--musgo-suave)'
              : status === 'offline'
                ? 'var(--terracota-suave)'
                : 'var(--primaria-suave)',
            color: isConnected
              ? 'var(--musgo)'
              : status === 'offline'
                ? 'var(--terracota)'
                : 'var(--primaria)',
          }}
          aria-hidden="true"
        >
          {isBusy ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : isConnected && status === 'sincronizado' ? (
            <CloudCheck className="h-5 w-5" />
          ) : status === 'offline' ? (
            <CloudOff className="h-5 w-5" />
          ) : (
            <Cloud className="h-5 w-5" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <h2 id="titulo-backup-drive" className="text-sm font-bold leading-snug">
            Backup no Google Drive
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
            Guarde as plantas na pasta <strong>“TraçoLab - Plantas”</strong> do seu Google Drive sem encher a memória do celular.
          </p>
        </div>
      </div>

      {/* Estado: chave ainda não colocada */}
      {status === 'nao_configurado' && (
        <div className="mt-3">
          <div
            className="rounded-xl border px-3 py-2.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--borda)',
              color: 'var(--texto-suave)',
            }}
          >
            Tudo salvo no celular por enquanto. A conexão com o Google Drive será ativada assim que a chave gratuita do Google for colocada.
          </div>

          <button
            type="button"
            id="botao-ajuda-drive"
            onClick={() => setShowHelp((prev) => !prev)}
            className="mt-2 rounded-xl px-2 py-1.5 text-xs font-semibold transition active:scale-95"
            style={{ color: 'var(--primaria)' }}
          >
            {showHelp ? 'Fechar resumo' : 'Ver como ativar depois'}
          </button>

          {showHelp && (
            <p
              className="mt-1 rounded-xl border p-2.5 text-[11px] leading-relaxed"
              style={{
                borderColor: 'var(--borda)',
                backgroundColor: 'var(--bg-app)',
                color: 'var(--texto-suave)',
              }}
            >
              É só criar uma chave gratuita na sua conta Google com permissão apenas para a pasta do TraçoLab. O passo a passo completo está guardado junto com o projeto.
            </p>
          )}
        </div>
      )}

      {/* Estado: configurado mas desconectado */}
      {status !== 'nao_configurado' && !isConnected && (
        <div className="mt-3 flex flex-col gap-2">
          {message && (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
              {message}
            </p>
          )}
          <button
            id="botao-conectar-drive"
            type="button"
            onClick={() => void connect()}
            disabled={isBusy}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition active:scale-[0.98] disabled:opacity-60"
            style={{
              backgroundColor: 'var(--primaria)',
              color: 'var(--primaria-texto)',
            }}
          >
            <Cloud className="h-4 w-4" aria-hidden="true" />
            <span>{isBusy ? 'Conectando...' : 'Conectar Google Drive'}</span>
          </button>
        </div>
      )}

      {/* Estado: conectado */}
      {isConnected && (
        <div className="mt-3 flex flex-col gap-2.5">
          <div
            className="rounded-xl px-3 py-2 text-xs font-medium"
            style={{
              backgroundColor: status === 'sincronizado' ? 'var(--musgo-suave)' : 'var(--bg-app)',
              color: status === 'sincronizado' ? 'var(--musgo)' : 'var(--texto-suave)',
            }}
          >
            {status === 'sincronizando'
              ? 'Guardando suas plantas na nuvem...'
              : status === 'offline'
                ? 'Sem internet agora. Tudo salvo no celular.'
                : status === 'erro'
                  ? 'Não deu para enviar agora, mas tudo segue salvo no celular.'
                  : timeStr
                    ? `Tudo guardado no Google Drive · às ${timeStr}`
                    : 'Tudo guardado no Google Drive'}
          </div>

          <div className="flex items-center gap-2">
            <button
              id="botao-sincronizar-drive"
              type="button"
              onClick={() => void syncNow()}
              disabled={isBusy}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition active:scale-[0.98] disabled:opacity-60"
              style={{
                backgroundColor: 'var(--primaria)',
                color: 'var(--primaria-texto)',
              }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Sincronizar agora</span>
            </button>

            <button
              id="botao-desconectar-drive"
              type="button"
              onClick={() => void disconnect()}
              disabled={isBusy}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-[0.98]"
              style={{
                borderColor: 'var(--borda)',
                color: 'var(--texto-suave)',
                backgroundColor: 'var(--bg-app)',
              }}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Desconectar</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
