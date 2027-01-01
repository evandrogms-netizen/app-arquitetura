import type {
  FloorMaterial,
  FurnitureItem,
  Opening,
  Point,
  Room,
  RoomKind,
  Wall,
} from '../../types/floorplan';
import {
  DEFAULT_WALL_HEIGHT_CM,
  DEFAULT_WALL_THICKNESS_CM,
  ROOM_KIND_LABELS,
} from '../../types/floorplan';
import { findCatalogItem } from '../../data/furnitureCatalog';
import { formatDecimalBr } from '../../utils/text';

const GRID_SNAP_CM = 10;
export const CORNER_MERGE_CM = 35;
const T_JUNCTION_TOLERANCE_CM = 12;

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function wallLength(wall: Pick<Wall, 'start' | 'end'>): number {
  return distance(wall.start, wall.end);
}

export function snapValue(value: number, step = GRID_SNAP_CM): number {
  return Math.round(value / step) * step;
}

export function snapToGrid(point: Point, gridCm = GRID_SNAP_CM): Point {
  return {
    x: snapValue(point.x, gridCm),
    y: snapValue(point.y, gridCm),
  };
}

/**
 * Trava o ângulo da parede em múltiplos de 45° (0°, 45°, 90°, 135°, 180°...),
 * facilitando desenhar cantos retos no celular.
 */
export function lockWallAngle(
  start: Point,
  rawEnd: Point,
  toleranceDeg = 10,
): Point {
  const dx = rawEnd.x - start.x;
  const dy = rawEnd.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return snapToGrid(rawEnd);

  const angleRad = Math.atan2(dy, dx);
  const angleDeg = (angleRad * 180) / Math.PI;
  const stepDeg = 45;
  const nearestDeg = Math.round(angleDeg / stepDeg) * stepDeg;
  const diff = Math.abs(angleDeg - nearestDeg);

  if (diff <= toleranceDeg) {
    const snappedRad = (nearestDeg * Math.PI) / 180;
    const isDiagonal = Math.abs(nearestDeg % 90) === 45;
    if (isDiagonal) {
      // Para 45°, projeta no quadrado múltiplo da grade para manter encaixe limpo
      const avg = snapValue((Math.abs(dx) + Math.abs(dy)) / 2, GRID_SNAP_CM);
      return {
        x: start.x + Math.sign(Math.cos(snappedRad) || 1) * avg,
        y: start.y + Math.sign(Math.sin(snappedRad) || 1) * avg,
      };
    }
    const isHorizontal = Math.abs(nearestDeg % 180) === 0;
    if (isHorizontal) {
      return {
        x: snapValue(start.x + Math.cos(snappedRad) * len, GRID_SNAP_CM),
        y: start.y,
      };
    }
    return {
      x: start.x,
      y: snapValue(start.y + Math.sin(snappedRad) * len, GRID_SNAP_CM),
    };
  }

  return snapToGrid(rawEnd, GRID_SNAP_CM);
}

/**
 * Encaixa um ponto primeiro na ponta de parede existente mais próxima
 * e, se não houver ponta no alcance, no corpo/meio de uma parede (junção em T).
 */
export function snapEndpointToWalls(
  point: Point,
  walls: Wall[],
  thresholdCm = CORNER_MERGE_CM,
): { point: Point; snappedToCorner: boolean; snappedToWall: boolean } {
  let bestCorner: Point | null = null;
  let bestCornerDist = thresholdCm;

  for (const wall of walls) {
    for (const endPoint of [wall.start, wall.end]) {
      const d = distance(point, endPoint);
      if (d <= bestCornerDist) {
        bestCornerDist = d;
        bestCorner = { x: endPoint.x, y: endPoint.y };
      }
    }
  }

  if (bestCorner) {
    return { point: bestCorner, snappedToCorner: true, snappedToWall: false };
  }

  // Sem ponta próxima: tenta encaixar no corpo/meio de alguma parede (junção em T)
  let bestWallPoint: Point | null = null;
  let bestWallDist = Math.min(thresholdCm, Math.max(20, Math.round(thresholdCm * 0.8)));

  for (const wall of walls) {
    const proj = projectPointOntoWall(point, wall);
    if (proj.lengthCm < 20) continue;
    if (proj.distance <= bestWallDist) {
      bestWallDist = proj.distance;
      bestWallPoint = {
        x: Math.round(proj.point.x),
        y: Math.round(proj.point.y),
      };
    }
  }

  if (bestWallPoint) {
    return { point: bestWallPoint, snappedToCorner: false, snappedToWall: true };
  }

  return { point: snapToGrid(point), snappedToCorner: false, snappedToWall: false };
}

