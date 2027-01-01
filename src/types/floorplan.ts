export type Point = {
  x: number;
  y: number;
};

export type ToolId = 'mover' | 'parede' | 'abertura' | 'pintar';

export type FloorMaterial =
  | 'madeira-clara'
  | 'madeira-escura'
  | 'ceramica'
  | 'cimento-queimado'
  | 'grama'
  | 'deck-madeira'
  | 'agua-piscina'
  | 'pedra-externa';

export type RoomKind =
  | 'sala'
  | 'quarto'
  | 'cozinha'
  | 'banheiro'
  | 'varanda'
  | 'escritorio'
  | 'garagem'
  | 'jardim'
  | 'piscina';

export type OpeningType = 'porta' | 'porta-correr' | 'janela';

export interface Wall {
  id: string;
  start: Point;
  end: Point;
  thicknessCm: number;
  heightCm: number;
  color: string;
}

export interface Opening {
  id: string;
  wallId: string;
  type: OpeningType;
  /** Distância do início da parede até o centro da abertura, em centímetros */
  offsetCm: number;
  widthCm: number;
  heightCm: number;
  /** Usado para portas: 1 ou -1 define para qual lado a folha abre */
  swingSide: 1 | -1;
  /** 1 ou -1 define em qual extremidade fica a dobradiça */
  hingeSide: 1 | -1;
}

export interface Room {
  id: string;
  name: string;
  kind: RoomKind;
  polygon: Point[];
  areaM2: number;
  floorMaterial: FloorMaterial;
  wallColor: string;
  /** Chave estável baseada nos vértices ordenados para preservar nome/piso ao redesenhar */
  signature: string;
}

export interface FurnitureItem {
  id: string;
  catalogId: string;
  name: string;
  x: number;
  y: number;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  rotationDeg: number;
  color?: string;
}

export interface FloorplanProject {
  id: string;
  nome: string;
  atualizadoEm: string;
  criadoEm: string;
  origem: 'livre' | 'modelo' | 'missao';
  heightCm: number;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: FurnitureItem[];
  /** Dimensões de referência em metros (úteis para miniaturas e compatibilidade) */
  larguraM: number;
  comprimentoM: number;
  areaTotalM2: number;
  driveFileId?: string;
  lastSyncedAt?: string;
  northAngleDeg?: number;
}

export const ROOM_KIND_LABELS: Record<RoomKind, string> = {
  sala: 'Sala',
  quarto: 'Quarto',
  cozinha: 'Cozinha',
  banheiro: 'Banheiro',
  varanda: 'Varanda',
  escritorio: 'Escritório',
  garagem: 'Garagem',
  jardim: 'Jardim',
  piscina: 'Piscina',
};

export const FLOOR_MATERIAL_INFO: Record<
  FloorMaterial,
  { label: string; fillPapel: string; fillEscuro: string; pattern: 'wood' | 'tile' | 'concrete' | 'grass' | 'deck' | 'water' | 'stone' }
> = {
  'madeira-clara': {
    label: 'Madeira clara',
    fillPapel: '#E8D3B4',
    fillEscuro: '#5C4B38',
    pattern: 'wood',
  },
  'madeira-escura': {
    label: 'Madeira escura',
    fillPapel: '#B8926A',
    fillEscuro: '#433224',
    pattern: 'wood',
  },
  ceramica: {
    label: 'Cerâmica',
    fillPapel: '#EAE6DF',
    fillEscuro: '#2A4359',
    pattern: 'tile',
  },
  'cimento-queimado': {
    label: 'Cimento queimado',
    fillPapel: '#CFCBC4',
    fillEscuro: '#34495C',
    pattern: 'concrete',
  },
  grama: {
    label: 'Grama',
    fillPapel: '#C9DFB9',
    fillEscuro: '#2C523D',
    pattern: 'grass',
  },
  'deck-madeira': {
    label: 'Deque de madeira',
    fillPapel: '#C9A27C',
    fillEscuro: '#56412E',
    pattern: 'deck',
  },
  'agua-piscina': {
    label: 'Água de piscina',
    fillPapel: '#A8D8EA',
    fillEscuro: '#1C5B7A',
    pattern: 'water',
  },
  'pedra-externa': {
    label: 'Pedra externa',
    fillPapel: '#D6D0C5',
    fillEscuro: '#3A4A57',
    pattern: 'stone',
  },
};

export const WALL_COLOR_SWATCHES = [
  { id: 'grafite', label: 'Grafite', hex: '#2B2D2F' },
  { id: 'azul', label: 'Azul técnico', hex: '#1D4E6B' },
  { id: 'terracota', label: 'Terracota', hex: '#D95D39' },
  { id: 'musgo', label: 'Verde musgo', hex: '#3E7B5B' },
  { id: 'areia', label: 'Areia', hex: '#9E8C76' },
  { id: 'branco-gelo', label: 'Branco gelo', hex: '#F2EFE9' },
] as const;

export const OPENING_TYPE_LABELS: Record<OpeningType, string> = {
  porta: 'Porta',
  'porta-correr': 'Porta de correr',
  janela: 'Janela',
};

export const DEFAULT_WALL_HEIGHT_CM = 280;
export const DEFAULT_WALL_THICKNESS_CM = 15;
export const DEFAULT_DOOR_WIDTH_CM = 80;
export const DEFAULT_WINDOW_WIDTH_CM = 120;
export const DEFAULT_SLIDING_DOOR_WIDTH_CM = 160;
