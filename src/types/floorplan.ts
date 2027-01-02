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
  | 'pedra-externa'
  | 'porcelanato'
  | 'marmore'
  | 'taco-madeira'
  | 'ladrilho'
  | 'carpete'
  | 'piso-gamer'
  | 'grama-sintetica'
  | 'pedra-portuguesa'
  | 'asfalto'
  | 'areia'
  | 'piso-quadra'
  | 'terra-jardim';

export type RoomKind =
  | 'sala'
  | 'sala-jantar'
  | 'quarto'
  | 'suite'
  | 'quarto-gamer'
  | 'closet'
  | 'cozinha'
  | 'copa'
  | 'banheiro'
  | 'lavabo'
  | 'lavanderia'
  | 'despensa'
  | 'escritorio'
  | 'estudio'
  | 'cinema'
  | 'academia'
  | 'varanda'
  | 'area-gourmet'
  | 'garagem'
  | 'jardim'
  | 'piscina'
  | 'quadra'
  | 'corredor'
  | 'hall';

export type OpeningGroup = 'portas' | 'janelas' | 'portoes';

export type OpeningType =
  | 'porta'
  | 'porta-correr'
  | 'porta-dupla'
  | 'porta-pivotante'
  | 'vao-aberto'
  | 'janela'
  | 'janela-grande'
  | 'janela-alta'
  | 'portao-garagem'
  | 'portao-correr'
  | 'portao-social'
  | 'portao-duplo';

export type RoofStyle =
  | 'nenhum'
  | 'duas-aguas'
  | 'quatro-aguas'
  | 'uma-agua'
  | 'laje-plana'
  | 'colonial'
  | 'metalico'
  | 'telhado-verde';

export interface RoofConfig {
  style: RoofStyle;
  color: string;
  visible: boolean;
}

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
  /** Usado para portas/portões: 1 ou -1 define para qual lado a folha abre */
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

export type FloorLevelNumber = 1 | 2 | 3 | 4;

export const MAX_FLOORS = 4;

export interface FloorLevel {
  level: FloorLevelNumber;
  heightCm: number;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: FurnitureItem[];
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
  /** Pavimentos adicionais/completos (1º ao 4º andar). Campos raiz refletem sempre o 1º andar. */
  floors?: FloorLevel[];
  /** Dimensões de referência em metros (úteis para miniaturas e compatibilidade) */
  larguraM: number;
  comprimentoM: number;
  areaTotalM2: number;
  driveFileId?: string;
  lastSyncedAt?: string;
  northAngleDeg?: number;
  roof?: RoofConfig;
}

/**
 * Retorna sempre os pavimentos ordenados (1..4), com fallback 100% compatível
 * para projetos antigos de 1 andar que não possuem o campo `floors`.
 */
export function getProjectFloors(
  project: Pick<
    FloorplanProject,
    'floors' | 'walls' | 'openings' | 'rooms' | 'furniture' | 'heightCm'
  >,
): FloorLevel[] {
  if (Array.isArray(project.floors) && project.floors.length > 0) {
    return [...project.floors]
      .filter(
        (f): f is FloorLevel =>
          Boolean(f) && (f.level === 1 || f.level === 2 || f.level === 3 || f.level === 4),
      )
      .sort((a, b) => a.level - b.level)
      .map((f) => ({
        level: f.level,
        heightCm:
          typeof f.heightCm === 'number' && Number.isFinite(f.heightCm)
            ? f.heightCm
            : project.heightCm || 280,
        walls: Array.isArray(f.walls) ? f.walls : [],
        openings: Array.isArray(f.openings) ? f.openings : [],
        rooms: Array.isArray(f.rooms) ? f.rooms : [],
        furniture: Array.isArray(f.furniture) ? f.furniture : [],
      }));
  }
  return [
    {
      level: 1,
      heightCm: project.heightCm || 280,
      walls: Array.isArray(project.walls) ? project.walls : [],
      openings: Array.isArray(project.openings) ? project.openings : [],
      rooms: Array.isArray(project.rooms) ? project.rooms : [],
      furniture: Array.isArray(project.furniture) ? project.furniture : [],
    },
  ];
}

