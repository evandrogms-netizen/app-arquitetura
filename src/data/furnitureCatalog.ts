export type FurnitureCategory =
  | 'quarto'
  | 'sala'
  | 'cozinha'
  | 'banheiro'
  | 'externa';

export type FurnitureShapeKind =
  | 'bed-single'
  | 'bed-double'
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
  | 'fridge'
  | 'stove'
  | 'sink-counter'
  | 'kitchen-island'
  | 'small-table'
  | 'washer'
  | 'toilet'
  | 'bath-sink'
  | 'shower'
  | 'bathtub'
  | 'bath-rug'
  | 'pool'
  | 'lounger'
  | 'bbq'
  | 'garden-table'
  | 'tree'
  | 'bush'
  | 'planter'
  | 'car';

export interface FurnitureCatalogItem {
  id: string;
  name: string;
  category: FurnitureCategory;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  defaultColor: string;
  shape: FurnitureShapeKind;
}

export const FURNITURE_CATEGORY_LABELS: Record<FurnitureCategory, string> = {
  quarto: 'Quarto',
  sala: 'Sala',
  cozinha: 'Cozinha',
  banheiro: 'Banheiro',
  externa: 'Externa',
};

export const FURNITURE_CATEGORIES: FurnitureCategory[] = [
  'quarto',
  'sala',
  'cozinha',
  'banheiro',
  'externa',
];

export const FURNITURE_COLOR_SWATCHES = [
  { id: 'carvalho', label: 'Carvalho claro', hex: '#D8BA92' },
  { id: 'nogueira', label: 'Nogueira', hex: '#8F6A4A' },
  { id: 'linho', label: 'Linho areia', hex: '#DED7CB' },
  { id: 'azul-petroleo', label: 'Azul sereno', hex: '#5D8AA8' },
  { id: 'verde-folha', label: 'Verde folha', hex: '#639B6D' },
  { id: 'terracota', label: 'Terracota', hex: '#D97B5D' },
] as const;