export interface SmartGuideLine {
  start: Point;
  end: Point;
}

/**
 * Alinhamento inteligente (Smart Guides): se o X ou Y do dedo alinhar
 * (<= toleranceCm) com algum canto existente, trava suavemente naquela linha
 * e devolve linhas tracejadas de referência.
 */
export function findSmartGuide(
  point: Point,
  walls: Wall[],
  toleranceCm = 25,
): { point: Point; guides: SmartGuideLine[] } {
  let snappedX = point.x;
  let snappedY = point.y;
  let bestDx = toleranceCm + 0.001;
  let bestDy = toleranceCm + 0.001;
  let matchCornerX: Point | null = null;
  let matchCornerY: Point | null = null;

  for (const w of walls) {
    for (const corner of [w.start, w.end]) {
      const dx = Math.abs(corner.x - point.x);
      if (dx <= toleranceCm && dx < bestDx) {
        bestDx = dx;
        snappedX = corner.x;
        matchCornerX = corner;
      }
      const dy = Math.abs(corner.y - point.y);
      if (dy <= toleranceCm && dy < bestDy) {
        bestDy = dy;
        snappedY = corner.y;
        matchCornerY = corner;
      }
    }
  }

  const finalPoint: Point = { x: snappedX, y: snappedY };
  const guides: SmartGuideLine[] = [];

  if (matchCornerX) {
    guides.push({ start: matchCornerX, end: finalPoint });
  }
  if (matchCornerY) {
    guides.push({ start: matchCornerY, end: finalPoint });
  }

  return { point: finalPoint, guides };
}

/**
 * Retorna a cor de desenho da parede respeitando a escolha personalizada
 * e mantendo contraste seguro no modo Planta Azul Escuro.
 */
export function resolveWallStrokeColor(
  rawColor: string | undefined,
  isDark: boolean,
  fallbackLight = '#2B2D2F',
): string {
  const normalized = (rawColor ?? '').trim().toLowerCase();
  if (!normalized) {
    return isDark ? '#EDF3F7' : fallbackLight;
  }
  if (isDark) {
    if (normalized === '#2b2d2f') return '#EDF3F7';
    if (normalized === '#1d4e6b') return '#4DA3D4';
  }
  return rawColor!;
}

/**
 * Verifica se uma parede encosta (é paralela e sobrepõe) alguma aresta do polígono de um cômodo.
 */
export function wallTouchesRoom(
  wall: Wall,
  room: Pick<Room, 'polygon'>,
  toleranceCm = 12,
): boolean {
  const wLen = wallLength(wall);
  if (wLen < 10) return false;
  const wux = (wall.end.x - wall.start.x) / wLen;
  const wuy = (wall.end.y - wall.start.y) / wLen;

  for (let i = 0; i < room.polygon.length; i++) {
    const a = room.polygon[i];
    const b = room.polygon[(i + 1) % room.polygon.length];
    const eLen = distance(a, b);
    if (eLen < 10) continue;

    const eux = (b.x - a.x) / eLen;
    const euy = (b.y - a.y) / eLen;
    const dot = Math.abs(wux * eux + wuy * euy);
    if (dot < 0.96) continue;

    const edgeMid: Point = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const midProj = projectPointOntoWall(edgeMid, wall);
    if (midProj.distance <= toleranceCm) {
      return true;
    }

    const wallMid: Point = {
      x: (wall.start.x + wall.end.x) / 2,
      y: (wall.start.y + wall.end.y) / 2,
    };
    const wallMidProj = projectPointOntoWall(wallMid, { start: a, end: b });
    if (wallMidProj.distance <= toleranceCm) {
      return true;
    }
  }

  return false;
}

