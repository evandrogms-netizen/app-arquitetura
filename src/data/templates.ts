import type {
  FloorMaterial,
  FloorplanProject,
  FurnitureItem,
  Opening,
  RoomKind,
  Wall,
} from '../types/floorplan';
import {
  DEFAULT_WALL_HEIGHT_CM,
  DEFAULT_WALL_THICKNESS_CM,
} from '../types/floorplan';
import { findCatalogItem } from './furnitureCatalog';
import { detectRooms, getFloorplanBounds, pointInPolygon } from '../features/canvas/geometry';

export interface FloorplanTemplateMeta {
  id: string;
  nome: string;
  resumo: string;
  dificuldade: 'Fácil' | 'Médio';
  tags: string[];
  project: FloorplanProject;
}

function makeWall(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = '#2B2D2F',
): Wall {
  return {
    id,
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thicknessCm: DEFAULT_WALL_THICKNESS_CM,
    heightCm: DEFAULT_WALL_HEIGHT_CM,
    color,
  };
}

function makeOpening(
  id: string,
  wallId: string,
  type: Opening['type'],
  offsetCm: number,
  widthCm: number,
  swingSide: 1 | -1 = 1,
  hingeSide: 1 | -1 = 1,
): Opening {
  return {
    id,
    wallId,
    type,
    offsetCm,
    widthCm,
    heightCm: type === 'janela' ? 120 : 210,
    swingSide,
    hingeSide,
  };
}

function makeFurniture(
  id: string,
  catalogId: string,
  x: number,
  y: number,
  rotationDeg = 0,
  color?: string,
): FurnitureItem {
  const cat = findCatalogItem(catalogId);
  if (!cat) {
    throw new Error(`Item de catálogo não encontrado: ${catalogId}`);
  }
  return {
    id,
    catalogId: cat.id,
    name: cat.name,
    x,
    y,
    widthCm: cat.widthCm,
    depthCm: cat.depthCm,
    heightCm: cat.heightCm,
    rotationDeg,
    color: color ?? cat.defaultColor,
  };
}

function applyRoomLabels(
  walls: Wall[],
  specs: Array<{
    sampleX: number;
    sampleY: number;
    name: string;
    kind: RoomKind;
    floorMaterial: FloorMaterial;
    wallColor?: string;
  }>,
) {
  const detected = detectRooms(walls);
  return detected.map((room) => {
    const match = specs.find((s) =>
      pointInPolygon({ x: s.sampleX, y: s.sampleY }, room.polygon),
    );
    if (!match) return room;
    return {
      ...room,
      name: match.name,
      kind: match.kind,
      floorMaterial: match.floorMaterial,
      wallColor: match.wallColor ?? room.wallColor,
    };
  });
}

function buildTemplateProject(
  id: string,
  nome: string,
  walls: Wall[],
  openings: Opening[],
  furniture: FurnitureItem[],
  roomSpecs: Array<{
    sampleX: number;
    sampleY: number;
    name: string;
    kind: RoomKind;
    floorMaterial: FloorMaterial;
    wallColor?: string;
  }>,
): FloorplanProject {
  const rooms = applyRoomLabels(walls, roomSpecs);
  const bounds = getFloorplanBounds(walls);
  const areaTotalM2 = Number(
    rooms.reduce((sum, r) => sum + r.areaM2, 0).toFixed(2),
  );
  const now = '2027-01-01T12:00:00.000Z';

  return {
    id,
    nome,
    criadoEm: now,
    atualizadoEm: now,
    origem: 'modelo',
    heightCm: DEFAULT_WALL_HEIGHT_CM,
    walls,
    openings,
    rooms,
    furniture,
    larguraM: Number((bounds.widthCm / 100).toFixed(2)),
    comprimentoM: Number((bounds.heightCm / 100).toFixed(2)),
    areaTotalM2,
  };
}

