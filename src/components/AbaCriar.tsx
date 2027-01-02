import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  Box,
  BrickWall,
  Crosshair,
  DoorOpen,
  Hand,
  LayoutGrid,
  MoreHorizontal,
  Paintbrush,
  Redo2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';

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
import { MoreToolsDrawer } from '../features/canvas/MoreToolsDrawer';
import { ArchitectReviewDrawer } from '../features/canvas/ArchitectReviewDrawer';
import { QuickMeasuresDrawer } from '../features/canvas/QuickMeasuresDrawer';

const PrintSheetModal = lazy(() =>
  import('../features/canvas/PrintSheetModal').then((m) => ({
    default: m.PrintSheetModal,
  })),
);
import { MissionPill } from '../features/canvas/MissionPill';
import { FloorPill } from '../features/canvas/FloorPill';
import { SunControlBar } from '../features/sun/SunControlBar';
import { formatAreaM2, getFloorplanBounds, wallLength } from '../features/canvas/geometry';
import { analyzeFloorplan } from '../services/architectRules';
import { useAppStore } from '../store/useAppStore';
import { parseMetersInput, useFloorplanStore } from '../store/useFloorplanStore';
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
  const activeFloor = useFloorplanStore((s) => s.activeFloor);
  const floors = useFloorplanStore((s) => s.floors);
  const setActiveFloor = useFloorplanStore((s) => s.setActiveFloor);
  const addFloor = useFloorplanStore((s) => s.addFloor);
  const removeTopFloor = useFloorplanStore((s) => s.removeTopFloor);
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
  const resizeWallLength = useFloorplanStore((s) => s.resizeWallLength);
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
  const lastSavedAt = useFloorplanStore((s) => s.lastSavedAt);
  const createNewProject = useFloorplanStore((s) => s.createNewProject);

  const viewportRef = useRef<ViewportApi | null>(null);
  const [openingGroup, setOpeningGroup] = useState<OpeningGroup>(() =>
    getOpeningSpec(openingPlacementType).group,
  );
  const [moreOpen, setMoreOpen] = useState(false);
  const [newSheetModalOpen, setNewSheetModalOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState(nome);
  const [quickRenameRoomId, setQuickRenameRoomId] = useState<string | null>(null);
  const [quickRenameDraft, setQuickRenameDraft] = useState('');
  const [editWallLengthId, setEditWallLengthId] = useState<string | null>(null);
  const [editWallLengthDraft, setEditWallLengthDraft] = useState('');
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
    const syncedFloors = floors
      .map((f) =>
        f.level === activeFloor
          ? { level: activeFloor, heightCm, walls, openings, rooms, furniture }
          : f,
      )
      .sort((a, b) => a.level - b.level);
    const floor1 = syncedFloors.find((f) => f.level === 1) ?? syncedFloors[0];
    const bounds = getFloorplanBounds(floor1.walls);
    const totalAreaAllFloors = syncedFloors.reduce(
      (sum, f) => sum + f.rooms.reduce((rSum, r) => rSum + r.areaM2, 0),
      0,
    );
    return {
      id: projectId,
      nome: nome.trim() || 'Minha prancheta',
      criadoEm,
      atualizadoEm: lastSavedAt ?? criadoEm,
      origem,
      heightCm: floor1.heightCm,
      northAngleDeg,
      roof,
      walls: floor1.walls,
      openings: floor1.openings,
      rooms: floor1.rooms,
      furniture: floor1.furniture,
      ...(syncedFloors.length > 1 ? { floors: syncedFloors } : {}),
      larguraM: Number((bounds.widthCm / 100).toFixed(2)),
      comprimentoM: Number((bounds.heightCm / 100).toFixed(2)),
      areaTotalM2: Number(totalAreaAllFloors.toFixed(2)),
    };
  }, [activeFloor, criadoEm, floors, furniture, heightCm, lastSavedAt, nome, northAngleDeg, openings, origem, projectId, roof, rooms, walls]);

  const reviewResult = useMemo(
    () => (reviewOpen ? analyzeFloorplan(currentProject) : null),
    [currentProject, reviewOpen],
  );

  const goCreateRoom = () => {
    setActiveTool('parede');
    setWallDrawMode('comodo');
  };

  useEffect(() => {
    if (!newSheetModalOpen && !renameModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNewSheetModalOpen(false);
        setRenameModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [newSheetModalOpen, renameModalOpen]);

  const handleOpenRename = () => {
    setRenameDraft(nome);
    setRenameModalOpen(true);
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = renameDraft.trim();
    if (!cleaned) return;
    setNome(cleaned);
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
        onQuickRenameRoom={(room) => {
          setEditWallLengthId(null);
          setQuickRenameRoomId(room.id);
          setQuickRenameDraft(room.name);
        }}
        onEditWallLength={(wall) => {
          setQuickRenameRoomId(null);
          setEditWallLengthId(wall.id);
          setEditWallLengthDraft((wallLength(wall) / 100).toFixed(2).replace('.', ','));
        }}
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
              className="pointer-events-auto flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 rounded-2xl border px-3 shadow-sm backdrop-blur-md transition active:scale-[0.99]"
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
                  {saveStatus === 'salvando'
                    ? 'Salvando...'
                    : saveStatus === 'salvo'
                      ? 'Salvo'
                      : 'Pronto'}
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
              className="pointer-events-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-sm backdrop-blur-md transition active:scale-95 disabled:opacity-40"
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
              className="pointer-events-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-sm backdrop-blur-md transition active:scale-95 disabled:opacity-40"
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
                const hasAnyWalls =
                  walls.length > 0 || floors.some((f) => f.walls.length > 0);
                if (!hasAnyWalls) {
                  showToast('Crie um cômodo primeiro para ver em 3D!', 2800);
                } else {
                  setOpen3D(true);
                }
              }}
              aria-label="Ver maquete em 3D"
              className="pointer-events-auto inline-flex h-11 shrink-0 items-center gap-1 rounded-2xl border px-3 text-xs font-bold shadow-sm transition active:scale-95"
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
              className="pointer-events-auto inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-2xl border px-2.5 text-xs font-bold shadow-sm backdrop-blur-md transition active:scale-95"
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
          {/* Mini balão flutuante de edição rápida ao tocar no nome do cômodo */}
          {quickRenameRoomId && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateRoom(quickRenameRoomId, { name: quickRenameDraft.trim() || 'Cômodo' });
                setQuickRenameRoomId(null);
              }}
              className="pointer-events-auto card-papel flex w-full max-w-xs items-center gap-1.5 rounded-2xl p-2 shadow-lg"
              role="dialog"
              aria-label="Editar nome do cômodo"
            >
              <input
                id="input-renomear-comodo-rapido"
                type="text"
                autoFocus
                maxLength={24}
                value={quickRenameDraft}
                onChange={(e) => setQuickRenameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setQuickRenameRoomId(null);
                  }
                }}
                placeholder="Ex.: Quarto do Lucas"
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border px-3 text-xs font-bold outline-none"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                }}
              />
              <button
                id="botao-salvar-nome-comodo-rapido"
                type="submit"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-3.5 text-xs font-bold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--primaria)',
                  color: '#FFFFFF',
                }}
              >
                Salvar
              </button>
              <button
                type="button"
                onClick={() => setQuickRenameRoomId(null)}
                aria-label="Cancelar edição do nome"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ color: 'var(--texto-suave)' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}

          {/* Mini balão flutuante para digitar a medida exata da parede (cota) */}
          {editWallLengthId && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsedM = parseMetersInput(editWallLengthDraft);
                if (parsedM === null) {
                  showToast('Digite uma medida válida em metros (ex.: 4,5).', 2400);
                  return;
                }
                resizeWallLength(editWallLengthId, parsedM * 100);
                setEditWallLengthId(null);
                showToast(`Parede ajustada para ${parsedM.toFixed(2).replace('.', ',')} m`);
              }}
              className="pointer-events-auto card-papel flex w-full max-w-xs items-center gap-1.5 rounded-2xl p-2 shadow-lg"
              role="dialog"
              aria-label="Medida exata da parede em metros"
            >
              <label htmlFor="input-medida-parede-exata" className="sr-only">
                Comprimento da parede em metros
              </label>
              <input
                id="input-medida-parede-exata"
                type="text"
                inputMode="decimal"
                autoFocus
                maxLength={8}
                value={editWallLengthDraft}
                onChange={(e) => setEditWallLengthDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setEditWallLengthId(null);
                  }
                }}
                placeholder="Ex.: 4,50"
                className="numero-medida min-h-[44px] min-w-0 flex-1 rounded-xl border px-3 text-xs font-bold outline-none"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                }}
              />
              <span className="text-xs font-bold" style={{ color: 'var(--texto-suave)' }}>
                m
              </span>
              <button
                id="botao-aplicar-medida-parede"
                type="submit"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-3.5 text-xs font-bold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--primaria)',
                  color: 'var(--primaria-texto)',
                }}
              >
                Aplicar
              </button>
              <button
                type="button"
                onClick={() => setEditWallLengthId(null)}
                aria-label="Cancelar edição da medida"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ color: 'var(--texto-suave)' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}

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

          {/* Seletor compacto de andares (1º ao 4º) */}
          <FloorPill
            activeFloor={activeFloor}
            floors={floors}
            onSelectFloor={setActiveFloor}
            onAddFloor={(copy) => {
              const created = addFloor(copy);
              if (created) {
                showToast(
                  copy
                    ? `${created}º andar criado copiando o de baixo!`
                    : `${created}º andar criado vazio!`,
                );
              }
            }}
            onRemoveTopFloor={() => {
              removeTopFloor();
              showToast('Andar de cima removido.');
            }}
          />

          {/* Pílula opcional e recolhível da missão ativa */}
          <MissionPill project={currentProject} />

          {/* Dica inicial não-intrusiva (apenas se prancheta vazia e sem projetos salvos) */}
          {walls.length === 0 && projetos.length === 0 && !hintDismissed && (
            <div
              className="pointer-events-auto card-papel mr-14 flex items-center justify-between gap-2 rounded-2xl p-2.5"
              role="status"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold leading-snug">
                  Teste puxar um cômodo ou abrir uma das 4 casas prontas!
                </p>
                <button
                  type="button"
                  onClick={() => setAbaAtiva('projetos')}
                  className="mt-1.5 inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--primaria-suave)',
                    color: 'var(--primaria)',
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
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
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
          top: 'calc(max(0.5rem, env(safe-area-inset-top, 0px)) + 54px)',
          backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 82%, transparent)',
          borderColor: 'var(--borda)',
        }}
        aria-label="Controles de zoom"
      >
        <button
          type="button"
          onClick={() => viewportRef.current?.zoomIn()}
          aria-label="Aproximar zoom"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl active:scale-95"
          style={{ color: 'var(--texto)' }}
        >
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => viewportRef.current?.zoomOut()}
          aria-label="Afastar zoom"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl active:scale-95"
          style={{ color: 'var(--texto)' }}
        >
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => viewportRef.current?.recenter()}
          aria-label="Centralizar desenho"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl active:scale-95"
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
                key={selectedFurniture.id}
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
                  className="min-h-[44px] rounded-xl px-2.5 text-xs font-bold transition active:scale-95"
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
                  className="min-h-[44px] rounded-xl px-2.5 text-xs font-bold transition active:scale-95"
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
                      className="min-h-[44px] rounded-xl px-2 text-xs font-bold transition active:scale-95"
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
                      className="min-h-[44px] shrink-0 rounded-lg border px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition active:scale-95"
                      style={{
                        backgroundColor: active ? 'var(--primaria-suave)' : 'var(--bg-app)',
                        borderColor: active ? 'var(--primaria)' : 'var(--borda)',
                        color: active ? 'var(--primaria)' : 'var(--texto)',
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
                    className="min-h-[44px] shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold"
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
                    className="min-h-[44px] shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold"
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

      {/* Menu gaveta "Mais" */}
      <MoreToolsDrawer
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        estaEscuro={estaEscuro}
        sunEnabled={sunEnabled}
        showDimensions={showDimensions}
        apelido={apelido}
        onOpenPrint={() => setPrintOpen(true)}
        onOpenReview={() => setReviewOpen(true)}
        onToggleSun={() => {
          setSunEnabled((prev) => {
            if (prev) setSunPlaying(false);
            return !prev;
          });
        }}
        onToggleDimensions={toggleDimensions}
        onOpenMeasures={() => setMeasuresOpen(true)}
        onToggleTheme={alternarTema}
        onEditStamp={abrirEdicaoApelido}
        onRename={handleOpenRename}
        onNewSheet={() => {
          const hasAnyWalls =
            walls.length > 0 || floors.some((f) => f.walls.length > 0);
          if (!hasAnyWalls) {
            handleConfirmNewSheet();
          } else {
            setNewSheetModalOpen(true);
          }
        }}
      />

      {/* Modal confiável de confirmação para Nova folha em branco */}
      <AnimatePresence>
        {newSheetModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-5"
            style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))' }}
          >
            <m.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setNewSheetModalOpen(false)}
              aria-label="Cancelar"
              className="absolute inset-0 bg-black/45"
            />
            <m.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-nova-folha"
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="card-papel relative z-10 max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-3xl p-5"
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
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal rápido para renomear o projeto */}
      <AnimatePresence>
        {renameModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-5"
            style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))' }}
          >
            <m.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRenameModalOpen(false)}
              aria-label="Fechar"
              className="absolute inset-0 bg-black/45"
            />
            <m.form
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-renomear"
              onSubmit={handleSaveRename}
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="card-papel relative z-10 max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-3xl p-5"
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
              {!renameDraft.trim() && (
                <p className="mt-1.5 text-[11px] font-medium" style={{ color: 'var(--terracota)' }}>
                  Digite um nome para salvar a planta.
                </p>
              )}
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
                  disabled={!renameDraft.trim()}
                  className="min-h-[48px] rounded-2xl px-3 text-xs font-bold active:scale-95 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--primaria)',
                    color: 'var(--primaria-texto)',
                  }}
                >
                  Salvar nome
                </button>
              </div>
            </m.form>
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

      {/* Modal de Prancha Pronta (PNG / PDF A4 / GIF / Compartilhar) carregado sob demanda */}
      {printOpen && (
        <Suspense fallback={null}>
          <PrintSheetModal
            open={printOpen}
            onClose={() => setPrintOpen(false)}
            project={currentProject}
            authorName={apelido}
          />
        </Suspense>
      )}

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