/**
 * Encontra o ponto mais próximo sobre uma parede e sua distância desde o início.
 */
export function projectPointOntoWall(
  point: Point,
  wall: Pick<Wall, 'start' | 'end'>,
): { point: Point; distance: number; offsetCm: number; lengthCm: number } {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const lenSq = dx * dx + dy * dy;
  const lengthCm = Math.sqrt(lenSq);

  if (lenSq < 1e-6) {
    return {
      point: { ...wall.start },
      distance: distance(point, wall.start),
      offsetCm: 0,
      lengthCm: 0,
    };
  }

  const t = Math.max(
    0,
    Math.min(1, ((point.x - wall.start.x) * dx + (point.y - wall.start.y) * dy) / lenSq),
  );
  const projected: Point = {
    x: wall.start.x + t * dx,
    y: wall.start.y + t * dy,
  };

  return {
    point: projected,
    distance: distance(point, projected),
    offsetCm: t * lengthCm,
    lengthCm,
  };
}

export function findNearestWall(
  point: Point,
  walls: Wall[],
  maxDistanceCm = 35,
): { wall: Wall; offsetCm: number; projected: Point; distance: number } | null {
  let best: { wall: Wall; offsetCm: number; projected: Point; distance: number } | null = null;

  for (const wall of walls) {
    const info = projectPointOntoWall(point, wall);
    if (info.distance <= maxDistanceCm && (!best || info.distance < best.distance)) {
      best = {
        wall,
        offsetCm: info.offsetCm,
        projected: info.point,
        distance: info.distance,
      };
    }
  }

  return best;
}

/**
 * Fórmula de Shoelace para área com sinal (cm²).
 */
export function signedPolygonAreaCm2(polygon: Point[]): number {
  if (polygon.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const curr = polygon[i];
    const next = polygon[(i + 1) % polygon.length];
    sum += curr.x * next.y - next.x * curr.y;
  }
  return sum / 2;
}

/**
 * Área exata em m² (ex.: 400 cm × 300 cm = 12,00 m²).
 */
export function polygonAreaM2(polygon: Point[]): number {
  const areaCm2 = Math.abs(signedPolygonAreaCm2(polygon));
  return Number((areaCm2 / 10000).toFixed(2));
}