export const FURNITURE_CATALOG: FurnitureCatalogItem[] = [
  // Quarto (6)
  {
    id: 'cama-solteiro',
    name: 'Cama de solteiro',
    category: 'quarto',
    widthCm: 190,
    depthCm: 90,
    heightCm: 55,
    defaultColor: '#DCE5EC',
    shape: 'bed-single',
  },
  {
    id: 'cama-casal',
    name: 'Cama de casal',
    category: 'quarto',
    widthCm: 200,
    depthCm: 160,
    heightCm: 58,
    defaultColor: '#DCE5EC',
    shape: 'bed-double',
  },
  {
    id: 'guarda-roupa',
    name: 'Guarda-roupa',
    category: 'quarto',
    widthCm: 180,
    depthCm: 60,
    heightCm: 210,
    defaultColor: '#D8BA92',
    shape: 'wardrobe',
  },
  {
    id: 'escrivaninha-gamer',
    name: 'Escrivaninha gamer',
    category: 'quarto',
    widthCm: 140,
    depthCm: 65,
    heightCm: 75,
    defaultColor: '#C5CED6',
    shape: 'desk',
  },
  {
    id: 'cadeira-giratoria',
    name: 'Cadeira giratória',
    category: 'quarto',
    widthCm: 60,
    depthCm: 60,
    heightCm: 95,
    defaultColor: '#6D7A85',
    shape: 'chair',
  },
  {
    id: 'criado-mudo',
    name: 'Criado-mudo',
    category: 'quarto',
    widthCm: 50,
    depthCm: 45,
    heightCm: 55,
    defaultColor: '#D8BA92',
    shape: 'nightstand',
  },

  // Sala (8 — todos os itens pedidos no catálogo)
  {
    id: 'sofa-2',
    name: 'Sofá 2 lugares',
    category: 'sala',
    widthCm: 160,
    depthCm: 85,
    heightCm: 82,
    defaultColor: '#DED7CB',
    shape: 'sofa-2',
  },
  {
    id: 'sofa-3',
    name: 'Sofá 3 lugares',
    category: 'sala',
    widthCm: 210,
    depthCm: 90,
    heightCm: 82,
    defaultColor: '#C9D3DC',
    shape: 'sofa-3',
  },
  {
    id: 'sofa-l',
    name: 'Sofá em L',
    category: 'sala',
    widthCm: 240,
    depthCm: 170,
    heightCm: 82,
    defaultColor: '#D8CFC2',
    shape: 'sofa-l',
  },
  {
    id: 'poltrona',
    name: 'Poltrona',
    category: 'sala',
    widthCm: 85,
    depthCm: 85,
    heightCm: 80,
    defaultColor: '#D99B84',
    shape: 'armchair',
  },
  {
    id: 'rack-tv',
    name: 'Rack com TV',
    category: 'sala',
    widthCm: 180,
    depthCm: 45,
    heightCm: 55,
    defaultColor: '#BFA07E',
    shape: 'tv-rack',
  },
  {
    id: 'mesa-centro',
    name: 'Mesa de centro',
    category: 'sala',
    widthCm: 100,
    depthCm: 60,
    heightCm: 40,
    defaultColor: '#D8BA92',
    shape: 'coffee-table',
  },
  {
    id: 'mesa-jantar-4',
    name: 'Mesa jantar 4 lugares',
    category: 'sala',
    widthCm: 120,
    depthCm: 90,
    heightCm: 76,
    defaultColor: '#D8BA92',
    shape: 'dining-4',
  },
  {
    id: 'mesa-jantar-6',
    name: 'Mesa jantar 6 lugares',
    category: 'sala',
    widthCm: 180,
    depthCm: 95,
    heightCm: 76,
    defaultColor: '#C9A47A',
    shape: 'dining-6',
  },

  // Cozinha (6)
  {
    id: 'geladeira',
    name: 'Geladeira',
    category: 'cozinha',
    widthCm: 70,
    depthCm: 70,
    heightCm: 180,
    defaultColor: '#E5EAEF',
    shape: 'fridge',
  },
  {
    id: 'fogao-4-bocas',
    name: 'Fogão 4 bocas',
    category: 'cozinha',
    widthCm: 60,
    depthCm: 60,
    heightCm: 85,
    defaultColor: '#E3E6E8',
    shape: 'stove',
  },
  {
    id: 'pia-bancada',
    name: 'Pia e bancada',
    category: 'cozinha',
    widthCm: 150,
    depthCm: 60,
    heightCm: 88,
    defaultColor: '#DFDDD8',
    shape: 'sink-counter',
  },
  {
    id: 'ilha-cozinha',
    name: 'Ilha de cozinha',
    category: 'cozinha',
    widthCm: 160,
    depthCm: 80,
    heightCm: 90,
    defaultColor: '#D8D3CA',
    shape: 'kitchen-island',
  },
  {
    id: 'mesa-pequena',
    name: 'Mesa pequena',
    category: 'cozinha',
    widthCm: 90,
    depthCm: 90,
    heightCm: 76,
    defaultColor: '#D8BA92',
    shape: 'small-table',
  },
  {
    id: 'maquina-lavar',
    name: 'Máquina de lavar',
    category: 'cozinha',
    widthCm: 60,
    depthCm: 60,
    heightCm: 85,
    defaultColor: '#E8ECEF',
    shape: 'washer',
  },

  // Banheiro (5)
  {
    id: 'vaso-sanitario',
    name: 'Vaso sanitário',
    category: 'banheiro',
    widthCm: 40,
    depthCm: 65,
    heightCm: 72,
    defaultColor: '#F4F6F8',
    shape: 'toilet',
  },
  {
    id: 'pia-gabinete',
    name: 'Pia com gabinete',
    category: 'banheiro',
    widthCm: 70,
    depthCm: 45,
    heightCm: 82,
    defaultColor: '#ECEFF1',
    shape: 'bath-sink',
  },
  {
    id: 'box-chuveiro',
    name: 'Box chuveiro',
    category: 'banheiro',
    widthCm: 90,
    depthCm: 90,
    heightCm: 200,
    defaultColor: '#D7EDF5',
    shape: 'shower',
  },
  {
    id: 'banheira',
    name: 'Banheira',
    category: 'banheiro',
    widthCm: 160,
    depthCm: 75,
    heightCm: 58,
    defaultColor: '#F0F6FA',
    shape: 'bathtub',
  },
  {
    id: 'tapete-banquinho',
    name: 'Tapete / banquinho',
    category: 'banheiro',
    widthCm: 60,
    depthCm: 40,
    heightCm: 42,
    defaultColor: '#D5C7B6',
    shape: 'bath-rug',
  },

  // Área Externa & Lazer (10)
  {
    id: 'piscina-retangular',
    name: 'Piscina retangular',
    category: 'externa',
    widthCm: 400,
    depthCm: 250,
    heightCm: 5,
    defaultColor: '#69BFE0',
    shape: 'pool',
  },
  {
    id: 'piscina-pequena',
    name: 'Piscina pequena',
    category: 'externa',
    widthCm: 260,
    depthCm: 180,
    heightCm: 5,
    defaultColor: '#76C9E8',
    shape: 'pool',
  },
  {
    id: 'espreguicadeira',
    name: 'Espreguiçadeira',
    category: 'externa',
    widthCm: 190,
    depthCm: 65,
    heightCm: 42,
    defaultColor: '#E8DEC8',
    shape: 'lounger',
  },
  {
    id: 'churrasqueira',
    name: 'Churrasqueira',
    category: 'externa',
    widthCm: 120,
    depthCm: 70,
    heightCm: 195,
    defaultColor: '#B57B63',
    shape: 'bbq',
  },
  {
    id: 'mesa-jardim',
    name: 'Mesa de jardim',
    category: 'externa',
    widthCm: 140,
    depthCm: 90,
    heightCm: 75,
    defaultColor: '#C9A27C',
    shape: 'garden-table',
  },
  {
    id: 'arvore-grande',
    name: 'Árvore copa grande',
    category: 'externa',
    widthCm: 200,
    depthCm: 200,
    heightCm: 450,
    defaultColor: '#639B6D',
    shape: 'tree',
  },
  {
    id: 'arvore-pequena',
    name: 'Árvore pequena',
    category: 'externa',
    widthCm: 120,
    depthCm: 120,
    heightCm: 280,
    defaultColor: '#77B07F',
    shape: 'tree',
  },
  {
    id: 'arbusto',
    name: 'Arbusto',
    category: 'externa',
    widthCm: 80,
    depthCm: 80,
    heightCm: 95,
    defaultColor: '#6AA36B',
    shape: 'bush',
  },
  {
    id: 'canteiro-jardineira',
    name: 'Canteiro / jardineira',
    category: 'externa',
    widthCm: 160,
    depthCm: 50,
    heightCm: 45,
    defaultColor: '#79A86A',
    shape: 'planter',
  },
  {
    id: 'carro-garagem',
    name: 'Carro / vaga',
    category: 'externa',
    widthCm: 450,
    depthCm: 200,
    heightCm: 150,
    defaultColor: '#7F9BB2',
    shape: 'car',
  },
];

export function findCatalogItem(catalogId: string): FurnitureCatalogItem | undefined {
  return FURNITURE_CATALOG.find((item) => item.id === catalogId);
}
