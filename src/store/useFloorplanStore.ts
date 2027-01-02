import { create } from 'zustand';
import {
  DEFAULT_ROOF_CONFIG,
  DEFAULT_WALL_HEIGHT_CM,
  DEFAULT_WALL_THICKNESS_CM,
  getOpeningSpec,
  getProjectFloors,
  MAX_FLOORS,
  OPENING_CATALOG,
  type FloorLevel,
  type FloorLevelNumber,
  type FloorMaterial,
  type FloorplanProject,
  type FurnitureItem,
  type Opening,
  type OpeningType,
  type Point,
  type RoofConfig,
  type Room,
  type RoomKind,
  type ToolId,
  type Wall,
  ROOM_KIND_LABELS,
} from '../types/floorplan';
import type { FurnitureCatalogItem } from '../data/furnitureCatalog';
import {
  buildRectangularWalls,
  CORNER_MERGE_CM,
  detectRooms,
  distance,
  getFloorplanBounds,
  snapEndpointToWalls,
  snapValue,
  wallLength,
  wallTouchesRoom,
} from '../features/canvas/geometry';
import {
  buscarProjetoLocal,
  obterUltimoProjetoId,
  salvarProjetoLocal,
  salvarUltimoProjetoId,
} from '../db/localDb';
import { useDriveSyncStore } from './useDriveSyncStore';
import { triggerLightImpact } from '../services/nativeFeedback';

const MAX_HISTORY = 50;

export type WallDrawMode = 'comodo' | 'livre';

interface HistorySnapshot {
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: FurnitureItem[];
}

function cloneSnapshot(state: HistorySnapshot): HistorySnapshot {
  return {
    walls: state.walls.map((w) => ({
      ...w,
      start: { ...w.start },
      end: { ...w.end },
    })),
    openings: state.openings.map((o) => ({ ...o })),
    rooms: state.rooms.map((r) => ({
      ...r,
      polygon: r.polygon.map((p) => ({ ...p })),
    })),
    furniture: state.furniture.map((f) => ({ ...f })),
  };
}

let autosaveTimer: ReturnType<typeof globalThis.setTimeout> | null = null;

function cancelPendingAutosave() {
  if (autosaveTimer !== null) {
    globalThis.clearTimeout(autosaveTimer);
    autosaveTimer = null;
  }
}

function scheduleAutosave(getState: () => FloorplanState) {
  cancelPendingAutosave();
  getState().setSaveStatus('salvando');
  autosaveTimer = globalThis.setTimeout(async () => {
    autosaveTimer = null;
    await getState().saveNow();
  }, 350);
}

export function parseMetersInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s*m$/i, '').replace(',', '.');
  if (!cleaned) return null;
  const val = Number(cleaned);
  if (!Number.isFinite(val) || val <= 0) return null;
  return Math.max(0.4, Math.min(30, val));
}

function computeSummary(walls: Wall[], rooms: Room[]) {
  const bounds = getFloorplanBounds(walls);
  const areaTotalM2 = Number(
    rooms.reduce((sum, r) => sum + r.areaM2, 0).toFixed(2),
  );
  return {
    larguraM: Number((bounds.widthCm / 100).toFixed(2)),
    comprimentoM: Number((bounds.heightCm / 100).toFixed(2)),
    areaTotalM2,
  };
}

function syncActiveIntoFloors(
  floors: FloorLevel[],
  activeFloor: FloorLevelNumber,
  activeData: Pick<FloorLevel, 'heightCm' | 'walls' | 'openings' | 'rooms' | 'furniture'>,
): FloorLevel[] {
  const existing = floors.find((f) => f.level === activeFloor);
  if (existing) {
    return floors
      .map((f) => (f.level === activeFloor ? { level: activeFloor, ...activeData } : f))
      .sort((a, b) => a.level - b.level);
  }
  return [...floors, { level: activeFloor, ...activeData }].sort((a, b) => a.level - b.level);
}