// 1. Casa moderna com piscina e lazer (1000 × 800 cm)
const modernWalls: Wall[] = [
  // Perímetro externo superior e laterais
  makeWall('cm-n1', 0, 0, 600, 0),
  makeWall('cm-n2', 600, 0, 1000, 0),
  makeWall('cm-e1', 1000, 0, 1000, 400),
  makeWall('cm-e2', 1000, 400, 1000, 650),
  makeWall('cm-e3', 1000, 650, 1000, 800),
  makeWall('cm-s1', 1000, 800, 800, 800),
  makeWall('cm-s2', 800, 800, 0, 800),
  makeWall('cm-w1', 0, 800, 0, 400),
  makeWall('cm-w2', 0, 400, 0, 0),
  // Divisórias internas
  makeWall('cm-d1', 600, 0, 600, 400),
  makeWall('cm-d2', 0, 400, 600, 400),
  makeWall('cm-d3', 600, 400, 800, 400),
  makeWall('cm-d4', 800, 400, 1000, 400),
  makeWall('cm-d5', 800, 400, 800, 650),
  makeWall('cm-d6', 800, 650, 800, 800),
  makeWall('cm-d7', 800, 650, 1000, 650),
];

const modernOpenings: Opening[] = [
  makeOpening('cm-op-w-sala', 'cm-n1', 'janela', 180, 160),
  makeOpening('cm-op-w-sala2', 'cm-w2', 'janela', 200, 120),
  makeOpening('cm-op-w-suite', 'cm-n2', 'janela', 200, 120),
  makeOpening('cm-op-w-banho', 'cm-e2', 'janela', 120, 70),
  makeOpening('cm-op-p-varanda', 'cm-d2', 'porta-correr', 280, 160),
  makeOpening('cm-op-p-suite', 'cm-d1', 'porta', 320, 80, -1, 1),
  makeOpening('cm-op-p-banho', 'cm-d4', 'porta', 100, 70, 1, 1),
];

const modernFurniture: FurnitureItem[] = [
  makeFurniture('cm-f1', 'sofa-3', 150, 170, 0),
  makeFurniture('cm-f2', 'mesa-centro', 150, 265, 0),
  makeFurniture('cm-f3', 'rack-tv', 150, 360, 0),
  makeFurniture('cm-f4', 'geladeira', 540, 55, 0),
  makeFurniture('cm-f5', 'fogao-4-bocas', 450, 50, 0),
  makeFurniture('cm-f6', 'pia-bancada', 330, 50, 0),
  makeFurniture('cm-f7', 'ilha-cozinha', 460, 210, 0),
  makeFurniture('cm-f8', 'cama-casal', 880, 140, 0),
  makeFurniture('cm-f9', 'criado-mudo', 880, 270, 0),
  makeFurniture('cm-f10', 'guarda-roupa', 760, 50, 0),
  makeFurniture('cm-f11', 'box-chuveiro', 945, 595, 0),
  makeFurniture('cm-f12', 'vaso-sanitario', 845, 600, 180),
  makeFurniture('cm-f13', 'pia-gabinete', 955, 520, 90),
  makeFurniture('cm-f14', 'piscina-retangular', 380, 625, 0),
  makeFurniture('cm-f15', 'espreguicadeira', 680, 590, 90),
  makeFurniture('cm-f16', 'churrasqueira', 90, 520, 0),
  makeFurniture('cm-f17', 'arvore-pequena', 900, 725, 0),
];

// 2. Quarto gamer / estúdio criativo (EXATOS 400 × 300 cm = 12,00 m²)
const gamerWalls: Wall[] = [
  makeWall('qg-n', 0, 0, 400, 0),
  makeWall('qg-e', 400, 0, 400, 300),
  makeWall('qg-s', 400, 300, 0, 300),
  makeWall('qg-w', 0, 300, 0, 0),
];

const gamerOpenings: Opening[] = [
  makeOpening('qg-op-janela', 'qg-n', 'janela', 220, 140),
  makeOpening('qg-op-porta', 'qg-s', 'porta', 320, 80, 1, 1),
];

