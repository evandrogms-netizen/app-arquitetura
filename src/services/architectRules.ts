import {
  isDoorOrGateOpening,
  isWindowOpening,
  type FloorplanProject,
  type FurnitureItem,
  type Opening,
  type Point,
  type Room,
  type RoomKind,
  type Wall,
} from '../types/floorplan';
import {
  pointInPolygon,
  projectPointOntoWall,
  wallLength,
} from '../features/canvas/geometry';

export type ReviewItemLevel = 'elogio' | 'aviso';

export interface ReviewItem {
  id: string;
  level: ReviewItemLevel;
  category: 'iluminacao' | 'portas' | 'medidas' | 'geral';
  title: string;
  message: string;
}

export interface ArchitectReviewResult {
  score: number;
  badge: string;
  summary: string;
  builtAreaM2: number;
  outdoorAreaM2: number;
  totalAreaM2: number;
  items: ReviewItem[];
  alertsCount: number;
  praisesCount: number;
}

const ROOMS_NEEDING_WINDOW: RoomKind[] = ['quarto', 'sala', 'cozinha', 'escritorio'];
const OUTDOOR_KINDS: RoomKind[] = ['jardim', 'piscina', 'varanda', 'garagem'];

interface RectBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function boxesOverlap(a: RectBox, b: RectBox, marginCm = 2): boolean {
  return (
    a.minX < b.maxX - marginCm &&
    a.maxX > b.minX + marginCm &&
    a.minY < b.maxY - marginCm &&
    a.maxY > b.minY + marginCm
  );
}

function getFurnitureBox(item: FurnitureItem): RectBox {
  const rot = ((item.rotationDeg % 360) + 360) % 360;
  const isRotated90 = rot === 90 || rot === 270;
  const halfW = (isRotated90 ? item.depthCm : item.widthCm) / 2;
  const halfD = (isRotated90 ? item.widthCm : item.depthCm) / 2;
  return {
    minX: item.x - halfW,
    maxX: item.x + halfW,
    minY: item.y - halfD,
    maxY: item.y + halfD,
  };
}

function getDoorSwingBox(wall: Wall, opening: Opening): RectBox | null {
  const len = wallLength(wall);
  if (len < 1) return null;
  const ux = (wall.end.x - wall.start.x) / len;
  const uy = (wall.end.y - wall.start.y) / len;
  // Normal perpendicular ao eixo da parede (mesma orientação usada em FloorplanCanvas)
  const nx = -uy;
  const ny = ux;

  const cx = wall.start.x + ux * opening.offsetCm;
  const cy = wall.start.y + uy * opening.offsetCm;
  const halfW = opening.widthCm / 2;

  const hingeAlong = -halfW * opening.hingeSide;
  const swingDir = opening.swingSide;

  const p0: Point = {
    x: cx + ux * hingeAlong,
    y: cy + uy * hingeAlong,
  };
  const p1: Point = {
    x: cx + ux * (halfW * opening.hingeSide),
    y: cy + uy * (halfW * opening.hingeSide),
  };
  const p2: Point = {
    x: p0.x + nx * opening.widthCm * swingDir,
    y: p0.y + ny * opening.widthCm * swingDir,
  };
  const p3: Point = {
    x: p1.x + nx * opening.widthCm * swingDir,
    y: p1.y + ny * opening.widthCm * swingDir,
  };

  return {
    minX: Math.min(p0.x, p1.x, p2.x, p3.x),
    maxX: Math.max(p0.x, p1.x, p2.x, p3.x),
    minY: Math.min(p0.y, p1.y, p2.y, p3.y),
    maxY: Math.max(p0.y, p1.y, p2.y, p3.y),
  };
}

