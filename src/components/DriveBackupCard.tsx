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
  const configSource = useDriveSyncStore((s) => s.configSource);
  const lastSyncedAt = useDriveSyncStore((s) => s.lastSyncedAt);
  const pendingCount = useDriveSyncStore((s) => s.pendingCount);
  const message = useDriveSyncStore((s) => s.message);
  const saveConfig = useDriveSyncStore((s) => s.saveConfig);
  const disconnect = useDriveSyncStore((s) => s.disconnect);
  const syncNow = useDriveSyncStore((s) => s.syncNow);

  const [showForm, setShowForm] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [formFeedback, setFormFeedback] = useState('');

  const hasEmbeddedDrive =
    Boolean(String(import.meta.env.VITE_DRIVE_BRIDGE_URL ?? '').trim()) ||
    configSource === 'env';
  const isConnected = Boolean(configSource) || hasEmbeddedDrive;
  const isBusy = status === 'conectando' || status === 'sincronizando';
  const timeStr = formatSyncTime(lastSyncedAt);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormFeedback('');
    const res = await saveConfig(linkInput, codeInput);
    if (res.ok) {
      setShowForm(false);
      setLinkInput('');
      setCodeInput('');
    } else {
      setFormFeedback(res.message);
    }
  };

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
            backgroundColor:
              isConnected && status === 'sincronizado'
                ? 'var(--musgo-suave)'
                : status === 'offline'
                  ? 'var(--terracota-suave)'
                  : 'var(--primaria-suave)',
            color:
              isConnected && status === 'sincronizado'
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
            {hasEmbeddedDrive
              ? 'Cópia automática ligada na pasta TraçoLab - Plantas'
              : 'Cópia no Google Drive'}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
            {hasEmbeddedDrive
              ? 'Suas plantas ficam salvas no celular e vão sozinhas para a nuvem quando tiver internet.'
              : (
                <>
                  Guarde tudo automaticamente na pasta <strong>“TraçoLab - Plantas”</strong> sem encher a memória do celular.
                </>
              )}
          </p>
        </div>
      </div>

      {/* Não configurado ainda (somente quando não veio embutido no build) */}
      {!isConnected && (
        <div className="mt-3 flex flex-col gap-2">
          <div
            className="rounded-xl border px-3 py-2.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--borda)',
              color: 'var(--texto-suave)',
            }}
          >
            Suas plantas já ficam guardadas com segurança neste celular. A cópia automática no Google Drive estará disponível assim que você colar o endereço da pasta da família.
          </div>

          <button
            type="button"
            id="botao-ativar-drive"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition active:scale-[0.98]"
            style={{
              backgroundColor: showForm ? 'var(--bg-app)' : 'var(--primaria)',
              color: showForm ? 'var(--texto)' : 'var(--primaria-texto)',
              border: showForm ? '1px solid var(--borda)' : 'none',
            }}
          >
            <Cloud className="h-4 w-4" aria-hidden="true" />
            <span>{showForm ? 'Fechar formulário' : 'Ativar com endereço da família'}</span>
          </button>

          {showForm && (
            <form
              onSubmit={handleSave}
              className="flex flex-col gap-2 rounded-2xl border p-3"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--borda)',
              }}
            >
              <div>
                <label htmlFor="drive-link" className="text-[11px] font-bold">
                  Endereço da pasta no Google Drive
                </label>
                <input
                  id="drive-link"
                  type="url"
                  required
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/..."
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-superficie)',
                    borderColor: 'var(--borda)',
                    color: 'var(--texto)',
                  }}
                />
              </div>

              <div>
                <label htmlFor="drive-codigo" className="text-[11px] font-bold">
                  Código da família
                </label>
                <input
                  id="drive-codigo"
                  type="password"
                  required
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Ex.: casa-azer-2027"
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-superficie)',
                    borderColor: 'var(--borda)',
                    color: 'var(--texto)',
                  }}
                />
              </div>

              {formFeedback && (
                <p className="text-[11px] font-semibold" style={{ color: 'var(--terracota)' }}>
                  {formFeedback}
                </p>
              )}

              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[44px] w-full rounded-xl px-4 py-2 text-xs font-bold transition active:scale-[0.98] disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--musgo)',
                  color: '#FFFFFF',
                }}
              >
                {isBusy ? 'Testando conexão...' : 'Salvar e ligar cópia'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Conectado */}
      {isConnected && (
        <div className="mt-3 flex flex-col gap-2.5">
          <div
            className="rounded-xl px-3 py-2 text-xs font-semibold"
            style={{
              backgroundColor:
                status === 'sincronizado'
                  ? 'var(--musgo-suave)'
                  : status === 'offline'
                    ? 'var(--terracota-suave)'
                    : 'var(--bg-app)',
              color:
                status === 'sincronizado'
                  ? 'var(--musgo)'
                  : status === 'offline'
                    ? 'var(--terracota)'
                    : 'var(--texto-suave)',
            }}
          >
            {status === 'sincronizando'
              ? 'Guardando no Drive...'
              : status === 'offline'
                ? pendingCount > 0
                  ? `Salvo no celular (${pendingCount} ${pendingCount === 1 ? 'pendente' : 'pendentes'} — envia quando tiver internet)`
                  : 'Salvo no celular (envia quando tiver internet)'
                : status === 'erro'
                  ? message || 'Não deu para enviar agora, mas tudo segue salvo no celular.'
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
              <RefreshCw
                className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Sincronizar agora</span>
            </button>

            {configSource === 'local' && (
              <button
                id="botao-desconectar-drive"
                type="button"
                onClick={disconnect}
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
            )}
          </div>
        </div>
      )}
    </section>
  );
}
