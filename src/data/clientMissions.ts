import type { FloorplanProject, RoomKind } from '../types/floorplan';
import { analyzeFloorplan } from '../services/architectRules';

export interface MissionCriterion {
  id: string;
  label: string;
  type:
    | 'min-rooms'
    | 'min-area'
    | 'max-area'
    | 'has-room-kind'
    | 'has-furniture'
    | 'min-windows'
    | 'no-window-errors'
    | 'no-door-collisions';
  value?: number;
  roomKind?: RoomKind;
  catalogIds?: string[];
}

export interface ClientMission {
  id: string;
  cliente: string;
  titulo: string;
  pedido: string;
  dicaOpcional: string;
  larguraSugeridaM: number;
  comprimentoSugeridoM: number;
  criteria: MissionCriterion[];
}

export interface EvaluatedCriterion {
  id: string;
  label: string;
  done: boolean;
}

export interface MissionEvaluation {
  missionId: string;
  completedCount: number;
  totalCount: number;
  allDone: boolean;
  items: EvaluatedCriterion[];
}

export const CLIENT_MISSIONS: ClientMission[] = [
  {
    id: 'missao-quarto-gamer',
    cliente: 'Rafa, 13 anos',
    titulo: 'Quarto gamer funcional de até 14 m²',
    pedido:
      'Quero um quarto compacto com até 14 m² que caiba cama, escrivaninha gamer e cadeira giratória, com janela para entrar luz e porta livre.',
    dicaOpcional: 'Tente começar com 4,00 × 3,00 m (12 m²) e coloque a mesa perto da janela.',
    larguraSugeridaM: 4,
    comprimentoSugeridoM: 3,
    criteria: [
      { id: 'c1', label: 'Fechar pelo menos 1 cômodo', type: 'min-rooms', value: 1 },
      { id: 'c2', label: 'Área total até 14 m²', type: 'max-area', value: 14 },
      { id: 'c3', label: 'Colocar cama de solteiro ou casal', type: 'has-furniture', catalogIds: ['cama-solteiro', 'cama-casal'] },
      { id: 'c4', label: 'Colocar escrivaninha gamer', type: 'has-furniture', catalogIds: ['escrivaninha-gamer'] },
      { id: 'c5', label: 'Colocar janela e deixar porta livre', type: 'no-window-errors' },
      { id: 'c6', label: 'Nenhuma porta batendo em móvel', type: 'no-door-collisions' },
    ],
  },
  {
    id: 'missao-casa-praia',
    cliente: 'Tio Marcos e família',
    titulo: 'Casa de praia com piscina e churrasqueira',
    pedido:
      'Sonho com uma casa relaxante perto da praia com piscina, churrasqueira e espaço bom para receber os amigos no fim de semana.',
    dicaOpcional: 'Deixe um espaço aberto ou com piso de deque ao redor da piscina.',
    larguraSugeridaM: 9,
    comprimentoSugeridoM: 7,
    criteria: [
      { id: 'c1', label: 'Fechar pelo menos 2 cômodos', type: 'min-rooms', value: 2 },
      { id: 'c2', label: 'Área total de pelo menos 30 m²', type: 'min-area', value: 30 },
      { id: 'c3', label: 'Colocar uma piscina', type: 'has-furniture', catalogIds: ['piscina-retangular', 'piscina-pequena'] },
      { id: 'c4', label: 'Colocar churrasqueira', type: 'has-furniture', catalogIds: ['churrasqueira'] },
      { id: 'c5', label: 'Janelas nos cômodos internos', type: 'no-window-errors' },
    ],
  },
  {
    id: 'missao-kitnet',
    cliente: 'Camila, estudante',
    titulo: 'Kitnet inteligente completa',
    pedido:
      'Preciso de um espaço pequenininho e prático com cama, geladeira, fogão e vaso sanitário, tudo bem organizado e ventilado.',
    dicaOpcional: 'Separe o banheiro com uma parede interna para deixar o ambiente confortável.',
    larguraSugeridaM: 6,
    comprimentoSugeridoM: 4.5,
    criteria: [
      { id: 'c1', label: 'Ter pelo menos 2 cômodos', type: 'min-rooms', value: 2 },
      { id: 'c2', label: 'Área total até 35 m²', type: 'max-area', value: 35 },
      { id: 'c3', label: 'Colocar cama', type: 'has-furniture', catalogIds: ['cama-solteiro', 'cama-casal'] },
      { id: 'c4', label: 'Colocar geladeira e fogão', type: 'has-furniture', catalogIds: ['geladeira', 'fogao-4-bocas'] },
      { id: 'c5', label: 'Colocar vaso sanitário', type: 'has-furniture', catalogIds: ['vaso-sanitario'] },
    ],
  },
  {
    id: 'missao-cabana-floresta',
    cliente: 'Bia, 11 anos',
    titulo: 'Cabana ventilada na floresta',
    pedido:
      'Quero uma cabana aconchegante cercada de árvores, com bastante luz natural e um lugar para ler ou descansar.',
    dicaOpcional: 'Coloque pelo menos duas janelas grandes para a brisa passar pela cabana.',
    larguraSugeridaM: 6,
    comprimentoSugeridoM: 5,
    criteria: [
      { id: 'c1', label: 'Fechar pelo menos 1 cômodo', type: 'min-rooms', value: 1 },
      { id: 'c2', label: 'Colocar pelo menos 2 janelas', type: 'min-windows', value: 2 },
      { id: 'c3', label: 'Colocar árvore no terreno', type: 'has-furniture', catalogIds: ['arvore-grande', 'arvore-pequena'] },
      { id: 'c4', label: 'Colocar cama ou sofá', type: 'has-furniture', catalogIds: ['cama-solteiro', 'cama-casal', 'sofa-2', 'sofa-3'] },
      { id: 'c5', label: 'Nenhuma porta batendo em móvel', type: 'no-door-collisions' },
    ],
  },
  {
    id: 'missao-casa-familia',
    cliente: 'Casal Silva',
    titulo: 'Casa de família com 2 quartos e garagem',
    pedido:
      'Queremos uma casa confortável para a família inteira, com dois quartos separados, vaga para carro e boa iluminação.',
    dicaOpcional: 'Use "Pintar" para marcar o tipo de cada cômodo (Quarto, Garagem, Sala).',
    larguraSugeridaM: 10,
    comprimentoSugeridoM: 7.5,
    criteria: [
      { id: 'c1', label: 'Ter pelo menos 4 cômodos', type: 'min-rooms', value: 4 },
      { id: 'c2', label: 'Marcar um cômodo como Garagem', type: 'has-room-kind', roomKind: 'garagem' },
      { id: 'c3', label: 'Colocar o carro na vaga', type: 'has-furniture', catalogIds: ['carro-garagem'] },
      { id: 'c4', label: 'Janelas nos cômodos internos', type: 'no-window-errors' },
      { id: 'c5', label: 'Nenhuma porta batendo em móvel', type: 'no-door-collisions' },
    ],
  },
  {
    id: 'missao-escritorio-varanda',
    cliente: 'Pedro, ilustrador',
    titulo: 'Escritório dos sonhos com varanda',
    pedido:
      'Trabalho desenhando o dia todo! Quero um escritório iluminado com escrivaninha e uma varanda para tomar sol nas pausas.',
    dicaOpcional: 'Pinte o espaço aberto como "Varanda" com piso de deque de madeira.',
    larguraSugeridaM: 6,
    comprimentoSugeridoM: 4,
    criteria: [
      { id: 'c1', label: 'Fechar pelo menos 2 cômodos', type: 'min-rooms', value: 2 },
      { id: 'c2', label: 'Marcar uma área como Varanda', type: 'has-room-kind', roomKind: 'varanda' },
      { id: 'c3', label: 'Colocar escrivaninha e cadeira', type: 'has-furniture', catalogIds: ['escrivaninha-gamer', 'cadeira-giratoria'] },
      { id: 'c4', label: 'Janelas nos cômodos internos', type: 'no-window-errors' },
    ],
  },
  {
    id: 'missao-cozinha-gourmet',
    cliente: 'Dona Lúcia, chef',
    titulo: 'Cozinha ampla com ilha e mesa de jantar',
    pedido:
      'Adoro cozinhar para todo mundo! Preciso de uma cozinha com ilha central, fogão, pia e uma mesa de jantar bem espaçosa.',
    dicaOpcional: 'Deixe espaço livre ao redor da ilha para circular com panelas.',
    larguraSugeridaM: 7,
    comprimentoSugeridoM: 5,
    criteria: [
      { id: 'c1', label: 'Fechar pelo menos 1 cômodo', type: 'min-rooms', value: 1 },
      { id: 'c2', label: 'Colocar ilha de cozinha', type: 'has-furniture', catalogIds: ['ilha-cozinha'] },
      { id: 'c3', label: 'Colocar fogão 4 bocas', type: 'has-furniture', catalogIds: ['fogao-4-bocas'] },
      { id: 'c4', label: 'Colocar mesa de jantar (4 ou 6 lugares)', type: 'has-furniture', catalogIds: ['mesa-jantar-4', 'mesa-jantar-6'] },
      { id: 'c5', label: 'Janelas nos cômodos internos', type: 'no-window-errors' },
    ],
  },
  {
    id: 'missao-quintal-lazer',
    cliente: 'Turma do domingo',
    titulo: 'Quintal de lazer completo',
    pedido:
      'Vamos transformar o terreno em um quintal incrível com piscina, espreguiçadeira, mesa de jardim e muito verde!',
    dicaOpcional: 'Misture piso de grama com deque de madeira para ficar super aconchegante.',
    larguraSugeridaM: 8,
    comprimentoSugeridoM: 6,
    criteria: [
      { id: 'c1', label: 'Área total de pelo menos 25 m²', type: 'min-area', value: 25 },
      { id: 'c2', label: 'Colocar piscina', type: 'has-furniture', catalogIds: ['piscina-retangular', 'piscina-pequena'] },
      { id: 'c3', label: 'Colocar espreguiçadeira', type: 'has-furniture', catalogIds: ['espreguicadeira'] },
      { id: 'c4', label: 'Colocar mesa de jardim', type: 'has-furniture', catalogIds: ['mesa-jardim'] },
      { id: 'c5', label: 'Colocar árvore ou arbusto', type: 'has-furniture', catalogIds: ['arvore-grande', 'arvore-pequena', 'arbusto'] },
    ],
  },
];

