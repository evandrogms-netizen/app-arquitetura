import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPendingProjectQueue,
  enqueuePendingProject,
  getDriveBridgeConfig,
  mergeProjectsByTimestamp,
  pingDriveBridge,
  readPendingProjectQueue,
  removePendingProject,
  saveBridgeProject,
  saveBridgeSheet,
} from './driveBridge';
import type { FloorplanProject } from '../types/floorplan';

function makeProject(id: string, nome: string, atualizadoEm: string): FloorplanProject {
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
  };
}

describe('driveBridge — Backup automático Google Drive (5 TB)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });
    clearPendingProjectQueue();
  });

  it('retorna null graciosamente quando não há link configurado', () => {
    expect(getDriveBridgeConfig()).toBeNull();
  });

  it('envia ping, projeto e prancha usando POST text/plain sem pré-verificação CORS', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const mockFetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return new Response(
        JSON.stringify({ ok: true, driveFileId: 'drive-123', syncedAt: '2027-01-01T12:00:00.000Z' }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const cfg = { url: 'https://script.google.com/macros/s/test/exec', key: 'casa-azer' };
    const ping = await pingDriveBridge(cfg, mockFetch);
    expect(ping.ok).toBe(true);

    const saved = await saveBridgeProject(cfg, makeProject('p1', 'Quarto', '2027-01-01T11:00:00.000Z'), mockFetch);
    expect(saved.driveFileId).toBe('drive-123');

    const sheet = await saveBridgeSheet(cfg, 'prancha.png', 'image/png', 'AAAA', mockFetch);
    expect(sheet.driveFileId).toBe('drive-123');

    for (const c of calls) {
      expect(c.init?.method).toBe('POST');
      const headers = (c.init?.headers ?? {}) as Record<string, string>;
      expect(headers['Content-Type']).toContain('text/plain');
    }
  });

  it('mantém fila offline de pendências e remove ao enviar', () => {
    const p1 = makeProject('p1', 'Casa 1', '2027-01-01T10:00:00.000Z');
    const p2 = makeProject('p2', 'Casa 2', '2027-01-01T11:00:00.000Z');

    enqueuePendingProject(p1);
    enqueuePendingProject(p2);
    enqueuePendingProject({ ...p1, nome: 'Casa 1 Editada' });

    const q = readPendingProjectQueue();
    expect(q).toHaveLength(2);
    expect(q.find((p) => p.id === 'p1')?.nome).toBe('Casa 1 Editada');

    removePendingProject('p1');
    expect(readPendingProjectQueue().map((p) => p.id)).toEqual(['p2']);
  });

  it('une projetos locais e do Drive mantendo sempre a versão mais recente e driveFileId', () => {
    const onlyLocal = makeProject('local-1', 'Só Local', '2027-01-01T10:00:00.000Z');
    const onlyRemote = {
      ...makeProject('rem-1', 'Só Drive', '2027-01-01T11:00:00.000Z'),
      driveFileId: 'drive-rem-1',
    };
    const conflictLocalNewer = {
      ...makeProject('c1', 'Local Novo', '2027-01-01T13:00:00.000Z'),
    };
    const conflictRemoteOlder = {
      ...makeProject('c1', 'Drive Antigo', '2027-01-01T10:00:00.000Z'),
      driveFileId: 'drive-c1',
    };
    const conflictLocalOlder = makeProject('c2', 'Local Antigo', '2027-01-01T09:00:00.000Z');
    const conflictRemoteNewer = {
      ...makeProject('c2', 'Drive Novo', '2027-01-01T12:00:00.000Z'),
      driveFileId: 'drive-c2',
    };

    const res = mergeProjectsByTimestamp(
      [onlyLocal, conflictLocalNewer, conflictLocalOlder],
      [onlyRemote, conflictRemoteOlder, conflictRemoteNewer],
    );

    expect(res.merged).toHaveLength(4);
    expect(res.toSaveLocal.map((p) => p.id).sort()).toEqual(['c2', 'rem-1']);
    expect(res.toUpload.map((p) => p.id).sort()).toEqual(['c1', 'local-1']);
    expect(res.toUpload.find((p) => p.id === 'c1')?.driveFileId).toBe('drive-c1');
    expect(res.toSaveLocal.find((p) => p.id === 'c2')?.driveFileId).toBe('drive-c2');
  });
});
