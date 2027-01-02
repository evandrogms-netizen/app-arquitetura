import { describe, expect, it } from 'vitest';
import {
  findCatalogItem,
  FURNITURE_CATALOG,
  FURNITURE_CATEGORIES,
  FURNITURE_COLOR_SWATCHES,
  getSubgroupsByCategory,
  searchCatalogItems,
} from './furnitureCatalog';

const LEGACY_IDS = [
  'cama-solteiro',
  'cama-casal',
  'guarda-roupa',
  'escrivaninha-gamer',
  'cadeira-giratoria',
  'criado-mudo',
  'sofa-2',
  'sofa-3',
  'sofa-l',
  'poltrona',
  'rack-tv',
  'mesa-centro',
  'mesa-jantar-4',
  'mesa-jantar-6',
  'geladeira',
  'fogao-4-bocas',
  'pia-bancada',
  'ilha-cozinha',
  'mesa-pequena',
  'maquina-lavar',
  'vaso-sanitario',
  'pia-gabinete',
  'box-chuveiro',
  'banheira',
  'tapete-banquinho',
  'piscina-retangular',
  'piscina-pequena',
  'espreguicadeira',
  'churrasqueira',
  'mesa-jardim',
  'arvore-grande',
  'arvore-pequena',
  'arbusto',
  'canteiro-jardineira',
  'carro-garagem',
];

describe('furnitureCatalog — Expansão V1.2', () => {
  it('tem 9 categorias, subgrupos em todas e pelo menos 260 itens únicos', () => {
    expect(FURNITURE_CATEGORIES).toHaveLength(9);
    expect(FURNITURE_CATALOG.length).toBeGreaterThanOrEqual(260);
    expect(FURNITURE_COLOR_SWATCHES).toHaveLength(24);

    const ids = new Set(FURNITURE_CATALOG.map((i) => i.id));
    expect(ids.size).toBe(FURNITURE_CATALOG.length);

    for (const cat of FURNITURE_CATEGORIES) {
      expect(getSubgroupsByCategory(cat).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('preserva todos os 35 IDs antigos para compatibilidade com modelos e missões', () => {
    for (const id of LEGACY_IDS) {
      expect(findCatalogItem(id), `ID ausente: ${id}`).toBeDefined();
    }
  });

  it('busca itens sem precisar de acentos', () => {
    expect(searchCatalogItems('arvore').length).toBeGreaterThanOrEqual(2);
    expect(searchCatalogItems('churras').length).toBeGreaterThanOrEqual(3);
    expect(searchCatalogItems('pergolado').length).toBeGreaterThanOrEqual(2);
  });

  it('inclui novas escadas, elevador, guarda-corpo, iluminação e itens divertidos', () => {
    const newIds = [
      'escada-reta',
      'escada-l',
      'escada-caracol',
      'elevador-residencial',
      'guarda-corpo',
      'lustre-pendente',
      'ventilador-teto',
      'ar-condicionado-split',
      'beliche-escrivaninha',
      'cama-escorregador',
      'fliperama',
      'simulador-corrida',
      'escorregador-piscina',
      'casa-arvore',
      'quadra-basquete',
      'quadra-futebol',
    ];
    for (const id of newIds) {
      expect(findCatalogItem(id), `Novo item ausente: ${id}`).toBeDefined();
    }
  });

  it('posiciona Pessoas e Animais logo nas primeiras abas e com rótulos em português', () => {
    expect(FURNITURE_CATEGORIES.indexOf('pessoas')).toBeLessThanOrEqual(3);
    expect(findCatalogItem('pessoa-gamer')?.name).toBe('Jogando no computador');
    expect(findCatalogItem('pessoa-bike')?.name).toBe('Andando de bicicleta');
  });
});