const gamerFurniture: FurnitureItem[] = [
  makeFurniture('qg-f1', 'cama-solteiro', 295, 245, 0, '#5D8AA8'),
  makeFurniture('qg-f2', 'criado-mudo', 170, 265, 0),
  makeFurniture('qg-f3', 'escrivaninha-gamer', 220, 48, 0),
  makeFurniture('qg-f4', 'cadeira-giratoria', 220, 118, 0),
  makeFurniture('qg-f5', 'guarda-roupa', 40, 105, 90),
];

// 3. Casa térrea brasileira realista (1000 × 760 cm)
const brWalls: Wall[] = [
  // Topo
  makeWall('br-n1', 0, 0, 280, 0),
  makeWall('br-n2', 280, 0, 440, 0),
  makeWall('br-n3', 440, 0, 700, 0),
  makeWall('br-n4', 700, 0, 1000, 0),
  // Direita
  makeWall('br-e1', 1000, 0, 1000, 560),
  makeWall('br-e2', 1000, 560, 1000, 760),
  // Base
  makeWall('br-s1', 1000, 760, 700, 760),
  makeWall('br-s2', 700, 760, 400, 760),
  makeWall('br-s3', 400, 760, 0, 760),
  // Esquerda
  makeWall('br-w1', 0, 760, 0, 360),
  makeWall('br-w2', 0, 360, 0, 0),
  // Divisórias internas
  makeWall('br-d1', 280, 0, 280, 360),
  makeWall('br-d2', 440, 0, 440, 360),
  makeWall('br-d3', 700, 0, 700, 360),
  makeWall('br-d4', 700, 360, 700, 560),
  makeWall('br-d5', 700, 560, 700, 760),
  makeWall('br-d6', 0, 360, 280, 360),
  makeWall('br-d7', 280, 360, 400, 360),
  makeWall('br-d8', 400, 360, 440, 360),
  makeWall('br-d9', 440, 360, 700, 360),
  makeWall('br-d10', 400, 360, 400, 760),
  makeWall('br-d11', 700, 560, 1000, 560),
];

const brOpenings: Opening[] = [
  makeOpening('br-op-wq1', 'br-n1', 'janela', 140, 120),
  makeOpening('br-op-wb', 'br-n2', 'janela', 80, 70),
  makeOpening('br-op-wq2', 'br-n3', 'janela', 130, 120),
  makeOpening('br-op-wsala', 'br-s3', 'janela', 160, 140),
  makeOpening('br-op-wcoz', 'br-s2', 'janela', 150, 120),
  makeOpening('br-op-pq1', 'br-d6', 'porta', 210, 80, -1, 1),
  makeOpening('br-op-pb', 'br-d7', 'porta', 60, 70, -1, 1),
  makeOpening('br-op-pq2', 'br-d9', 'porta', 80, 80, -1, 1),
  makeOpening('br-op-pentrada', 'br-s3', 'porta', 320, 90, -1, -1),
  makeOpening('br-op-pcoz', 'br-d10', 'porta-correr', 180, 140),
  makeOpening('br-op-pgar', 'br-n4', 'porta-correr', 150, 220),
];

const brFurniture: FurnitureItem[] = [
  makeFurniture('br-f1', 'cama-solteiro', 80, 120, 90),
  makeFurniture('br-f2', 'guarda-roupa', 195, 45, 0),
  makeFurniture('br-f3', 'box-chuveiro', 360, 70, 0),
  makeFurniture('br-f4', 'vaso-sanitario', 330, 200, 270),
  makeFurniture('br-f5', 'pia-gabinete', 405, 195, 90),
  makeFurniture('br-f6', 'cama-casal', 570, 130, 0),
  makeFurniture('br-f7', 'guarda-roupa', 655, 290, 90),
  makeFurniture('br-f8', 'sofa-3', 140, 480, 0),
  makeFurniture('br-f9', 'rack-tv', 140, 620, 0),
  makeFurniture('br-f10', 'mesa-jantar-4', 280, 560, 90),
  makeFurniture('br-f11', 'pia-bancada', 560, 405, 0),
  makeFurniture('br-f12', 'fogao-4-bocas', 650, 510, 0),
  makeFurniture('br-f13', 'geladeira', 650, 610, 0),
  makeFurniture('br-f14', 'carro-garagem', 850, 295, 90),
  makeFurniture('br-f15', 'arvore-pequena', 850, 660, 0),
];

