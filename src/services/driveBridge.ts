import type { FloorplanProject } from '../types/floorplan';
import { normalizeProject } from '../db/localDb';

export interface DriveBridgeConfig {
  url: string;
  key: string;
  source: 'env' | 'local';
}

export type FetchLike = typeof fetch;

const STORAGE_URL_KEY = 'tracolab-drive-bridge-url';
const STORAGE_KEY_KEY = 'tracolab-drive-bridge-key';
const STORAGE_QUEUE_KEY = 'tracolab-drive-pending-queue';

function getEnvConfig(): { url: string; key: string } {
  const envUrl = String(import.meta.env.VITE_DRIVE_BRIDGE_URL ?? '').trim();
  const envKey = String(import.meta.env.VITE_DRIVE_BRIDGE_KEY ?? '').trim();
  return { url: envUrl, key: envKey };
}

export function getDriveBridgeConfig(): DriveBridgeConfig | null {
  const env = getEnvConfig();
  if (env.url && env.key) {
    return { url: env.url, key: env.key, source: 'env' };
  }

  try {
    const localUrl = (localStorage.getItem(STORAGE_URL_KEY) ?? '').trim();
    const localKey = (localStorage.getItem(STORAGE_KEY_KEY) ?? '').trim();
    if (localUrl && localKey) {
      return { url: localUrl, key: localKey, source: 'local' };
    }
  } catch {
    // Ignora em modo privado.
  }

  return null;
}

export function saveLocalDriveBridgeConfig(url: string, key: string): void {
  try {
    localStorage.setItem(STORAGE_URL_KEY, url.trim());
    localStorage.setItem(STORAGE_KEY_KEY, key.trim());
  } catch {
    // Ignora em modo privado.
  }
}

export function clearLocalDriveBridgeConfig(): void {
  try {
    localStorage.removeItem(STORAGE_URL_KEY);
    localStorage.removeItem(STORAGE_KEY_KEY);
  } catch {
    // Ignora em modo privado.
  }
}

export function readPendingProjectQueue(): FloorplanProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((p) => normalizeProject(p as FloorplanProject));
  } catch {
    return [];
  }
}

export function enqueuePendingProject(project: FloorplanProject): void {
  const current = readPendingProjectQueue().filter((p) => p.id !== project.id);
  current.push(project);
  try {
    localStorage.setItem(STORAGE_QUEUE_KEY, JSON.stringify(current));
  } catch {
    // Ignora se localStorage estiver cheio.
  }
}

export function removePendingProject(projectId: string): void {
  const next = readPendingProjectQueue().filter((p) => p.id !== projectId);
  try {
    if (next.length === 0) {
      localStorage.removeItem(STORAGE_QUEUE_KEY);
    } else {
      localStorage.setItem(STORAGE_QUEUE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignora erro de armazenamento.
  }
}

export function clearPendingProjectQueue(): void {
  try {
    localStorage.removeItem(STORAGE_QUEUE_KEY);
  } catch {
    // Ignora erro de armazenamento.
  }
}

const BRIDGE_TIMEOUT_MS = 15_000;

async function postBridge<T extends { ok: boolean; error?: string }>(
  config: Pick<DriveBridgeConfig, 'url' | 'key'>,
  body: Record<string, unknown>,
  fetchImpl: FetchLike = fetch,
): Promise<T> {
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? globalThis.setTimeout(() => controller.abort(), BRIDGE_TIMEOUT_MS)
    : null;

  try {
    // text/plain evita pré-verificação CORS no navegador e dentro do APK Android
    const res = await fetchImpl(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, key: config.key }),
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    return (await res.json()) as T;
  } finally {
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
    }
  }
}

export async function pingDriveBridge(
  config: Pick<DriveBridgeConfig, 'url' | 'key'>,
  fetchImpl: FetchLike = fetch,
): Promise<{ ok: boolean; error?: string }> {
  return postBridge<{ ok: boolean; error?: string }>(
    config,
    { action: 'ping' },
    fetchImpl,
  );
}

