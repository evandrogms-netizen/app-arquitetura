import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrickWall,
  Crosshair,
  DoorOpen,
  FilePlus2,
  Hand,
  Moon,
  Paintbrush,
  Redo2,
  Ruler,
  Stamp,
  Sun,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FloorplanCanvas } from '../features/canvas/FloorplanCanvas';
import {
  OpeningContextBar,
  RoomContextBar,
  WallContextBar,
} from '../features/canvas/ContextualBars';
import { formatAreaM2 } from '../features/canvas/geometry';
import { useAppStore } from '../store/useAppStore';
import { useFloorplanStore } from '../store/useFloorplanStore';
import type { ToolId } from '../types/floorplan';

interface ViewportApi {
  zoomIn: () => void;
  zoomOut: () => void;
  recenter: () => void;
}

export function AbaCriar() {
  const tema = useAppStore((s) => s.tema);
  const apelido = useAppStore((s) => s.apelido);
  const alternarTema = useAppStore((s) => s.alternarTema);
  const abrirEdicaoApelido = useAppStore((s) => s.abrirEdicaoApelido);

  const nome = useFloorplanStore((s) => s.nome);
  const setNome = useFloorplanStore((s) => s.setNome);
  const rooms = useFloorplanStore((s) => s.rooms);
  const walls = useFloorplanStore((s) => s.walls);
  const openings = useFloorplanStore((s) => s.openings);
  const activeTool = useFloorplanStore((s) => s.activeTool);
  const setActiveTool = useFloorplanStore((s) => s.setActiveTool);
  const showDimensions = useFloorplanStore((s) => s.showDimensions);
  const toggleDimensions = useFloorplanStore((s) => s.toggleDimensions);
  const selectedWallId = useFloorplanStore((s) => s.selectedWallId);
  const selectedOpeningId = useFloorplanStore((s) => s.selectedOpeningId);
  const selectedRoomId = useFloorplanStore((s) => s.selectedRoomId);
  const clearSelection = useFloorplanStore((s) => s.clearSelection);
  const deleteWall = useFloorplanStore((s) => s.deleteWall);
  const flipOpening = useFloorplanStore((s) => s.flipOpening);
  const resizeOpening = useFloorplanStore((s) => s.resizeOpening);
  const cycleOpeningType = useFloorplanStore((s) => s.cycleOpeningType);
  const deleteOpening = useFloorplanStore((s) => s.deleteOpening);
  const updateRoom = useFloorplanStore((s) => s.updateRoom);
  const undo = useFloorplanStore((s) => s.undo);
  const redo = useFloorplanStore((s) => s.redo);
  const pastCount = useFloorplanStore((s) => s.past.length);
  const futureCount = useFloorplanStore((s) => s.future.length);
  const saveStatus = useFloorplanStore((s) => s.saveStatus);
  const createNewProject = useFloorplanStore((s) => s.createNewProject);
  const saveNow = useFloorplanStore((s) => s.saveNow);

  const viewportRef = useRef<ViewportApi | null>(null);
  const [confirmandoNovo, setConfirmandoNovo] = useState(false);

  const handleViewportReady = useCallback((api: ViewportApi) => {
    viewportRef.current = api;
  }, []);

  useEffect(() => {
    if (!confirmandoNovo) return;
    const t = window.setTimeout(() => setConfirmandoNovo(false), 3500);
    return () => window.clearTimeout(t);
  }, [confirmandoNovo]);

  const selectedOpening = openings.find((o) => o.id === selectedOpeningId) ?? null;
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? null;
  const selectedWall = walls.find((w) => w.id === selectedWallId) ?? null;

  const areaTotal = rooms.reduce((sum, r) => sum + r.areaM2, 0);
  const estaEscuro = tema === 'escuro';

  const toolButtons: Array<{
    id: ToolId;
    label: string;
    icon: typeof Hand;
  }> = [
    { id: 'mover', label: 'Mover', icon: Hand },
    { id: 'parede', label: 'Parede', icon: BrickWall },
    { id: 'abertura', label: 'Porta/Janela', icon: DoorOpen },
    { id: 'pintar', label: 'Pintar', icon: Paintbrush },
  ];

  const handleNovo = () => {
    if (walls.length === 0 || confirmandoNovo) {
      createNewProject('Nova prancheta');
      setConfirmandoNovo(false);
    } else {
      setConfirmandoNovo(true);
    }
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        height: 'calc(100dvh - 64px - env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Prancheta 2D em tela cheia */}
      <FloorplanCanvas tema={tema} onViewportApiReady={handleViewportReady} />

      {/* Controles flutuantes superiores (discretos, deixam >= 85% livre) */}
      <div className="pointer-events-none fixed top-0 right-0 left-0 z-20 px-2.5 pt-2" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))' }}>
        <div className="mx-auto flex max-w-lg flex-col gap-1.5">
          {/* Linha 1: Título + status + tema + novo */}
          <div className="flex items-center justify-between gap-1.5">
            <div
              className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2 rounded-2xl border px-2.5 py-1 shadow-sm backdrop-blur-md"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                borderColor: 'var(--borda)',
              }}
            >
              <label htmlFor="titulo-planta-ativa" className="sr-only">
                Nome da planta atual
              </label>
              <input
                id="titulo-planta-ativa"
                type="text"
                value={nome}
                maxLength={32}
                onChange={(e) => setNome(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-xs font-bold outline-none"
                style={{ color: 'var(--texto)', minBlockSize: '34px' }}
              />
              <button
                type="button"
                id="botao-salvar-agora"
                onClick={() => void saveNow()}
                aria-label="Salvar agora no celular"
                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor:
                    saveStatus === 'salvo' ? 'var(--musgo-suave)' : 'var(--primaria-suave)',
                  color: saveStatus === 'salvo' ? 'var(--musgo)' : 'var(--primaria)',
                  minBlockSize: '26px',
                }}
              >
                {saveStatus === 'salvando' ? 'Salvando...' : 'Salvo'}
              </button>
            </div>

            <button
              type="button"
              id="botao-novo-projeto-prancheta"
              onClick={handleNovo}
              aria-label={confirmandoNovo ? 'Toque de novo para limpar e criar nova folha' : 'Nova folha em branco'}
              title={confirmandoNovo ? 'Toque de novo para confirmar' : 'Nova folha'}
              className="pointer-events-auto inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-2xl border px-2.5 text-[11px] font-bold shadow-sm backdrop-blur-md transition active:scale-95"
              style={{
                backgroundColor: confirmandoNovo
                  ? 'var(--terracota)'
                  : 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                borderColor: confirmandoNovo ? 'var(--terracota)' : 'var(--borda)',
                color: confirmandoNovo ? '#FFFFFF' : 'var(--texto)',
              }}
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              {confirmandoNovo && <span>Limpar?</span>}
            </button>

            <button
              type="button"
              id="botao-alternar-tema"
              onClick={alternarTema}
              aria-label={estaEscuro ? 'Mudar para modo papel claro' : 'Mudar para modo planta azul escuro'}
              className="pointer-events-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-sm backdrop-blur-md transition active:scale-95"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                borderColor: 'var(--borda)',
                color: estaEscuro ? 'var(--terracota)' : 'var(--primaria)',
              }}
            >
              {estaEscuro ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>

          {/* Linha 2: Desfazer/Refazer + Carimbo + Zoom */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="pointer-events-auto flex items-center gap-1">
              <button
                type="button"
                id="botao-desfazer"
                onClick={undo}
                disabled={pastCount === 0}
                aria-label="Desfazer última ação"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md transition active:scale-95 disabled:opacity-40"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '40px',
                }}
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                id="botao-refazer"
                onClick={redo}
                disabled={futureCount === 0}
                aria-label="Refazer ação"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md transition active:scale-95 disabled:opacity-40"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '40px',
                }}
              >
                <Redo2 className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                id="botao-editar-carimbo"
                onClick={abrirEdicaoApelido}
                aria-label={apelido ? `Editar carimbo: ${apelido}` : 'Colocar nome no carimbo'}
                className="inline-flex h-10 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold shadow-sm backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '40px',
                }}
              >
                <Stamp className="h-3.5 w-3.5" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
                <span className="max-w-[72px] truncate">{apelido || 'Carimbo'}</span>
                {areaTotal > 0 && (
                  <span className="numero-medida ml-0.5" style={{ color: 'var(--musgo)' }}>
                    {formatAreaM2(areaTotal)}
                  </span>
                )}
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => viewportRef.current?.zoomOut()}
                aria-label="Afastar zoom"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '40px',
                }}
              >
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.zoomIn()}
                aria-label="Aproximar zoom"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '40px',
                }}
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.recenter()}
                aria-label="Centralizar desenho"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--primaria)',
                  minBlockSize: '40px',
                }}
              >
                <Crosshair className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Painel contextual + Barra de ferramentas flutuante na base (acima das 4 abas) */}
      <div
        className="pointer-events-none fixed right-0 left-0 z-20 px-2.5"
        style={{ bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="mx-auto flex max-w-lg flex-col gap-2">
          {selectedOpening && (
            <div className="pointer-events-auto">
              <OpeningContextBar
                opening={selectedOpening}
                onFlip={() => flipOpening(selectedOpening.id)}
                onResize={(delta) => resizeOpening(selectedOpening.id, delta)}
                onCycleType={() => cycleOpeningType(selectedOpening.id)}
                onDelete={() => deleteOpening(selectedOpening.id)}
                onClose={clearSelection}
              />
            </div>
          )}

          {!selectedOpening && selectedRoom && (
            <div className="pointer-events-auto">
              <RoomContextBar
                room={selectedRoom}
                tema={tema}
                onUpdate={(updates) => updateRoom(selectedRoom.id, updates)}
                onClose={clearSelection}
              />
            </div>
          )}

          {!selectedOpening && !selectedRoom && selectedWall && (
            <div className="pointer-events-auto">
              <WallContextBar
                wall={selectedWall}
                onDelete={() => deleteWall(selectedWall.id)}
                onClose={clearSelection}
              />
            </div>
          )}

          {/* Barra com exatamente 5 ferramentas claras em português */}
          <div
            role="toolbar"
            aria-label="Ferramentas da prancheta"
            className="pointer-events-auto grid grid-cols-5 gap-1 rounded-2xl border p-1 shadow-lg backdrop-blur-md"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 94%, transparent)',
              borderColor: 'var(--borda-forte)',
            }}
          >
            {toolButtons.map(({ id, label, icon: Icon }) => {
              const active = activeTool === id;
              return (
                <button
                  key={id}
                  id={`ferramenta-${id}`}
                  type="button"
                  onClick={() => setActiveTool(id)}
                  aria-pressed={active}
                  className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[10px] font-bold transition active:scale-95"
                  style={{
                    backgroundColor: active ? 'var(--primaria)' : 'transparent',
                    color: active ? 'var(--primaria-texto)' : 'var(--texto-suave)',
                  }}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span className="leading-none">{label}</span>
                </button>
              );
            })}

            <button
              id="ferramenta-medidas"
              type="button"
              onClick={toggleDimensions}
              aria-pressed={showDimensions}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[10px] font-bold transition active:scale-95"
              style={{
                backgroundColor: showDimensions ? 'var(--musgo-suave)' : 'transparent',
                color: showDimensions ? 'var(--musgo)' : 'var(--texto-suave)',
              }}
            >
              <Ruler className="h-4 w-4" aria-hidden="true" />
              <span className="leading-none">Medidas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