export function polygonCentroid(polygon: Point[]): Point {
  if (polygon.length === 0) return { x: 0, y: 0 };
  const signedArea = signedPolygonAreaCm2(polygon);
  if (Math.abs(signedArea) < 1e-4) {
    const avgX = polygon.reduce((acc, p) => acc + p.x, 0) / polygon.length;
    const avgY = polygon.reduce((acc, p) => acc + p.y, 0) / polygon.length;
    return { x: avgX, y: avgY };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const cross = a.x * b.y - b.x * a.y;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  const factor = 1 / (6 * signedArea);
  return { x: cx * factor, y: cy * factor };
}

export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function formatMeters(cm: number): string {
  return `${formatDecimalBr(cm / 100, 2)} m`;
}

export function formatAreaM2(areaM2: number): string {
  return `${formatDecimalBr(areaM2, 2)} m²`;
}

function pointKey(p: Point): string {
  return `${Math.round(p.x)},${Math.round(p.y)}`;
}

function computeRoomSignature(polygon: Point[]): string {
  const keys = polygon.map(pointKey);
  if (keys.length === 0) return '';
  // Normaliza para a menor rotação lexicográfica
  let best = keys.join('|');
  for (let i = 1; i < keys.length; i++) {
    const rotated = [...keys.slice(i), ...keys.slice(0, i)].join('|');
    if (rotated < best) best = rotated;
  }
  return best;
}

function segmentIntersectionParams(
  a: Point,
  b: Point,
  c: Point,
  d: Point,
): { t: number; u: number } | null {
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((c.x - a.x) * sY - (c.y - a.y) * sX) / denom;
  const u = ((c.x - a.x) * rY - (c.y - a.y) * rX) / denom;
  if (t >= -1e-4 && t <= 1 + 1e-4 && u >= -1e-4 && u <= 1 + 1e-4) {
    return { t: Math.max(0, Math.min(1, t)), u: Math.max(0, Math.min(1, u)) };
  }
  return null;
}

/**
 * Divide paredes quando uma encosta no meio de outra (em T ou cruzamento),
 * garantindo que a detecção de cômodos fechados funcione mesmo ao subdividir um espaço.
 */
function splitWallsAtIntersections(walls: Wall[]): Array<{ start: Point; end: Point }> {
  const splitParams: number[][] = walls.map(() => [0, 1]);
  const adjStarts: Point[] = walls.map((w) => ({ ...w.start }));
  const adjEnds: Point[] = walls.map((w) => ({ ...w.end }));
  const bestStartDist: number[] = walls.map(() => T_JUNCTION_TOLERANCE_CM + 1);
  const bestEndDist: number[] = walls.map(() => T_JUNCTION_TOLERANCE_CM + 1);

  for (let i = 0; i < walls.length; i++) {
    const w1 = walls[i];
    for (let j = i + 1; j < walls.length; j++) {
      const w2 = walls[j];
      const hit = segmentIntersectionParams(w1.start, w1.end, w2.start, w2.end);
      if (hit) {
        splitParams[i].push(hit.t);
        splitParams[j].push(hit.u);
      } else {
        // Verifica junção em T (ponta de uma parede sobre outra com tolerância confortável de 12 cm)
        const p1 = projectPointOntoWall(w2.start, w1);
        if (p1.distance <= T_JUNCTION_TOLERANCE_CM && p1.lengthCm > 0) {
          splitParams[i].push(p1.offsetCm / p1.lengthCm);
          if (p1.distance < bestStartDist[j]) {
            bestStartDist[j] = p1.distance;
            adjStarts[j] = { x: Math.round(p1.point.x), y: Math.round(p1.point.y) };
          }
        }
        const p2 = projectPointOntoWall(w2.end, w1);
        if (p2.distance <= T_JUNCTION_TOLERANCE_CM && p2.lengthCm > 0) {
          splitParams[i].push(p2.offsetCm / p2.lengthCm);
          if (p2.distance < bestEndDist[j]) {
            bestEndDist[j] = p2.distance;
            adjEnds[j] = { x: Math.round(p2.point.x), y: Math.round(p2.point.y) };
          }
        }
        const p3 = projectPointOntoWall(w1.start, w2);
        if (p3.distance <= T_JUNCTION_TOLERANCE_CM && p3.lengthCm > 0) {
          splitParams[j].push(p3.offsetCm / p3.lengthCm);
          if (p3.distance < bestStartDist[i]) {
            bestStartDist[i] = p3.distance;
            adjStarts[i] = { x: Math.round(p3.point.x), y: Math.round(p3.point.y) };
          }
        }
        const p4 = projectPointOntoWall(w1.end, w2);
        if (p4.distance <= T_JUNCTION_TOLERANCE_CM && p4.lengthCm > 0) {
          splitParams[j].push(p4.offsetCm / p4.lengthCm);
          if (p4.distance < bestEndDist[i]) {
            bestEndDist[i] = p4.distance;
            adjEnds[i] = { x: Math.round(p4.point.x), y: Math.round(p4.point.y) };
          }
        }
      }
    }
  }

  const segments: Array<{ start: Point; end: Point }> = [];
  for (let i = 0; i < walls.length; i++) {
    const origStart = walls[i].start;
    const origEnd = walls[i].end;
    const sPt = adjStarts[i];
    const ePt = adjEnds[i];
    const params = splitParams[i]
      .sort((a, b) => a - b)
      .filter((v, idx, arr) => idx === 0 || Math.abs(v - arr[idx - 1]) > 1e-3);

    const pointAt = (t: number): Point => {
      if (t <= 1e-3) return { x: Math.round(sPt.x), y: Math.round(sPt.y) };
      if (t >= 1 - 1e-3) return { x: Math.round(ePt.x), y: Math.round(ePt.y) };
      return {
        x: Math.round(origStart.x + (origEnd.x - origStart.x) * t),
        y: Math.round(origStart.y + (origEnd.y - origStart.y) * t),
      };
    };

    for (let k = 0; k < params.length - 1; k++) {
      const start = pointAt(params[k]);
      const end = pointAt(params[k + 1]);
      if (distance(start, end) >= 5) {
        segments.push({ start, end });
      }
    }
  }

  return segments;
}

const DEFAULT_KINDS: RoomKind[] = ['sala', 'quarto', 'cozinha', 'varanda', 'escritorio'];
const DEFAULT_FLOORS: Record<RoomKind, FloorMaterial> = {
  sala: 'madeira-clara',
  'sala-jantar': 'madeira-clara',
  quarto: 'madeira-clara',
  suite: 'madeira-clara',
  'quarto-gamer': 'piso-gamer',
  closet: 'madeira-escura',
  cozinha: 'ceramica',
  copa: 'porcelanato',
  banheiro: 'ceramica',
  lavabo: 'marmore',
  lavanderia: 'ceramica',
  despensa: 'cimento-queimado',
  escritorio: 'cimento-queimado',
  estudio: 'taco-madeira',
  cinema: 'carpete',
  academia: 'piso-quadra',
  varanda: 'deck-madeira',
  'area-gourmet': 'pedra-externa',
  garagem: 'asfalto',
  jardim: 'grama',
  piscina: 'agua-piscina',
  quadra: 'piso-quadra',
  corredor: 'porcelanato',
  hall: 'marmore',
};

/**
 * Detecta automaticamente polígonos fechados (cômodos) a partir do grafo de paredes
 * usando travessia de meias-arestas (menor ângulo interno).
 */
export function detectRooms(walls: Wall[], existingRooms: Room[] = []): Room[] {
  if (walls.length < 3) return [];

  const segments = splitWallsAtIntersections(walls);
  if (segments.length < 3) return [];

  const nodes = new Map<string, Point>();
  const adjacency = new Map<string, string[]>();
  const seenEdges = new Set<string>();

  const addNode = (p: Point): string => {
    const key = pointKey(p);
    if (!nodes.has(key)) {
      nodes.set(key, { x: Math.round(p.x), y: Math.round(p.y) });
      adjacency.set(key, []);
    }
    return key;
  };

  for (const seg of segments) {
    const u = addNode(seg.start);
    const v = addNode(seg.end);
    if (u === v) continue;
    const edgeKey = u < v ? `${u}|${v}` : `${v}|${u}`;
    if (seenEdges.has(edgeKey)) continue;
    seenEdges.add(edgeKey);
    adjacency.get(u)!.push(v);
    adjacency.get(v)!.push(u);
  }

  // Poda pontas soltas (grau <= 1) iterativamente
  let changed = true;
  while (changed) {
    changed = false;
    for (const [nodeId, neighbors] of Array.from(adjacency.entries())) {
      if (neighbors.length <= 1) {
        if (neighbors.length === 1) {
          const other = neighbors[0];
          const otherNeighbors = adjacency.get(other);
          if (otherNeighbors) {
            adjacency.set(
              other,
              otherNeighbors.filter((n) => n !== nodeId),
            );
          }
        }
        adjacency.delete(nodeId);
        changed = true;
      }
    }
  }

  const visitedHalfEdges = new Set<string>();
  const polygons: Point[][] = [];

  for (const [startU, neighbors] of adjacency.entries()) {
    for (const startV of neighbors) {
      const firstKey = `${startU}->${startV}`;
      if (visitedHalfEdges.has(firstKey)) continue;

      const cycleKeys: string[] = [];
      let prev = startU;
      let curr = startV;
      let steps = 0;

      while (steps < 120) {
        const heKey = `${prev}->${curr}`;
        if (visitedHalfEdges.has(heKey)) break;
        visitedHalfEdges.add(heKey);
        cycleKeys.push(prev);

        const currPt = nodes.get(curr)!;
        const prevPt = nodes.get(prev)!;
        const incomingAngle = Math.atan2(prevPt.y - currPt.y, prevPt.x - currPt.x);

        const nextNeighbors = adjacency.get(curr) ?? [];
        if (nextNeighbors.length === 0) break;

        // Escolhe a próxima aresta no sentido horário (menor giro à direita no sistema Y-para-baixo)
        let bestNext = prev;
        let bestDelta = Infinity;
        for (const candidate of nextNeighbors) {
          if (candidate === prev && nextNeighbors.length > 1) continue;
          const candPt = nodes.get(candidate)!;
          const candAngle = Math.atan2(candPt.y - currPt.y, candPt.x - currPt.x);
          let delta = incomingAngle - candAngle;
          while (delta <= 0) delta += Math.PI * 2;
          if (delta < bestDelta) {
            bestDelta = delta;
            bestNext = candidate;
          }
        }

        prev = curr;
        curr = bestNext;
        steps++;

        if (prev === startU && curr === startV) {
          break;
        }
      }

      if (prev === startU && curr === startV && cycleKeys.length >= 3) {
        const polygon = cycleKeys.map((k) => nodes.get(k)!);
        const signedArea = signedPolygonAreaCm2(polygon);
        // No plano com Y para baixo, faces internas têm área positiva (sentido horário visual)
        if (signedArea > 2500) {
          polygons.push(polygon);
        }
      }
    }
  }

  // Deduplica por assinatura estável
  const uniquePolys = new Map<string, Point[]>();
  for (const poly of polygons) {
    const sig = computeRoomSignature(poly);
    if (!uniquePolys.has(sig)) {
      uniquePolys.set(sig, poly);
    }
  }

  const bySignature = new Map<string, Room>();
  for (const r of existingRooms) {
    bySignature.set(r.signature, r);
  }

  const usedExistingIds = new Set<string>();
  const result: Room[] = [];
  let idx = 0;

  for (const [signature, polygon] of uniquePolys.entries()) {
    const areaM2 = polygonAreaM2(polygon);
    const centroid = polygonCentroid(polygon);

    let match = bySignature.get(signature);
    if (match && usedExistingIds.has(match.id)) {
      match = undefined;
    }
    if (!match) {
      match = existingRooms.find(
        (r) => !usedExistingIds.has(r.id) && pointInPolygon(centroid, r.polygon),
      );
    }

    if (match) {
      usedExistingIds.add(match.id);
      result.push({
        ...match,
        polygon,
        areaM2,
        signature,
      });
    } else {
      const kind = DEFAULT_KINDS[idx % DEFAULT_KINDS.length];
      result.push({
        id: `room-${signature.slice(0, 24)}-${idx}`,
        name: ROOM_KIND_LABELS[kind],
        kind,
        polygon,
        areaM2,
        floorMaterial: DEFAULT_FLOORS[kind],
        wallColor: '#2B2D2F',
        signature,
      });
    }
    idx++;
  }

  return result;
}

export function buildRectangularWalls(
  widthCm: number,
  lengthCm: number,
  originX = 0,
  originY = 0,
  color = '#2B2D2F',
): Wall[] {
  const x0 = snapValue(originX);
  const y0 = snapValue(originY);
  const x1 = snapValue(originX + widthCm);
  const y1 = snapValue(originY + lengthCm);
  const base = Date.now();

  return [
    {
      id: `wall-${base}-n`,
      start: { x: x0, y: y0 },
      end: { x: x1, y: y0 },
      thicknessCm: DEFAULT_WALL_THICKNESS_CM,
      heightCm: DEFAULT_WALL_HEIGHT_CM,
      color,
    },
    {
      id: `wall-${base}-e`,
      start: { x: x1, y: y0 },
      end: { x: x1, y: y1 },
      thicknessCm: DEFAULT_WALL_THICKNESS_CM,
      heightCm: DEFAULT_WALL_HEIGHT_CM,
      color,
    },
    {
      id: `wall-${base}-s`,
      start: { x: x1, y: y1 },
      end: { x: x0, y: y1 },
      thicknessCm: DEFAULT_WALL_THICKNESS_CM,
      heightCm: DEFAULT_WALL_HEIGHT_CM,
      color,
    },
    {
      id: `wall-${base}-w`,
      start: { x: x0, y: y1 },
      end: { x: x0, y: y0 },
      thicknessCm: DEFAULT_WALL_THICKNESS_CM,
      heightCm: DEFAULT_WALL_HEIGHT_CM,
      color,
    },
  ];
}

export function getFloorplanBounds(walls: Wall[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  widthCm: number;
  heightCm: number;
} {
  if (walls.length === 0) {
    return { minX: 0, minY: 0, maxX: 600, maxY: 400, widthCm: 600, heightCm: 400 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const w of walls) {
    minX = Math.min(minX, w.start.x, w.end.x);
    minY = Math.min(minY, w.start.y, w.end.y);
    maxX = Math.max(maxX, w.start.x, w.end.x);
    maxY = Math.max(maxY, w.start.y, w.end.y);
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    widthCm: Math.max(100, maxX - minX),
    heightCm: Math.max(100, maxY - minY),
  };
}

/**
 * Divide uma parede em segmentos sólidos descontando os vãos de portas, janelas e portões.
 */
export function getWallSegmentsWithOpenings(
  wall: Wall,
  openings: Opening[],
): Array<{ start: Point; end: Point }> {
  const len = wallLength(wall);
  if (len < 1) return [];
  const wallOps = openings
    .filter((o) => o.wallId === wall.id)
    .map((o) => ({
      a: Math.max(0, o.offsetCm - o.widthCm / 2),
      b: Math.min(len, o.offsetCm + o.widthCm / 2),
    }))
    .sort((x, y) => x.a - y.a);

  if (wallOps.length === 0) return [{ start: wall.start, end: wall.end }];

  const ux = (wall.end.x - wall.start.x) / len;
  const uy = (wall.end.y - wall.start.y) / len;
  const at = (d: number): Point => ({
    x: wall.start.x + ux * d,
    y: wall.start.y + uy * d,
  });

  const segments: Array<{ start: Point; end: Point }> = [];
  let cursor = 0;

  for (const op of wallOps) {
    if (op.a > cursor + 1) {
      segments.push({ start: at(cursor), end: at(op.a) });
    }
    cursor = Math.max(cursor, op.b);
  }

  if (cursor < len - 1) {
    segments.push({ start: at(cursor), end: at(len) });
  }

  return segments;
}

/**
 * Calcula limites reais em centímetros considerando paredes e móveis.
 * Quando o projeto estiver totalmente vazio, retorna área padrão 600×400 cm.
 */
export function getProjectBoundsWithFurniture(
  walls: Wall[],
  furniture: FurnitureItem[],
): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  widthCm: number;
  heightCm: number;
} {
  if (walls.length === 0 && furniture.length === 0) {
    return { minX: 0, minY: 0, maxX: 600, maxY: 400, widthCm: 600, heightCm: 400 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const w of walls) {
    minX = Math.min(minX, w.start.x, w.end.x);
    minY = Math.min(minY, w.start.y, w.end.y);
    maxX = Math.max(maxX, w.start.x, w.end.x);
    maxY = Math.max(maxY, w.start.y, w.end.y);
  }

  for (const f of furniture) {
    const r = Math.max(f.widthCm, f.depthCm) / 2;
    minX = Math.min(minX, f.x - r);
    maxX = Math.max(maxX, f.x + r);
    minY = Math.min(minY, f.y - r);
    maxY = Math.max(maxY, f.y + r);
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    widthCm: Math.max(100, maxX - minX),
    heightCm: Math.max(100, maxY - minY),
  };
}

/** Ordena móveis por camada de desenho: tapetes embaixo, móveis no meio, pergolados/coberturas em cima */
export function sortFurnitureByLayer(furniture: FurnitureItem[]): FurnitureItem[] {
  const rank = (item: FurnitureItem) => {
    const shape = findCatalogItem(item.catalogId)?.shape;
    if (shape === 'rug' || shape === 'bath-rug') return 0;
    if (shape === 'pergola' || shape === 'roof-detail') return 2;
    return 1;
  };
  return [...furniture].sort((a, b) => rank(a) - rank(b));
}