function makeFloorCloneId(prefix: string, idx: number): string {
  return `${prefix}-f-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
}

function cloneFloorGeometry(source: FloorLevel, nextLevel: FloorLevelNumber): FloorLevel {
  const wallIdMap = new Map<string, string>();
  const walls: Wall[] = source.walls.map((w, idx) => {
    const newId = makeFloorCloneId('w', idx);
    wallIdMap.set(w.id, newId);
    return {
      ...w,
      id: newId,
      start: { ...w.start },
      end: { ...w.end },
    };
  });

  const openings: Opening[] = source.openings
    .filter((o) => wallIdMap.has(o.wallId))
    .map((o, idx) => ({
      ...o,
      id: makeFloorCloneId('op', idx),
      wallId: wallIdMap.get(o.wallId)!,
    }));

  const rooms: Room[] = source.rooms.map((r, idx) => ({
    ...r,
    id: makeFloorCloneId('rm', idx),
    polygon: r.polygon.map((p) => ({ ...p })),
  }));

  return {
    level: nextLevel,
    heightCm: source.heightCm || DEFAULT_WALL_HEIGHT_CM,
    walls,
    openings,
    rooms,
    furniture: [],
  };
}

function makeEmptyFloor(level: FloorLevelNumber, heightCm: number): FloorLevel {
  return {
    level,
    heightCm: heightCm || DEFAULT_WALL_HEIGHT_CM,
    walls: [],
    openings: [],
    rooms: [],
    furniture: [],
  };
}

interface FloorplanState {
  projectId: string;
  nome: string;
  criadoEm: string;
  origem: FloorplanProject['origem'];
  heightCm: number;
  northAngleDeg: number;
  roof: RoofConfig;
  driveFileId?: string;
  lastSyncedAt?: string;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: FurnitureItem[];
  activeFloor: FloorLevelNumber;
  floors: FloorLevel[];

  activeTool: ToolId;
  wallDrawMode: WallDrawMode;
  openingPlacementType: OpeningType;
  showDimensions: boolean;
  selectedWallId: string | null;
  selectedOpeningId: string | null;
  selectedRoomId: string | null;
  selectedFurnitureId: string | null;

  past: HistorySnapshot[];
  future: HistorySnapshot[];
  historyByFloor: Partial<
    Record<FloorLevelNumber, { past: HistorySnapshot[]; future: HistorySnapshot[] }>
  >;
  hydrated: boolean;
  saveStatus: 'salvo' | 'salvando' | 'pronto';
  lastSavedAt: string | null;

  setSaveStatus: (status: FloorplanState['saveStatus']) => void;
  setActiveTool: (tool: ToolId) => void;
  setWallDrawMode: (mode: WallDrawMode) => void;
  setOpeningPlacementType: (type: OpeningType) => void;
  setRoof: (updates: Partial<RoofConfig>) => void;
  toggleDimensions: () => void;
  setNome: (nome: string) => void;
  rotateNorth45: () => void;
  clearSelection: () => void;
  selectWall: (id: string | null) => void;
  selectOpening: (id: string | null) => void;
  selectRoom: (id: string | null) => void;
  selectFurniture: (id: string | null) => void;

  setActiveFloor: (level: FloorLevelNumber) => void;
  addFloor: (copyFromBelow?: boolean) => FloorLevelNumber | null;
  removeTopFloor: () => void;

  addWall: (rawStart: Point, rawEnd: Point, thresholdCm?: number) => void;
  addRectangularRoom: (cornerA: Point, cornerB: Point) => void;
  resizeWallLength: (wallId: string, newLengthCm: number) => void;
  deleteWall: (wallId: string) => void;

  addOpeningOnWall: (wallId: string, offsetCm: number, type?: OpeningType) => Opening | null;
  flipOpening: (openingId: string) => void;
  resizeOpening: (openingId: string, deltaCm: number) => void;
  cycleOpeningType: (openingId: string) => void;
  deleteOpening: (openingId: string) => void;

  updateRoom: (
    roomId: string,
    updates: Partial<Pick<Room, 'name' | 'kind' | 'floorMaterial' | 'wallColor'>>,
  ) => void;

  addFurniture: (item: FurnitureCatalogItem, x?: number, y?: number) => FurnitureItem;
  moveFurniture: (id: string, x: number, y: number, pushToHistory?: boolean) => void;
  rotateFurniture90: (id: string) => void;
  updateFurnitureColor: (id: string, color: string) => void;
  duplicateFurniture: (id: string) => FurnitureItem | null;
  deleteFurniture: (id: string) => void;

  undo: () => void;
  redo: () => void;

  hydrateLastProject: () => Promise<void>;
  saveNow: () => Promise<FloorplanProject | null>;
  createNewProject: (nome?: string) => void;
  openProject: (project: FloorplanProject) => void;
  openTemplateCopy: (template: FloorplanProject) => void;
  applyRemoteProjectIfActive: (project: FloorplanProject) => void;
}

function makeProjectId() {
  return `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export const useFloorplanStore = create<FloorplanState>((set, get) => {
  const pushHistory = () => {
    const s = get();
    const snapshot = cloneSnapshot(s);
    const nextPast = [...s.past, snapshot];
    if (nextPast.length > MAX_HISTORY) {
      nextPast.shift();
    }
    return { past: nextPast, future: [] as HistorySnapshot[] };
  };

  return {
    projectId: makeProjectId(),
    nome: 'Minha prancheta',
    criadoEm: new Date().toISOString(),
    origem: 'livre',
    heightCm: DEFAULT_WALL_HEIGHT_CM,
    northAngleDeg: 0,
    roof: { ...DEFAULT_ROOF_CONFIG },
    driveFileId: undefined,
    lastSyncedAt: undefined,
    walls: [],
    openings: [],
    rooms: [],
    furniture: [],
    activeFloor: 1,
    floors: [makeEmptyFloor(1, DEFAULT_WALL_HEIGHT_CM)],

    activeTool: 'parede',
    wallDrawMode: 'comodo',
    openingPlacementType: 'porta',
    showDimensions: true,
    selectedWallId: null,
    selectedOpeningId: null,
    selectedRoomId: null,
    selectedFurnitureId: null,

    past: [],
    future: [],
    historyByFloor: {},
    hydrated: false,
    saveStatus: 'pronto',
    lastSavedAt: null,

    setSaveStatus: (saveStatus) => set({ saveStatus }),
    setActiveTool: (activeTool) =>
      set({
        activeTool,
        selectedWallId: null,
        selectedOpeningId: activeTool === 'abertura' ? get().selectedOpeningId : null,
        selectedRoomId: activeTool === 'pintar' ? get().selectedRoomId : null,
        selectedFurnitureId: activeTool === 'mover' ? get().selectedFurnitureId : null,
      }),
    setWallDrawMode: (wallDrawMode) => set({ wallDrawMode }),
    setOpeningPlacementType: (openingPlacementType) => set({ openingPlacementType }),
    setRoof: (updates) => {
      set((s) => ({ roof: { ...s.roof, ...updates } }));
      scheduleAutosave(get);
    },
    toggleDimensions: () => set((s) => ({ showDimensions: !s.showDimensions })),
    setNome: (nome) => {
      set({ nome });
      scheduleAutosave(get);
    },
    rotateNorth45: () => {
      set((s) => ({ northAngleDeg: (s.northAngleDeg + 45) % 360 }));
      scheduleAutosave(get);
    },
    clearSelection: () =>
      set({
        selectedWallId: null,
        selectedOpeningId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
      }),
    selectWall: (id) =>
      set({
        selectedWallId: id,
        selectedOpeningId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
      }),
    selectOpening: (id) =>
      set({
        selectedOpeningId: id,
        selectedWallId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
      }),
    selectRoom: (id) =>
      set({
        selectedRoomId: id,
        selectedWallId: null,
        selectedOpeningId: null,
        selectedFurnitureId: null,
      }),
    selectFurniture: (id) =>
      set({
        selectedFurnitureId: id,
        selectedWallId: null,
        selectedOpeningId: null,
        selectedRoomId: null,
      }),

    setActiveFloor: (level) => {
      const s = get();
      if (level === s.activeFloor) return;
      const synced = syncActiveIntoFloors(s.floors, s.activeFloor, {
        heightCm: s.heightCm,
        walls: s.walls,
        openings: s.openings,
        rooms: s.rooms,
        furniture: s.furniture,
      });
      const target = synced.find((f) => f.level === level);
      if (!target) return;

      const nextHistoryByFloor = {
        ...s.historyByFloor,
        [s.activeFloor]: { past: s.past, future: s.future },
      };
      const targetHistory = nextHistoryByFloor[level] ?? { past: [], future: [] };

      set({
        floors: synced,
        activeFloor: level,
        heightCm: target.heightCm,
        walls: target.walls,
        openings: target.openings,
        rooms: target.rooms,
        furniture: target.furniture,
        selectedWallId: null,
        selectedOpeningId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
        historyByFloor: nextHistoryByFloor,
        past: targetHistory.past,
        future: targetHistory.future,
      });
    },

    addFloor: (copyFromBelow = false) => {
      const s = get();
      const synced = syncActiveIntoFloors(s.floors, s.activeFloor, {
        heightCm: s.heightCm,
        walls: s.walls,
        openings: s.openings,
        rooms: s.rooms,
        furniture: s.furniture,
      });
      if (synced.length >= MAX_FLOORS) return null;

      const topFloor = synced[synced.length - 1];
      const nextNum = Math.min(MAX_FLOORS, topFloor.level + 1) as FloorLevelNumber;
      const newFloor = copyFromBelow
        ? cloneFloorGeometry(topFloor, nextNum)
        : makeEmptyFloor(nextNum, topFloor.heightCm || DEFAULT_WALL_HEIGHT_CM);

      const nextFloors = [...synced, newFloor].sort((a, b) => a.level - b.level);
      const nextHistoryByFloor = {
        ...s.historyByFloor,
        [s.activeFloor]: { past: s.past, future: s.future },
        [nextNum]: { past: [], future: [] },
      };

      set({
        floors: nextFloors,
        activeFloor: nextNum,
        heightCm: newFloor.heightCm,
        walls: newFloor.walls,
        openings: newFloor.openings,
        rooms: newFloor.rooms,
        furniture: newFloor.furniture,
        selectedWallId: null,
        selectedOpeningId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
        historyByFloor: nextHistoryByFloor,
        past: [],
        future: [],
      });
      scheduleAutosave(get);
      return nextNum;
    },

    removeTopFloor: () => {
      const s = get();
      const synced = syncActiveIntoFloors(s.floors, s.activeFloor, {
        heightCm: s.heightCm,
        walls: s.walls,
        openings: s.openings,
        rooms: s.rooms,
        furniture: s.furniture,
      });
      if (synced.length <= 1) return;

      const removedLevel = synced[synced.length - 1].level;
      const remaining = synced.slice(0, -1);
      const nextActive = Math.min(
        s.activeFloor,
        remaining[remaining.length - 1].level,
      ) as FloorLevelNumber;
      const target = remaining.find((f) => f.level === nextActive) ?? remaining[0];

      const nextHistoryByFloor = {
        ...s.historyByFloor,
        [s.activeFloor]: { past: s.past, future: s.future },
      };
      delete nextHistoryByFloor[removedLevel];
      const targetHistory = nextHistoryByFloor[target.level] ?? { past: [], future: [] };

      set({
        floors: remaining,
        activeFloor: target.level,
        heightCm: target.heightCm,
        walls: target.walls,
        openings: target.openings,
        rooms: target.rooms,
        furniture: target.furniture,
        selectedWallId: null,
        selectedOpeningId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
        historyByFloor: nextHistoryByFloor,
        past: targetHistory.past,
        future: targetHistory.future,
      });
      scheduleAutosave(get);
    },

    addWall: (rawStart, rawEnd, thresholdCm = CORNER_MERGE_CM) => {
      const s = get();
      const startSnap = snapEndpointToWalls(rawStart, s.walls, thresholdCm);
      const endSnap = snapEndpointToWalls(rawEnd, s.walls, thresholdCm);
      if (distance(startSnap.point, endSnap.point) < 20) {
        return;
      }

      const history = pushHistory();
      const newWall: Wall = {
        id: `wall-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        start: startSnap.point,
        end: endSnap.point,
        thicknessCm: DEFAULT_WALL_THICKNESS_CM,
        heightCm: s.heightCm,
        color: '#2B2D2F',
      };

      const nextWalls = [...s.walls, newWall];
      const nextRooms = detectRooms(nextWalls, s.rooms);

      set({
        ...history,
        walls: nextWalls,
        rooms: nextRooms,
        selectedWallId: null,
        selectedOpeningId: null,
        selectedFurnitureId: null,
      });
      void triggerLightImpact();
      scheduleAutosave(get);
    },

    addRectangularRoom: (cornerA, cornerB) => {
      const x0 = snapValue(Math.min(cornerA.x, cornerB.x), 10);
      const y0 = snapValue(Math.min(cornerA.y, cornerB.y), 10);
      const x1 = snapValue(Math.max(cornerA.x, cornerB.x), 10);
      const y1 = snapValue(Math.max(cornerA.y, cornerB.y), 10);
      const widthCm = x1 - x0;
      const lengthCm = y1 - y0;
      if (widthCm < 60 || lengthCm < 60) return;

      const s = get();
      const history = pushHistory();
      const rectWalls = buildRectangularWalls(widthCm, lengthCm, x0, y0, '#2B2D2F').map(
        (w, idx) => ({
          ...w,
          id: `wall-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          heightCm: s.heightCm,
        }),
      );

      // Evita duplicar paredes exatamente sobrepostas quando o novo cômodo encosta em outro
      const edgeKey = (a: Point, b: Point) => {
        const k1 = `${Math.round(a.x)},${Math.round(a.y)}`;
        const k2 = `${Math.round(b.x)},${Math.round(b.y)}`;
        return k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
      };
      const existingKeys = new Set(s.walls.map((w) => edgeKey(w.start, w.end)));
      const newWalls = rectWalls.filter((w) => !existingKeys.has(edgeKey(w.start, w.end)));
      if (newWalls.length === 0) return;

      const nextWalls = [...s.walls, ...newWalls];
      const nextRooms = detectRooms(nextWalls, s.rooms);

      set({
        ...history,
        walls: nextWalls,
        rooms: nextRooms,
        selectedWallId: null,
        selectedOpeningId: null,
        selectedFurnitureId: null,
      });
      void triggerLightImpact();
      scheduleAutosave(get);
    },

    resizeWallLength: (wallId, newLengthCm) => {
      const s = get();
      const target = s.walls.find((w) => w.id === wallId);
      if (!target) return;

      const curLen = wallLength(target);
      if (curLen < 1) return;

      const clampedLen = Math.max(40, Math.min(3000, Math.round(newLengthCm * 2) / 2));
      if (Math.abs(clampedLen - curLen) < 0.5) return;

      const ux = (target.end.x - target.start.x) / curLen;
      const uy = (target.end.y - target.start.y) / curLen;
      const oldEnd = target.end;
      const nextEnd: Point = {
        x: Math.round((target.start.x + ux * clampedLen) * 2) / 2,
        y: Math.round((target.start.y + uy * clampedLen) * 2) / 2,
      };
      const dx = nextEnd.x - oldEnd.x;
      const dy = nextEnd.y - oldEnd.y;

      const history = pushHistory();
      const isAtOldEnd = (pt: Point) => distance(pt, oldEnd) <= 2;
      const nextWalls = s.walls.map((w) => {
        if (w.id === wallId) {
          return { ...w, end: nextEnd };
        }
        const moveStart = isAtOldEnd(w.start);
        const moveEnd = isAtOldEnd(w.end);
        if (!moveStart && !moveEnd) return w;
        return {
          ...w,
          start: moveStart ? { x: w.start.x + dx, y: w.start.y + dy } : w.start,
          end: moveEnd ? { x: w.end.x + dx, y: w.end.y + dy } : w.end,
        };
      });

      const nextWallMap = new Map(nextWalls.map((w) => [w.id, w]));
      const nextOpenings = s.openings.map((o) => {
        const w = nextWallMap.get(o.wallId);
        if (!w) return o;
        const wLen = wallLength(w);
        const maxWidth = Math.max(30, wLen - 16);
        const nextWidth = Math.min(o.widthCm, maxWidth);
        const margin = Math.min(wLen / 2, nextWidth / 2 + 8);
        const nextOffset = Math.max(margin, Math.min(wLen - margin, o.offsetCm));
        if (nextWidth === o.widthCm && nextOffset === o.offsetCm) return o;
        return { ...o, widthCm: nextWidth, offsetCm: nextOffset };
      });

      const nextRooms = detectRooms(nextWalls, s.rooms);
      set({
        ...history,
        walls: nextWalls,
        openings: nextOpenings,
        rooms: nextRooms,
      });
      void triggerLightImpact();
      scheduleAutosave(get);
    },

    deleteWall: (wallId) => {
      const s = get();
      const history = pushHistory();
      const nextWalls = s.walls.filter((w) => w.id !== wallId);
      const nextOpenings = s.openings.filter((o) => o.wallId !== wallId);
      const nextRooms = detectRooms(nextWalls, s.rooms);
      set({
        ...history,
        walls: nextWalls,
        openings: nextOpenings,
        rooms: nextRooms,
        selectedWallId: null,
      });
      scheduleAutosave(get);
    },

    addOpeningOnWall: (wallId, offsetCm, type = 'porta') => {
      const s = get();
      const wall = s.walls.find((w) => w.id === wallId);
      if (!wall) return null;

      const len = wallLength(wall);
      if (len < 60) return null;

      const spec = getOpeningSpec(type);
      const widthCm = Math.min(spec.defaultWidthCm, Math.max(50, Math.floor((len - 20) / 10) * 10));
      const margin = widthCm / 2 + 10;
      const clampedOffset = Math.max(
        margin,
        Math.min(len - margin, Math.round(offsetCm / 10) * 10),
      );

      const history = pushHistory();
      const newOpening: Opening = {
        id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        wallId,
        type,
        offsetCm: clampedOffset,
        widthCm,
        heightCm: spec.defaultHeightCm,
        swingSide: 1,
        hingeSide: 1,
      };

      set({
        ...history,
        openings: [...s.openings, newOpening],
        selectedOpeningId: newOpening.id,
        selectedRoomId: null,
        selectedWallId: null,
        selectedFurnitureId: null,
      });
      scheduleAutosave(get);
      return newOpening;
    },

    flipOpening: (openingId) => {
      const s = get();
      const opening = s.openings.find((o) => o.id === openingId);
      if (!opening) return;
      const history = pushHistory();
      const nextOpenings = s.openings.map((o) => {
        if (o.id !== openingId) return o;
        if (o.type === 'porta') {
          if (o.swingSide === 1 && o.hingeSide === 1) {
            return { ...o, swingSide: -1 as const, hingeSide: 1 as const };
          }
          if (o.swingSide === -1 && o.hingeSide === 1) {
            return { ...o, swingSide: -1 as const, hingeSide: -1 as const };
          }
          if (o.swingSide === -1 && o.hingeSide === -1) {
            return { ...o, swingSide: 1 as const, hingeSide: -1 as const };
          }
          return { ...o, swingSide: 1 as const, hingeSide: 1 as const };
        }
        return { ...o, swingSide: (o.swingSide === 1 ? -1 : 1) as 1 | -1 };
      });
      set({ ...history, openings: nextOpenings });
      scheduleAutosave(get);
    },

    resizeOpening: (openingId, deltaCm) => {
      const s = get();
      const opening = s.openings.find((o) => o.id === openingId);
      if (!opening) return;
      const wall = s.walls.find((w) => w.id === opening.wallId);
      if (!wall) return;

      const maxWidth = Math.max(60, Math.floor((wallLength(wall) - 20) / 10) * 10);
      const nextWidth = Math.max(50, Math.min(maxWidth, opening.widthCm + deltaCm));
      if (nextWidth === opening.widthCm) return;

      const margin = nextWidth / 2 + 10;
      const nextOffset = Math.max(
        margin,
        Math.min(wallLength(wall) - margin, opening.offsetCm),
      );

      const history = pushHistory();
      set({
        ...history,
        openings: s.openings.map((o) =>
          o.id === openingId
            ? { ...o, widthCm: nextWidth, offsetCm: nextOffset }
            : o,
        ),
      });
      scheduleAutosave(get);
    },

    cycleOpeningType: (openingId) => {
      const s = get();
      const opening = s.openings.find((o) => o.id === openingId);
      if (!opening) return;
      const order = OPENING_CATALOG.map((o) => o.id);
      const nextType = order[(order.indexOf(opening.type) + 1) % order.length];
      const spec = getOpeningSpec(nextType);
      const history = pushHistory();
      set({
        ...history,
        openings: s.openings.map((o) =>
          o.id === openingId
            ? {
                ...o,
                type: nextType,
                heightCm: spec.defaultHeightCm,
              }
            : o,
        ),
      });
      scheduleAutosave(get);
    },

    deleteOpening: (openingId) => {
      const s = get();
      const history = pushHistory();
      set({
        ...history,
        openings: s.openings.filter((o) => o.id !== openingId),
        selectedOpeningId: null,
      });
      scheduleAutosave(get);
    },

    updateRoom: (roomId, updates) => {
      const s = get();
      const targetRoom = s.rooms.find((r) => r.id === roomId);
      if (!targetRoom) return;
      const history = pushHistory();
      const nextRooms = s.rooms.map((r) => {
        if (r.id !== roomId) return r;
        const nextKind: RoomKind = updates.kind ?? r.kind;
        const nextName =
          updates.name !== undefined
            ? updates.name
            : updates.kind
              ? ROOM_KIND_LABELS[nextKind]
              : r.name;
        const nextFloor: FloorMaterial = updates.floorMaterial ?? r.floorMaterial;
        const nextWallColor = updates.wallColor ?? r.wallColor;
        return {
          ...r,
          kind: nextKind,
          name: nextName,
          floorMaterial: nextFloor,
          wallColor: nextWallColor,
        };
      });
      const nextWalls = updates.wallColor
        ? s.walls.map((w) =>
            wallTouchesRoom(w, targetRoom) ? { ...w, color: updates.wallColor! } : w,
          )
        : s.walls;
      set({ ...history, rooms: nextRooms, walls: nextWalls });
      scheduleAutosave(get);
    },

    addFurniture: (item, x, y) => {
      const s = get();
      const bounds = getFloorplanBounds(s.walls);
      const defaultX =
        x !== undefined ? x : (bounds.minX + bounds.maxX) / 2;
      const defaultY =
        y !== undefined ? y : (bounds.minY + bounds.maxY) / 2;

      const offset = (s.furniture.length % 4) * 20;
      const newItem: FurnitureItem = {
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        catalogId: item.id,
        name: item.name,
        x: snapValue(defaultX + offset, 10),
        y: snapValue(defaultY + offset, 10),
        widthCm: item.widthCm,
        depthCm: item.depthCm,
        heightCm: item.heightCm,
        rotationDeg: 0,
        color: item.defaultColor,
      };

      const history = pushHistory();
      set({
        ...history,
        furniture: [...s.furniture, newItem],
        activeTool: 'mover',
        selectedFurnitureId: newItem.id,
        selectedRoomId: null,
        selectedWallId: null,
        selectedOpeningId: null,
      });
      scheduleAutosave(get);
      return newItem;
    },

    moveFurniture: (id, x, y, pushToHistory = true) => {
      const s = get();
      const snappedX = snapValue(x, 10);
      const snappedY = snapValue(y, 10);
      const current = s.furniture.find((f) => f.id === id);
      if (!current) return;
      if (current.x === snappedX && current.y === snappedY) return;

      const history = pushToHistory ? pushHistory() : {};
      set({
        ...history,
        furniture: s.furniture.map((f) =>
          f.id === id ? { ...f, x: snappedX, y: snappedY } : f,
        ),
      });
      scheduleAutosave(get);
    },

    rotateFurniture90: (id) => {
      const s = get();
      const current = s.furniture.find((f) => f.id === id);
      if (!current) return;
      const history = pushHistory();
      set({
        ...history,
        furniture: s.furniture.map((f) =>
          f.id === id
            ? { ...f, rotationDeg: (f.rotationDeg + 90) % 360 }
            : f,
        ),
      });
      scheduleAutosave(get);
    },

    updateFurnitureColor: (id, color) => {
      const s = get();
      const current = s.furniture.find((f) => f.id === id);
      if (!current) return;
      const history = pushHistory();
      set({
        ...history,
        furniture: s.furniture.map((f) =>
          f.id === id ? { ...f, color } : f,
        ),
      });
      scheduleAutosave(get);
    },

    duplicateFurniture: (id) => {
      const s = get();
      const current = s.furniture.find((f) => f.id === id);
      if (!current) return null;
      const copy: FurnitureItem = {
        ...current,
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        x: snapValue(current.x + 30, 10),
        y: snapValue(current.y + 30, 10),
      };
      const history = pushHistory();
      set({
        ...history,
        furniture: [...s.furniture, copy],
        selectedFurnitureId: copy.id,
      });
      scheduleAutosave(get);
      return copy;
    },

    deleteFurniture: (id) => {
      const s = get();
      const history = pushHistory();
      set({
        ...history,
        furniture: s.furniture.filter((f) => f.id !== id),
        selectedFurnitureId: null,
      });
      scheduleAutosave(get);
    },

    undo: () => {
      const s = get();
      if (s.past.length === 0) return;
      const previous = s.past[s.past.length - 1];
      const nextPast = s.past.slice(0, -1);
      const currentSnap = cloneSnapshot(s);
      const restored = cloneSnapshot(previous);
      set({
        ...restored,
        floors: syncActiveIntoFloors(s.floors, s.activeFloor, {
          heightCm: s.heightCm,
          ...restored,
        }),
        past: nextPast,
        future: [currentSnap, ...s.future].slice(0, MAX_HISTORY),
        selectedOpeningId: null,
        selectedWallId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
      });
      scheduleAutosave(get);
    },

    redo: () => {
      const s = get();
      if (s.future.length === 0) return;
      const next = s.future[0];
      const nextFuture = s.future.slice(1);
      const currentSnap = cloneSnapshot(s);
      const restored = cloneSnapshot(next);
      set({
        ...restored,
        floors: syncActiveIntoFloors(s.floors, s.activeFloor, {
          heightCm: s.heightCm,
          ...restored,
        }),
        past: [...s.past, currentSnap].slice(-MAX_HISTORY),
        future: nextFuture,
        selectedOpeningId: null,
        selectedWallId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
      });
      scheduleAutosave(get);
    },

    hydrateLastProject: async () => {
      if (get().hydrated) return;
      try {
        const lastId = await obterUltimoProjetoId();
        if (lastId) {
          const project = await buscarProjetoLocal(lastId);
          if (project) {
            const loadedFloors = getProjectFloors(project);
            const firstFloor = loadedFloors[0];
            set({
              projectId: project.id,
              nome: project.nome,
              criadoEm: project.criadoEm,
              origem: project.origem,
              heightCm: firstFloor.heightCm,
              northAngleDeg: project.northAngleDeg ?? 0,
              roof: project.roof ?? { ...DEFAULT_ROOF_CONFIG },
              driveFileId: project.driveFileId,
              lastSyncedAt: project.lastSyncedAt,
              walls: firstFloor.walls,
              openings: firstFloor.openings,
              rooms: firstFloor.rooms,
              furniture: firstFloor.furniture,
              activeFloor: 1,
              floors: loadedFloors,
              past: [],
              future: [],
              hydrated: true,
              saveStatus: 'salvo',
              lastSavedAt: project.atualizadoEm,
            });
            return;
          }
        }
      } catch {
        // Segue com prancheta nova se houver erro de leitura local.
      }
      set({ hydrated: true, saveStatus: 'pronto' });
    },

    saveNow: async () => {
      const s = get();
      const syncedFloors = syncActiveIntoFloors(s.floors, s.activeFloor, {
        heightCm: s.heightCm,
        walls: s.walls,
        openings: s.openings,
        rooms: s.rooms,
        furniture: s.furniture,
      });
      const floor1 = syncedFloors.find((f) => f.level === 1) ?? syncedFloors[0];
      const summary = computeSummary(
        floor1.walls,
        syncedFloors.flatMap((f) => f.rooms),
      );
      const now = new Date().toISOString();
      const project: FloorplanProject = {
        id: s.projectId,
        nome: s.nome.trim() || 'Minha prancheta',
        criadoEm: s.criadoEm,
        atualizadoEm: now,
        origem: s.origem,
        heightCm: floor1.heightCm,
        northAngleDeg: s.northAngleDeg,
        roof: s.roof,
        driveFileId: s.driveFileId,
        lastSyncedAt: s.lastSyncedAt,
        walls: floor1.walls,
        openings: floor1.openings,
        rooms: floor1.rooms,
        furniture: floor1.furniture,
        ...(syncedFloors.length > 1 ? { floors: syncedFloors } : {}),
        larguraM: summary.larguraM,
        comprimentoM: summary.comprimentoM,
        areaTotalM2: summary.areaTotalM2,
      };
      try {
        await salvarProjetoLocal(project);
        await salvarUltimoProjetoId(project.id);
        set({ floors: syncedFloors, saveStatus: 'salvo', lastSavedAt: now });
        useDriveSyncStore.getState().scheduleAutoSync(project);
        return project;
      } catch {
        set({ saveStatus: 'pronto' });
        return null;
      }
    },

    createNewProject: (nome = 'Nova prancheta') => {
      cancelPendingAutosave();
      const now = new Date().toISOString();
      const id = makeProjectId();
      set({
        projectId: id,
        nome,
        criadoEm: now,
        origem: 'livre',
        heightCm: DEFAULT_WALL_HEIGHT_CM,
        northAngleDeg: 0,
        roof: { ...DEFAULT_ROOF_CONFIG },
        driveFileId: undefined,
        lastSyncedAt: undefined,
        walls: [],
        openings: [],
        rooms: [],
        furniture: [],
        activeFloor: 1,
        floors: [makeEmptyFloor(1, DEFAULT_WALL_HEIGHT_CM)],
        past: [],
        future: [],
        historyByFloor: {},
        selectedWallId: null,
        selectedOpeningId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
        activeTool: 'parede',
        saveStatus: 'pronto',
        lastSavedAt: null,
      });
      void get().saveNow();
    },

    openProject: (project) => {
      cancelPendingAutosave();
      const loadedFloors = getProjectFloors(project);
      const firstFloor = loadedFloors[0];
      set({
        projectId: project.id,
        nome: project.nome,
        criadoEm: project.criadoEm,
        origem: project.origem,
        heightCm: firstFloor.heightCm,
        northAngleDeg: project.northAngleDeg ?? 0,
        roof: project.roof ? { ...project.roof } : { ...DEFAULT_ROOF_CONFIG },
        driveFileId: project.driveFileId,
        lastSyncedAt: project.lastSyncedAt,
        walls: firstFloor.walls,
        openings: firstFloor.openings,
        rooms: firstFloor.rooms,
        furniture: firstFloor.furniture,
        activeFloor: 1,
        floors: loadedFloors,
        past: [],
        future: [],
        historyByFloor: {},
        selectedWallId: null,
        selectedOpeningId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
        saveStatus: 'salvo',
        lastSavedAt: project.atualizadoEm,
      });
      void salvarUltimoProjetoId(project.id).catch(() => {});
    },

    openTemplateCopy: (template) => {
      cancelPendingAutosave();
      const now = new Date().toISOString();
      const id = makeProjectId();
      const clonedWalls = template.walls.map((w) => ({
        ...w,
        start: { ...w.start },
        end: { ...w.end },
      }));
      const clonedOpenings = template.openings.map((o) => ({ ...o }));
      const clonedRooms = template.rooms.map((r) => ({
        ...r,
        polygon: r.polygon.map((p) => ({ ...p })),
      }));
      const clonedFurniture = template.furniture.map((f) => ({ ...f }));
      const floor1: FloorLevel = {
        level: 1,
        heightCm: template.heightCm,
        walls: clonedWalls,
        openings: clonedOpenings,
        rooms: clonedRooms,
        furniture: clonedFurniture,
      };
      set({
        projectId: id,
        nome: template.nome,
        criadoEm: now,
        origem: 'modelo',
        heightCm: template.heightCm,
        northAngleDeg: template.northAngleDeg ?? 0,
        roof: template.roof ? { ...template.roof } : { ...DEFAULT_ROOF_CONFIG },
        driveFileId: undefined,
        lastSyncedAt: undefined,
        walls: clonedWalls,
        openings: clonedOpenings,
        rooms: clonedRooms,
        furniture: clonedFurniture,
        activeFloor: 1,
        floors: [floor1],
        past: [],
        future: [],
        historyByFloor: {},
        selectedWallId: null,
        selectedOpeningId: null,
        selectedRoomId: null,
        selectedFurnitureId: null,
        activeTool: 'mover',
        saveStatus: 'pronto',
        lastSavedAt: null,
      });
      void get().saveNow();
    },

    applyRemoteProjectIfActive: (project) => {
      const s = get();
      if (s.projectId !== project.id) return;

      const remoteTime = Date.parse(project.atualizadoEm) || 0;
      const localTime = Date.parse(s.lastSavedAt ?? '') || 0;

      if (remoteTime > localTime) {
        cancelPendingAutosave();
        const loadedFloors = getProjectFloors(project);
        const targetLevel = Math.min(
          s.activeFloor,
          loadedFloors[loadedFloors.length - 1].level,
        ) as FloorLevelNumber;
        const targetFloor =
          loadedFloors.find((f) => f.level === targetLevel) ?? loadedFloors[0];
        set({
          nome: project.nome,
          criadoEm: project.criadoEm,
          origem: project.origem,
          heightCm: targetFloor.heightCm,
          northAngleDeg: project.northAngleDeg ?? 0,
          roof: project.roof ? { ...project.roof } : { ...DEFAULT_ROOF_CONFIG },
          driveFileId: project.driveFileId,
          lastSyncedAt: project.lastSyncedAt,
          walls: targetFloor.walls,
          openings: targetFloor.openings,
          rooms: targetFloor.rooms,
          furniture: targetFloor.furniture,
          activeFloor: targetFloor.level,
          floors: loadedFloors,
          past: [],
          future: [],
          historyByFloor: {},
          selectedWallId: null,
          selectedOpeningId: null,
          selectedRoomId: null,
          selectedFurnitureId: null,
          saveStatus: 'salvo',
          lastSavedAt: project.atualizadoEm,
        });
      } else {
        set({
          driveFileId: project.driveFileId ?? s.driveFileId,
          lastSyncedAt: project.lastSyncedAt ?? s.lastSyncedAt,
        });
      }
    },
  };
});
