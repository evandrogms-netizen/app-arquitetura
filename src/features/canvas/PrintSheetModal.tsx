import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CloudUpload, Download, FileText, Film, Share2, X } from 'lucide-react';
import {
  getProjectFloors,
  type FloorplanProject,
} from '../../types/floorplan';
import { useDriveSyncStore } from '../../store/useDriveSyncStore';
import {
  buildFloorSheetProject,
  buildPrintSheetBlob,
  buildPrintSheetPdfBlob,
  downloadPrintSheetPdf,
  downloadPrintSheetPng,
  renderPrintSheetCanvas,
  sharePrintSheet,
  type PrintFloorSelection,
  type SheetStyle,
} from './PrintSheetExporter';
import {
  downloadGifBlob,
  generateConstructionTimelapseGif,
  shareGifBlob,
} from './TimelapseExporter';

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
  const allFloors = useMemo(() => getProjectFloors(project), [project]);
  const [style, setStyle] = useState<SheetStyle>('papel');
  const [floorSelection, setFloorSelection] = useState<PrintFloorSelection>(() =>
    allFloors.length > 1 ? 'all' : 1,
  );
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const [gifBusy, setGifBusy] = useState(false);
  const [gifProgress, setGifProgress] = useState(0);
  const [gifResult, setGifResult] = useState<{
    blob: Blob;
    fileName: string;
    objectUrl: string;
  } | null>(null);

  const previewFloor = useMemo(() => {
    if (floorSelection === 'all') return allFloors[0];
    return allFloors.find((f) => f.level === floorSelection) ?? allFloors[0];
  }, [allFloors, floorSelection]);

  const previewProject = useMemo(
    () => buildFloorSheetProject(project, previewFloor),
    [project, previewFloor],
  );

  const previewUrl = useMemo(() => {
    if (!open) return '';
    const floorLabel = allFloors.length > 1 ? `${previewFloor.level}º andar` : undefined;
    const canvas = renderPrintSheetCanvas(previewProject, authorName, style, floorLabel);
    try {
      return canvas.toDataURL('image/png');
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }, [open, allFloors.length, previewFloor.level, previewProject, authorName, style]);

  useEffect(() => {
    return () => {
      if (gifResult?.objectUrl) {
        URL.revokeObjectURL(gifResult.objectUrl);
      }
    };
  }, [gifResult]);

  const handleClose = useCallback(() => {
    setGifResult(null);
    setStatusMsg('');
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleClose]);

  const handleStyleChange = (nextStyle: SheetStyle) => {
    if (nextStyle === style) return;
    setStyle(nextStyle);
    setGifResult(null);
    setStatusMsg('');
  };

  const handleFloorChange = (nextFloor: PrintFloorSelection) => {
    if (nextFloor === floorSelection) return;
    setFloorSelection(nextFloor);
    setGifResult(null);
    setStatusMsg('');
  };

  const handlePng = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      const outcome = await downloadPrintSheetPng(
        project,
        authorName,
        style,
        previewFloor.level,
      );
      setStatusMsg(
        outcome === 'saved-gallery'
          ? 'Foto salva na galeria!'
          : outcome === 'saved-documents'
            ? 'Salvo em Documentos!'
            : outcome === 'shared'
              ? 'Imagem pronta para salvar ou enviar.'
              : 'Imagem baixada com sucesso.',
      );
    } catch {
      setStatusMsg('Não foi possível baixar a imagem agora.');
    } finally {
      setBusy(false);
    }
  };

  const handlePdf = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      const outcome = await downloadPrintSheetPdf(
        project,
        authorName,
        style,
        floorSelection,
      );
      setStatusMsg(
        outcome === 'saved-documents'
          ? 'PDF salvo em Documentos!'
          : outcome === 'shared'
            ? 'Folha A4 pronta para salvar ou imprimir.'
            : 'Folha A4 pronta para imprimir.',
      );
    } catch {
      setStatusMsg('Não foi possível gerar a folha A4 agora.');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      const outcome = await sharePrintSheet(
        project,
        authorName,
        style,
        previewFloor.level,
      );
      setStatusMsg(
        outcome === 'shared'
          ? 'Prancha enviada para compartilhar.'
          : 'Imagem baixada para você enviar à família.',
      );
    } catch {
      // Usuário pode ter cancelado.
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
        previewFloor.level,
      );
      const res = await uploadSheet(blob, fileName, mimeType);
      setStatusMsg(res.message);
    } catch {
      setStatusMsg('Não foi possível enviar para o Google Drive agora.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePdfToDrive = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      const { blob, fileName, mimeType } = await buildPrintSheetPdfBlob(
        project,
        authorName,
        style,
        floorSelection,
      );
      const res = await uploadSheet(blob, fileName, mimeType);
      setStatusMsg(res.message);
    } catch {
      setStatusMsg('Não foi possível enviar o PDF para o Google Drive agora.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGif = async () => {
    setGifBusy(true);
    setGifProgress(0);
    setStatusMsg('');
    try {
      const result = await generateConstructionTimelapseGif(
        previewProject,
        authorName,
        style,
        (pct) => setGifProgress(pct),
      );
      setGifResult(result);
      setStatusMsg('Animação pronta! Já pode baixar ou compartilhar.');
    } catch {
      setStatusMsg('Não foi possível criar a animação agora.');
    } finally {
      setGifBusy(false);
    }
  };

  const handleDownloadGif = async () => {
    if (!gifResult) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const outcome = await downloadGifBlob(
        gifResult.blob,
        gifResult.fileName,
        project.nome,
      );
      setStatusMsg(
        outcome === 'shared'
          ? 'Animação pronta para salvar ou enviar.'
          : 'Animação baixada com sucesso.',
      );
    } catch {
      setStatusMsg('Não foi possível baixar a animação agora.');
    } finally {
      setBusy(false);
    }
  };

  const handleShareGif = async () => {
    if (!gifResult) return;
    setBusy(true);
    try {
      const outcome = await shareGifBlob(
        gifResult.blob,
        gifResult.fileName,
        project.nome,
      );
      setStatusMsg(
        outcome === 'shared'
          ? 'Animação enviada para compartilhar.'
          : 'Animação baixada para mandar à família!',
      );
    } catch {
      // Usuário pode ter cancelado.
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
          style={{
            backgroundColor: 'rgba(19, 41, 61, 0.5)',
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
          }}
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
            style={{
              paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
            }}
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
                onClick={handleClose}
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
                onClick={() => handleStyleChange('papel')}
                className="min-h-[44px] rounded-xl py-2 text-xs font-bold transition active:scale-95"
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
                onClick={() => handleStyleChange('blueprint')}
                className="min-h-[44px] rounded-xl py-2 text-xs font-bold transition active:scale-95"
                style={{
                  backgroundColor: style === 'blueprint' ? 'var(--primaria)' : 'transparent',
                  color: style === 'blueprint' ? 'var(--primaria-texto)' : 'var(--texto-suave)',
                }}
              >
                Planta Azul
              </button>
            </div>

            {allFloors.length > 1 && (
              <div
                className="mb-3 flex flex-wrap items-center gap-1.5 rounded-2xl border p-1"
                style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--borda)' }}
                role="group"
                aria-label="Escolher andares para imprimir"
              >
                <button
                  type="button"
                  id="prancha-todos-andares"
                  onClick={() => handleFloorChange('all')}
                  aria-pressed={floorSelection === 'all'}
                  className="min-h-[44px] flex-1 rounded-xl px-2.5 text-[11px] font-bold whitespace-nowrap transition active:scale-95"
                  style={{
                    backgroundColor: floorSelection === 'all' ? 'var(--primaria)' : 'transparent',
                    color: floorSelection === 'all' ? 'var(--primaria-texto)' : 'var(--texto-suave)',
                  }}
                >
                  Todos os andares
                </button>
                {allFloors.map((f) => {
                  const selected = floorSelection === f.level;
                  return (
                    <button
                      key={`sheet-floor-${f.level}`}
                      type="button"
                      id={`prancha-andar-${f.level}`}
                      onClick={() => handleFloorChange(f.level)}
                      aria-pressed={selected}
                      className="numero-medida inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl px-2 text-xs font-bold transition active:scale-95"
                      style={{
                        backgroundColor: selected ? 'var(--primaria)' : 'transparent',
                        color: selected ? 'var(--primaria-texto)' : 'var(--texto-suave)',
                      }}
                    >
                      {f.level}º
                    </button>
                  );
                })}
              </div>
            )}

            {/* Prévia da prancha ou da animação pronta */}
            <div
              className="mb-3 overflow-hidden rounded-2xl border"
              style={{ borderColor: 'var(--borda-forte)', backgroundColor: 'var(--bg-app)' }}
            >
              {gifResult ? (
                <img
                  src={gifResult.objectUrl}
                  alt={`Animação da construção de ${project.nome}`}
                  className="block h-auto w-full"
                />
              ) : (
                previewUrl && (
                  <img
                    src={previewUrl}
                    alt={`Prévia da prancha ${project.nome} assinada por ${authorName || 'Autor livre'}`}
                    className="block h-auto w-full"
                  />
                )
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

            {/* Botões de ação */}
            <div className="flex flex-col gap-2">
              {gifResult ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="botao-baixar-gif"
                    type="button"
                    onClick={() => void handleDownloadGif()}
                    disabled={busy || gifBusy}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                    style={{ backgroundColor: 'var(--terracota)', color: '#FFFFFF' }}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Baixar animação</span>
                  </button>
                  <button
                    id="botao-compartilhar-gif"
                    type="button"
                    onClick={() => void handleShareGif()}
                    disabled={busy || gifBusy}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                    style={{ backgroundColor: 'var(--musgo)', color: '#FFFFFF' }}
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>Compartilhar animação</span>
                  </button>
                </div>
              ) : null}

              <button
                id="botao-criar-gif"
                type="button"
                onClick={() => void handleCreateGif()}
                disabled={gifBusy || busy}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition active:scale-[0.98] disabled:opacity-70"
                style={{
                  backgroundColor: 'var(--terracota-suave)',
                  borderColor: 'color-mix(in srgb, var(--terracota) 35%, transparent)',
                  color: 'var(--terracota)',
                }}
              >
                <Film className="h-4 w-4" aria-hidden="true" />
                <span>
                  {gifBusy
                    ? `Montando animação... ${gifProgress}%`
                    : gifResult
                      ? 'Criar animação de novo'
                      : 'Criar animação da obra'}
                </span>
              </button>

              <button
                id="botao-baixar-png"
                type="button"
                onClick={() => void handlePng()}
                disabled={busy || gifBusy}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--primaria)',
                  color: 'var(--primaria-texto)',
                }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Baixar imagem</span>
              </button>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  id="botao-salvar-prancha-drive"
                  type="button"
                  onClick={() => void handleSaveToDrive()}
                  disabled={busy || gifBusy}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda-forte)',
                    color: 'var(--primaria)',
                  }}
                >
                  <CloudUpload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Salvar imagem (PNG) no Drive</span>
                </button>

                <button
                  id="botao-salvar-pdf-drive"
                  type="button"
                  onClick={() => void handleSavePdfToDrive()}
                  disabled={busy || gifBusy}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda-forte)',
                    color: 'var(--terracota)',
                  }}
                >
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Salvar PDF no Drive</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  id="botao-baixar-pdf"
                  type="button"
                  onClick={() => void handlePdf()}
                  disabled={busy || gifBusy}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda-forte)',
                    color: 'var(--texto)',
                  }}
                >
                  <FileText className="h-4 w-4 shrink-0" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
                  <span>{busy ? 'Gerando...' : 'Baixar folha A4 para imprimir'}</span>
                </button>

                <button
                  id="botao-compartilhar-prancha"
                  type="button"
                  onClick={() => void handleShare()}
                  disabled={busy || gifBusy}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: 'var(--musgo-suave)',
                    borderColor: 'color-mix(in srgb, var(--musgo) 35%, transparent)',
                    color: 'var(--musgo)',
                  }}
                >
                  <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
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
