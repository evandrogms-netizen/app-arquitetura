import { create } from 'zustand';
import type { AbaId, ProjetoLocal, TemaId } from '../types/app';
import { listarProjetosLocais, removerProjetoLocal, salvarProjetoLocal } from '../lib/db';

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
  rascunhoNome: string;
  rascunhoLarguraM: number;
  rascunhoComprimentoM: number;
  projetos: ProjetoLocal[];
  carregandoProjetos: boolean;

  setAbaAtiva: (aba: AbaId) => void;
  alternarTema: () => void;
  salvarApelido: (novoApelido: string) => void;
  pularBoasVindas: () => void;
  abrirEdicaoApelido: () => void;
  fecharEdicaoApelido: () => void;
  definirRascunho: (nome: string, larguraM: number, comprimentoM: number) => void;
  carregarProjetos: () => Promise<void>;
  salvarRascunhoAtual: (origem?: ProjetoLocal['origem']) => Promise<ProjetoLocal | null>;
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
  rascunhoNome: 'Rascunho livre',
  rascunhoLarguraM: 8,
  rascunhoComprimentoM: 6,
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

  definirRascunho: (nome, larguraM, comprimentoM) =>
    set({
      rascunhoNome: nome,
      rascunhoLarguraM: larguraM,
      rascunhoComprimentoM: comprimentoM,
      abaAtiva: 'criar',
    }),

  carregarProjetos: async () => {
    set({ carregandoProjetos: true });
    try {
      const projetos = await listarProjetosLocais();
      set({ projetos, carregandoProjetos: false });
    } catch {
      set({ carregandoProjetos: false });
    }
  },

  salvarRascunhoAtual: async (origem = 'livre') => {
    const { rascunhoNome, rascunhoLarguraM, rascunhoComprimentoM } = get();
    const novo: ProjetoLocal = {
      id: `proj-${Date.now()}`,
      nome: rascunhoNome.trim() || 'Rascunho sem nome',
      larguraM: rascunhoLarguraM,
      comprimentoM: rascunhoComprimentoM,
      atualizadoEm: new Date().toISOString(),
      origem,
    };
    try {
      await salvarProjetoLocal(novo);
      const projetos = await listarProjetosLocais();
      set({ projetos });
      return novo;
    } catch {
      return null;
    }
  },

  excluirProjeto: async (id) => {
    try {
      await removerProjetoLocal(id);
      const projetos = await listarProjetosLocais();
      set({ projetos });
    } catch {
      // Ignora erro local silenciosamente nesta etapa.
    }
  },
}));
