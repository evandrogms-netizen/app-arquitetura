import { describe, expect, it, vi } from 'vitest';
import { DRIVE_FILE_SCOPE } from './driveAuth';
import {
  TRACOLAB_DRIVE_FOLDER_NAME,
  ensureTracoLabFolder,
  mergeProjectsByTimestamp,
  uploadProjectJson,
  type FetchLike,
} from './googleDriveApi';
import type { FloorplanProject } from '../types/floorplan';

function makeProj(
  id: string,
  nome: string,
  atualizadoEm: string,
  driveFileId?: string,
): FloorplanProject {
  return {
    id,
    nome,
    criadoEm: '2027-01-01T10:00:00.000Z',
    atualizadoEm,
    origem: 'livre',
    heightCm: 280,
    walls: [],
    openings: [],
    rooms: [],
    furniture: [],
    larguraM: 4,
    comprimentoM: 3,
    areaTotalM2: 12,
    driveFileId,
  };
}

describe('Google Drive Sync — TraçoLab', () => {
  it('usa EXCLUSIVAMENTE o escopo mínimo drive.file', () => {
    expect(DRIVE_FILE_SCOPE).toBe('https://www.googleapis.com/auth/drive.file');
  });

  it('faz merge correto entre projetos locais e remotos por timestamp', () => {
    const localOnly = makeProj('p-local', 'Só local', '2027-01-01T12:00:00.000Z');
    const remoteOnly = makeProj('p-remote', 'Só nuvem', '2027-01-01T12:00:00.000Z', 'drv-r');

    const conflictLocalNewerLocal = makeProj('p-c1', 'Versão local nova', '2027-01-01T15:00:00.000Z');
    const conflictLocalNewerRemote = makeProj('p-c1', 'Versão nuvem velha', '2027-01-01T11:00:00.000Z', 'drv-c1');

    const conflictRemoteNewerLocal = makeProj('p-c2', 'Versão local velha', '2027-01-01T09:00:00.000Z', 'drv-c2');
    const conflictRemoteNewerRemote = makeProj('p-c2', 'Versão nuvem nova', '2027-01-01T16:00:00.000Z', 'drv-c2');

    const { merged, toUpload, toSaveLocal } = mergeProjectsByTimestamp(
      [localOnly, conflictLocalNewerLocal, conflictRemoteNewerLocal],
      [remoteOnly, conflictLocalNewerRemote, conflictRemoteNewerRemote],
    );

    expect(merged).toHaveLength(4);
    expect(toUpload.map((p) => p.id).sort()).toEqual(['p-c1', 'p-local']);
    expect(toSaveLocal.map((p) => p.id).sort()).toEqual(['p-c2', 'p-remote']);

    const c1 = merged.find((p) => p.id === 'p-c1')!;
    expect(c1.nome).toBe('Versão local nova');
    expect(c1.driveFileId).toBe('drv-c1');

    const c2 = merged.find((p) => p.id === 'p-c2')!;
    expect(c2.nome).toBe('Versão nuvem nova');
    expect(c2.driveFileId).toBe('drv-c2');
  });

  it('cria a pasta TraçoLab - Plantas quando ela ainda não existe', async () => {
    const fetchMock = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ files: [] }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'pasta-123' }), { status: 200 }),
      );

    const folderId = await ensureTracoLabFolder('token-fake', fetchMock);
    expect(folderId).toBe('pasta-123');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondCallBody = String(fetchMock.mock.calls[1][1]?.body ?? '');
    expect(secondCallBody).toContain(TRACOLAB_DRIVE_FOLDER_NAME);
  });

  it('envia projeto JSON usando PATCH quando já possui driveFileId', async () => {
    const fetchMock = vi.fn<FetchLike>().mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'drv-existente' }), { status: 200 }),
    );

    const proj = makeProj('p-1', 'Quarto do Azer', '2027-01-01T14:00:00.000Z', 'drv-existente');
    const res = await uploadProjectJson('token-fake', 'pasta-123', proj, fetchMock);

    expect(res.driveFileId).toBe('drv-existente');
    expect(fetchMock.mock.calls[0][1]?.method).toBe('PATCH');
  });

  it('propaga erro de rede para fallback gracioso sem travar o app', async () => {
    const fetchMock = vi.fn<FetchLike>().mockRejectedValueOnce(new Error('offline'));
    await expect(ensureTracoLabFolder('token-fake', fetchMock)).rejects.toThrow('offline');
  });
});