function roomHasWindow(
  room: Room,
  walls: Wall[],
  openings: Opening[],
): boolean {
  const windows = openings.filter((o) => isWindowOpening(o.type));
  if (windows.length === 0) return false;

  for (const win of windows) {
    const wall = walls.find((w) => w.id === win.wallId);
    if (!wall) continue;
    const len = wallLength(wall);
    if (len < 1) continue;
    const ux = (wall.end.x - wall.start.x) / len;
    const uy = (wall.end.y - wall.start.y) / len;
    const winCenter: Point = {
      x: wall.start.x + ux * win.offsetCm,
      y: wall.start.y + uy * win.offsetCm,
    };

    // Verifica se o centro da janela encosta em alguma aresta do polígono do cômodo
    for (let i = 0; i < room.polygon.length; i++) {
      const a = room.polygon[i];
      const b = room.polygon[(i + 1) % room.polygon.length];
      const proj = projectPointOntoWall(winCenter, { start: a, end: b });
      if (proj.distance <= 12) {
        return true;
      }
    }

    // Fallback: testa um ponto levemente para dentro de ambos os lados da janela
    const nx = -uy;
    const ny = ux;
    if (
      pointInPolygon({ x: winCenter.x + nx * 18, y: winCenter.y + ny * 18 }, room.polygon) ||
      pointInPolygon({ x: winCenter.x - nx * 18, y: winCenter.y - ny * 18 }, room.polygon)
    ) {
      return true;
    }
  }

  return false;
}

function getRoomDimensionsCm(room: Room): { widthCm: number; heightCm: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of room.polygon) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return {
    widthCm: Math.max(0, maxX - minX),
    heightCm: Math.max(0, maxY - minY),
  };
}

