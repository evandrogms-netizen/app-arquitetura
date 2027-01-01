import { create } from 'zustand';
import {
  listarProjetosLocais,
  salvarProjetoLocal,
} from '../db/localDb';
import type { FloorplanProject } from '../types/floorplan';
import {
  webDriveAuthProvider,
  type DriveAuthProvider,
} from '../services/driveAuth';
import {
  downloadRemoteProject,
  ensureTracoLabFolder,
  listRemoteProjects,
  mergeProjectsByTimestamp,
  uploadPrintSheetToDrive,
  uploadProjectJson,
} from '../services/googleDriveApi';
import { useAppStore } from './useAppStore';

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

let activeProvider: DriveAuthProvider = webDriveAuthProvider;
let debounceTimer: number | null = null;

interface DriveSyncState {
  status: DriveSyncStatus;
  accessToken: string | null;
  tokenExpiresAt: number;
  folderId: string | null;
  lastSyncedAt: string | null;
  message: string;

  isConnected: () => boolean;
  connect: () => Promise<boolean>;
  disconnect: () => Promise<void>;
  syncNow: () => Promise<boolean>;
  scheduleAutoSync: (project: FloorplanProject) => void;
  uploadSheet: (
    blob: Blob,
    fileName: string,
    mimeType: 'image/png' | 'application/pdf',
  ) => Promise<{ ok: boolean; message: string }>;
}

const initialStatus: DriveSyncStatus = activeProvider.isConfigured()
  ? 'desconectado'
  : 'nao_configurado';

