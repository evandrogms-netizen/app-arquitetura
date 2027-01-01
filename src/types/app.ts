export type AbaId = 'criar' | 'projetos' | 'missoes' | 'guia';

export type TemaId = 'papel' | 'escuro';

export interface ProjetoLocal {
  id: string;
  nome: string;
  larguraM: number;
  comprimentoM: number;
  atualizadoEm: string;
  origem: 'livre' | 'modelo' | 'missao';
}

export interface PlantaModelo {
  id: string;
  nome: string;
  resumo: string;
  larguraM: number;
  comprimentoM: number;
  comodos: string[];
  dificuldade: 'Fácil' | 'Médio';
}

export interface MissaoCriativa {
  id: string;
  cliente: string;
  titulo: string;
  pedido: string;
  areaSugerida: string;
  itensDesejados: string[];
  dicaOpcional: string;
  larguraM: number;
  comprimentoM: number;
}

export interface ItemGlossario {
  id: string;
  termo: string;
  explicacao: string;
  exemplo?: string;
}

export interface ItemMedida {
  id: string;
  nome: string;
  valor: string;
  detalhe: string;
}

export interface ItemDica {
  id: string;
  titulo: string;
  texto: string;
}
