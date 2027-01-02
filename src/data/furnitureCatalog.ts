export type FurnitureCategory =
  | 'quarto'
  | 'sala'
  | 'cozinha'
  | 'banheiro'
  | 'lazer'
  | 'garagem'
  | 'pessoas'
  | 'decoracao'
  | 'coberturas';

export type FurnitureShapeKind =
  | 'bed-single'
  | 'bed-double'
  | 'bed-bunk'
  | 'wardrobe'
  | 'desk'
  | 'chair'
  | 'nightstand'
  | 'sofa-2'
  | 'sofa-3'
  | 'sofa-l'
  | 'armchair'
  | 'tv-rack'
  | 'coffee-table'
  | 'dining-4'
  | 'dining-6'
  | 'instrument'
  | 'game-table'
  | 'fridge'
  | 'stove'
  | 'sink-counter'
  | 'kitchen-island'
  | 'small-table'
  | 'washer'
  | 'appliance'
  | 'toilet'
  | 'bath-sink'
  | 'shower'
  | 'bathtub'
  | 'bath-rug'
  | 'pool'
  | 'pool-round'
  | 'lounger'
  | 'bbq'
  | 'garden-table'
  | 'gym'
  | 'sports'
  | 'tree'
  | 'bush'
  | 'planter'
  | 'fountain'
  | 'car'
  | 'moto'
  | 'boat'
  | 'person'
  | 'pet'
  | 'rug'
  | 'decor'
  | 'pergola'
  | 'roof-detail'
  | 'stair'
  | 'elevator'
  | 'railing'
  | 'ceiling-item';

export interface FurnitureCatalogItem {
  id: string;
  name: string;
  category: FurnitureCategory;
  subgroupId: string;
  subgroupLabel: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  defaultColor: string;
  shape: FurnitureShapeKind;
  variant?: string;
}

export interface FurnitureSubgroup {
  id: string;
  category: FurnitureCategory;
  label: string;
  count: number;
  sampleItem: FurnitureCatalogItem;
}

export const FURNITURE_CATEGORY_LABELS: Record<FurnitureCategory, string> = {
  quarto: 'Quarto',
  sala: 'Sala',
  cozinha: 'Cozinha',
  banheiro: 'Banheiro',
  lazer: 'Lazer',
  garagem: 'Garagem',
  pessoas: 'Pessoas',
  decoracao: 'Decor',
  coberturas: 'Telhados',
};

export const FURNITURE_CATEGORY_FULL_LABELS: Record<FurnitureCategory, string> = {
  quarto: 'Quarto',
  sala: 'Sala',
  cozinha: 'Cozinha & Copa',
  banheiro: 'Banheiro',
  lazer: 'Churrasco & Lazer',
  garagem: 'Carros & Garagem',
  pessoas: 'Pessoas e Animais',
  decoracao: 'Tapetes & Decoração',
  coberturas: 'Telhados & Coberturas',
};

export const FURNITURE_CATEGORIES: FurnitureCategory[] = [
  'quarto',
  'sala',
  'cozinha',
  'pessoas',
  'banheiro',
  'lazer',
  'garagem',
  'decoracao',
  'coberturas',
];

import { ARCHITECTURAL_COLOR_SWATCHES } from '../types/floorplan';
import { normalizeSearchText } from '../utils/text';

/** 24 cores harmônicas compartilhadas com paredes e elementos arquitetônicos */
export const FURNITURE_COLOR_SWATCHES = ARCHITECTURAL_COLOR_SWATCHES;

type CatalogTuple = readonly [
  id: string,
  name: string,
  widthCm: number,
  depthCm: number,
  heightCm: number,
  defaultColor: string,
  shape: FurnitureShapeKind,
  variant?: string,
];

interface RawSubgroup {
  category: FurnitureCategory;
  id: string;
  label: string;
  items: CatalogTuple[];
}