/** 24 tipos de cômodos (preservando os 9 originais) */
export const ROOM_KIND_LABELS: Record<RoomKind, string> = {
  sala: 'Sala',
  'sala-jantar': 'Sala de jantar',
  quarto: 'Quarto',
  suite: 'Suíte',
  'quarto-gamer': 'Quarto gamer',
  closet: 'Closet',
  cozinha: 'Cozinha',
  copa: 'Copa',
  banheiro: 'Banheiro',
  lavabo: 'Lavabo',
  lavanderia: 'Lavanderia',
  despensa: 'Despensa',
  escritorio: 'Escritório',
  estudio: 'Estúdio',
  cinema: 'Cinema',
  academia: 'Academia',
  varanda: 'Varanda',
  'area-gourmet': 'Área gourmet',
  garagem: 'Garagem',
  jardim: 'Jardim',
  piscina: 'Piscina',
  quadra: 'Quadra',
  corredor: 'Corredor',
  hall: 'Hall',
};

/** 20 pisos e revestimentos (preservando os 8 originais) */
export const FLOOR_MATERIAL_INFO: Record<
  FloorMaterial,
  {
    label: string;
    fillPapel: string;
    fillEscuro: string;
  }
> = {
  'madeira-clara': { label: 'Madeira clara', fillPapel: '#E8D3B4', fillEscuro: '#5C4B38' },
  'madeira-escura': { label: 'Madeira escura', fillPapel: '#B8926A', fillEscuro: '#433224' },
  'taco-madeira': { label: 'Taco madeira', fillPapel: '#D3AE82', fillEscuro: '#4F3B29' },
  ceramica: { label: 'Cerâmica', fillPapel: '#EAE6DF', fillEscuro: '#2A4359' },
  porcelanato: { label: 'Porcelanato', fillPapel: '#F1EFEA', fillEscuro: '#314C63' },
  marmore: { label: 'Mármore', fillPapel: '#E9ECEF', fillEscuro: '#374D61' },
  ladrilho: { label: 'Ladrilho', fillPapel: '#DCE3E6', fillEscuro: '#2F4C5D' },
  'cimento-queimado': { label: 'Cimento queimado', fillPapel: '#CFCBC4', fillEscuro: '#34495C' },
  carpete: { label: 'Carpete', fillPapel: '#D9CFC4', fillEscuro: '#424C57' },
  'piso-gamer': { label: 'Piso escuro', fillPapel: '#CBD5DF', fillEscuro: '#20384E' },
  grama: { label: 'Grama', fillPapel: '#C9DFB9', fillEscuro: '#2C523D' },
  'grama-sintetica': { label: 'Grama sintética', fillPapel: '#B9D8A7', fillEscuro: '#29583E' },
  'deck-madeira': { label: 'Deque de madeira', fillPapel: '#C9A27C', fillEscuro: '#56412E' },
  'agua-piscina': { label: 'Água de piscina', fillPapel: '#A8D8EA', fillEscuro: '#1C5B7A' },
  'pedra-externa': { label: 'Pedra externa', fillPapel: '#D6D0C5', fillEscuro: '#3A4A57' },
  'pedra-portuguesa': { label: 'Pedra portuguesa', fillPapel: '#DFDBD2', fillEscuro: '#3E4F5E' },
  asfalto: { label: 'Asfalto', fillPapel: '#9BA2A8', fillEscuro: '#24303B' },
  areia: { label: 'Areia', fillPapel: '#EFE0BE', fillEscuro: '#63563F' },
  'piso-quadra': { label: 'Piso de quadra', fillPapel: '#BBD6D0', fillEscuro: '#255252' },
  'terra-jardim': { label: 'Terra / jardim', fillPapel: '#C7A98E', fillEscuro: '#4D3B2C' },
};

