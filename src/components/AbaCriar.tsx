import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  Box,
  BrickWall,
  CheckSquare,
  Crosshair,
  DoorOpen,
  FileImage,
  FilePlus2,
  Hand,
  HelpCircle,
  LayoutGrid,
  Moon,
  Paintbrush,
  Redo2,
  Ruler,
  Stamp,
  Sun,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

const Maquete3DModal = lazy(
  () => import('../features/maquete3d/Maquete3DModal'),
);
import { FloorplanCanvas } from '../features/canvas/FloorplanCanvas';
import {
  FurnitureContextBar,
  OpeningContextBar,
  RoomContextBar,
  WallContextBar,
} from '../features/canvas/ContextualBars';
import { FurnitureDrawer } from '../features/canvas/FurnitureDrawer';
import { ArchitectReviewDrawer } from '../features/canvas/ArchitectReviewDrawer';
import { PrintSheetModal } from '../features/canvas/PrintSheetModal';
import { QuickMeasuresDrawer } from '../features/canvas/QuickMeasuresDrawer';
import { MissionPill } from '../features/canvas/MissionPill';
import { SunControlBar } from '../features/sun/SunControlBar';
import { formatAreaM2, getFloorplanBounds } from '../features/canvas/geometry';
import { analyzeFloorplan } from '../services/architectRules';
import { useAppStore } from '../store/useAppStore';
import { useFloorplanStore } from '../store/useFloorplanStore';
import type { FloorplanProject, Point } from '../types/floorplan';

interface ViewportApi {
  zoomIn: () => void;
  zoomOut: () => void;
  recenter: () => void;
  getViewportCenter: () => Point;
}