export function evaluateMission(
  mission: ClientMission,
  project: FloorplanProject,
): MissionEvaluation {
  const totalArea = project.rooms.reduce((sum, r) => sum + r.areaM2, 0);
  const windowCount = project.openings.filter((o) => o.type === 'janela').length;
  const review = analyzeFloorplan(project);
  const hasWindowError = review.items.some(
    (i) => i.level === 'aviso' && i.category === 'iluminacao',
  );
  const hasDoorCollision = review.items.some(
    (i) => i.level === 'aviso' && i.category === 'portas',
  );
  const furnitureIds = new Set(project.furniture.map((f) => f.catalogId));

  const items: EvaluatedCriterion[] = mission.criteria.map((c) => {
    let done = false;
    switch (c.type) {
      case 'min-rooms':
        done = project.rooms.length >= (c.value ?? 1);
        break;
      case 'min-area':
        done = totalArea >= (c.value ?? 0);
        break;
      case 'max-area':
        done = project.rooms.length > 0 && totalArea <= (c.value ?? Infinity);
        break;
      case 'has-room-kind':
        done = c.roomKind
          ? project.rooms.some((r) => r.kind === c.roomKind)
          : false;
        break;
      case 'has-furniture':
        done = c.catalogIds
          ? c.catalogIds.some((id) => furnitureIds.has(id))
          : false;
        break;
      case 'min-windows':
        done = windowCount >= (c.value ?? 1);
        break;
      case 'no-window-errors':
        done = project.rooms.length > 0 && !hasWindowError;
        break;
      case 'no-door-collisions':
        done = !hasDoorCollision;
        break;
    }
    return { id: c.id, label: c.label, done };
  });

  const completedCount = items.filter((i) => i.done).length;
  return {
    missionId: mission.id,
    completedCount,
    totalCount: items.length,
    allDone: completedCount === items.length,
    items,
  };
}

export function findMissionById(id: string): ClientMission | undefined {
  return CLIENT_MISSIONS.find((m) => m.id === id);
}
