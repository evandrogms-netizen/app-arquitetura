import { create } from 'zustand';
import type { AbaId, TemaId } from '../types/app';
import type { FloorplanProject } from '../types/floorplan';
import {
  listarProjetosLocais,
  removerProjetoLocal,
} from '../db/localDb';
import { removePendingProject } from '../services/driveBridge';
import { useFloorplanStore } from './useFloorplanStore';

const CHAVE_TEMA = 'tracolab-tema';
const CHAVE_APELIDO = 'tracolab-apelido';
const CHAVE_BOAS_VINDAS = 'tracolab-boas-vindas-feita';

function lerLocal(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravarLocal(chave: string, valor: string): void {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // Armazenamento pode estar indisponível em abas privadas.
  }
}

function aplicarTemaNoDocumento(tema: TemaId) {
  document.documentElement.dataset.tema = tema;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', tema === 'escuro' ? 'dark' : 'light');
  }
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute('content', tema === 'escuro' ? '#13293D' : '#F7F4ED');
  }
}

interface AppState {
  abaAtiva: AbaId;
  tema: TemaId;
  apelido: string;
  mostrarBoasVindas: boolean;
  editandoApelido: boolean;
  projetos: FloorplanProject[];
  carregandoProjetos: boolean;

  setAbaAtiva: (aba: AbaId) => void;
  alternarTema: () => void;
  salvarApelido: (novoApelido: string) => void;
  pularBoasVindas: () => void;
  abrirEdicaoApelido: () => void;
  fecharEdicaoApelido: () => void;
  carregarProjetos: () => Promise<void>;
  excluirProjeto: (id: string) => Promise<void>;
}

const temaInicial: TemaId = lerLocal(CHAVE_TEMA) === 'escuro' ? 'escuro' : 'papel';
const apelidoInicial = lerLocal(CHAVE_APELIDO) ?? '';
const boasVindasFeita = lerLocal(CHAVE_BOAS_VINDAS) === 'sim';

export const useAppStore = create<AppState>((set, get) => ({
  abaAtiva: 'criar',
  tema: temaInicial,
  apelido: apelidoInicial,
  mostrarBoasVindas: !boasVindasFeita,
  editandoApelido: false,
  projetos: [],
  carregandoProjetos: false,

  setAbaAtiva: (aba) => set({ abaAtiva: aba }),

  alternarTema: () => {
    const proximo: TemaId = get().tema === 'papel' ? 'escuro' : 'papel';
    aplicarTemaNoDocumento(proximo);
    gravarLocal(CHAVE_TEMA, proximo);
    set({ tema: proximo });
  },

  salvarApelido: (novoApelido) => {
    const limpo = novoApelido.trim().slice(0, 24);
    gravarLocal(CHAVE_APELIDO, limpo);
    gravarLocal(CHAVE_BOAS_VINDAS, 'sim');
    set({
      apelido: limpo,
      mostrarBoasVindas: false,
      editandoApelido: false,
    });
  },

  pularBoasVindas: () => {
    gravarLocal(CHAVE_BOAS_VINDAS, 'sim');
    set({ mostrarBoasVindas: false, editandoApelido: false });
  },

  abrirEdicaoApelido: () => set({ editandoApelido: true }),
  fecharEdicaoApelido: () => set({ editandoApelido: false }),

  carregarProjetos: async () => {
    set({ carregandoProjetos: true });
    try {
      const projetos = await listarProjetosLocais();
      set({ projetos, carregandoProjetos: false });
    } catch {
      set({ carregandoProjetos: false });
    }
  },

  excluirProjeto: async (id) => {
    try {
      removePendingProject(id);
      await removerProjetoLocal(id);
      if (useFloorplanStore.getState().projectId === id) {
        useFloorplanStore.getState().createNewProject('Minha prancheta');
      }
      const projetos = await listarProjetosLocais();
      set({ projetos });
    } catch {
      // Ignora erro local silenciosamente.
    }
  },
}));
