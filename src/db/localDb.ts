import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { FloorplanProject, RoofConfig, RoofStyle } from '../types/floorplan';
import { DEFAULT_ROOF_CONFIG, DEFAULT_WALL_HEIGHT_CM } from '../types/floorplan';

interface LegacyProjeto {
  id: string;
  nome: string;
  larguraM: number;
  comprimentoM: number;
  atualizadoEm: string;
  origem: 'livre' | 'modelo' | 'missao';
}

type StoredProject = FloorplanProject | LegacyProjeto;

interface TracoLabDB extends DBSchema {
  projetos: {
    key: string;
    value: StoredProject;
    indexes: { 'por-data': string };
  };
  meta: {
    key: string;
    value: string;
  };
}

let dbPromise: Promise<IDBPDatabase<TracoLabDB>> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<TracoLabDB>('tracolab-local', 2, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projetos')) {
          const store = db.createObjectStore('projetos', { keyPath: 'id' });
          store.createIndex('por-data', 'atualizadoEm');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

const VALID_ROOF_STYLES = new Set<RoofStyle>([
  'nenhum',
  'duas-aguas',
  'quatro-aguas',
  'uma-agua',
  'laje-plana',
  'colonial',
  'metalico',
  'telhado-verde',
]);

function normalizeRoof(rawRoof: unknown): RoofConfig | undefined {
  if (!rawRoof || typeof rawRoof !== 'object') return undefined;
  const candidate = rawRoof as Record<string, unknown>;
  const style: RoofStyle =
    typeof candidate.style === 'string' && VALID_ROOF_STYLES.has(candidate.style as RoofStyle)
      ? (candidate.style as RoofStyle)
      : DEFAULT_ROOF_CONFIG.style;
  const color =
    typeof candidate.color === 'string' && candidate.color.trim()
      ? candidate.color
      : DEFAULT_ROOF_CONFIG.color;
  const visible =
    typeof candidate.visible === 'boolean'
      ? candidate.visible
      : DEFAULT_ROOF_CONFIG.visible;
  return { style, color, visible };
}

function makeFallbackId() {
  return `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function normalizeProject(raw: StoredProject): FloorplanProject {
  const record = (raw && typeof raw === 'object' ? raw : {}) as unknown as Record<string, unknown>;
  const id =
    typeof record.id === 'string' && record.id.trim()
      ? record.id
      : makeFallbackId();
  const nome =
    typeof record.nome === 'string' && record.nome.trim()
      ? record.nome
      : 'Planta importada';
  const atualizadoEm =
    typeof record.atualizadoEm === 'string' && record.atualizadoEm.trim()
      ? record.atualizadoEm
      : new Date().toISOString();
  const criadoEm =
    typeof record.criadoEm === 'string' && record.criadoEm.trim()
      ? record.criadoEm
      : atualizadoEm;
  const origem: FloorplanProject['origem'] =
    record.origem === 'modelo' || record.origem === 'missao' ? record.origem : 'livre';
  const northAngleDeg =
    typeof record.northAngleDeg === 'number' && Number.isFinite(record.northAngleDeg)
      ? record.northAngleDeg
      : 0;
  const roof = normalizeRoof(record.roof);

  if ('walls' in record && Array.isArray(record.walls)) {
    const typed = raw as FloorplanProject;
    const larguraM =
      typeof typed.larguraM === 'number' && Number.isFinite(typed.larguraM)
        ? typed.larguraM
        : 0;
    const comprimentoM =
      typeof typed.comprimentoM === 'number' && Number.isFinite(typed.comprimentoM)
        ? typed.comprimentoM
        : 0;
    const areaTotalM2 =
      typeof typed.areaTotalM2 === 'number' && Number.isFinite(typed.areaTotalM2)
        ? typed.areaTotalM2
        : 0;

    const rawFloors = Array.isArray(typed.floors) ? typed.floors : undefined;
    const normalizedFloors =
      rawFloors && rawFloors.length > 0
        ? rawFloors
            .filter(
              (f) =>
                Boolean(f) &&
                (f.level === 1 || f.level === 2 || f.level === 3 || f.level === 4),
            )
            .sort((a, b) => a.level - b.level)
            .map((f) => ({
              level: f.level,
              heightCm:
                typeof f.heightCm === 'number' && Number.isFinite(f.heightCm)
                  ? f.heightCm
                  : DEFAULT_WALL_HEIGHT_CM,
              walls: Array.isArray(f.walls) ? f.walls : [],
              openings: Array.isArray(f.openings) ? f.openings : [],
              rooms: Array.isArray(f.rooms) ? f.rooms : [],
              furniture: Array.isArray(f.furniture) ? f.furniture : [],
            }))
        : undefined;
    const floor1 = normalizedFloors?.find((f) => f.level === 1);

    return {
      ...typed,
      id,
      nome,
      atualizadoEm,
      criadoEm,
      origem,
      heightCm:
        floor1?.heightCm ??
        (typeof typed.heightCm === 'number' && Number.isFinite(typed.heightCm)
          ? typed.heightCm
          : DEFAULT_WALL_HEIGHT_CM),
      walls: floor1?.walls ?? typed.walls,
      openings: floor1?.openings ?? (Array.isArray(typed.openings) ? typed.openings : []),
      rooms: floor1?.rooms ?? (Array.isArray(typed.rooms) ? typed.rooms : []),
      furniture: floor1?.furniture ?? (Array.isArray(typed.furniture) ? typed.furniture : []),
      ...(normalizedFloors && normalizedFloors.length > 1 ? { floors: normalizedFloors } : {}),
      larguraM,
      comprimentoM,
      areaTotalM2,
      driveFileId: typeof typed.driveFileId === 'string' ? typed.driveFileId : undefined,
      lastSyncedAt: typeof typed.lastSyncedAt === 'string' ? typed.lastSyncedAt : undefined,
      northAngleDeg,
      roof,
    };
  }

  const larguraM =
    typeof record.larguraM === 'number' && Number.isFinite(record.larguraM)
      ? record.larguraM
      : 0;
  const comprimentoM =
    typeof record.comprimentoM === 'number' && Number.isFinite(record.comprimentoM)
      ? record.comprimentoM
      : 0;

  return {
    id,
    nome,
    atualizadoEm,
    criadoEm,
    origem,
    heightCm: DEFAULT_WALL_HEIGHT_CM,
    walls: [],
    openings: [],
    rooms: [],
    furniture: [],
    larguraM,
    comprimentoM,
    areaTotalM2: Number((larguraM * comprimentoM).toFixed(2)),
    northAngleDeg,
    roof,
  };
}

export async function listarProjetosLocais(): Promise<FloorplanProject[]> {
  const db = await getDB();
  const itens = await db.getAll('projetos');
  return itens
    .map(normalizeProject)
    .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
}

export async function buscarProjetoLocal(id: string): Promise<FloorplanProject | null> {
  const db = await getDB();
  const item = await db.get('projetos', id);
  return item ? normalizeProject(item) : null;
}

export async function salvarProjetoLocal(projeto: FloorplanProject): Promise<void> {
  const db = await getDB();
  await db.put('projetos', projeto);
}

export async function removerProjetoLocal(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('projetos', id);
}

export async function obterUltimoProjetoId(): Promise<string | null> {
  const db = await getDB();
  return (await db.get('meta', 'ultimo-projeto-id')) ?? null;
}

export async function salvarUltimoProjetoId(id: string): Promise<void> {
  const db = await getDB();
  await db.put('meta', id, 'ultimo-projeto-id');
}