export const useDriveSyncStore = create<DriveSyncState>((set, get) => ({
  status: initialStatus,
  accessToken: null,
  tokenExpiresAt: 0,
  folderId: null,
  lastSyncedAt: readLastSync(),
  message: '',

  isConnected: () => {
    const { accessToken, tokenExpiresAt } = get();
    return Boolean(accessToken && Date.now() < tokenExpiresAt);
  },

  connect: async () => {
    if (!activeProvider.isConfigured()) {
      set({
        status: 'nao_configurado',
        message: 'Tudo salvo no celular por enquanto.',
      });
      return false;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      set({
        status: 'offline',
        message: 'Sem internet agora. Seus desenhos seguem salvos no celular.',
      });
      return false;
    }

    set({ status: 'conectando', message: '' });
    const auth = await activeProvider.requestAccessToken(true);

    if (!auth.ok) {
      if (auth.reason === 'not_configured') {
        set({ status: 'nao_configurado', message: '' });
      } else if (auth.reason === 'native_unsupported') {
        set({
          status: 'desconectado',
          message:
            auth.message ??
            'No aplicativo do celular, suas plantas ficam salvas aqui no aparelho e você pode compartilhar a Prancha pelo WhatsApp.',
        });
      } else if (auth.reason === 'offline') {
        set({
          status: 'offline',
          message: 'Sem internet agora. Seus desenhos seguem salvos no celular.',
        });
      } else if (auth.reason === 'cancelled') {
        set({ status: 'desconectado', message: '' });
      } else {
        set({
          status: 'erro',
          message: 'Não foi possível conectar agora. Tente novamente mais tarde.',
        });
      }
      return false;
    }

    set({
      accessToken: auth.accessToken,
      tokenExpiresAt: auth.expiresAt,
      status: 'sincronizando',
    });

    return get().syncNow();
  },

  disconnect: async () => {
    const token = get().accessToken;
    if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (token) {
      await activeProvider.revokeToken(token);
    }
    set({
      accessToken: null,
      tokenExpiresAt: 0,
      folderId: null,
      status: activeProvider.isConfigured() ? 'desconectado' : 'nao_configurado',
      message: 'Desconectado. Suas plantas continuam salvas neste celular.',
    });
  },

  syncNow: async () => {
    if (!activeProvider.isConfigured()) {
      set({ status: 'nao_configurado' });
      return false;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      set({
        status: 'offline',
        message: 'Sem internet agora. Assim que voltar, guardamos na nuvem.',
      });
      return false;
    }

    let token = get().accessToken;
    if (!token || Date.now() >= get().tokenExpiresAt) {
      set({ status: 'desconectado', message: 'Conecte o Google Drive para sincronizar.' });
      return false;
    }

    set({ status: 'sincronizando', message: '' });

    try {
      const folderId = get().folderId ?? (await ensureTracoLabFolder(token));
      set({ folderId });

      const [localProjects, remoteFiles] = await Promise.all([
        listarProjetosLocais(),
        listRemoteProjects(token, folderId),
      ]);

      const remoteProjects: FloorplanProject[] = [];
      for (const file of remoteFiles) {
        try {
          const downloaded = await downloadRemoteProject(token, file.id);
          remoteProjects.push(downloaded);
        } catch {
          // Ignora arquivo remoto inválido sem bloquear o resto.
        }
      }

      const { toSaveLocal, toUpload } = mergeProjectsByTimestamp(
        localProjects,
        remoteProjects,
      );

      for (const proj of toSaveLocal) {
        await salvarProjetoLocal(proj);
      }

      for (const proj of toUpload) {
        const res = await uploadProjectJson(token, folderId, proj);
        await salvarProjetoLocal({
          ...proj,
          driveFileId: res.driveFileId,
          lastSyncedAt: res.syncedAt,
        });
      }

      const syncedIso = new Date().toISOString();
      writeLastSync(syncedIso);
      set({
        status: 'sincronizado',
        lastSyncedAt: syncedIso,
        message: 'Tudo guardado no Google Drive.',
      });

      await useAppStore.getState().carregarProjetos();
      return true;
    } catch {
      set({
        status:
          typeof navigator !== 'undefined' && !navigator.onLine
            ? 'offline'
            : 'erro',
        message: 'Não conseguimos sincronizar agora, mas tudo segue salvo no celular.',
      });
      return false;
    }
  },

  scheduleAutoSync: (project) => {
    if (!get().isConnected()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      set({ status: 'offline' });
      return;
    }

    if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
    }

    // Debounce de 3 segundos para não travar o desenho no Galaxy S20
    debounceTimer = window.setTimeout(async () => {
      debounceTimer = null;
      const state = get();
      if (!state.isConnected() || !state.accessToken) return;

      set({ status: 'sincronizando' });
      try {
        const folderId =
          state.folderId ?? (await ensureTracoLabFolder(state.accessToken));
        const res = await uploadProjectJson(state.accessToken, folderId, project);
        await salvarProjetoLocal({
          ...project,
          driveFileId: res.driveFileId,
          lastSyncedAt: res.syncedAt,
        });
        writeLastSync(res.syncedAt);
        set({
          folderId,
          status: 'sincronizado',
          lastSyncedAt: res.syncedAt,
          message: 'Tudo guardado no Google Drive.',
        });
      } catch {
        set({
          status:
            typeof navigator !== 'undefined' && !navigator.onLine
              ? 'offline'
              : 'erro',
        });
      }
    }, 3000);
  },

  uploadSheet: async (blob, fileName, mimeType) => {
    if (!activeProvider.isConfigured()) {
      return {
        ok: false,
        message: 'O backup no Google Drive será ativado em breve. Você já pode baixar a imagem ou o PDF no celular.',
      };
    }

    if (!get().isConnected() || !get().accessToken) {
      return {
        ok: false,
        message: 'Conecte o Google Drive na aba Projetos para enviar a prancha para a nuvem.',
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        ok: false,
        message: 'Sem internet agora. Baixe a prancha no celular ou tente quando voltar.',
      };
    }

    try {
      const token = get().accessToken!;
      const folderId = get().folderId ?? (await ensureTracoLabFolder(token));
      set({ folderId });
      await uploadPrintSheetToDrive(token, folderId, blob, fileName, mimeType);
      return {
        ok: true,
        message: 'Prancha salva na pasta "TraçoLab - Plantas" do seu Google Drive!',
      };
    } catch {
      return {
        ok: false,
        message: 'Não foi possível enviar agora. Você pode baixar a imagem ou o PDF no celular.',
      };
    }
  },
}));