export function getFloorMaterialInfo(material: string | undefined) {
  if (material && material in FLOOR_MATERIAL_INFO) {
    return FLOOR_MATERIAL_INFO[material as FloorMaterial];
  }
  return FLOOR_MATERIAL_INFO['madeira-clara'];
}

/** Paleta unificada de 24 cores para paredes, móveis e elementos */
export const ARCHITECTURAL_COLOR_SWATCHES = [
  { id: 'carvalho', label: 'Carvalho claro', hex: '#D8BA92' },
  { id: 'nogueira', label: 'Nogueira', hex: '#8F6A4A' },
  { id: 'mel', label: 'Madeira mel', hex: '#C68E53' },
  { id: 'ebano', label: 'Marrom escuro', hex: '#4F3A2D' },
  { id: 'linho', label: 'Linho areia', hex: '#DED7CB' },
  { id: 'branco-gelo', label: 'Branco gelo', hex: '#F3F1EC' },
  { id: 'cinza-claro', label: 'Cinza nuvem', hex: '#C8CFD6' },
  { id: 'grafite', label: 'Grafite', hex: '#2B2D2F' },
  { id: 'preto-fosco', label: 'Preto fosco', hex: '#1F2327' },
  { id: 'azul-petroleo', label: 'Azul sereno', hex: '#5D8AA8' },
  { id: 'azul-tecnico', label: 'Azul técnico', hex: '#1D4E6B' },
  { id: 'azul-piscina', label: 'Azul água', hex: '#69BFE0' },
  { id: 'turquesa', label: 'Turquesa', hex: '#4BA3A3' },
  { id: 'verde-folha', label: 'Verde folha', hex: '#639B6D' },
  { id: 'verde-musgo', label: 'Verde musgo', hex: '#3E7B5B' },
  { id: 'verde-salvia', label: 'Verde sálvia', hex: '#8AA88E' },
  { id: 'amarelo-ipe', label: 'Amarelo sol', hex: '#E5B94C' },
  { id: 'laranja-suave', label: 'Âmbar', hex: '#D98C4A' },
  { id: 'terracota', label: 'Terracota', hex: '#D95D39' },
  { id: 'vermelho-tijolo', label: 'Vermelho', hex: '#C14A42' },
  { id: 'rosa-antigo', label: 'Rosa antigo', hex: '#C98A92' },
  { id: 'lavanda', label: 'Lavanda', hex: '#9E8FBF' },
  { id: 'creme', label: 'Creme', hex: '#EAE0CD' },
  { id: 'prata', label: 'Prata metálico', hex: '#AEB8C2' },
] as const;

export const WALL_COLOR_SWATCHES = ARCHITECTURAL_COLOR_SWATCHES;

export interface OpeningSpec {
  id: OpeningType;
  label: string;
  shortLabel: string;
  group: OpeningGroup;
  defaultWidthCm: number;
  defaultHeightCm: number;
}