export function AbaCriar() {
  const tema = useAppStore((s) => s.tema);
  const apelido = useAppStore((s) => s.apelido);
  const projetos = useAppStore((s) => s.projetos);
  const setAbaAtiva = useAppStore((s) => s.setAbaAtiva);
  const alternarTema = useAppStore((s) => s.alternarTema);
  const abrirEdicaoApelido = useAppStore((s) => s.abrirEdicaoApelido);

  const projectId = useFloorplanStore((s) => s.projectId);
  const nome = useFloorplanStore((s) => s.nome);
  const criadoEm = useFloorplanStore((s) => s.criadoEm);
  const origem = useFloorplanStore((s) => s.origem);
  const heightCm = useFloorplanStore((s) => s.heightCm);
  const northAngleDeg = useFloorplanStore((s) => s.northAngleDeg);
  const rotateNorth45 = useFloorplanStore((s) => s.rotateNorth45);
  const setNome = useFloorplanStore((s) => s.setNome);
  const rooms = useFloorplanStore((s) => s.rooms);
  const walls = useFloorplanStore((s) => s.walls);
  const openings = useFloorplanStore((s) => s.openings);
  const furniture = useFloorplanStore((s) => s.furniture);
  const activeTool = useFloorplanStore((s) => s.activeTool);
  const setActiveTool = useFloorplanStore((s) => s.setActiveTool);
  const showDimensions = useFloorplanStore((s) => s.showDimensions);
  const toggleDimensions = useFloorplanStore((s) => s.toggleDimensions);
  const selectedWallId = useFloorplanStore((s) => s.selectedWallId);
  const selectedOpeningId = useFloorplanStore((s) => s.selectedOpeningId);
  const selectedRoomId = useFloorplanStore((s) => s.selectedRoomId);
  const selectedFurnitureId = useFloorplanStore((s) => s.selectedFurnitureId);
  const clearSelection = useFloorplanStore((s) => s.clearSelection);
  const deleteWall = useFloorplanStore((s) => s.deleteWall);
  const flipOpening = useFloorplanStore((s) => s.flipOpening);
  const resizeOpening = useFloorplanStore((s) => s.resizeOpening);
  const cycleOpeningType = useFloorplanStore((s) => s.cycleOpeningType);
  const deleteOpening = useFloorplanStore((s) => s.deleteOpening);
  const updateRoom = useFloorplanStore((s) => s.updateRoom);
  const addFurniture = useFloorplanStore((s) => s.addFurniture);
  const rotateFurniture90 = useFloorplanStore((s) => s.rotateFurniture90);
  const updateFurnitureColor = useFloorplanStore((s) => s.updateFurnitureColor);
  const duplicateFurniture = useFloorplanStore((s) => s.duplicateFurniture);
  const deleteFurniture = useFloorplanStore((s) => s.deleteFurniture);
  const undo = useFloorplanStore((s) => s.undo);
  const redo = useFloorplanStore((s) => s.redo);
  const pastCount = useFloorplanStore((s) => s.past.length);
  const futureCount = useFloorplanStore((s) => s.future.length);
  const saveStatus = useFloorplanStore((s) => s.saveStatus);
  const createNewProject = useFloorplanStore((s) => s.createNewProject);
  const saveNow = useFloorplanStore((s) => s.saveNow);

  const viewportRef = useRef<ViewportApi | null>(null);
  const [confirmandoNovo, setConfirmandoNovo] = useState(false);
  const [furnitureOpen, setFurnitureOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [measuresOpen, setMeasuresOpen] = useState(false);
  const [open3D, setOpen3D] = useState(false);
  const [empty3DTip, setEmpty3DTip] = useState(false);
  const [sunEnabled, setSunEnabled] = useState(false);
  const [sunHour, setSunHour] = useState(10);
  const [sunPlaying, setSunPlaying] = useState(false);

  useEffect(() => {
    if (!sunPlaying) return;
    const id = window.setInterval(() => {
      setSunHour((prev) => (prev >= 18 ? 6 : Number((prev + 0.1).toFixed(2))));
    }, 90);
    return () => window.clearInterval(id);
  }, [sunPlaying]);
  const [hintDismissed, setHintDismissed] = useState(() => {
    try {
      return localStorage.getItem('tracolab-dica-inicial-fechada') === 'sim';
    } catch {
      return false;
    }
  });

  const dismissHint = () => {
    setHintDismissed(true);
    try {
      localStorage.setItem('tracolab-dica-inicial-fechada', 'sim');
    } catch {
      // Ignora erro em modo privado.
    }
  };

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
  const selectedFurniture = furniture.find((f) => f.id === selectedFurnitureId) ?? null;

  const areaTotal = rooms.reduce((sum, r) => sum + r.areaM2, 0);
  const estaEscuro = tema === 'escuro';

  const currentProject: FloorplanProject = useMemo(() => {
    const bounds = getFloorplanBounds(walls);
    return {
      id: projectId,
      nome: nome.trim() || 'Minha prancheta',
      criadoEm,
      atualizadoEm: new Date().toISOString(),
      origem,
      heightCm,
      northAngleDeg,
      walls,
      openings,
      rooms,
      furniture,
      larguraM: Number((bounds.widthCm / 100).toFixed(2)),
      comprimentoM: Number((bounds.heightCm / 100).toFixed(2)),
      areaTotalM2: Number(areaTotal.toFixed(2)),
    };
  }, [areaTotal, criadoEm, furniture, heightCm, nome, northAngleDeg, openings, origem, projectId, rooms, walls]);

  const reviewResult = useMemo(
    () => (reviewOpen ? analyzeFloorplan(currentProject) : null),
    [currentProject, reviewOpen],
  );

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
      <FloorplanCanvas
        tema={tema}
        sunEnabled={sunEnabled}
        sunHour={sunHour}
        onViewportApiReady={handleViewportReady}
      />

      {/* Controles flutuantes superiores (compactos e claros) */}
      <div
        className="pointer-events-none fixed top-0 right-0 left-0 z-20 px-2.5 pt-2"
        style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))' }}
      >
        <div className="mx-auto flex max-w-lg flex-col gap-1.5">
          {/* Linha 1: Título + status + novo + tema */}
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
                style={{ color: 'var(--texto)', minBlockSize: '32px' }}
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
              aria-label={
                confirmandoNovo
                  ? 'Toque de novo para limpar e criar nova folha'
                  : 'Nova folha em branco'
              }
              title={confirmandoNovo ? 'Toque de novo para confirmar' : 'Nova folha'}
              className="pointer-events-auto inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-2xl border px-2.5 text-[11px] font-bold shadow-sm backdrop-blur-md transition active:scale-95"
              style={{
                backgroundColor: confirmandoNovo
                  ? 'var(--terracota)'
                  : 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                borderColor: confirmandoNovo ? 'var(--terracota)' : 'var(--borda)',
                color: confirmandoNovo ? '#FFFFFF' : 'var(--texto)',
                minBlockSize: '40px',
              }}
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              {confirmandoNovo && <span>Limpar?</span>}
            </button>

            <button
              type="button"
              id="botao-alternar-tema"
              onClick={alternarTema}
              aria-label={
                estaEscuro
                  ? 'Mudar para modo papel claro'
                  : 'Mudar para modo planta azul escuro'
              }
              className="pointer-events-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border shadow-sm backdrop-blur-md transition active:scale-95"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                borderColor: 'var(--borda)',
                color: estaEscuro ? 'var(--terracota)' : 'var(--primaria)',
                minBlockSize: '40px',
              }}
            >
              {estaEscuro ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Linha 2: Desfazer/Refazer + Carimbo + Zoom */}
          <div className="flex items-center justify-between gap-1">
            <div className="pointer-events-auto flex items-center gap-1">
              <button
                type="button"
                id="botao-desfazer"
                onClick={undo}
                disabled={pastCount === 0}
                aria-label="Desfazer última ação"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md transition active:scale-95 disabled:opacity-40"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '36px',
                  minInlineSize: '36px',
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md transition active:scale-95 disabled:opacity-40"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '36px',
                  minInlineSize: '36px',
                }}
              >
                <Redo2 className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                id="botao-editar-carimbo"
                onClick={abrirEdicaoApelido}
                aria-label={apelido ? `Editar carimbo: ${apelido}` : 'Colocar nome no carimbo'}
                className="inline-flex h-9 items-center gap-1 rounded-xl border px-2 text-[11px] font-bold shadow-sm backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '36px',
                }}
              >
                <Stamp className="h-3.5 w-3.5" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
                <span className="max-w-[58px] truncate">{apelido || 'Carimbo'}</span>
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '36px',
                  minInlineSize: '36px',
                }}
              >
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.zoomIn()}
                aria-label="Aproximar zoom"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                  minBlockSize: '36px',
                  minInlineSize: '36px',
                }}
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.recenter()}
                aria-label="Centralizar desenho"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--primaria)',
                  minBlockSize: '36px',
                  minInlineSize: '36px',
                }}
              >
                <Crosshair className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Linha 3: Medidas + ? + Analisar (verde musgo) + Prancha (terracota) */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="pointer-events-auto flex items-center gap-1">
              <button
                id="botao-medidas-topo"
                type="button"
                onClick={toggleDimensions}
                aria-pressed={showDimensions}
                className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor: showDimensions
                    ? 'var(--primaria-suave)'
                    : 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: showDimensions ? 'var(--primaria)' : 'var(--borda)',
                  color: showDimensions ? 'var(--primaria)' : 'var(--texto-suave)',
                  minBlockSize: '36px',
                }}
              >
                <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Medidas</span>
              </button>

              <button
                id="botao-cola-medidas"
                type="button"
                onClick={() => setMeasuresOpen(true)}
                aria-label="Abrir cola de medidas"
                title="Cola de medidas"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--primaria)',
                  minBlockSize: '36px',
                  minInlineSize: '36px',
                }}
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                id="botao-sol-2d"
                type="button"
                onClick={() => {
                  setSunEnabled((prev) => {
                    if (prev) setSunPlaying(false);
                    return !prev;
                  });
                }}
                aria-pressed={sunEnabled}
                aria-label="Ligar simulador de sol"
                title="Simulador de sol"
                className="inline-flex h-9 items-center gap-1 rounded-xl border px-2 text-[11px] font-bold shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor: sunEnabled
                    ? '#D95D39'
                    : 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: sunEnabled ? '#D95D39' : 'var(--borda)',
                  color: sunEnabled ? '#FFFFFF' : 'var(--terracota)',
                  minBlockSize: '36px',
                }}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sol</span>
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-1">
              <button
                id="botao-abrir-3d"
                type="button"
                onClick={() => {
                  if (walls.length === 0) {
                    setEmpty3DTip(true);
                    window.setTimeout(() => setEmpty3DTip(false), 3200);
                  } else {
                    setEmpty3DTip(false);
                    setOpen3D(true);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold shadow-sm transition active:scale-95"
                style={{
                  backgroundColor: 'var(--primaria)',
                  borderColor: 'var(--primaria)',
                  color: 'var(--primaria-texto)',
                  minBlockSize: '36px',
                }}
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3D</span>
              </button>

              <button
                id="botao-analisar"
                type="button"
                onClick={() => setReviewOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold shadow-sm transition active:scale-95"
                style={{
                  backgroundColor: 'var(--musgo)',
                  borderColor: 'var(--musgo)',
                  color: '#FFFFFF',
                  minBlockSize: '36px',
                }}
              >
                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Analisar</span>
              </button>

              <button
                id="botao-prancha"
                type="button"
                onClick={() => setPrintOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold shadow-sm transition active:scale-95"
                style={{
                  backgroundColor: 'var(--terracota)',
                  borderColor: 'var(--terracota)',
                  color: '#FFFFFF',
                  minBlockSize: '36px',
                }}
              >
                <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Prancha</span>
              </button>
            </div>
          </div>

          {empty3DTip && (
            <div
              role="status"
              className="pointer-events-auto card-papel rounded-2xl px-3 py-2 text-xs font-semibold"
              style={{ color: 'var(--primaria)' }}
            >
              Desenhe algumas paredes ou abra uma das 4 casas prontas para ver em 3D!
            </div>
          )}

          {/* Simulador de Sol 2D */}
          {sunEnabled && (
            <SunControlBar
              compact
              hour={sunHour}
              northAngleDeg={northAngleDeg}
              playing={sunPlaying}
              onHourChange={setSunHour}
              onTogglePlay={() => setSunPlaying((p) => !p)}
              onRotateNorth={rotateNorth45}
            />
          )}

          {/* Pílula opcional e recolhível da missão ativa */}
          <MissionPill project={currentProject} />

          {/* Dica inicial não-intrusiva (apenas se prancheta vazia e sem projetos salvos) */}
          {walls.length === 0 && projetos.length === 0 && !hintDismissed && (
            <div
              className="pointer-events-auto card-papel mt-1 flex items-center justify-between gap-2 rounded-2xl p-2.5"
              role="status"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold leading-snug">
                  Teste puxar uma parede ou abrir uma das 4 casas prontas!
                </p>
                <button
                  type="button"
                  onClick={() => setAbaAtiva('projetos')}
                  className="mt-1.5 inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--primaria-suave)',
                    color: 'var(--primaria)',
                    minBlockSize: '32px',
                  }}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ver 4 casas prontas</span>
                </button>
              </div>
              <button
                type="button"
                onClick={dismissHint}
                aria-label="Fechar dica"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ color: 'var(--texto-suave)', minBlockSize: '36px', minInlineSize: '36px' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Painel contextual + Barra de EXATAMENTE 5 ferramentas na base */}
      <div
        className="pointer-events-none fixed right-0 left-0 z-20 px-2.5"
        style={{ bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="mx-auto flex max-w-lg flex-col gap-2">
          {selectedFurniture && (
            <div className="pointer-events-auto">
              <FurnitureContextBar
                item={selectedFurniture}
                onRotate={() => rotateFurniture90(selectedFurniture.id)}
                onChangeColor={(c) => updateFurnitureColor(selectedFurniture.id, c)}
                onDuplicate={() => duplicateFurniture(selectedFurniture.id)}
                onDelete={() => deleteFurniture(selectedFurniture.id)}
                onClose={clearSelection}
              />
            </div>
          )}

          {!selectedFurniture && selectedOpening && (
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

          {!selectedFurniture && !selectedOpening && selectedRoom && (
            <div className="pointer-events-auto">
              <RoomContextBar
                room={selectedRoom}
                tema={tema}
                onUpdate={(updates) => updateRoom(selectedRoom.id, updates)}
                onClose={clearSelection}
              />
            </div>
          )}

          {!selectedFurniture && !selectedOpening && !selectedRoom && selectedWall && (
            <div className="pointer-events-auto">
              <WallContextBar
                wall={selectedWall}
                onDelete={() => deleteWall(selectedWall.id)}
                onClose={clearSelection}
              />
            </div>
          )}

          {/* Barra com EXATAMENTE 5 botões grandes: Mover, Parede, Portas, Móveis, Pintar */}
          <div
            role="toolbar"
            aria-label="Ferramentas da prancheta"
            className="pointer-events-auto grid grid-cols-5 gap-1 rounded-2xl border p-1 shadow-lg backdrop-blur-md"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 94%, transparent)',
              borderColor: 'var(--borda-forte)',
            }}
          >
            <button
              id="ferramenta-mover"
              type="button"
              onClick={() => setActiveTool('mover')}
              aria-pressed={activeTool === 'mover'}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[10px] font-bold transition active:scale-95"
              style={{
                backgroundColor: activeTool === 'mover' ? 'var(--primaria)' : 'transparent',
                color: activeTool === 'mover' ? 'var(--primaria-texto)' : 'var(--texto-suave)',
              }}
            >
              <Hand className="h-4 w-4" aria-hidden="true" />
              <span className="leading-none">Mover</span>
            </button>

            <button
              id="ferramenta-parede"
              type="button"
              onClick={() => setActiveTool('parede')}
              aria-pressed={activeTool === 'parede'}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[10px] font-bold transition active:scale-95"
              style={{
                backgroundColor: activeTool === 'parede' ? 'var(--primaria)' : 'transparent',
                color: activeTool === 'parede' ? 'var(--primaria-texto)' : 'var(--texto-suave)',
              }}
            >
              <BrickWall className="h-4 w-4" aria-hidden="true" />
              <span className="leading-none">Parede</span>
            </button>

            <button
              id="ferramenta-abertura"
              type="button"
              onClick={() => setActiveTool('abertura')}
              aria-pressed={activeTool === 'abertura'}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[10px] font-bold transition active:scale-95"
              style={{
                backgroundColor: activeTool === 'abertura' ? 'var(--primaria)' : 'transparent',
                color: activeTool === 'abertura' ? 'var(--primaria-texto)' : 'var(--texto-suave)',
              }}
            >
              <DoorOpen className="h-4 w-4" aria-hidden="true" />
              <span className="leading-none">Portas</span>
            </button>

            <button
              id="ferramenta-moveis"
              type="button"
              onClick={() => setFurnitureOpen(true)}
              aria-expanded={furnitureOpen}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[10px] font-bold transition active:scale-95"
              style={{
                backgroundColor: furnitureOpen ? 'var(--primaria)' : 'transparent',
                color: furnitureOpen ? 'var(--primaria-texto)' : 'var(--texto-suave)',
              }}
            >
              <Armchair className="h-4 w-4" aria-hidden="true" />
              <span className="leading-none">Móveis</span>
            </button>

            <button
              id="ferramenta-pintar"
              type="button"
              onClick={() => setActiveTool('pintar')}
              aria-pressed={activeTool === 'pintar'}
              className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[10px] font-bold transition active:scale-95"
              style={{
                backgroundColor: activeTool === 'pintar' ? 'var(--primaria)' : 'transparent',
                color: activeTool === 'pintar' ? 'var(--primaria-texto)' : 'var(--texto-suave)',
              }}
            >
              <Paintbrush className="h-4 w-4" aria-hidden="true" />
              <span className="leading-none">Pintar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Gaveta de Móveis e Área Externa */}
      <FurnitureDrawer
        open={furnitureOpen}
        onOpenChange={setFurnitureOpen}
        onPickItem={(item) => {
          const center = viewportRef.current?.getViewportCenter();
          addFurniture(item, center?.x, center?.y);
        }}
      />

      {/* Gaveta do Arquiteto Revisor Offline */}
      <ArchitectReviewDrawer
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        result={reviewResult}
      />

      {/* Modal de Prancha Pronta (PNG / PDF A4 / Compartilhar) */}
      <PrintSheetModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        project={currentProject}
        authorName={apelido}
      />

      {/* Gaveta rápida da Cola de Medidas (?) */}
      <QuickMeasuresDrawer
        open={measuresOpen}
        onOpenChange={setMeasuresOpen}
      />

      {/* Maquete 3D carregada sob demanda */}
      {open3D && (
        <Suspense
          fallback={
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-6 text-center"
              style={{ backgroundColor: 'var(--bg-app)', color: 'var(--texto)' }}
            >
              <div className="card-papel rounded-3xl px-6 py-5">
                <p className="text-sm font-bold">Preparando maquete 3D...</p>
                <p className="mt-1 text-xs" style={{ color: 'var(--texto-suave)' }}>
                  Só um instante.
                </p>
              </div>
            </div>
          }
        >
          <Maquete3DModal
            project={currentProject}
            tema={tema}
            onClose={() => setOpen3D(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
