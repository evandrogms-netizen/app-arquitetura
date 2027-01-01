import type { FloorplanProject } from '../types/floorplan';
import { normalizeProject } from '../db/localDb';

export const TRACOLAB_DRIVE_FOLDER_NAME = 'TraçoLab - Plantas';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

export type FetchLike = typeof fetch;

export interface RemoteProjectFile {
  id: string;
  name: string;
  modifiedTime?: string;
}

function sanitizeFileSlug(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return clean || 'planta';
}

export function buildProjectFileName(project: Pick<FloorplanProject, 'id' | 'nome'>): string {
  return `${sanitizeFileSlug(project.nome)}-${project.id}.tracolab.json`;
}

export async function ensureTracoLabFolder(
  accessToken: string,
  fetchImpl: FetchLike = fetch,
): Promise<string> {
  const query = `name = '${TRACOLAB_DRIVE_FOLDER_NAME}' and mimeType = '${FOLDER_MIME}' and trashed = false`;
  const searchUrl = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name)&spaces=drive`;

  const searchRes = await fetchImpl(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!searchRes.ok) {
    throw new Error(`Falha ao procurar pasta (${searchRes.status})`);
  }

  const data = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> };
  if (data.files && data.files.length > 0) {
    return data.files[0].id;
  }

  const createRes = await fetchImpl(`${DRIVE_API_BASE}/files`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: TRACOLAB_DRIVE_FOLDER_NAME,
      mimeType: FOLDER_MIME,
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Falha ao criar pasta (${createRes.status})`);
  }

  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function listRemoteProjects(
  accessToken: string,
  folderId: string,
  fetchImpl: FetchLike = fetch,
): Promise<RemoteProjectFile[]> {
  const query = `'${folderId}' in parents and name contains '.tracolab.json' and trashed = false`;
  const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name,modifiedTime)&pageSize=100`;

  const res = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Falha ao listar plantas (${res.status})`);
  }

  const data = (await res.json()) as { files?: RemoteProjectFile[] };
  return data.files ?? [];
}

export async function downloadRemoteProject(
  accessToken: string,
  fileId: string,
  fetchImpl: FetchLike = fetch,
): Promise<FloorplanProject> {
  const res = await fetchImpl(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Falha ao baixar planta (${res.status})`);
  }

  const raw = (await res.json()) as FloorplanProject;
  return normalizeProject({
    ...raw,
    driveFileId: fileId,
  });
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  content: Blob | string,
  contentType: string,
): { body: FormData | string; boundary?: string } {
  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
  );
  form.append(
    'file',
    content instanceof Blob ? content : new Blob([content], { type: contentType }),
  );
  return { body: form };
}

export async function uploadProjectJson(
  accessToken: string,
  folderId: string,
  project: FloorplanProject,
  fetchImpl: FetchLike = fetch,
): Promise<{ driveFileId: string; syncedAt: string }> {
  const fileName = buildProjectFileName(project);
  const syncedAt = new Date().toISOString();
  const payload = JSON.stringify({
    ...project,
    lastSyncedAt: syncedAt,
  });

  const metadata = project.driveFileId
    ? { name: fileName }
    : { name: fileName, parents: [folderId] };

  const url = project.driveFileId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(project.driveFileId)}?uploadType=multipart&fields=id`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id`;

  const method = project.driveFileId ? 'PATCH' : 'POST';
  const { body } = buildMultipartBody(metadata, payload, 'application/json');

  const res = await fetchImpl(url, {
    method,
    headers: { Authorization: `Bearer ${accessToken}` },
    body,
  });

  if (!res.ok) {
    throw new Error(`Falha ao enviar planta (${res.status})`);
  }

  const data = (await res.json()) as { id: string };
  return { driveFileId: data.id, syncedAt };
}

export async function uploadPrintSheetToDrive(
  accessToken: string,
  folderId: string,
  blob: Blob,
  fileName: string,
  mimeType: 'image/png' | 'application/pdf',
  fetchImpl: FetchLike = fetch,
): Promise<{ id: string; name: string }> {
  const metadata = {
    name: fileName,
    parents: [folderId],
    mimeType,
  };
  const { body } = buildMultipartBody(metadata, blob, mimeType);

  const res = await fetchImpl(`${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body,
  });

  if (!res.ok) {
    throw new Error(`Falha ao enviar prancha (${res.status})`);
  }

  return (await res.json()) as { id: string; name: string };
}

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
      const winner: FloorplanProject = {
        ...existing,
        driveFileId,
      };
      byId.set(existing.id, winner);
      toUpload.push(winner);
    } else {
      const synced: FloorplanProject = {
        ...existing,
        driveFileId,
        lastSyncedAt: remote.lastSyncedAt ?? existing.lastSyncedAt,
      };
      byId.set(existing.id, synced);
    }
  }

  for (const local of localProjects) {
    const hasRemote = remoteProjects.some((r) => r.id === local.id);
    if (!hasRemote) {
      toUpload.push(local);
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) =>
    b.atualizadoEm.localeCompare(a.atualizadoEm),
  );

  return { merged, toUpload, toSaveLocal };
}