// Tabela compacta 100% data-driven (Categoria -> Subgrupo -> Tuplas).
// TODOS os 35 IDs originais são mantidos intactos para compatibilidade com modelos e missões.
const RAW_GROUPS: RawSubgroup[] = [
  // ===================== 1. QUARTO (~32) =====================
  {
    category: 'quarto',
    id: 'q-camas',
    label: 'Camas',
    items: [
      ['cama-solteiro', 'Cama de solteiro', 190, 90, 55, '#DCE5EC', 'bed-single'],
      ['cama-casal', 'Cama de casal', 200, 160, 58, '#DCE5EC', 'bed-double'],
      ['cama-queen', 'Cama queen', 205, 160, 62, '#E6DDD0', 'bed-double', 'queen'],
      ['cama-king', 'Cama king', 210, 195, 65, '#EFE6D8', 'bed-double', 'king'],
      ['cama-viuva', 'Cama de viúva', 190, 130, 56, '#D2DFEA', 'bed-double', 'compact'],
      ['beliche', 'Beliche', 195, 95, 165, '#C8A57B', 'bed-bunk', 'bunk'],
      ['beliche-escrivaninha', 'Beliche com escrivaninha', 200, 100, 185, '#C29A6D', 'bed-bunk', 'bunk-desk'],
      ['cama-escorregador', 'Cama com escorregador', 210, 145, 160, '#D95D39', 'bed-bunk', 'slide-bed'],
      ['treliche', 'Treliche', 195, 95, 175, '#B99368', 'bed-bunk', 'triple'],
      ['cama-gamer', 'Cama gamer', 200, 100, 65, '#4A6E8C', 'bed-single', 'gamer'],
      ['cama-infantil', 'Cama infantil', 155, 80, 52, '#E8C6B8', 'bed-single', 'kids'],
      ['berco', 'Berço', 135, 72, 92, '#F2EEE8', 'bed-bunk', 'crib'],
      ['rede-descanso', 'Rede de descanso', 220, 95, 85, '#D9A77C', 'bed-bunk', 'hammock'],
    ],
  },
  {
    category: 'quarto',
    id: 'q-armarios',
    label: 'Armários & Cômodas',
    items: [
      ['guarda-roupa', 'Guarda-roupa', 180, 60, 210, '#D8BA92', 'wardrobe'],
      ['guarda-roupa-casal', 'Guarda-roupa grande', 240, 62, 220, '#C7A27A', 'wardrobe', 'wide'],
      ['guarda-roupa-solteiro', 'Armário 2 portas', 110, 55, 200, '#DFC4A0', 'wardrobe', 'small'],
      ['closet-aberto', 'Módulo de closet', 160, 55, 210, '#C9B199', 'wardrobe', 'open'],
      ['comoda-4-gavetas', 'Cômoda 4 gavetas', 100, 48, 88, '#D8BA92', 'wardrobe', 'dresser'],
      ['comoda-alta', 'Gaveteiro alto', 60, 45, 125, '#C8A57B', 'wardrobe', 'dresser'],
      ['sapateira', 'Sapateira', 90, 32, 95, '#EAE2D6', 'wardrobe', 'shelf'],
    ],
  },
  {
    category: 'quarto',
    id: 'q-setup',
    label: 'Setup Gamer & Estudos',
    items: [
      ['escrivaninha-gamer', 'Escrivaninha gamer', 140, 65, 75, '#C5CED6', 'desk'],
      ['escrivaninha-l', 'Mesa gamer em L', 160, 140, 75, '#4A5560', 'desk', 'l-shape'],
      ['setup-2-telas', 'Setup 2 telas', 165, 70, 75, '#3E4A56', 'desk', 'dual'],
      ['mesa-estudos', 'Mesa de estudos', 120, 60, 75, '#D8BA92', 'desk', 'simple'],
      ['mesa-desenho', 'Prancheta arquitetura', 130, 75, 86, '#E2DDD2', 'desk', 'drafting'],
      ['cadeira-giratoria', 'Cadeira giratória', 60, 60, 95, '#6D7A85', 'chair'],
      ['cadeira-gamer', 'Cadeira gamer', 68, 68, 125, '#D95D39', 'chair', 'gamer'],
      ['pc-torre', 'PC torre gamer', 24, 48, 52, '#343D46', 'appliance', 'pc'],
      ['estante-colecionaveis', 'Estante colecionáveis', 95, 36, 175, '#C9A47A', 'wardrobe', 'shelf'],
    ],
  },
  {
    category: 'quarto',
    id: 'q-acessorios',
    label: 'Acessórios',
    items: [
      ['criado-mudo', 'Criado-mudo', 50, 45, 55, '#D8BA92', 'nightstand'],
      ['penteadeira', 'Penteadeira', 110, 45, 130, '#EAE2D6', 'desk', 'vanity'],
      ['bau-pes-cama', 'Baú / recamier', 130, 42, 48, '#C8B9A6', 'coffee-table', 'bench'],
      ['espelho-quarto', 'Espelho de chão', 55, 18, 165, '#DCE7EE', 'decor', 'mirror'],
      ['puff-quarto', 'Pufe redondo', 50, 50, 42, '#D99B84', 'chair', 'pouf'],
    ],
  },

  // ===================== 2. SALA (~34) =====================
  {
    category: 'sala',
    id: 's-sofas',
    label: 'Sofás & Poltronas',
    items: [
      ['sofa-2', 'Sofá 2 lugares', 160, 85, 82, '#DED7CB', 'sofa-2'],
      ['sofa-3', 'Sofá 3 lugares', 210, 90, 82, '#C9D3DC', 'sofa-3'],
      ['sofa-l', 'Sofá em L', 240, 170, 82, '#D8CFC2', 'sofa-l'],
      ['sofa-retratil', 'Sofá retrátil', 230, 115, 86, '#9AA8B5', 'sofa-3', 'recliner'],
      ['sofa-canto-g', 'Sofá canto grande', 280, 190, 84, '#CFC4B4', 'sofa-l'],
      ['sofa-cama', 'Sofá-cama', 190, 95, 80, '#B9C7D4', 'sofa-2', 'sleeper'],
      ['chaise-longue', 'Chaise longue', 170, 75, 72, '#D6C4B0', 'lounger'],
      ['poltrona', 'Poltrona', 85, 85, 80, '#D99B84', 'armchair'],
      ['poltrona-leitura', 'Poltrona leitura', 80, 88, 92, '#639B6D', 'armchair'],
      ['futon', 'Futon', 150, 85, 45, '#E4D8C5', 'sofa-2'],
      ['pufe-gigante', 'Pufe gigante', 100, 100, 55, '#5D8AA8', 'chair', 'pouf'],
    ],
  },
  {
    category: 'sala',
    id: 's-tv',
    label: 'TV & Cinema',
    items: [
      ['rack-tv', 'Rack com TV', 180, 45, 55, '#BFA07E', 'tv-rack'],
      ['painel-tv-grande', 'Painel TV 75"', 240, 35, 165, '#8F6A4A', 'tv-rack', 'large'],
      ['rack-compacto', 'Rack compacto', 130, 40, 50, '#D8BA92', 'tv-rack', 'small'],
      ['tela-projetor', 'Tela de projetor', 220, 20, 175, '#EEF2F5', 'tv-rack', 'screen'],
      ['projetor-teto', 'Projetor cinema', 40, 35, 18, '#3B434B', 'appliance', 'projector'],
      ['caixa-som-torre', 'Home theater', 38, 38, 105, '#2E353B', 'appliance', 'speaker'],
      ['videogame-console', 'Videogame / console', 45, 32, 18, '#DCE2E8', 'appliance', 'console'],
    ],
  },
  {
    category: 'sala',
    id: 's-mesas',
    label: 'Mesas & Estantes',
    items: [
      ['mesa-centro', 'Mesa de centro', 100, 60, 40, '#D8BA92', 'coffee-table'],
      ['mesa-centro-redonda', 'Mesa centro redonda', 85, 85, 40, '#C9A47A', 'small-table', 'round'],
      ['mesa-lateral', 'Mesa lateral', 48, 48, 52, '#D8BA92', 'nightstand'],
      ['aparador-sala', 'Aparador', 150, 38, 82, '#BFA07E', 'tv-rack', 'sideboard'],
      ['mesa-jantar-4', 'Mesa jantar 4 lugares', 120, 90, 76, '#D8BA92', 'dining-4'],
      ['mesa-jantar-6', 'Mesa jantar 6 lugares', 180, 95, 76, '#C9A47A', 'dining-6'],
      ['estante-sala', 'Estante modular', 160, 38, 195, '#C8A57B', 'wardrobe', 'shelf'],
    ],
  },
  {
    category: 'sala',
    id: 's-musica',
    label: 'Música & Hobbies',
    items: [
      ['piano-vertical', 'Piano vertical', 150, 60, 122, '#343A40', 'instrument', 'piano'],
      ['piano-cauda', 'Piano de cauda', 185, 150, 102, '#2B3035', 'instrument', 'grand'],
      ['teclado-musical', 'Teclado musical', 125, 38, 78, '#3E464F', 'instrument', 'keyboard'],
      ['bateria', 'Bateria', 175, 145, 120, '#B94A42', 'instrument', 'drums'],
      ['guitarra-amp', 'Guitarra com amp', 70, 55, 105, '#D97B5D', 'instrument', 'guitar'],
      ['mesa-sinuca', 'Mesa de sinuca', 220, 120, 80, '#3E7B5B', 'game-table', 'pool'],
      ['mesa-pebolim', 'Pebolim', 140, 85, 88, '#5D8AA8', 'game-table', 'foosball'],
      ['fliperama', 'Fliperama', 75, 85, 178, '#D95D39', 'game-table', 'arcade'],
      ['simulador-corrida', 'Simulador de corrida', 145, 78, 125, '#2E353B', 'game-table', 'sim-racing'],
      ['mesa-xadrez', 'Mesa de xadrez', 80, 80, 75, '#B8926A', 'small-table', 'chess'],
      ['aquario-grande', 'Aquário panorâmico', 140, 45, 130, '#69BFE0', 'pet', 'aquarium'],
    ],
  },

  // ===================== 3. COZINHA & COPA (~32) =====================
  {
    category: 'cozinha',
    id: 'c-geladeiras',
    label: 'Geladeiras & Eletros',
    items: [
      ['geladeira', 'Geladeira', 70, 70, 180, '#E5EAEF', 'fridge'],
      ['geladeira-duplex', 'Geladeira duplex', 76, 74, 188, '#D7E0E8', 'fridge', 'duplex'],
      ['geladeira-side', 'Side by side', 92, 74, 185, '#BFC9D1', 'fridge', 'side'],
      ['freezer-horizontal', 'Freezer horizontal', 130, 68, 88, '#EDF1F4', 'fridge', 'freezer'],
      ['frigobar', 'Frigobar', 50, 50, 84, '#DCE4EC', 'fridge', 'mini'],
      ['micro-ondas', 'Micro-ondas', 54, 40, 32, '#D7DCE0', 'appliance', 'microwave'],
      ['airfryer', 'Airfryer bancada', 36, 36, 38, '#3B4249', 'appliance', 'airfryer'],
      ['filtro-agua', 'Purificador de água', 32, 34, 44, '#EDF2F5', 'appliance', 'filter'],
      ['cafeteira', 'Cantinho do café', 60, 42, 40, '#8F6A4A', 'appliance', 'coffee'],
    ],
  },
  {
    category: 'cozinha',
    id: 'c-fogoes',
    label: 'Fogões & Fornos',
    items: [
      ['fogao-4-bocas', 'Fogão 4 bocas', 60, 60, 85, '#E3E6E8', 'stove'],
      ['fogao-6-bocas', 'Fogão 6 bocas', 82, 62, 85, '#DCE0E3', 'stove', '6-burner'],
      ['cooktop', 'Cooktop', 70, 50, 12, '#343A40', 'stove', 'cooktop'],
      ['forno-embutido', 'Forno embutido', 62, 58, 68, '#414952', 'appliance', 'oven'],
      ['coifa-ilha', 'Coifa', 90, 55, 65, '#C4CDD4', 'appliance', 'hood'],
    ],
  },
  {
    category: 'cozinha',
    id: 'c-bancadas',
    label: 'Bancadas & Ilhas',
    items: [
      ['pia-bancada', 'Pia e bancada', 150, 60, 88, '#DFDDD8', 'sink-counter'],
      ['bancada-grande', 'Bancada longa', 220, 62, 88, '#D5D1C8', 'sink-counter'],
      ['bancada-seca', 'Armário bancada', 120, 60, 88, '#D8BA92', 'wardrobe', 'dresser'],
      ['ilha-cozinha', 'Ilha de cozinha', 160, 80, 90, '#D8D3CA', 'kitchen-island'],
      ['ilha-gourmet', 'Ilha com banquetas', 210, 95, 92, '#CFC8BC', 'kitchen-island', 'stools'],
      ['despensa-alta', 'Torre / despensa', 70, 58, 215, '#DFD3C2', 'wardrobe', 'small'],
    ],
  },
  {
    category: 'cozinha',
    id: 'c-jantar',
    label: 'Mesas & Copa',
    items: [
      ['mesa-pequena', 'Mesa pequena', 90, 90, 76, '#D8BA92', 'small-table'],
      ['mesa-jantar-8', 'Mesa 8 lugares', 240, 105, 76, '#B8926A', 'dining-6', '8-seats'],
      ['mesa-redonda-4', 'Mesa redonda 4', 110, 110, 76, '#D8BA92', 'small-table', 'round'],
      ['balcao-banquetas', 'Balcão c/ banquetas', 150, 50, 98, '#C9A47A', 'kitchen-island', 'stools'],
      ['banqueta-alta', 'Banqueta alta', 42, 42, 72, '#8F6A4A', 'chair', 'stool'],
    ],
  },
  {
    category: 'cozinha',
    id: 'c-lavanderia',
    label: 'Lavanderia',
    items: [
      ['maquina-lavar', 'Máquina de lavar', 60, 60, 85, '#E8ECEF', 'washer'],
      ['secadora', 'Secadora', 60, 60, 85, '#DDE4E8', 'washer', 'dryer'],
      ['lava-seca', 'Lava e seca', 62, 62, 85, '#CFD8DF', 'washer'],
      ['tanque-roupa', 'Tanque de lavar', 60, 55, 86, '#F0F3F5', 'bath-sink', 'laundry'],
      ['varal-chao', 'Varal de chão', 140, 58, 98, '#C9D2D9', 'game-table', 'rack'],
      ['tabua-passar', 'Tábua de passar', 120, 38, 86, '#E2DDD2', 'lounger', 'iron'],
      ['cesto-lavanderia', 'Cesto de roupas', 42, 42, 62, '#C8B8A2', 'decor', 'basket'],
    ],
  },

  // ===================== 4. BANHEIRO (~22) =====================
  {
    category: 'banheiro',
    id: 'b-vasos',
    label: 'Vasos & Bidês',
    items: [
      ['vaso-sanitario', 'Vaso sanitário', 40, 65, 72, '#F4F6F8', 'toilet'],
      ['vaso-caixa-acoplada', 'Vaso moderno', 42, 68, 76, '#EEF2F5', 'toilet'],
      ['bide', 'Bidê', 38, 58, 42, '#F4F6F8', 'toilet', 'bidet'],
      ['mictorio', 'Mictório', 36, 36, 68, '#EEF2F5', 'toilet', 'urinal'],
    ],
  },
  {
    category: 'banheiro',
    id: 'b-pias',
    label: 'Pias & Gabinetes',
    items: [
      ['pia-gabinete', 'Pia com gabinete', 70, 45, 82, '#ECEFF1', 'bath-sink'],
      ['pia-cuba-dupla', 'Bancada cuba dupla', 145, 52, 84, '#E2E6E9', 'bath-sink', 'double'],
      ['pia-suspensa', 'Lavabo compacto', 50, 36, 80, '#F2F4F6', 'bath-sink'],
      ['pia-esculpida', 'Cuba esculpida', 95, 48, 84, '#D9D4CB', 'bath-sink'],
      ['espelheira-banho', 'Armário espelheira', 80, 18, 72, '#DCE7EE', 'decor', 'mirror'],
    ],
  },
  {
    category: 'banheiro',
    id: 'b-box',
    label: 'Box, Banheiras & Ofurô',
    items: [
      ['box-chuveiro', 'Box chuveiro', 90, 90, 200, '#D7EDF5', 'shower'],
      ['box-grande', 'Box amplo', 140, 90, 200, '#CFE8F2', 'shower'],
      ['box-canto', 'Box de canto', 95, 95, 200, '#D7EDF5', 'shower', 'corner'],
      ['ducha-dupla', 'Ducha dupla', 160, 100, 205, '#C4E4F0', 'shower'],
      ['banheira', 'Banheira', 160, 75, 58, '#F0F6FA', 'bathtub'],
      ['banheira-freestanding', 'Banheira oval', 170, 82, 62, '#F7F9FB', 'bathtub', 'oval'],
      ['banheira-hidro', 'Hidromassagem', 180, 120, 62, '#D7EEF7', 'bathtub', 'hydro'],
      ['ofuro-madeira', 'Ofurô de madeira', 115, 115, 76, '#B88D63', 'pool-round', 'ofuro'],
    ],
  },
  {
    category: 'banheiro',
    id: 'b-acessorios',
    label: 'Acessórios',
    items: [
      ['tapete-banquinho', 'Tapete / banquinho', 60, 40, 42, '#D5C7B6', 'bath-rug'],
      ['toalheiro-chao', 'Toalheiro', 55, 24, 92, '#CFD6DC', 'decor', 'lamp'],
      ['cesto-banho', 'Cesto organizador', 38, 38, 52, '#C9B7A0', 'decor', 'basket'],
      ['prateleira-banho', 'Nicho / prateleira', 60, 22, 130, '#EAE5DC', 'wardrobe', 'shelf'],
      ['lixeira-banho', 'Lixeira inox', 26, 26, 36, '#B9C3CC', 'decor', 'basket'],
    ],
  },

  // ===================== 5. CHURRASCO & LAZER (~44) =====================
  {
    category: 'lazer',
    id: 'l-churrasco',
    label: 'Churrasqueiras & Gourmet',
    items: [
      ['churrasqueira', 'Churrasqueira', 120, 70, 195, '#B57B63', 'bbq'],
      ['churrasqueira-pia', 'Gourmet com pia', 220, 70, 195, '#A9715B', 'bbq', 'gourmet'],
      ['parrilla', 'Parrilla argentina', 150, 75, 145, '#4A4E52', 'bbq', 'parrilla'],
      ['churrasqueira-portatil', 'Churrasqueira portátil', 65, 55, 95, '#3E454C', 'bbq', 'portable'],
      ['forno-pizza', 'Forno de pizza', 110, 110, 165, '#C47755', 'bbq', 'pizza'],
      ['fogao-lenha', 'Fogão a lenha', 165, 78, 120, '#9B6B53', 'bbq', 'woodstove'],
      ['cervejeira', 'Cervejeira', 55, 58, 92, '#343C44', 'fridge', 'mini'],
      ['bancada-bar', 'Bancada bar', 180, 60, 108, '#9A724E', 'kitchen-island', 'stools'],
      ['mesa-jardim', 'Mesa de jardim', 140, 90, 75, '#C9A27C', 'garden-table'],
      ['mesa-rustica', 'Mesa rústica 8 lug.', 230, 100, 76, '#8F6A4A', 'dining-6', '8-seats'],
      ['banco-madeira', 'Banco de madeira', 150, 42, 46, '#B8926A', 'coffee-table', 'bench'],
    ],
  },
  {
    category: 'lazer',
    id: 'l-piscinas',
    label: 'Piscinas & Spa',
    items: [
      ['piscina-retangular', 'Piscina retangular', 400, 250, 5, '#69BFE0', 'pool'],
      ['piscina-pequena', 'Piscina pequena', 260, 180, 5, '#76C9E8', 'pool'],
      ['piscina-grande', 'Piscina olímpica lazer', 550, 300, 5, '#59B4D8', 'pool'],
      ['piscina-redonda', 'Piscina redonda', 280, 280, 5, '#69BFE0', 'pool-round'],
      ['piscina-l', 'Piscina em L', 420, 320, 5, '#5FB9DC', 'pool', 'l-shape'],
      ['piscina-borda-infinita', 'Borda infinita', 460, 240, 5, '#4AAED4', 'pool', 'infinity'],
      ['jacuzzi-externa', 'Jacuzzi spa', 210, 210, 82, '#7CCCE8', 'pool-round', 'jacuzzi'],
      ['espreguicadeira', 'Espreguiçadeira', 190, 65, 42, '#E8DEC8', 'lounger'],
      ['guarda-sol', 'Guarda-sol', 220, 220, 225, '#D95D39', 'fountain', 'umbrella'],
      ['trampolim', 'Trampolim piscina', 180, 55, 65, '#ECEFF1', 'fountain', 'diving'],
      ['cascata-piscina', 'Cascata piscina', 55, 38, 125, '#B7C6CF', 'fountain', 'waterfall'],
      ['escorregador-piscina', 'Escorregador de piscina', 210, 85, 155, '#5D8AA8', 'fountain', 'pool-slide'],
      ['casa-arvore', 'Casa na árvore', 220, 220, 320, '#8F6A4A', 'tree', 'treehouse'],
      ['quadra-basquete', 'Quadra de basquete', 720, 440, 15, '#D98C4A', 'sports', 'basketball'],
      ['quadra-futebol', 'Quadra de futebol', 800, 480, 15, '#3E7B5B', 'sports', 'soccer'],
      ['ducha-externa', 'Ducha externa', 55, 55, 210, '#A5B4BF', 'fountain', 'shower'],
    ],
  },
  {
    category: 'lazer',
    id: 'l-esportes',
    label: 'Esportes & Quadras',
    items: [
      ['tabela-basquete', 'Tabela de basquete', 120, 90, 305, '#D95D39', 'sports', 'basket'],
      ['gol-futebol', 'Gol de futebol', 220, 90, 160, '#F2F4F6', 'sports', 'goal'],
      ['rede-volei', 'Rede de vôlei', 380, 40, 220, '#E8E3D8', 'sports', 'net'],
      ['mesa-ping-pong', 'Mesa ping-pong', 274, 152, 76, '#3B6E8C', 'game-table', 'pingpong'],
      ['cama-elastica', 'Cama elástica', 240, 240, 165, '#3E7B5B', 'game-table', 'trampoline'],
      ['esteira-corrida', 'Esteira', 175, 78, 130, '#464E56', 'gym', 'treadmill'],
      ['bike-ergometrica', 'Bike ergométrica', 105, 54, 120, '#555F68', 'gym', 'bike'],
      ['banco-halteres', 'Banco com halteres', 130, 50, 52, '#3D444A', 'gym', 'weights'],
      ['skate-rampa', 'Mini rampa skate', 260, 120, 85, '#C8A57B', 'lounger'],
    ],
  },
  {
    category: 'lazer',
    id: 'l-jardim',
    label: 'Jardim & Árvores',
    items: [
      ['arvore-grande', 'Árvore copa grande', 200, 200, 450, '#639B6D', 'tree'],
      ['arvore-pequena', 'Árvore pequena', 120, 120, 280, '#77B07F', 'tree'],
      ['palmeira', 'Palmeira', 170, 170, 480, '#5A9460', 'tree', 'palm'],
      ['pinheiro', 'Pinheiro', 150, 150, 500, '#3E7B5B', 'tree', 'pine'],
      ['ipe-amarelo', 'Ipê amarelo', 210, 210, 460, '#E5B94C', 'tree'],
      ['ipe-rosa', 'Ipê rosa', 210, 210, 460, '#D98C9B', 'tree'],
      ['arbusto', 'Arbusto', 80, 80, 95, '#6AA36B', 'bush'],
      ['cerca-viva', 'Cerca viva', 220, 45, 130, '#4F8A56', 'planter', 'hedge'],
      ['horta-caseira', 'Horta elevada', 180, 90, 55, '#76A665', 'planter', 'veggie'],
      ['canteiro-jardineira', 'Canteiro / jardineira', 160, 50, 45, '#79A86A', 'planter'],
      ['fonte-agua', 'Fonte de água', 120, 120, 95, '#8AB4C8', 'fountain', 'fountain'],
      ['banco-praca', 'Banco de praça', 150, 52, 78, '#A9835D', 'garden-table', 'bench'],
    ],
  },

  // ===================== 6. CARROS & GARAGEM (~34) =====================
  {
    category: 'garagem',
    id: 'g-populares',
    label: 'Carros Populares',
    items: [
      ['carro-garagem', 'Carro / vaga', 450, 200, 150, '#7F9BB2', 'car'],
      ['carro-hatch', 'Hatch compacto', 390, 178, 148, '#D95D39', 'car', 'hatch'],
      ['carro-sedan', 'Sedan família', 460, 185, 148, '#5D8AA8', 'car', 'sedan'],
      ['carro-eletrico', 'Carro elétrico', 445, 188, 148, '#EDF1F5', 'car', 'electric'],
      ['carro-taxi', 'Táxi', 440, 182, 150, '#E5B94C', 'car', 'sedan'],
      ['carro-perua', 'Perua / wagon', 475, 186, 150, '#6E8291', 'car', 'wagon'],
      ['carro-compacto', 'Subcompacto', 345, 168, 150, '#639B6D', 'car', 'hatch'],
    ],
  },
  {
    category: 'garagem',
    id: 'g-suvs',
    label: 'SUVs & Picapes',
    items: [
      ['suv-urbano', 'SUV urbano', 460, 195, 170, '#4E6275', 'car', 'suv'],
      ['jipe-4x4', '4×4 de trilha', 435, 192, 188, '#3E7B5B', 'car', 'jeep'],
      ['picape-dupla', 'Picape cabine dupla', 525, 200, 182, '#C8CFD6', 'car', 'pickup'],
      ['caminhonete', 'Caminhonete trabalho', 495, 195, 180, '#B57B63', 'car', 'pickup'],
      ['van-familiar', 'Van familiar', 485, 202, 198, '#D8DEE3', 'car', 'van'],
      ['kombi-classica', 'Kombi clássica', 430, 178, 195, '#69BFE0', 'car', 'kombi'],
    ],
  },
  {
    category: 'garagem',
    id: 'g-esportivos',
    label: 'Esportivos & Clássicos',
    items: [
      ['esportivo-cupe', 'Esportivo cupê', 455, 196, 128, '#C14A42', 'car', 'sport'],
      ['conversivel', 'Conversível', 445, 190, 125, '#E5B94C', 'car', 'convertible'],
      ['supercarro', 'Supercarro', 465, 205, 118, '#D95D39', 'car', 'super'],
      ['carro-corrida', 'Fórmula / kart', 340, 155, 95, '#1D4E6B', 'car', 'formula'],
      ['fusca-classico', 'Fusca clássico', 405, 165, 150, '#7AA9C8', 'car', 'classic'],
      ['jipe-classico', 'Jipe aberto', 375, 168, 172, '#8F8A56', 'car', 'jeep'],
      ['muscle-car', 'Muscle car', 475, 198, 134, '#363E46', 'car', 'sport'],
      ['buggy-praia', 'Buggy de praia', 340, 175, 145, '#D98C4A', 'car', 'convertible'],
    ],
  },
  {
    category: 'garagem',
    id: 'g-motos',
    label: 'Motos, Bikes & Patinetes',
    items: [
      ['moto-esportiva', 'Moto esportiva', 210, 78, 112, '#C14A42', 'moto', 'sport'],
      ['scooter', 'Scooter', 185, 70, 110, '#69BFE0', 'moto', 'scooter'],
      ['moto-trilha', 'Moto de trilha', 215, 82, 122, '#3E7B5B', 'moto', 'sport'],
      ['bicicleta', 'Bicicleta', 175, 58, 102, '#5D8AA8', 'moto', 'bike'],
      ['bike-bmx', 'Bike BMX', 145, 56, 92, '#D95D39', 'moto', 'bike'],
      ['patinete-eletrico', 'Patinete elétrico', 115, 42, 115, '#454C54', 'moto', 'patinete'],
      ['quadriciclo', 'Quadriciclo', 200, 115, 115, '#D98C4A', 'moto', 'quad'],
    ],
  },
  {
    category: 'garagem',
    id: 'g-oficina',
    label: 'Barcos & Oficina',
    items: [
      ['lancha-reboque', 'Lancha no reboque', 510, 210, 145, '#F0F4F8', 'boat', 'boat'],
      ['jet-ski', 'Jet-ski', 310, 120, 105, '#D95D39', 'boat', 'jetski'],
      ['bancada-ferramentas', 'Bancada ferramentas', 160, 62, 92, '#B55B4A', 'sink-counter', 'tools'],
      ['carregador-ev', 'Carregador elétrico', 42, 32, 130, '#3E7B5B', 'appliance', 'charger'],
      ['prateleira-garagem', 'Estante garagem', 150, 50, 195, '#6C757D', 'wardrobe', 'shelf'],
      ['compressor-ar', 'Carrinho / caixa', 75, 50, 88, '#C14A42', 'appliance', 'toolbox'],
    ],
  },

  // ===================== 7. PESSOAS & PETS (~30) =====================
  {
    category: 'pessoas',
    id: 'p-em-pe',
    label: 'Pessoas em Pé',
    items: [
      ['pessoa-azer', 'Adolescente (Azer)', 52, 36, 158, '#1D4E6B', 'person', 'stand'],
      ['pessoa-adulto', 'Adulto', 58, 38, 176, '#5D8AA8', 'person', 'stand'],
      ['pessoa-adulta', 'Adulta', 54, 36, 166, '#D97B5D', 'person', 'stand'],
      ['pessoa-crianca', 'Criança', 44, 32, 122, '#E5B94C', 'person', 'stand'],
      ['pessoa-arquiteto', 'Arquiteto c/ planta', 60, 42, 176, '#3E7B5B', 'person', 'architect'],
      ['pessoa-familia', 'Família reunida', 130, 46, 176, '#5D8AA8', 'person', 'group'],
    ],
  },
  {
    category: 'pessoas',
    id: 'p-casa',
    label: 'Atividades em Casa',
    items: [
      ['pessoa-sofa', 'Sentada no sofá', 58, 62, 118, '#6E8BA3', 'person', 'seated'],
      ['pessoa-gamer', 'Jogando no computador', 62, 62, 122, '#D95D39', 'person', 'gamer'],
      ['pessoa-cozinhando', 'Cozinhando', 56, 42, 170, '#E8E3D8', 'person', 'chef'],
      ['pessoa-dormindo', 'Dormindo / deitada', 175, 56, 36, '#7F9BB2', 'person', 'lying'],
      ['pessoa-estudando', 'Estudando', 58, 56, 118, '#639B6D', 'person', 'seated'],
      ['pessoa-lendo', 'Lendo livro', 56, 56, 118, '#9E8FBF', 'person', 'seated'],
    ],
  },
  {
    category: 'pessoas',
    id: 'p-lazer',
    label: 'Lazer e Esporte',
    items: [
      ['pessoa-nadando', 'Nadando na piscina', 165, 55, 22, '#D98C4A', 'person', 'swim'],
      ['pessoa-sol', 'Tomando sol', 175, 55, 34, '#E5B94C', 'person', 'lying'],
      ['pessoa-bola', 'Jogando bola', 68, 52, 165, '#3E7B5B', 'person', 'sport'],
      ['pessoa-bike', 'Andando de bicicleta', 175, 58, 152, '#5D8AA8', 'moto', 'bike'],
      ['pessoa-churrasco', 'Churrasqueiro', 60, 44, 176, '#C14A42', 'person', 'chef'],
      ['pessoa-violao', 'Tocando violão', 64, 52, 122, '#B8926A', 'person', 'seated'],
    ],
  },
  {
    category: 'pessoas',
    id: 'p-pets',
    label: 'Animais de Estimação',
    items: [
      ['cachorro-grande', 'Cachorro grande', 95, 42, 68, '#B88D63', 'pet', 'dog'],
      ['cachorro-pequeno', 'Cachorro pequeno', 58, 30, 36, '#D8BA92', 'pet', 'dog'],
      ['gato-pet', 'Gato', 48, 26, 28, '#9DA6AD', 'pet', 'cat'],
      ['casinha-cachorro', 'Casinha de cachorro', 95, 80, 88, '#C17A5C', 'pet', 'house'],
      ['caminha-pet', 'Caminha de animal', 75, 60, 22, '#8AA88E', 'pet', 'bed'],
      ['comedouro-pet', 'Comedouro / água', 50, 28, 16, '#7F9BB2', 'pet', 'bowl'],
      ['arranhador-gato', 'Arranhador de gato', 55, 55, 115, '#D8C9B5', 'pet', 'tower'],
      ['gaiola-passaro', 'Viveiro / passarinho', 65, 65, 130, '#DCE4E8', 'pet', 'aquarium'],
      ['peixinho-aquario', 'Aquário pequeno', 65, 35, 42, '#69BFE0', 'pet', 'aquarium'],
      ['tartaruga', 'Tartaruga / jabuti', 40, 32, 20, '#639B6D', 'pet', 'cat'],
      ['pato-lago', 'Patinho / jardim', 36, 28, 32, '#E5B94C', 'pet', 'cat'],
      ['hamster-gaiola', 'Habitat hamster', 55, 36, 36, '#E8C6B8', 'pet', 'aquarium'],
    ],
  },

  // ===================== 8. TAPETES & DECORAÇÃO (~32) =====================
  {
    category: 'decoracao',
    id: 'd-tapetes-ret',
    label: 'Tapetes Retangulares',
    items: [
      ['tapete-sala-g', 'Tapete sala grande', 280, 200, 3, '#DED7CB', 'rug', 'rect'],
      ['tapete-medio', 'Tapete médio', 200, 140, 3, '#D2C5B3', 'rug', 'rect'],
      ['tapete-geometrico', 'Tapete geométrico', 240, 170, 3, '#8FA8BA', 'rug', 'geo'],
      ['tapete-listrado', 'Tapete listrado', 220, 150, 3, '#C98A7A', 'rug', 'striped'],
      ['tapete-felpudo', 'Tapete felpudo', 200, 160, 4, '#EFECE6', 'rug', 'rect'],
      ['tapete-sisal', 'Tapete sisal', 250, 180, 3, '#C9B18E', 'rug', 'striped'],
    ],
  },
  {
    category: 'decoracao',
    id: 'd-tapetes-red',
    label: 'Redondos & Passadeiras',
    items: [
      ['tapete-redondo-g', 'Tapete redondo grande', 190, 190, 3, '#D8C7B2', 'rug', 'round'],
      ['tapete-redondo-p', 'Tapete redondo peq.', 120, 120, 3, '#8AA88E', 'rug', 'round'],
      ['passadeira-corredor', 'Passadeira corredor', 260, 75, 3, '#B98C76', 'rug', 'striped'],
      ['capacho-entrada', 'Capacho entrada', 80, 50, 3, '#A5886D', 'rug', 'rect'],
      ['tapete-banheiro-ret', 'Tapete banheiro', 70, 45, 3, '#B7CDD9', 'bath-rug'],
      ['tapete-porta', 'Tapete meia-lua', 85, 50, 3, '#C9B9A6', 'rug', 'round'],
    ],
  },
  {
    category: 'decoracao',
    id: 'd-tapetes-tema',
    label: 'Gamer & Temáticos',
    items: [
      ['tapete-gamer-azul', 'Tapete gamer azul', 200, 140, 3, '#1D4E6B', 'rug', 'gamer'],
      ['tapete-gamer-terra', 'Tapete gamer terracota', 200, 140, 3, '#D95D39', 'rug', 'gamer'],
      ['tapete-futebol', 'Tapete campo futebol', 220, 140, 3, '#3E7B5B', 'rug', 'soccer'],
      ['tapete-pista', 'Tapete pista carros', 210, 145, 3, '#545C64', 'rug', 'track'],
      ['tapete-estrelado', 'Tapete estrelado', 180, 180, 3, '#5D6E8E', 'rug', 'round'],
      ['tapete-colorido', 'Tapete arco-íris', 200, 140, 3, '#E5B94C', 'rug', 'striped'],
    ],
  },
  {
    category: 'decoracao',
    id: 'd-interna',
    label: 'Decoração Interna',
    items: [
      ['vaso-planta-alto', 'Vaso planta alto', 52, 52, 135, '#639B6D', 'decor', 'plant'],
      ['vaso-pequeno', 'Vaso decorativo', 34, 34, 58, '#C88E72', 'decor', 'plant'],
      ['luminaria-chao', 'Luminária de chão', 45, 45, 165, '#E5C67E', 'decor', 'lamp'],
      ['abajur-mesa', 'Abajur', 32, 32, 48, '#F0DEC0', 'decor', 'lamp'],
      ['relogio-parede', 'Relógio de parede', 45, 12, 45, '#454C54', 'decor', 'clock'],
      ['espelho-corpo', 'Espelho corpo inteiro', 60, 18, 175, '#D2E4EF', 'decor', 'mirror'],
      ['estante-livros', 'Estante de livros', 110, 36, 185, '#B8926A', 'wardrobe', 'shelf'],
      ['lareira', 'Lareira', 140, 52, 110, '#8A7B72', 'decor', 'fireplace'],
      ['quadro-grande', 'Quadro decorativo', 120, 10, 85, '#D97B5D', 'decor', 'art'],
      ['globo-terrestre', 'Pedestal / globo', 38, 38, 92, '#5D8AA8', 'decor', 'clock'],
      ['porta-guarda-chuva', 'Suporte entrada', 32, 32, 62, '#8F6A4A', 'decor', 'basket'],
      ['arvore-natal', 'Árvore decorativa', 110, 110, 185, '#3E7B5B', 'tree', 'pine'],
      ['baú-brinquedos', 'Caixa organizadora', 75, 42, 45, '#E5B94C', 'coffee-table', 'bench'],
      ['mesa-decorativa', 'Aparador decorativo', 115, 34, 80, '#C9A47A', 'tv-rack', 'sideboard'],
    ],
  },

  // ===================== 9. TELHADOS & COBERTURAS (~20) =====================
  {
    category: 'coberturas',
    id: 't-pergolados',
    label: 'Pergolados & Gazebos',
    items: [
      ['pergolado-madeira', 'Pergolado madeira', 360, 260, 270, '#B88D63', 'pergola', 'slats'],
      ['pergolado-coberto', 'Pergolado coberto', 360, 260, 270, '#C9A27C', 'pergola', 'glass'],
      ['pergolado-grande', 'Pergolado lazer', 460, 300, 275, '#A97E56', 'pergola', 'slats'],
      ['gazebo-quadrado', 'Gazebo quadrado', 300, 300, 290, '#D6C4B0', 'pergola', 'gazebo'],
      ['gazebo-redondo', 'Gazebo redondo', 300, 300, 295, '#E2D4C3', 'pergola', 'round'],
    ],
  },
  {
    category: 'coberturas',
    id: 't-garagens',
    label: 'Toldos & Garagens',
    items: [
      ['toldo-retratil', 'Toldo retrátil', 300, 160, 250, '#D95D39', 'pergola', 'awning'],
      ['toldo-azul', 'Toldo listrado azul', 300, 160, 250, '#1D4E6B', 'pergola', 'awning'],
      ['cobertura-1-carro', 'Garagem 1 carro', 500, 280, 260, '#9AA6B2', 'pergola', 'carport'],
      ['cobertura-2-carros', 'Garagem 2 carros', 540, 520, 265, '#8A96A3', 'pergola', 'carport'],
      ['marquise-entrada', 'Marquise entrada', 240, 110, 255, '#CFCBC4', 'pergola', 'awning'],
    ],
  },
  {
    category: 'coberturas',
    id: 't-detalhes',
    label: 'Detalhes de Telhado',
    items: [
      ['placa-solar-1', 'Placa solar simples', 175, 105, 18, '#2C4A6E', 'roof-detail', 'solar'],
      ['placas-solares-4', '4 placas solares', 360, 220, 22, '#244162', 'roof-detail', 'solar-4'],
      ['claraboia-vidro', 'Claraboia de vidro', 140, 140, 25, '#A8D8EA', 'roof-detail', 'skylight'],
      ['claraboia-longa', 'Claraboia corredor', 260, 95, 22, '#A8D8EA', 'roof-detail', 'skylight'],
      ['chamine-tijolo', 'Chaminé de tijolo', 68, 68, 120, '#B56B54', 'roof-detail', 'chimney'],
      ['caixa-dagua', "Caixa d'água 1000L", 145, 145, 110, '#5D8AA8', 'roof-detail', 'tank'],
      ['caixa-dagua-500', "Caixa d'água 500L", 115, 115, 95, '#6B99B8', 'roof-detail', 'tank'],
      ['antena-parabolica', 'Antena parabólica', 90, 90, 95, '#C8CFD6', 'roof-detail', 'dish'],
      ['teto-verde', 'Jardim no teto', 280, 180, 24, '#639B6D', 'roof-detail', 'greenroof'],
      ['alcapao-sotao', 'Alçapão / acesso', 95, 95, 15, '#D8BA92', 'roof-detail', 'skylight'],
    ],
  },
  {
    category: 'coberturas',
    id: 't-escadas',
    label: 'Escadas & Circulação',
    items: [
      ['escada-reta', 'Escada reta', 280, 95, 280, '#B88D63', 'stair', 'straight'],
      ['escada-l', 'Escada em L', 220, 210, 280, '#A97E56', 'stair', 'l-shape'],
      ['escada-caracol', 'Escada caracol', 145, 145, 280, '#4A5560', 'stair', 'spiral'],
      ['elevador-residencial', 'Elevador residencial', 135, 140, 280, '#B7C6CF', 'elevator', 'home'],
      ['guarda-corpo', 'Guarda-corpo / corrimão', 200, 14, 105, '#A8D8EA', 'railing', 'glass'],
    ],
  },
  {
    category: 'decoracao',
    id: 'd-iluminacao',
    label: 'Iluminação & Clima',
    items: [
      ['lustre-pendente', 'Lustre pendente', 70, 70, 95, '#E5C67E', 'ceiling-item', 'chandelier'],
      ['ventilador-teto', 'Ventilador de teto', 115, 115, 42, '#EAE2D6', 'ceiling-item', 'fan'],
      ['ar-condicionado-split', 'Ar-condicionado split', 92, 24, 30, '#F3F1EC', 'ceiling-item', 'ac-split'],
    ],
  },
];