// 4. Cabana / casa na árvore moderna (800 × 650 cm)
const cabinWalls: Wall[] = [
  makeWall('cb-n1', 0, 0, 450, 0),
  makeWall('cb-n2', 450, 0, 650, 0),
  makeWall('cb-n3', 650, 0, 800, 0),
  makeWall('cb-e1', 800, 0, 800, 400),
  makeWall('cb-e2', 800, 400, 800, 650),
  makeWall('cb-s1', 800, 650, 0, 650),
  makeWall('cb-w1', 0, 650, 0, 400),
  makeWall('cb-w2', 0, 400, 0, 0),
  // Divisórias internas
  makeWall('cb-d1', 450, 0, 450, 400),
  makeWall('cb-d2', 650, 0, 650, 400),
  makeWall('cb-d3', 0, 400, 450, 400),
  makeWall('cb-d4', 450, 400, 650, 400),
  makeWall('cb-d5', 650, 400, 800, 400),
];

const cabinOpenings: Opening[] = [
  makeOpening('cb-op-w1', 'cb-n1', 'janela', 220, 180),
  makeOpening('cb-op-w2', 'cb-w2', 'janela', 200, 160),
  makeOpening('cb-op-w3', 'cb-n2', 'janela', 100, 110),
  makeOpening('cb-op-w4', 'cb-e1', 'janela', 180, 90),
  makeOpening('cb-op-pdeck', 'cb-d3', 'porta-correr', 230, 160),
  makeOpening('cb-op-pcoz', 'cb-d1', 'porta-correr', 260, 120),
  makeOpening('cb-op-pbanho', 'cb-d2', 'porta', 320, 70, -1, 1),
];

const cabinFurniture: FurnitureItem[] = [
  makeFurniture('cb-f1', 'cama-casal', 135, 130, 0),
  makeFurniture('cb-f2', 'sofa-2', 320, 120, 0),
  makeFurniture('cb-f3', 'mesa-centro', 320, 210, 0),
  makeFurniture('cb-f4', 'pia-bancada', 550, 50, 0),
  makeFurniture('cb-f5', 'fogao-4-bocas', 550, 145, 0),
  makeFurniture('cb-f6', 'geladeira', 595, 340, 0),
  makeFurniture('cb-f7', 'box-chuveiro', 745, 65, 0),
  makeFurniture('cb-f8', 'vaso-sanitario', 745, 185, 90),
  makeFurniture('cb-f9', 'pia-gabinete', 755, 290, 90),
  makeFurniture('cb-f10', 'mesa-jardim', 390, 520, 0),
  makeFurniture('cb-f11', 'arvore-grande', 130, 525, 0),
  makeFurniture('cb-f12', 'arvore-pequena', 690, 525, 0),
];

