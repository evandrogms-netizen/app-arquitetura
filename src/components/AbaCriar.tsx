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
  MoreHorizontal,
  Paintbrush,
  Pencil,
  Redo2,
  Ruler,
  Stamp,
  Sun,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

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
import {
  getOpeningSpec,
  OPENING_CATALOG,
  OPENING_GROUPS,
  OPENING_TYPE_LABELS,
  type FloorplanProject,
  type OpeningGroup,
  type Point,
} from '../types/floorplan';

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
  const roof = useFloorplanStore((s) => s.roof);
  const rotateNorth45 = useFloorplanStore((s) => s.rotateNorth45);
  const setNome = useFloorplanStore((s) => s.setNome);
  const rooms = useFloorplanStore((s) => s.rooms);
  const walls = useFloorplanStore((s) => s.walls);
  const openings = useFloorplanStore((s) => s.openings);
  const furniture = useFloorplanStore((s) => s.furniture);
  const activeTool = useFloorplanStore((s) => s.activeTool);
  const setActiveTool = useFloorplanStore((s) => s.setActiveTool);
  const wallDrawMode = useFloorplanStore((s) => s.wallDrawMode);
  const setWallDrawMode = useFloorplanStore((s) => s.setWallDrawMode);
  const openingPlacementType = useFloorplanStore((s) => s.openingPlacementType);
  const setOpeningPlacementType = useFloorplanStore((s) => s.setOpeningPlacementType);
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

  const viewportRef = useRef<ViewportApi | null>(null);
  const [openingGroup, setOpeningGroup] = useState<OpeningGroup>(() =>
    getOpeningSpec(openingPlacementType).group,
  );
  const [moreOpen, setMoreOpen] = useState(false);
  const [newSheetModalOpen, setNewSheetModalOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState(nome);
  const [furnitureOpen, setFurnitureOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [measuresOpen, setMeasuresOpen] = useState(false);
  const [open3D, setOpen3D] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const [sunEnabled, setSunEnabled] = useState(false);
  const [sunHour, setSunHour] = useState(10);
  const [sunPlaying, setSunPlaying] = useState(false);

  const showToast = useCallback((message: string, durationMs = 2200) => {
    setToastMsg(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg('');
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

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

  const selectedOpening = openings.find((o) => o.id === selectedOpeningId) ?? null;
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? null;
  const selectedWall = walls.find((w) => w.id === selectedWallId) ?? null;
  const selectedFurniture = furniture.find((f) => f.id === selectedFurnitureId) ?? null;
  const hasSelection = Boolean(
    selectedFurniture || selectedOpening || selectedRoom || selectedWall,
  );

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
      roof,
      walls,
      openings,
      rooms,
      furniture,
      larguraM: Number((bounds.widthCm / 100).toFixed(2)),
      comprimentoM: Number((bounds.heightCm / 100).toFixed(2)),
      areaTotalM2: Number(areaTotal.toFixed(2)),
    };
  }, [areaTotal, criadoEm, furniture, heightCm, nome, northAngleDeg, openings, origem, projectId, roof, rooms, walls]);

  const reviewResult = useMemo(
    () => (reviewOpen ? analyzeFloorplan(currentProject) : null),
    [currentProject, reviewOpen],
  );

  const goCreateRoom = () => {
    setActiveTool('parede');
    setWallDrawMode('comodo');
  };

  const handleOpenRename = () => {
    setRenameDraft(nome);
    setRenameModalOpen(true);
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = renameDraft.trim();
    if (cleaned) {
      setNome(cleaned);
    }
    setRenameModalOpen(false);
  };

  const handleConfirmNewSheet = () => {
    createNewProject('Nova prancheta');
    setNewSheetModalOpen(false);
    setMoreOpen(false);
    showToast('Folha em branco pronta!');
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
        onEmptyOpeningTap={() =>
          showToast('Toque em cima de uma parede azul para encaixar!', 2000)
        }
        onViewportApiReady={handleViewportReady}
      />

      {/* Barra superior ÚNICA e fina (apenas 5 controles que cabem com folga em 390px) */}
      <div
        className="pointer-events-none fixed top-0 right-0 left-0 z-20 px-2.5 pt-2"
        style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))' }}
      >
        <div className="mx-auto flex max-w-lg flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            {/* 1. Pílula compacta com nome do projeto + área total (tocável para renomear) */}
            <button
              id="botao-nome-projeto"
              type="button"
              onClick={handleOpenRename}
              aria-label={`Renomear projeto ${nome}`}
              className="pointer-events-auto flex min-h-[42px] min-w-0 flex-1 items-center gap-1.5 rounded-2xl border px-3 shadow-sm backdrop-blur-md transition active:scale-[0.99]"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 92%, transparent)',
                borderColor: 'var(--borda)',
                color: 'var(--texto)',
              }}
            >
              <span className="min-w-0 flex-1 truncate text-left text-xs font-bold">
                {nome}
              </span>
              {areaTotal > 0 ? (
                <span
                  className="numero-medida shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--musgo-suave)',
                    color: 'var(--musgo)',
                  }}
                >
                  {formatAreaM2(areaTotal)}
                </span>
              ) : (
                <span
                  className="shrink-0 text-[10px] font-semibold"
                  style={{ color: 'var(--texto-suave)' }}
                >
                  {saveStatus === 'salvando' ? '...' : 'Salvo'}
                </span>
              )}
            </button>

            {/* 2. Desfazer */}
            <button
              type="button"
              id="botao-desfazer"
              onClick={undo}
              disabled={pastCount === 0}
              aria-label="Desfazer última ação"
              className="pointer-events-auto inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl border shadow-sm backdrop-blur-md transition active:scale-95 disabled:opacity-40"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 92%, transparent)',
                borderColor: 'var(--borda)',
                color: 'var(--texto)',
              }}
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* 3. Refazer */}
            <button
              type="button"
              id="botao-refazer"
              onClick={redo}
              disabled={futureCount === 0}
              aria-label="Refazer ação"
              className="pointer-events-auto inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl border shadow-sm backdrop-blur-md transition active:scale-95 disabled:opacity-40"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 92%, transparent)',
                borderColor: 'var(--borda)',
                color: 'var(--texto)',
              }}
            >
              <Redo2 className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* 4. Destaque 3D */}
            <button
              id="botao-abrir-3d"
              type="button"
              onClick={() => {
                if (walls.length === 0) {
                  showToast('Crie um cômodo primeiro para ver em 3D!', 2800);
                } else {
                  setOpen3D(true);
                }
              }}
              aria-label="Ver maquete em 3D"
              className="pointer-events-auto inline-flex h-[42px] shrink-0 items-center gap-1 rounded-2xl border px-3 text-xs font-bold shadow-sm transition active:scale-95"
              style={{
                backgroundColor: 'var(--primaria)',
                borderColor: 'var(--primaria)',
                color: 'var(--primaria-texto)',
              }}
            >
              <Box className="h-4 w-4" aria-hidden="true" />
              <span>3D</span>
            </button>

            {/* 5. Mais opções */}
            <button
              id="botao-mais-opcoes"
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-expanded={moreOpen}
              aria-label="Abrir mais opções"
              className="pointer-events-auto inline-flex h-[42px] shrink-0 items-center justify-center gap-1 rounded-2xl border px-2.5 text-xs font-bold shadow-sm backdrop-blur-md transition active:scale-95"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 92%, transparent)',
                borderColor: 'var(--borda)',
                color: 'var(--texto)',
              }}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Mais</span>
            </button>
          </div>

          {/* Aviso temporário suave (toast) */}
          {toastMsg && (
            <div
              role="status"
              className="pointer-events-auto mx-auto rounded-full px-3.5 py-1.5 text-center text-xs font-bold shadow-md"
              style={{
                backgroundColor: 'var(--primaria)',
                color: 'var(--primaria-texto)',
              }}
            >
              {toastMsg}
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
              className="pointer-events-auto card-papel mr-12 flex items-center justify-between gap-2 rounded-2xl p-2.5"
              role="status"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold leading-snug">
                  Teste puxar um cômodo ou abrir uma das 4 casas prontas!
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
                style={{ color: 'var(--texto-suave)' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Pilha vertical translúcida de zoom no canto superior direito */}
      <div
        className="pointer-events-auto fixed right-2.5 z-10 flex flex-col gap-1 rounded-2xl border p-1 shadow-sm backdrop-blur-md"
        style={{
          top: 'calc(max(0.5rem, env(safe-area-inset-top, 0px)) + 52px)',
          backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 82%, transparent)',
          borderColor: 'var(--borda)',
        }}
        aria-label="Controles de zoom"
      >
        <button
          type="button"
          onClick={() => viewportRef.current?.zoomIn()}
          aria-label="Aproximar zoom"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl active:scale-95"
          style={{ color: 'var(--texto)' }}
        >
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => viewportRef.current?.zoomOut()}
          aria-label="Afastar zoom"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl active:scale-95"
          style={{ color: 'var(--texto)' }}
        >
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => viewportRef.current?.recenter()}
          aria-label="Centralizar desenho"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl active:scale-95"
          style={{ color: 'var(--primaria)' }}
        >
          <Crosshair className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Painel contextual + Faixas de sub-modo + Barra de EXATAMENTE 5 ferramentas na base */}
      <div
        className="pointer-events-none fixed right-0 left-0 z-20 px-2.5"
        style={{ bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="mx-auto flex max-w-lg flex-col gap-1.5">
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

          {/* Sub-modo de Parede: Cômodo pronto (padrão) vs Parede livre */}
          {!hasSelection && activeTool === 'parede' && (
            <div
              className="pointer-events-auto card-papel rounded-2xl p-2"
              role="region"
              aria-label="Modo de desenho de parede"
            >
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  id="submodo-comodo-pronto"
                  type="button"
                  onClick={() => setWallDrawMode('comodo')}
                  aria-pressed={wallDrawMode === 'comodo'}
                  className="min-h-[40px] rounded-xl px-2.5 text-xs font-bold transition active:scale-95"
                  style={{
                    backgroundColor:
                      wallDrawMode === 'comodo' ? 'var(--primaria)' : 'var(--bg-app)',
                    color:
                      wallDrawMode === 'comodo'
                        ? 'var(--primaria-texto)'
                        : 'var(--texto)',
                  }}
                >
                  Cômodo pronto
                </button>
                <button
                  id="submodo-parede-livre"
                  type="button"
                  onClick={() => setWallDrawMode('livre')}
                  aria-pressed={wallDrawMode === 'livre'}
                  className="min-h-[40px] rounded-xl px-2.5 text-xs font-bold transition active:scale-95"
                  style={{
                    backgroundColor:
                      wallDrawMode === 'livre' ? 'var(--primaria)' : 'var(--bg-app)',
                    color:
                      wallDrawMode === 'livre'
                        ? 'var(--primaria-texto)'
                        : 'var(--texto)',
                  }}
                >
                  Parede livre
                </button>
              </div>
              <p
                className="mt-1.5 text-center text-[11px] font-medium"
                style={{ color: 'var(--texto-suave)' }}
              >
                {wallDrawMode === 'comodo'
                  ? 'Arraste na tela para criar um cômodo'
                  : 'Arraste de um ponto a outro para puxar uma parede'}
              </p>
            </div>
          )}

          {/* Sub-modo de Portas, Janelas e Portões (menu compacto de 2 níveis) */}
          {!hasSelection && activeTool === 'abertura' && (
            <div
              className="pointer-events-auto card-papel rounded-2xl p-2"
              role="region"
              aria-label="Escolher tipo de abertura"
            >
              <div className="grid grid-cols-3 gap-1.5">
                {OPENING_GROUPS.map((grp) => {
                  const active = openingGroup === grp.id;
                  return (
                    <button
                      key={grp.id}
                      id={`grupo-abertura-${grp.id}`}
                      type="button"
                      onClick={() => {
                        setOpeningGroup(grp.id);
                        const first = OPENING_CATALOG.find((o) => o.group === grp.id);
                        if (first && getOpeningSpec(openingPlacementType).group !== grp.id) {
                          setOpeningPlacementType(first.id);
                        }
                      }}
                      aria-pressed={active}
                      className="min-h-[38px] rounded-xl px-2 text-xs font-bold transition active:scale-95"
                      style={{
                        backgroundColor: active ? 'var(--primaria)' : 'var(--bg-app)',
                        color: active ? 'var(--primaria-texto)' : 'var(--texto)',
                      }}
                    >
                      {grp.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-0.5">
                {OPENING_CATALOG.filter((o) => o.group === openingGroup).map((item) => {
                  const active = openingPlacementType === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`tipo-abertura-${item.id}`}
                      type="button"
                      onClick={() => setOpeningPlacementType(item.id)}
                      aria-pressed={active}
                      className="shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition active:scale-95"
                      style={{
                        backgroundColor: active ? 'var(--primaria-suave)' : 'var(--bg-app)',
                        borderColor: active ? 'var(--primaria)' : 'var(--borda)',
                        color: active ? 'var(--primaria)' : 'var(--texto)',
                        minBlockSize: '34px',
                      }}
                    >
                      {item.shortLabel}
                    </button>
                  );
                })}
              </div>

              {walls.length === 0 ? (
                <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
                  <p className="text-[11px] font-medium" style={{ color: 'var(--texto-suave)' }}>
                    Desenhe um cômodo ou parede primeiro!
                  </p>
                  <button
                    type="button"
                    onClick={goCreateRoom}
                    className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--terracota)',
                      color: '#FFFFFF',
                    }}
                  >
                    Criar cômodo
                  </button>
                </div>
              ) : (
                <p
                  className="mt-1 text-center text-[11px] font-medium"
                  style={{ color: 'var(--primaria)' }}
                >
                  Toque em qualquer parede azul para encaixar:{' '}
                  <strong>{OPENING_TYPE_LABELS[openingPlacementType]}</strong>
                </p>
              )}
            </div>
          )}

          {/* Instrução clara de Pintar */}
          {!hasSelection && activeTool === 'pintar' && (
            <div
              className="pointer-events-auto card-papel rounded-2xl px-3 py-2"
              role="region"
              aria-label="Instrução de pintura"
            >
              {rooms.length === 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium" style={{ color: 'var(--texto-suave)' }}>
                    Crie um cômodo fechado primeiro para pintar!
                  </p>
                  <button
                    type="button"
                    onClick={goCreateRoom}
                    className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--terracota)',
                      color: '#FFFFFF',
                    }}
                  >
                    Criar cômodo
                  </button>
                </div>
              ) : (
                <p
                  className="text-center text-[11px] font-medium"
                  style={{ color: 'var(--primaria)' }}
                >
                  Toque dentro de um cômodo para trocar nome, piso e cor
                </p>
              )}
            </div>
          )}

          {/* Barra com EXATAMENTE 5 botões grandes: Mover, Parede, Portas, Móveis, Pintar */}
          <div
            role="toolbar"
            aria-label="Ferramentas da prancheta"
            className="pointer-events-auto grid grid-cols-5 gap-1 rounded-2xl border p-1 shadow-lg backdrop-blur-md"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 95%, transparent)',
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

      {/* Menu gaveta "Mais" (organizado e simples) */}
      <AnimatePresence>
        {moreOpen && (
          <div className="fixed inset-0 z-40 flex items-end justify-center">
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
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
                  onClick={() => setMoreOpen(false)}
                  aria-label="Fechar mais opções"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ color: 'var(--texto-suave)' }}
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-2">
                {/* Destaque terracota: Prancha Pronta & GIF */}
                <button
                  id="menu-prancha-gif"
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setPrintOpen(true);
                  }}
                  className="flex min-h-[50px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-sm font-bold shadow-sm transition active:scale-[0.99]"
                  style={{ backgroundColor: 'var(--terracota)', color: '#FFFFFF' }}
                >
                  <FileImage className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="flex-1">Prancha Pronta &amp; GIF</span>
                </button>

                {/* Analisar minha planta */}
                <button
                  id="menu-analisar"
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setReviewOpen(true);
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
                  {/* Simulador de Sol */}
                  <button
                    id="menu-sol"
                    type="button"
                    onClick={() => {
                      setSunEnabled((prev) => {
                        if (prev) setSunPlaying(false);
                        return !prev;
                      });
                      setMoreOpen(false);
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

                  {/* Mostrar medidas */}
                  <button
                    id="menu-medidas"
                    type="button"
                    onClick={() => {
                      toggleDimensions();
                      setMoreOpen(false);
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

                  {/* Cola de medidas */}
                  <button
                    id="menu-cola-medidas"
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setMeasuresOpen(true);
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

                  {/* Tema Papel / Planta Azul Escuro */}
                  <button
                    id="menu-tema"
                    type="button"
                    onClick={() => {
                      alternarTema();
                      setMoreOpen(false);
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

                  {/* Editar carimbo */}
                  <button
                    id="menu-carimbo"
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      abrirEdicaoApelido();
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

                  {/* Renomear projeto */}
                  <button
                    id="menu-renomear"
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      handleOpenRename();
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

                {/* Nova folha em branco (abre modal confiável de confirmação) */}
                <button
                  id="menu-nova-folha"
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    if (walls.length === 0) {
                      handleConfirmNewSheet();
                    } else {
                      setNewSheetModalOpen(true);
                    }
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

      {/* Modal confiável de confirmação para Nova folha em branco */}
      <AnimatePresence>
        {newSheetModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setNewSheetModalOpen(false)}
              aria-label="Cancelar"
              className="absolute inset-0 bg-black/45"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-nova-folha"
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="card-papel relative z-10 w-full max-w-sm rounded-3xl p-5"
            >
              <h2 id="titulo-nova-folha" className="text-base font-bold">
                Começar folha em branco?
              </h2>
              <p
                className="mt-1.5 text-xs leading-relaxed"
                style={{ color: 'var(--texto-suave)' }}
              >
                O desenho atual continua salvo em <strong>Projetos</strong>. Você pode voltar nele quando quiser.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  id="botao-cancelar-nova-folha"
                  type="button"
                  onClick={() => setNewSheetModalOpen(false)}
                  className="min-h-[48px] rounded-2xl border px-3 text-xs font-bold active:scale-95"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda)',
                    color: 'var(--texto)',
                  }}
                >
                  Cancelar
                </button>
                <button
                  id="botao-confirmar-nova-folha"
                  type="button"
                  onClick={handleConfirmNewSheet}
                  className="min-h-[48px] rounded-2xl px-3 text-xs font-bold active:scale-95"
                  style={{
                    backgroundColor: 'var(--terracota)',
                    color: '#FFFFFF',
                  }}
                >
                  Criar nova folha
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal rápido para renomear o projeto */}
      <AnimatePresence>
        {renameModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRenameModalOpen(false)}
              aria-label="Fechar"
              className="absolute inset-0 bg-black/45"
            />
            <motion.form
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-renomear"
              onSubmit={handleSaveRename}
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="card-papel relative z-10 w-full max-w-sm rounded-3xl p-5"
            >
              <h2 id="titulo-renomear" className="text-base font-bold">
                Nome da planta
              </h2>
              <label htmlFor="campo-renomear-planta" className="sr-only">
                Digite o nome da planta
              </label>
              <input
                id="campo-renomear-planta"
                type="text"
                autoFocus
                maxLength={32}
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                className="mt-3 w-full rounded-2xl border px-3.5 py-3 text-sm font-semibold outline-none"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--borda-forte)',
                  color: 'var(--texto)',
                }}
              />
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRenameModalOpen(false)}
                  className="min-h-[48px] rounded-2xl border px-3 text-xs font-bold active:scale-95"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--borda)',
                    color: 'var(--texto)',
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[48px] rounded-2xl px-3 text-xs font-bold active:scale-95"
                  style={{
                    backgroundColor: 'var(--primaria)',
                    color: 'var(--primaria-texto)',
                  }}
                >
                  Salvar nome
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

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

      {/* Modal de Prancha Pronta (PNG / PDF A4 / GIF / Compartilhar) */}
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
