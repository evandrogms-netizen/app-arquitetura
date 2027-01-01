import {
  isWindowOpening,
  type FloorplanProject,
  type Opening,
  type Point,
  type Wall,
} from '../../types/floorplan';
import {
  getFloorplanBounds,
  getProjectBoundsWithFurniture,
  wallLength,
} from '../canvas/geometry';

export const DOOR_HEIGHT_CM = 210;
export const WINDOW_SILL_CM = 100;
export const WINDOW_TOP_CM = 210;
export const HALF_WALL_HEIGHT_CM = 125;

interface Point3D {
  x: number;
  y: number;
  z: number;
}

interface WallSolidBox {
  offsetStartCm: number;
  offsetEndCm: number;
  yBottomCm: number;
  yTopCm: number;
}

interface ProjectBoundingSphere {
  center: Point3D;
  radius: number;
  widthM: number;
  depthM: number;
  heightM: number;
}

export function cmToMeters(cm: number): number {
  return cm / 100;
}

export function getProjectCenterCm(project: Pick<FloorplanProject, 'walls' | 'furniture'>): Point {
  const bounds = getProjectBoundsWithFurniture(project.walls, project.furniture);
  return {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  };
}

/**
 * Converte coordenadas 2D (cm) em metros 3D centrados na origem.
 * X continua sendo X, e o Y da planta 2D vira a profundidade Z no 3D.
 */
export function toWorld3D(pointCm: Point, centerCm: Point): { x: number; z: number } {
  return {
    x: cmToMeters(pointCm.x - centerCm.x),
    z: cmToMeters(pointCm.y - centerCm.y),
  };
}

export function computeProjectBoundingSphere(
  project: Pick<FloorplanProject, 'walls' | 'furniture' | 'heightCm'>,
): ProjectBoundingSphere {
  const bounds = getProjectBoundsWithFurniture(project.walls, project.furniture);
  const widthM = Math.max(2, cmToMeters(bounds.maxX - bounds.minX));
  const depthM = Math.max(2, cmToMeters(bounds.maxY - bounds.minY));
  const heightM = Math.max(1.2, cmToMeters(project.heightCm || 280));
  const radius = Math.hypot(widthM / 2, depthM / 2, heightM / 2);

  return {
    center: { x: 0, y: heightM * 0.38, z: 0 },
    radius: Math.max(2.5, radius),
    widthM,
    depthM,
    heightM,
  };
}

/**
 * Divide uma parede em blocos sólidos reais ao redor de portas e janelas:
 * - Trechos cheios laterais (0..wallHeight);
 * - Bandeira acima de portas/portões (opening.heightCm..wallHeight);
 * - Peitoril (0..100) e verga (210..wallHeight) nas janelas.
 * Respeita o modo meia-parede limitando todas as alturas a maxWallHeightCm.
 */
export function sliceWallIntoSolidBoxes(
  wall: Wall,
  openings: Opening[],
  maxWallHeightCm = wall.heightCm,
): WallSolidBox[] {
  const len = wallLength(wall);
  if (len < 1) return [];

  const h = Math.max(30, Math.min(wall.heightCm, maxWallHeightCm));
  const wallOps = openings
    .filter((o) => o.wallId === wall.id)
    .map((o) => ({
      opening: o,
      start: Math.max(0, o.offsetCm - o.widthCm / 2),
      end: Math.min(len, o.offsetCm + o.widthCm / 2),
    }))
    .filter((o) => o.end - o.start > 1)
    .sort((a, b) => a.start - b.start);

  if (wallOps.length === 0) {
    return [{ offsetStartCm: 0, offsetEndCm: len, yBottomCm: 0, yTopCm: h }];
  }

  const boxes: WallSolidBox[] = [];
  let cursor = 0;

  for (const op of wallOps) {
    const start = Math.max(cursor, op.start);
    if (op.end <= start + 0.5) {
      cursor = Math.max(cursor, op.end);
      continue;
    }

    // Trecho sólido à esquerda da abertura
    if (start > cursor + 0.5) {
      boxes.push({
        offsetStartCm: cursor,
        offsetEndCm: start,
        yBottomCm: 0,
        yTopCm: h,
      });
    }

    if (isWindowOpening(op.opening.type)) {
      // Peitoril (0..100 cm ou 0..155 cm para janela basculante)
      const sillCm = op.opening.type === 'janela-alta' ? 155 : WINDOW_SILL_CM;
      const sillTop = Math.min(sillCm, h);
      if (sillTop > 1) {
        boxes.push({
          offsetStartCm: start,
          offsetEndCm: op.end,
          yBottomCm: 0,
          yTopCm: sillTop,
        });
      }
      // Verga acima da janela (210..h)
      if (h > WINDOW_TOP_CM + 1) {
        boxes.push({
          offsetStartCm: start,
          offsetEndCm: op.end,
          yBottomCm: WINDOW_TOP_CM,
          yTopCm: h,
        });
      }
    } else {
      // Porta / portão: vão livre até a altura da abertura, bandeira acima até h
      const doorTopCm = op.opening.heightCm || DOOR_HEIGHT_CM;
      if (h > doorTopCm + 1) {
        boxes.push({
          offsetStartCm: start,
          offsetEndCm: op.end,
          yBottomCm: doorTopCm,
          yTopCm: h,
        });
      }
    }

    cursor = Math.max(cursor, op.end);
  }

  // Trecho final à direita da última abertura
  if (cursor < len - 0.5) {
    boxes.push({
      offsetStartCm: cursor,
      offsetEndCm: len,
      yBottomCm: 0,
      yTopCm: h,
    });
  }

  return boxes;
}

export interface RoofFootprint {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  widthCm: number;
  depthCm: number;
  centerCm: Point;
  overhangCm: number;
}

/**
 * Calcula o retângulo de cobertura da casa (paredes + beiral opcional de 40 cm).
 */
export function computeRoofFootprint(
  walls: Wall[],
  _rooms: { polygon: Point[] }[] = [],
  overhangCm = 40,
): RoofFootprint | null {
  if (walls.length === 0) return null;
  const bounds = getFloorplanBounds(walls);
  const minX = bounds.minX - overhangCm;
  const maxX = bounds.maxX + overhangCm;
  const minY = bounds.minY - overhangCm;
  const maxY = bounds.maxY + overhangCm;
  return {
    minX,
    maxX,
    minY,
    maxY,
    widthCm: Math.max(100, maxX - minX),
    depthCm: Math.max(100, maxY - minY),
    centerCm: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 },
    overhangCm,
  };
}