export const FURNITURE_CATALOG: FurnitureCatalogItem[] = RAW_GROUPS.flatMap((group) =>
  group.items.map(([id, name, widthCm, depthCm, heightCm, defaultColor, shape, variant]) => ({
    id,
    name,
    category: group.category,
    subgroupId: group.id,
    subgroupLabel: group.label,
    widthCm,
    depthCm,
    heightCm,
    defaultColor,
    shape,
    variant,
  })),
);

export const FURNITURE_SUBGROUPS: FurnitureSubgroup[] = RAW_GROUPS.map((group) => {
  const first = group.items[0];
  return {
    id: group.id,
    category: group.category,
    label: group.label,
    count: group.items.length,
    sampleItem: {
      id: first[0],
      name: first[1],
      category: group.category,
      subgroupId: group.id,
      subgroupLabel: group.label,
      widthCm: first[2],
      depthCm: first[3],
      heightCm: first[4],
      defaultColor: first[5],
      shape: first[6],
      variant: first[7],
    },
  };
});

export function getSubgroupsByCategory(category: FurnitureCategory): FurnitureSubgroup[] {
  return FURNITURE_SUBGROUPS.filter((sg) => sg.category === category);
}

export function getItemsBySubgroup(subgroupId: string): FurnitureCatalogItem[] {
  return FURNITURE_CATALOG.filter((item) => item.subgroupId === subgroupId);
}

export function searchCatalogItems(query: string): FurnitureCatalogItem[] {
  const q = normalizeSearchText(query.trim());
  if (!q) return [];
  return FURNITURE_CATALOG.filter(
    (item) =>
      normalizeSearchText(item.name).includes(q) ||
      normalizeSearchText(item.subgroupLabel).includes(q) ||
      normalizeSearchText(FURNITURE_CATEGORY_FULL_LABELS[item.category]).includes(q),
  );
}

export function findCatalogItem(catalogId: string): FurnitureCatalogItem | undefined {
  return FURNITURE_CATALOG.find((item) => item.id === catalogId);
}