/** Tabela única para todos os 12 tipos de abertura (zero if/else duplicado) */
export const OPENING_CATALOG: readonly OpeningSpec[] = [
  { id: 'porta', label: 'Porta', shortLabel: 'Porta', group: 'portas', defaultWidthCm: 80, defaultHeightCm: 210 },
  { id: 'porta-correr', label: 'Porta de correr', shortLabel: 'De correr', group: 'portas', defaultWidthCm: 160, defaultHeightCm: 210 },
  { id: 'porta-dupla', label: 'Porta dupla', shortLabel: 'Dupla', group: 'portas', defaultWidthCm: 140, defaultHeightCm: 210 },
  { id: 'porta-pivotante', label: 'Porta pivotante', shortLabel: 'Pivotante', group: 'portas', defaultWidthCm: 110, defaultHeightCm: 220 },
  { id: 'vao-aberto', label: 'Passagem aberta', shortLabel: 'Passagem', group: 'portas', defaultWidthCm: 120, defaultHeightCm: 210 },
  { id: 'janela', label: 'Janela', shortLabel: 'Padrão', group: 'janelas', defaultWidthCm: 120, defaultHeightCm: 120 },
  { id: 'janela-grande', label: 'Janelão panorâmico', shortLabel: 'Janelão', group: 'janelas', defaultWidthCm: 200, defaultHeightCm: 140 },
  { id: 'janela-alta', label: 'Janela basculante', shortLabel: 'Basculante', group: 'janelas', defaultWidthCm: 60, defaultHeightCm: 60 },
  { id: 'portao-garagem', label: 'Portão de garagem', shortLabel: 'Garagem', group: 'portoes', defaultWidthCm: 280, defaultHeightCm: 220 },
  { id: 'portao-correr', label: 'Portão de correr', shortLabel: 'De correr', group: 'portoes', defaultWidthCm: 300, defaultHeightCm: 220 },
  { id: 'portao-social', label: 'Portão social', shortLabel: 'Social', group: 'portoes', defaultWidthCm: 100, defaultHeightCm: 210 },
  { id: 'portao-duplo', label: 'Portão duplo', shortLabel: 'Duplo', group: 'portoes', defaultWidthCm: 260, defaultHeightCm: 220 },
] as const;

export const OPENING_GROUPS: readonly { id: OpeningGroup; label: string }[] = [
  { id: 'portas', label: 'Portas' },
  { id: 'janelas', label: 'Janelas' },
  { id: 'portoes', label: 'Portões' },
];

export const OPENING_TYPE_LABELS: Record<OpeningType, string> = OPENING_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item.label;
    return acc;
  },
  {} as Record<OpeningType, string>,
);

export function getOpeningSpec(type: OpeningType): OpeningSpec {
  return OPENING_CATALOG.find((o) => o.id === type) ?? OPENING_CATALOG[0];
}

export function isWindowOpening(type: OpeningType): boolean {
  return getOpeningSpec(type).group === 'janelas';
}

export function isDoorOrGateOpening(type: OpeningType): boolean {
  const g = getOpeningSpec(type).group;
  return g === 'portas' || g === 'portoes';
}

export const ROOF_STYLES: readonly { id: RoofStyle; label: string }[] = [
  { id: 'nenhum', label: 'Sem telhado' },
  { id: 'duas-aguas', label: 'Duas águas' },
  { id: 'quatro-aguas', label: 'Quatro águas' },
  { id: 'uma-agua', label: 'Uma água' },
  { id: 'laje-plana', label: 'Laje plana' },
  { id: 'colonial', label: 'Colonial' },
  { id: 'metalico', label: 'Metálico' },
  { id: 'telhado-verde', label: 'Telhado verde' },
];

export const ROOF_COLOR_SWATCHES = [
  { id: 'telha-barro', label: 'Terracota', hex: '#B85A3A' },
  { id: 'telha-clara', label: 'Barro claro', hex: '#CF7E57' },
  { id: 'telha-escura', label: 'Telha escura', hex: '#6E3B2B' },
  { id: 'cinza-concreto', label: 'Concreto', hex: '#9BA2A8' },
  { id: 'grafite', label: 'Grafite', hex: '#404850' },
  { id: 'azul-ardosia', label: 'Ardósia', hex: '#38546B' },
  { id: 'branco-termico', label: 'Branco', hex: '#ECEAE4' },
  { id: 'madeira', label: 'Madeira', hex: '#9B724B' },
  { id: 'verde-jardim', label: 'Verde', hex: '#4E8253' },
  { id: 'areia', label: 'Areia', hex: '#C7B69B' },
] as const;

export const DEFAULT_ROOF_CONFIG: RoofConfig = {
  style: 'duas-aguas',
  color: '#B85A3A',
  visible: false,
};

export const DEFAULT_WALL_HEIGHT_CM = 280;
export const DEFAULT_WALL_THICKNESS_CM = 15;