export function analyzeFloorplan(project: FloorplanProject): ArchitectReviewResult {
  const { walls, openings, rooms, furniture } = project;
  const items: ReviewItem[] = [];

  let builtAreaM2 = 0;
  let outdoorAreaM2 = 0;

  for (const room of rooms) {
    if (OUTDOOR_KINDS.includes(room.kind)) {
      outdoorAreaM2 += room.areaM2;
    } else {
      builtAreaM2 += room.areaM2;
    }
  }

  builtAreaM2 = Number(builtAreaM2.toFixed(2));
  outdoorAreaM2 = Number(outdoorAreaM2.toFixed(2));
  const totalAreaM2 = Number((builtAreaM2 + outdoorAreaM2).toFixed(2));

  // Caso prancheta ainda vazia
  if (walls.length === 0) {
    return {
      score: 100,
      badge: 'Prancheta pronta',
      summary: 'Trace suas primeiras paredes na aba Criar para receber dicas amigáveis sobre luz, portas e espaço.',
      builtAreaM2: 0,
      outdoorAreaM2: 0,
      totalAreaM2: 0,
      items: [
        {
          id: 'inicio-livre',
          level: 'elogio',
          category: 'geral',
          title: 'Tudo pronto para começar',
          message: 'Feche um espaço com 4 paredes e volte aqui quando quiser uma revisão rápida.',
        },
      ],
      alertsCount: 0,
      praisesCount: 1,
    };
  }

  // 1. Iluminação e ventilação natural
  let roomsWithGoodWindow = 0;
  for (const room of rooms) {
    if (!ROOMS_NEEDING_WINDOW.includes(room.kind)) continue;
    if (!roomHasWindow(room, walls, openings)) {
      items.push({
        id: `win-${room.id}`,
        level: 'aviso',
        category: 'iluminacao',
        title: `${room.name} sem janela`,
        message:
          'Ambientes internos ficam mais claros e fresquinhos com pelo menos uma janela. Use "Portas" e troque o tipo para Janela.',
      });
    } else {
      roomsWithGoodWindow++;
    }
  }

  if (roomsWithGoodWindow > 0) {
    items.push({
      id: 'elogio-janelas',
      level: 'elogio',
      category: 'iluminacao',
      title: 'Boa entrada de luz natural',
      message: `${roomsWithGoodWindow} ${roomsWithGoodWindow === 1 ? 'cômodo já tem' : 'cômodos já têm'} janela para iluminar e ventilar o espaço.`,
    });
  }

  // 2. Portas existentes e abertura sem colisão com móveis
  const allDoors = openings.filter((o) => isDoorOrGateOpening(o.type));
  const swingDoors = openings.filter(
    (o) =>
      o.type === 'porta' ||
      o.type === 'porta-pivotante' ||
      o.type === 'portao-social',
  );
  let doorCollisions = 0;

  if (rooms.length > 0 && allDoors.length === 0) {
    items.push({
      id: 'sem-porta',
      level: 'aviso',
      category: 'portas',
      title: 'Falta colocar uma porta',
      message:
        'Sua planta ainda não tem nenhuma porta para entrar — toque em Portas e depois em uma parede!',
    });
  }

  for (const door of swingDoors) {
    const wall = walls.find((w) => w.id === door.wallId);
    if (!wall) continue;
    const swingBox = getDoorSwingBox(wall, door);
    if (!swingBox) continue;

    for (const mov of furniture) {
      const movBox = getFurnitureBox(mov);
      if (boxesOverlap(swingBox, movBox, 2)) {
        doorCollisions++;
        items.push({
          id: `col-${door.id}-${mov.id}`,
          level: 'aviso',
          category: 'portas',
          title: `Porta esbarra em ${mov.name}`,
          message:
            'O giro de abertura da porta está invadindo o espaço deste móvel. Toque na porta para "Inverter" ou arraste o móvel um pouquinho.',
        });
      }
    }
  }

  if (allDoors.length > 0 && doorCollisions === 0) {
    items.push({
      id: 'elogio-portas',
      level: 'elogio',
      category: 'portas',
      title: 'Abertura de portas livre',
      message: 'Nenhuma porta está batendo em móveis. Excelente circulação!',
    });
  }

  // 3. Medidas confortáveis dos cômodos
  let comfortableRooms = 0;
  for (const room of rooms) {
    const dims = getRoomDimensionsCm(room);
    const minSide = Math.min(dims.widthCm, dims.heightCm);

    if (room.kind === 'banheiro' && room.areaM2 < 1.8) {
      items.push({
        id: `med-banheiro-${room.id}`,
        level: 'aviso',
        category: 'medidas',
        title: `${room.name} bem apertadinho`,
        message:
          'Um banheiro confortável costuma ter pelo menos 1,80 m² para caber pia, vaso e box sem aperto.',
      });
    } else if (minSide > 0 && minSide < 90) {
      items.push({
        id: `med-estreito-${room.id}`,
        level: 'aviso',
        category: 'medidas',
        title: `${room.name} muito estreito`,
        message:
          'Tente deixar pelo menos 90 cm (0,90 m) de largura para passar tranquilamente sem esbarrar nas paredes.',
      });
    } else {
      comfortableRooms++;
    }
  }

  if (comfortableRooms > 0 && rooms.length > 0) {
    items.push({
      id: 'elogio-proporcoes',
      level: 'elogio',
      category: 'medidas',
      title: 'Proporções bem pensadas',
      message: `${comfortableRooms} ${comfortableRooms === 1 ? 'espaço está' : 'espaços estão'} com medidas confortáveis para o dia a dia.`,
    });
  }

  if (rooms.length === 0 && walls.length > 0) {
    items.push({
      id: 'dica-fechar-comodo',
      level: 'elogio',
      category: 'geral',
      title: 'Bom traço inicial',
      message: 'Continue ligando as pontas das paredes até fechar um espaço para ver a área em m² e receber dicas de luz.',
    });
  }

  const alertsCount = items.filter((i) => i.level === 'aviso').length;
  const praisesCount = items.filter((i) => i.level === 'elogio').length;

  // Nota amigável e motivadora (nunca punitiva!)
  const rawScore = Math.max(60, 100 - alertsCount * 10);
  const badge =
    alertsCount === 0
      ? 'Projeto muito caprichado!'
      : alertsCount <= 2
        ? 'Quase lá — ótimo trabalho!'
        : 'Ótima ideia! Vale ajustar uns detalhes';

  const summary =
    alertsCount === 0
      ? 'Sua planta passou bem na revisão de luz, portas e medidas. Continue inventando!'
      : `Encontramos ${alertsCount} ${alertsCount === 1 ? 'dica rápida' : 'dicas rápidas'} para deixar seu projeto ainda mais confortável.`;

  return {
    score: rawScore,
    badge,
    summary,
    builtAreaM2,
    outdoorAreaM2,
    totalAreaM2,
    items,
    alertsCount,
    praisesCount,
  };
}
