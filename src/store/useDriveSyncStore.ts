import { create } from 'zustand';
import {
  listarProjetosLocais,
  salvarProjetoLocal,
} from '../db/localDb';
import type { FloorplanProject } from '../types/floorplan';
import {
  blobToBase64,
  clearLocalDriveBridgeConfig,
  enqueuePendingProject,
  getDriveBridgeConfig,
  listBridgeProjects,
  mergeProjectsByTimestamp,
  pingDriveBridge,
  readPendingProjectQueue,
  removePendingProject,
  saveBridgeProject,
  saveBridgeSheet,
  saveLocalDriveBridgeConfig,
} from '../services/driveBridge';
import { useAppStore } from './useAppStore';
import { useFloorplanStore } from './useFloorplanStore';

export type DriveSyncStatus =
  | 'desconectado'
  | 'conectando'
  | 'sincronizando'
  | 'sincronizado'
  | 'offline'
  | 'nao_configurado'
  | 'erro';

const CHAVE_ULTIMA_SYNC = 'tracolab-drive-ultima-sync';

function readLastSync(): string | null {
  try {
    return localStorage.getItem(CHAVE_ULTIMA_SYNC);
  } catch {
    return null;
  }
}

function writeLastSync(iso: string) {
  try {
    localStorage.setItem(CHAVE_ULTIMA_SYNC, iso);
  } catch {
    // Ignora em modo privado.
  }
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

let debounceTimer: number | null = null;
let latestPendingProject: FloorplanProject | null = null;
let listenersInitialized = false;
let syncInFlight = false;
let flushInFlight = false;
let flushPromise: Promise<void> | null = null;
let flushRequestedAgain = false;

interface DriveSyncState {
  status: DriveSyncStatus;
  configSource: 'env' | 'local' | null;
  lastSyncedAt: string | null;
  pendingCount: number;
  message: string;

  initListenersAndSync: () => void;
  saveConfig: (url: string, key: string) => Promise<{ ok: boolean; message: string }>;
  disconnect: () => void;
  syncNow: () => Promise<boolean>;
  flushPendingQueue: () => Promise<void>;
  scheduleAutoSync: (project: FloorplanProject) => void;
  uploadSheet: (
    blob: Blob,
    fileName: string,
    mimeType: 'image/png' | 'application/pdf',
  ) => Promise<{ ok: boolean; message: string }>;
}

const bootConfig = getDriveBridgeConfig();

export const useDriveSyncStore = create<DriveSyncState>((set, get) => ({
  status: bootConfig ? 'sincronizado' : 'nao_configurado',
  configSource: bootConfig?.source ?? null,
  lastSyncedAt: readLastSync(),
  pendingCount: readPendingProjectQueue().length,
  message: '',

  initListenersAndSync: () => {
    const config = getDriveBridgeConfig();
    if (config && isOnline()) {
      void get().syncNow();
    } else if (config && !isOnline()) {
      set({
        status: 'offline',
        configSource: config.source,
        pendingCount: readPendingProjectQueue().length,
      });
    } else {
      set({ status: 'nao_configurado', configSource: null });
    }

    if (listenersInitialized || typeof window === 'undefined') return;
    listenersInitialized = true;

    const flushSoon = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      if (latestPendingProject) {
        const proj = latestPendingProject;
        latestPendingProject = null;
        enqueuePendingProject(proj);
        set({ pendingCount: readPendingProjectQueue().length });
      }
      if (getDriveBridgeConfig() && isOnline()) {
        void get().flushPendingQueue();
      }
    };

    window.addEventListener('online', () => {
      if (!getDriveBridgeConfig()) return;
      void get().flushPendingQueue().then(() => get().syncNow());
    });

    window.addEventListener('offline', () => {
      if (!getDriveBridgeConfig()) return;
      set({
        status: 'offline',
        message: 'Salvo no celular (envia quando tiver internet).',
      });
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushSoon();
      }
    });

    window.addEventListener('pagehide', flushSoon);
  },

  saveConfig: async (rawUrl, rawKey) => {
    const url = rawUrl.trim();
    const key = rawKey.trim();
    if (!url || !key) {
      return { ok: false, message: 'Preencha o endereço e o código da família.' };
    }
    if (!url.startsWith('https://')) {
      return { ok: false, message: 'O endereço precisa começar com https://' };
    }
    if (!isOnline()) {
      return { ok: false, message: 'Conecte à internet para testar a pasta.' };
    }

    set({ status: 'conectando', message: 'Testando conexão com o Drive...' });
    try {
      const check = await pingDriveBridge({ url, key });
      if (!check.ok) {
        set({
          status: getDriveBridgeConfig() ? 'erro' : 'nao_configurado',
          message: 'Código da família incorreto. Confira e tente de novo.',
        });
        return {
          ok: false,
          message: 'Código da família incorreto. Confira e tente de novo.',
        };
      }

      saveLocalDriveBridgeConfig(url, key);
      set({
        configSource: 'local',
        status: 'sincronizando',
        message: 'Pasta encontrada! Guardando suas plantas...',
      });
      await get().syncNow();
      return { ok: true, message: 'Tudo pronto! Suas plantas já vão para o Drive.' };
    } catch {
      set({
        status: getDriveBridgeConfig() ? 'erro' : 'nao_configurado',
        message: 'Não foi possível alcançar essa pasta agora. Confira o endereço.',
      });
      return {
        ok: false,
        message: 'Não foi possível alcançar essa pasta agora. Confira o endereço.',
      };
    }
  },

  disconnect: () => {
    if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    latestPendingProject = null;
    clearLocalDriveBridgeConfig();
    const envStillActive = getDriveBridgeConfig();
    set({
      configSource: envStillActive?.source ?? null,
      status: envStillActive ? 'sincronizado' : 'nao_configurado',
      message: envStillActive
        ? 'Voltamos a usar a configuração automática do app.'
        : 'Cópia no Drive pausada. Suas plantas continuam salvas neste celular.',
    });
  },

  flushPendingQueue: async () => {
    if (flushInFlight && flushPromise) {
      flushRequestedAgain = true;
      return flushPromise;
    }

    const config = getDriveBridgeConfig();
    if (!config) return;
    const initialQueue = readPendingProjectQueue();
    if (initialQueue.length === 0) return;
    if (!isOnline()) {
      set({ status: 'offline', pendingCount: initialQueue.length });
      return;
    }

    flushInFlight = true;
    flushPromise = (async () => {
      try {
        set({ status: 'sincronizando' });
        let hadError = false;

        do {
          flushRequestedAgain = false;
          const queue = readPendingProjectQueue();
          if (queue.length === 0) break;
          if (!isOnline()) {
            set({ status: 'offline', pendingCount: queue.length });
            return;
          }

          for (const proj of queue) {
            try {
              const saved = await saveBridgeProject(config, proj);
              const latestQueued = readPendingProjectQueue().find(
                (p) => p.id === proj.id,
              );
              const projTime = Date.parse(proj.atualizadoEm) || 0;
              const queuedTime = latestQueued
                ? Date.parse(latestQueued.atualizadoEm) || 0
                : 0;

              if (latestQueued && queuedTime > projTime) {
                flushRequestedAgain = true;
                continue;
              }

              removePendingProject(proj.id);
              const updatedProj: FloorplanProject = {
                ...proj,
                driveFileId: saved.driveFileId,
                lastSyncedAt: saved.syncedAt,
              };
              await salvarProjetoLocal(updatedProj);
              useFloorplanStore.getState().applyRemoteProjectIfActive(updatedProj);
              writeLastSync(saved.syncedAt);
              set({ lastSyncedAt: saved.syncedAt });
            } catch {
              hadError = true;
              set({
                status: isOnline() ? 'erro' : 'offline',
                pendingCount: readPendingProjectQueue().length,
              });
              break;
            }
          }
        } while (!hadError && flushRequestedAgain && isOnline());

        if (!hadError) {
          const remaining = readPendingProjectQueue().length;
          set({
            status: 'sincronizado',
            pendingCount: remaining,
            message: 'Tudo guardado no Google Drive.',
          });
        }
      } finally {
        flushInFlight = false;
        flushPromise = null;
      }
    })();

    return flushPromise;
  },

  syncNow: async () => {
    if (syncInFlight) return false;

    const config = getDriveBridgeConfig();
    if (!config) {
      set({ status: 'nao_configurado', configSource: null });
      return false;
    }

    if (!isOnline()) {
      set({
        status: 'offline',
        configSource: config.source,
        pendingCount: readPendingProjectQueue().length,
        message: 'Salvo no celular (envia quando tiver internet).',
      });
      return false;
    }

    syncInFlight = true;
    set({ status: 'sincronizando', configSource: config.source, message: '' });

    try {
      await get().flushPendingQueue();
      const [localProjects, remoteProjects] = await Promise.all([
        listarProjetosLocais(),
        listBridgeProjects(config),
      ]);

      const { toSaveLocal, toUpload } = mergeProjectsByTimestamp(
        localProjects,
        remoteProjects,
      );

      for (const proj of toSaveLocal) {
        await salvarProjetoLocal(proj);
        useFloorplanStore.getState().applyRemoteProjectIfActive(proj);
      }

      for (const proj of toUpload) {
        const res = await saveBridgeProject(config, proj);
        const latestQueued = readPendingProjectQueue().find((p) => p.id === proj.id);
        const projTime = Date.parse(proj.atualizadoEm) || 0;
        const queuedTime = latestQueued
          ? Date.parse(latestQueued.atualizadoEm) || 0
          : 0;
        if (latestQueued && queuedTime > projTime) {
          continue;
        }
        removePendingProject(proj.id);
        const syncedProj: FloorplanProject = {
          ...proj,
          driveFileId: res.driveFileId,
          lastSyncedAt: res.syncedAt,
        };
        await salvarProjetoLocal(syncedProj);
        useFloorplanStore.getState().applyRemoteProjectIfActive(syncedProj);
      }

      const syncedIso = new Date().toISOString();
      writeLastSync(syncedIso);
      set({
        status: 'sincronizado',
        lastSyncedAt: syncedIso,
        pendingCount: readPendingProjectQueue().length,
        message: 'Tudo guardado no Google Drive.',
      });

      await useAppStore.getState().carregarProjetos();
      return true;
    } catch {
      set({
        status: isOnline() ? 'erro' : 'offline',
        pendingCount: readPendingProjectQueue().length,
        message: isOnline()
          ? 'Não deu para enviar agora, mas tudo segue salvo no celular.'
          : 'Salvo no celular (envia quando tiver internet).',
      });
      return false;
    } finally {
      syncInFlight = false;
    }
  },

  scheduleAutoSync: (project) => {
    const config = getDriveBridgeConfig();
    if (!config) return;

    latestPendingProject = project;
    enqueuePendingProject(project);
    set({ pendingCount: readPendingProjectQueue().length, configSource: config.source });

    if (!isOnline()) {
      set({ status: 'offline' });
      return;
    }

    if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
    }

    // Debounce de 3 segundos para não pesar no Galaxy S20 durante o desenho
    debounceTimer = window.setTimeout(async () => {
      debounceTimer = null;
      latestPendingProject = null;
      await get().flushPendingQueue();
    }, 3000);
  },

  uploadSheet: async (blob, fileName, mimeType) => {
    const config = getDriveBridgeConfig();
    if (!config) {
      return {
        ok: false,
        message:
          'Ative o Google Drive na aba Projetos para guardar suas pranchas na nuvem. Você já pode baixar ou compartilhar direto aqui.',
      };
    }

    if (!isOnline()) {
      return {
        ok: false,
        message:
          'Sem internet agora. Você pode baixar a prancha no celular ou enviar quando o Wi-Fi voltar.',
      };
    }

    try {
      const base64Data = await blobToBase64(blob);
      await saveBridgeSheet(config, fileName, mimeType, base64Data);
      return {
        ok: true,
        message: 'Prancha salva na pasta "TraçoLab - Plantas" do seu Google Drive!',
      };
    } catch {
      return {
        ok: false,
        message: 'Não foi possível enviar agora. Você pode baixar ou compartilhar pelo celular.',
      };
    }
  },
}));