export const FLOORPLAN_TEMPLATES: FloorplanTemplateMeta[] = [
  {
    id: 'tpl-casa-moderna-piscina',
    nome: 'Casa moderna com piscina e lazer',
    resumo: 'Sala integrada com cozinha, suíte, banheiro e deque amplo com piscina e churrasqueira.',
    dificuldade: 'Médio',
    tags: ['Sala', 'Suíte', 'Piscina', 'Churrasqueira'],
    project: buildTemplateProject(
      'tpl-casa-moderna-piscina',
      'Casa moderna com piscina',
      modernWalls,
      modernOpenings,
      modernFurniture,
      [
        { sampleX: 250, sampleY: 200, name: 'Sala e cozinha', kind: 'sala', floorMaterial: 'madeira-clara' },
        { sampleX: 800, sampleY: 200, name: 'Suíte', kind: 'quarto', floorMaterial: 'madeira-clara' },
        { sampleX: 900, sampleY: 520, name: 'Banheiro', kind: 'banheiro', floorMaterial: 'ceramica' },
        { sampleX: 400, sampleY: 600, name: 'Deque e piscina', kind: 'piscina', floorMaterial: 'deck-madeira' },
        { sampleX: 900, sampleY: 725, name: 'Jardim', kind: 'jardim', floorMaterial: 'grama' },
      ],
    ),
  },
  {
    id: 'tpl-quarto-gamer-12m2',
    nome: 'Quarto gamer / estúdio criativo (12 m²)',
    resumo: 'Medida exata de 4,00 × 3,00 m com cama, escrivaninha gamer, cadeira e guarda-roupa.',
    dificuldade: 'Fácil',
    tags: ['12 m²', 'Escrivaninha', 'Cama'],
    project: buildTemplateProject(
      'tpl-quarto-gamer-12m2',
      'Quarto gamer 12 m²',
      gamerWalls,
      gamerOpenings,
      gamerFurniture,
      [
        { sampleX: 200, sampleY: 150, name: 'Quarto gamer', kind: 'quarto', floorMaterial: 'madeira-clara' },
      ],
    ),
  },
  {
    id: 'tpl-casa-terrea-brasileira',
    nome: 'Casa térrea brasileira realista',
    resumo: 'Dois quartos, banheiro, sala, cozinha, garagem com carro e cantinho de jardim.',
    dificuldade: 'Médio',
    tags: ['2 Quartos', 'Garagem', 'Jardim'],
    project: buildTemplateProject(
      'tpl-casa-terrea-brasileira',
      'Casa térrea brasileira',
      brWalls,
      brOpenings,
      brFurniture,
      [
        { sampleX: 140, sampleY: 180, name: 'Quarto 1', kind: 'quarto', floorMaterial: 'madeira-clara' },
        { sampleX: 360, sampleY: 180, name: 'Banheiro', kind: 'banheiro', floorMaterial: 'ceramica' },
        { sampleX: 570, sampleY: 180, name: 'Quarto 2', kind: 'quarto', floorMaterial: 'madeira-clara' },
        { sampleX: 200, sampleY: 560, name: 'Sala', kind: 'sala', floorMaterial: 'madeira-clara' },
        { sampleX: 550, sampleY: 560, name: 'Cozinha', kind: 'cozinha', floorMaterial: 'ceramica' },
        { sampleX: 850, sampleY: 280, name: 'Garagem', kind: 'garagem', floorMaterial: 'cimento-queimado' },
        { sampleX: 850, sampleY: 660, name: 'Jardim', kind: 'jardim', floorMaterial: 'grama' },
      ],
    ),
  },
  {
    id: 'tpl-cabana-moderna',
    nome: 'Cabana / casa na árvore moderna',
    resumo: 'Compacta, cheia de janelas grandes, cozinha prática, banheiro e deque entre árvores.',
    dificuldade: 'Fácil',
    tags: ['Compacta', 'Janelões', 'Deque', 'Árvores'],
    project: buildTemplateProject(
      'tpl-cabana-moderna',
      'Cabana moderna',
      cabinWalls,
      cabinOpenings,
      cabinFurniture,
      [
        { sampleX: 220, sampleY: 200, name: 'Sala e quarto', kind: 'sala', floorMaterial: 'madeira-escura' },
        { sampleX: 550, sampleY: 200, name: 'Cozinha', kind: 'cozinha', floorMaterial: 'madeira-clara' },
        { sampleX: 725, sampleY: 200, name: 'Banheiro', kind: 'banheiro', floorMaterial: 'ceramica' },
        { sampleX: 400, sampleY: 525, name: 'Deque', kind: 'varanda', floorMaterial: 'deck-madeira' },
      ],
    ),
  },
];
