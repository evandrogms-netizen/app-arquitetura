import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CloudUpload, Download, FileText, Share2, X } from 'lucide-react';
import type { FloorplanProject } from '../../types/floorplan';
import { useDriveSyncStore } from '../../store/useDriveSyncStore';
import {
  buildPrintSheetBlob,
  downloadPrintSheetPdf,
  downloadPrintSheetPng,
  renderPrintSheetCanvas,
  sharePrintSheet,
  type SheetStyle,
} from './PrintSheetExporter';

interface PrintSheetModalProps {
  open: boolean;
  onClose: () => void;
  project: FloorplanProject;
  authorName: string;
}

export function PrintSheetModal({
  open,
  onClose,
  project,
  authorName,
}: PrintSheetModalProps) {
  const uploadSheet = useDriveSyncStore((s) => s.uploadSheet);
  const [style, setStyle] = useState<SheetStyle>('papel');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setStatusMsg('');
    const canvas = renderPrintSheetCanvas(project, authorName, style);
    setPreviewUrl(canvas.toDataURL('image/png'));
  }, [open, project, authorName, style]);

  const handlePng = () => {
    downloadPrintSheetPng(project, authorName, style);
    setStatusMsg('Imagem baixada com sucesso.');
  };

  const handlePdf = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      await downloadPrintSheetPdf(project, authorName, style);
      setStatusMsg('PDF A4 pronto para imprimir.');
    } catch {
      setStatusMsg('Não foi possível gerar o PDF agora.');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      const outcome = await sharePrintSheet(project, authorName, style);
      setStatusMsg(
        outcome === 'shared'
          ? 'Prancha enviada para compartilhar.'
          : 'Imagem baixada para você enviar à família.',
      );
    } catch {
      // Usuário pode ter cancelado o compartilhamento.
    } finally {
      setBusy(false);
    }
  };

  const handleSaveToDrive = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      const { blob, fileName, mimeType } = await buildPrintSheetBlob(
        project,
        authorName,
        style,
      );
      const res = await uploadSheet(blob, fileName, mimeType);
      setStatusMsg(res.message);
    } catch {
      setStatusMsg('Não foi possível enviar para o Google Drive agora.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="prancha-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center"
          style={{ backgroundColor: 'rgba(19, 41, 61, 0.5)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-modal-prancha"
        >
          <motion.div
            key="prancha-content"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="card-papel flex max-h-[92dvh] w-full max-w-md flex-col overflow-y-auto rounded-3xl p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 id="titulo-modal-prancha" className="text-base font-bold">
                  Prancha pronta
                </h2>
                <p className="text-xs" style={{ color: 'var(--texto-suave)' }}>
                  Arquiteto(a): <strong>{authorName || 'Autor livre'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar prancha pronta"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ color: 'var(--texto-suave)' }}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Alternância Papel Técnico / Planta Azul */}
            <div
              className="mb-3 grid grid-cols-2 gap-1.5 rounded-2xl border p-1"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--borda)' }}
            >
              <button
                type="button"
                id="estilo-prancha-papel"
                onClick={() => setStyle('papel')}
                className="rounded-xl py-2 text-xs font-bold transition active:scale-95"
                style={{
                  backgroundColor: style === 'papel' ? 'var(--primaria)' : 'transparent',
                  color: style === 'papel' ? 'var(--primaria-texto)' : 'var(--texto-suave)',
                }}
              >
                Papel Técnico
              </button>
              <button
                type="button"
                id="estilo-prancha-blueprint"
                onClick={() => setStyle('blueprint')}
                className="rounded-xl py-2 text-xs font-bold transition active:scale-95"
                style={{
                  backgroundColor: style === 'blueprint' ? 'var(--primaria)' : 'transparent',
                  color: style === 'blueprint' ? 'var(--primaria-texto)' : 'var(--texto-suave)',
                }}
              >
                Planta Azul
              </button>
            </div>

            {/* Prévia da prancha */}
            <div
              className="mb-3 overflow-hidden rounded-2xl border"
              style={{ borderColor: 'var(--borda-forte)', backgroundColor: 'var(--bg-app)' }}
            >
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt={`Prévia da prancha ${project.nome} assinada por ${authorName || 'Autor livre'}`}
                  className="block h-auto w-full"
                />
              )}
            </div>

            {statusMsg && (
              <p
                className="mb-2.5 rounded-xl px-3 py-2 text-center text-xs font-semibold leading-snug"
                style={{ backgroundColor: 'var(--musgo-suave)', color: 'var(--musgo)' }}
              >
                {statusMsg}
              </p>
            )}

            {/* Botões grandes de exportação */}
            <div className="flex flex-col gap-2">
              <button
                id="botao-baixar-png"
                type="button"
                onClick={handlePng}
                disabled={busy}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--primaria)',
                  color: 'var(--primaria-texto)',
                }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Baixar Imagem (PNG)</span>
              </button>

              <button
                id="botao-salvar-prancha-drive"
                type="button"
                onClick={() => void handleSaveToDrive()}
                disabled={busy}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--borda-forte)',
                  color: 'var(--primaria)',
                }}
              >
                <CloudUpload className="h-4 w-4" aria-hidden="true" />
                <span>Salvar no Google Drive</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  id="botao-baixar-pdf"
                  type="button"
                  onClick={() => void handlePdf()}
                  disabled={busy}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda-forte)',
                    color: 'var(--texto)',
                  }}
                >
                  <FileText className="h-4 w-4" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
                  <span>{busy ? 'Gerando...' : 'Baixar PDF (A4)'}</span>
                </button>

                <button
                  id="botao-compartilhar-prancha"
                  type="button"
                  onClick={() => void handleShare()}
                  disabled={busy}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--musgo-suave)',
                    borderColor: 'color-mix(in srgb, var(--musgo) 35%, transparent)',
                    color: 'var(--musgo)',
                  }}
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>Compartilhar</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
