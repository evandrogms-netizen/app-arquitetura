import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { FloorplanProject } from '../types/floorplan';
import { DEFAULT_WALL_HEIGHT_CM } from '../types/floorplan';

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
    });
  }
  return dbPromise;
}

export function normalizeProject(raw: StoredProject): FloorplanProject {
  if ('walls' in raw && Array.isArray(raw.walls)) {
    return {
      ...raw,
      heightCm: raw.heightCm ?? DEFAULT_WALL_HEIGHT_CM,
      walls: raw.walls ?? [],
      openings: raw.openings ?? [],
      rooms: raw.rooms ?? [],
      furniture: raw.furniture ?? [],
      larguraM: raw.larguraM ?? 0,
      comprimentoM: raw.comprimentoM ?? 0,
      areaTotalM2: raw.areaTotalM2 ?? 0,
      criadoEm: raw.criadoEm ?? raw.atualizadoEm,
      driveFileId: raw.driveFileId,
      lastSyncedAt: raw.lastSyncedAt,
      northAngleDeg: typeof raw.northAngleDeg === 'number' ? raw.northAngleDeg : 0,
      roof: raw.roof,
    };
  }

  return {
    id: raw.id,
    nome: raw.nome,
    atualizadoEm: raw.atualizadoEm,
    criadoEm: raw.atualizadoEm,
    origem: raw.origem,
    heightCm: DEFAULT_WALL_HEIGHT_CM,
    walls: [],
    openings: [],
    rooms: [],
    furniture: [],
    larguraM: raw.larguraM,
    comprimentoM: raw.comprimentoM,
    areaTotalM2: Number((raw.larguraM * raw.comprimentoM).toFixed(2)),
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