export async function listBridgeProjects(
  config: Pick<DriveBridgeConfig, 'url' | 'key'>,
  fetchImpl: FetchLike = fetch,
): Promise<FloorplanProject[]> {
  const data = await postBridge<{ ok: boolean; projects?: FloorplanProject[]; error?: string }>(
    config,
    { action: 'list' },
    fetchImpl,
  );
  if (!data.ok) {
    throw new Error(data.error ?? 'list_failed');
  }
  return (data.projects ?? []).map((p) => normalizeProject(p));
}

export async function saveBridgeProject(
  config: Pick<DriveBridgeConfig, 'url' | 'key'>,
  project: FloorplanProject,
  fetchImpl: FetchLike = fetch,
): Promise<{ driveFileId: string; syncedAt: string }> {
  const data = await postBridge<{
    ok: boolean;
    driveFileId?: string;
    syncedAt?: string;
    error?: string;
  }>(
    config,
    { action: 'saveProject', project },
    fetchImpl,
  );
  if (!data.ok) {
    throw new Error(data.error ?? 'save_failed');
  }
  return {
    driveFileId: data.driveFileId ?? project.driveFileId ?? project.id,
    syncedAt: data.syncedAt ?? new Date().toISOString(),
  };
}

export async function saveBridgeSheet(
  config: Pick<DriveBridgeConfig, 'url' | 'key'>,
  fileName: string,
  mimeType: 'image/png' | 'application/pdf',
  base64Data: string,
  fetchImpl: FetchLike = fetch,
): Promise<{ driveFileId: string; url?: string }> {
  const data = await postBridge<{
    ok: boolean;
    driveFileId?: string;
    url?: string;
    error?: string;
  }>(
    config,
    { action: 'saveSheet', fileName, mimeType, base64Data },
    fetchImpl,
  );
  if (!data.ok) {
    throw new Error(data.error ?? 'sheet_failed');
  }
  return {
    driveFileId: data.driveFileId ?? '',
    url: data.url,
  };
}

export { blobToBase64 } from '../utils/shareFile';

/**
 * Une projetos locais e remotos mantendo sempre a versão mais recente (atualizadoEm),
 * preservando driveFileId e sem duplicar nem apagar nenhum desenho.
 */
export function mergeProjectsByTimestamp(
  localProjects: FloorplanProject[],
  remoteProjects: FloorplanProject[],
): {
  merged: FloorplanProject[];
  toUpload: FloorplanProject[];
  toSaveLocal: FloorplanProject[];
} {
  const byId = new Map<string, FloorplanProject>();
  const toUpload: FloorplanProject[] = [];
  const toSaveLocal: FloorplanProject[] = [];

  for (const local of localProjects) {
    byId.set(local.id, local);
  }

  for (const remote of remoteProjects) {
    const existing = byId.get(remote.id);
    if (!existing) {
      byId.set(remote.id, remote);
      toSaveLocal.push(remote);
      continue;
    }

    const localTime = Date.parse(existing.atualizadoEm) || 0;
    const remoteTime = Date.parse(remote.atualizadoEm) || 0;
    const driveFileId = remote.driveFileId ?? existing.driveFileId;

    if (remoteTime > localTime) {
      const winner: FloorplanProject = {
        ...remote,
        driveFileId,
        lastSyncedAt: remote.lastSyncedAt ?? remote.atualizadoEm,
      };
      byId.set(remote.id, winner);
      toSaveLocal.push(winner);
    } else if (localTime > remoteTime) {
      const winner: FloorplanProject = { ...existing, driveFileId };
      byId.set(existing.id, winner);
      toUpload.push(winner);
    } else {
      byId.set(existing.id, {
        ...existing,
        driveFileId,
        lastSyncedAt: remote.lastSyncedAt ?? existing.lastSyncedAt,
      });
    }
  }

  for (const local of localProjects) {
    if (!remoteProjects.some((r) => r.id === local.id)) {
      toUpload.push(local);
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) =>
    b.atualizadoEm.localeCompare(a.atualizadoEm),
  );

  return { merged, toUpload, toSaveLocal };
}
