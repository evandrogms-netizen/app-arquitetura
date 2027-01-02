import * as THREE from 'three';
import {
  getFloorMaterialInfo,
  getProjectFloors,
  isWindowOpening,
  type FloorLevelNumber,
  type FloorplanProject,
  type Point,
  type RoofConfig,
} from '../../types/floorplan';
import {
  pointInPolygon,
  polygonCentroid,
  resolveWallStrokeColor,
  wallLength,
} from '../canvas/geometry';
import { findCatalogItem } from '../../data/furnitureCatalog';
import { buildFurnitureMesh } from './furniture3D';
import {
  getContactShadowTexture,
  getProceduralTexture,
  type ProceduralTextureKind,
} from './proceduralTextures';
import { buildRoofMesh } from './roof3D';
import {
  cmToMeters,
  computeProjectBoundingSphere,
  DOOR_HEIGHT_CM,
  HALF_WALL_HEIGHT_CM,
  sliceWallIntoSolidBoxes,
  toWorld3D,
  WINDOW_SILL_CM,
  WINDOW_TOP_CM,
} from './sceneMath';
import {
  buildSolidWallSegments3D,
  DOOR_PROXIMITY_M,
  isVerticalConnector,
  type SolidSegment2D,
  type StairZone3D,
} from './walkPhysics';

export type ViewMode3D = 'maquete' | 'meia-parede' | 'passear';

export interface InteractiveDoor {
  floor: FloorLevelNumber;
  x: number;
  z: number;
  triggerRadius: number;
  kind: 'swing' | 'double' | 'slide' | 'garage';
  pivotA?: THREE.Group;
  pivotB?: THREE.Group;
  panel?: THREE.Mesh;
  baseX?: number;
  openRotA?: number;
  openRotB?: number;
  slideDist?: number;
  openFactor: number;
}

export function disposeObjectTree(obj: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  obj.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.Line ||
      child instanceof THREE.LineSegments ||
      child instanceof THREE.Points
    ) {
      if (child.geometry) {
        geometries.add(child.geometry);
      }
      if (Array.isArray(child.material)) {
        for (const m of child.material) {
          if (m) materials.add(m);
        }
      } else if (child.material) {
        materials.add(child.material);
      }
    }
  });

  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();
}

export interface BuildHouseGroupParams {
  project: Pick<
    FloorplanProject,
    'walls' | 'openings' | 'rooms' | 'furniture' | 'heightCm' | 'roof' | 'floors'
  >;
  centerCm: Point;
  roof: RoofConfig;
  isDark: boolean;
  activeMode: ViewMode3D;
  activeFloor?: FloorLevelNumber;
}

export interface BuildHouseGroupResult {
  group: THREE.Group;
  interactiveDoors: InteractiveDoor[];
  solidSegments: SolidSegment2D[];
  solidSegmentsByFloor: Record<number, SolidSegment2D[]>;
  floorElevationsM: Record<number, number>;
  floorHeightsM: Record<number, number>;
  stairZones: StairZone3D[];
  waterTextures: THREE.CanvasTexture[];
  emissiveMaterials: THREE.MeshStandardMaterial[];
  sphere: ReturnType<typeof computeProjectBoundingSphere>;
}

/** Seleciona o andar mais alto que realmente possui paredes para apoiar o telhado (evita telhado flutuando). */
export function selectRoofFloor<
  T extends { level: FloorLevelNumber; heightCm: number; walls: readonly unknown[] },
>(floors: readonly T[]): { floor: T; baseYM: number } {
  let cumulativeYM = 0;
  let chosenFloor = floors[0];
  let chosenBaseYM = Math.max(1.2, cmToMeters(floors[0]?.heightCm || 280));

  for (const f of floors) {
    const hM = Math.max(1.2, cmToMeters(f.heightCm || 280));
    cumulativeYM += hM;
    if (f.walls.length > 0) {
      chosenFloor = f;
      chosenBaseYM = cumulativeYM;
    }
  }

  return { floor: chosenFloor, baseYM: chosenBaseYM };
}

/**
 * Constrói toda a geometria 3D da casa (1º ao 4º andar empilhados em Y real,
 * lajes entre pavimentos, pisos com texturas, paredes recortadas, aberturas
 * interativas, móveis e telhado no topo do último andar).
 */
export function buildHouseGroup({
  project,
  centerCm,
  roof,
  isDark,
  activeMode,
  activeFloor = 1,
}: BuildHouseGroupParams): BuildHouseGroupResult {
  const group = new THREE.Group();
  const interactiveDoors: InteractiveDoor[] = [];
  const allFloors = getProjectFloors(project);
  const solidSegmentsByFloor: Record<number, SolidSegment2D[]> = {};
  const floorElevationsM: Record<number, number> = {};
  const floorHeightsM: Record<number, number> = {};
  const stairZones: StairZone3D[] = [];
  const waterTextures: THREE.CanvasTexture[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  const seenWaterTex = new Set<THREE.CanvasTexture>();

  const shadowTex = getContactShadowTexture();
  const contactShadowMat = shadowTex
    ? new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    : null;

  const sphere = computeProjectBoundingSphere(project);
  const maxVisibleFloorInCut =
    activeMode === 'meia-parede'
      ? Math.min(activeFloor, allFloors[allFloors.length - 1].level)
      : allFloors[allFloors.length - 1].level;

  // Base/terreno estilo maquete arquitetônica
  const baseW = sphere.widthM + 4.8;
  const baseD = sphere.depthM + 4.8;
  const baseGeo = new THREE.BoxGeometry(baseW, 0.16, baseD);
  const baseMat = new THREE.MeshStandardMaterial({
    color: isDark ? '#1B3650' : '#E7E1D5',
    roughness: 0.92,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.set(0, -0.09, 0);
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Grade sutil na base
  const gridSize = Math.ceil(Math.max(baseW, baseD));
  const grid = new THREE.GridHelper(
    gridSize,
    gridSize,
    isDark ? 0x68b0d8 : 0xbab09e,
    isDark ? 0x264866 : 0xd9d2c4,
  );
  grid.position.y = -0.005;
  group.add(grid);

  // Materiais compartilhados entre todos os pavimentos
  const floorMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const defaultWallColor = isDark ? '#DCE6EE' : '#F6F3EC';
  const capColor = isDark ? '#68B0D8' : '#2B2D2F';
  const plasterTex = getProceduralTexture('plaster');
  const wallMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const getWallMat = (colorHex: string) => {
    let mat = wallMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        map: plasterTex,
        roughness: 0.84,
      });
      wallMatCache.set(colorHex, mat);
    }
    return mat;
  };

  let slabMat: THREE.MeshStandardMaterial | null = null;
  let wallCapMat: THREE.MeshStandardMaterial | null = null;
  let doorLeafMat: THREE.MeshStandardMaterial | null = null;
  let gateMetalMat: THREE.MeshStandardMaterial | null = null;
  let windowGlassMat: THREE.MeshStandardMaterial | null = null;
  let windowFrameMat: THREE.MeshStandardMaterial | null = null;

  const getSlabMat = () =>
    (slabMat ??= new THREE.MeshStandardMaterial({
      color: isDark ? '#243B52' : '#DED8CC',
      roughness: 0.88,
      side: THREE.DoubleSide,
    }));
  const getWallCapMat = () =>
    (wallCapMat ??= new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.7 }));
  const getDoorLeafMat = () =>
    (doorLeafMat ??= new THREE.MeshStandardMaterial({ color: '#C29A6D', roughness: 0.65 }));
  const getGateMetalMat = () =>
    (gateMetalMat ??= new THREE.MeshStandardMaterial({
      color: isDark ? '#6B7E8C' : '#4A5560',
      roughness: 0.42,
      metalness: 0.55,
    }));
  const getWindowGlassMat = () =>
    (windowGlassMat ??= new THREE.MeshStandardMaterial({
      color: '#A9DFF4',
      transparent: true,
      opacity: 0.36,
      roughness: 0.08,
      metalness: 0.15,
    }));
  const getWindowFrameMat = () =>
    (windowFrameMat ??= new THREE.MeshStandardMaterial({
      color: isDark ? '#68B0D8' : '#1D4E6B',
      roughness: 0.45,
      metalness: 0.25,
    }));

  const initialOpen = activeMode === 'passear' ? 0 : 0.65;
  let cumulativeYM = 0;
  let totalHeightM = 0;

  const isPointInRoomWorld = (wx: number, wz: number, polygonCm: Point[]): boolean =>
    pointInPolygon({ x: centerCm.x + wx * 100, y: centerCm.y + wz * 100 }, polygonCm);

  const appendStairHole = (shape: THREE.Shape, sz: StairZone3D, halfM: number): void => {
    const cx = sz.x;
    const cy = -sz.z;
    const hole = new THREE.Path();
    // Sentido horário para recorte limpo em contorno anti-horário
    hole.moveTo(cx - halfM, cy - halfM);
    hole.lineTo(cx - halfM, cy + halfM);
    hole.lineTo(cx + halfM, cy + halfM);
    hole.lineTo(cx + halfM, cy - halfM);
    hole.closePath();
    shape.holes.push(hole);
  };

  for (let fi = 0; fi < allFloors.length; fi++) {
    const floor = allFloors[fi];
    const floorHeightM = Math.max(1.2, cmToMeters(floor.heightCm || 280));
    const baseYM = cumulativeYM;
    floorElevationsM[floor.level] = baseYM;
    floorHeightsM[floor.level] = floorHeightM;
    solidSegmentsByFloor[floor.level] = buildSolidWallSegments3D(
      floor.walls,
      floor.openings,
      centerCm,
    );

    // Detecta escadas e elevadores para subir/descer suavemente no Modo Passear
    if (fi < allFloors.length - 1) {
      const nextFloor = allFloors[fi + 1];
      for (const item of floor.furniture) {
        if (isVerticalConnector(item.catalogId, item.name)) {
          const pos = toWorld3D({ x: item.x, y: item.y }, centerCm);
          stairZones.push({
            floorFrom: floor.level,
            floorTo: nextFloor.level,
            x: pos.x,
            z: pos.z,
            radiusM: Math.max(
              0.95,
              Math.hypot(cmToMeters(item.widthCm), cmToMeters(item.depthCm)) * 0.55,
            ),
            baseY: baseYM,
            topY: baseYM + floorHeightM,
          });
        }
      }
    }

    cumulativeYM += floorHeightM;
    totalHeightM = cumulativeYM;

    // No modo Corte, oculta andares acima do andar ativo
    if (activeMode === 'meia-parede' && floor.level > maxVisibleFloorInCut) {
      continue;
    }

    const isEmptyUpperFloor =
      floor.level > 1 &&
      floor.walls.length === 0 &&
      floor.rooms.length === 0 &&
      floor.furniture.length === 0;
    if (isEmptyUpperFloor) {
      continue;
    }

    const isCutFloor =
      activeMode === 'meia-parede' && floor.level === maxVisibleFloorInCut;
    const maxWallH = isCutFloor ? HALF_WALL_HEIGHT_CM : floor.heightCm || 280;

    const floorGroup = new THREE.Group();
    floorGroup.position.y = baseYM;
    group.add(floorGroup);

    // Laje entre pavimentos (para 2º, 3º e 4º andar) com recorte de vão para escadas/elevadores
    if (floor.level > 1) {
      const matchingStairs = stairZones.filter((sz) => sz.floorTo === floor.level);
      const belowRooms = allFloors[fi - 1]?.rooms.filter((r) => r.polygon.length >= 3) ?? [];

      if (belowRooms.length > 0) {
        for (const r of belowRooms) {
          const shape = new THREE.Shape();
          const first = toWorld3D(r.polygon[0], centerCm);
          shape.moveTo(first.x, -first.z);
          for (let i = 1; i < r.polygon.length; i++) {
            const p = toWorld3D(r.polygon[i], centerCm);
            shape.lineTo(p.x, -p.z);
          }
          shape.closePath();

          for (const sz of matchingStairs) {
            const halfM = Math.max(0.55, Math.min(1.05, sz.radiusM * 0.65));
            const cornersInside =
              isPointInRoomWorld(sz.x - halfM, sz.z - halfM, r.polygon) &&
              isPointInRoomWorld(sz.x + halfM, sz.z - halfM, r.polygon) &&
              isPointInRoomWorld(sz.x + halfM, sz.z + halfM, r.polygon) &&
              isPointInRoomWorld(sz.x - halfM, sz.z + halfM, r.polygon);
            if (cornersInside) {
              appendStairHole(shape, sz, halfM);
            }
          }

          const slab = new THREE.Mesh(
            new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }),
            getSlabMat(),
          );
          slab.rotation.x = -Math.PI / 2;
          slab.position.y = -0.06;
          slab.receiveShadow = true;
          slab.castShadow = true;
          floorGroup.add(slab);
        }

        // Fecha também a face inferior de cômodos superiores que avancem fora do andar de baixo
        for (const ur of floor.rooms) {
          if (ur.polygon.length < 3) continue;
          const uc = polygonCentroid(ur.polygon);
          const supportedBelow = belowRooms.some((br) => pointInPolygon(uc, br.polygon));
          if (!supportedBelow) {
            const shape = new THREE.Shape();
            const first = toWorld3D(ur.polygon[0], centerCm);
            shape.moveTo(first.x, -first.z);
            for (let i = 1; i < ur.polygon.length; i++) {
              const p = toWorld3D(ur.polygon[i], centerCm);
              shape.lineTo(p.x, -p.z);
            }
            shape.closePath();
            const overhangSlab = new THREE.Mesh(
              new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }),
              getSlabMat(),
            );
            overhangSlab.rotation.x = -Math.PI / 2;
            overhangSlab.position.y = -0.06;
            overhangSlab.receiveShadow = true;
            overhangSlab.castShadow = true;
            floorGroup.add(overhangSlab);
          }
        }
      } else {
        const hw = (sphere.widthM + 0.3) / 2;
        const hd = (sphere.depthM + 0.3) / 2;
        const shape = new THREE.Shape();
        shape.moveTo(-hw, -hd);
        shape.lineTo(hw, -hd);
        shape.lineTo(hw, hd);
        shape.lineTo(-hw, hd);
        shape.closePath();

        for (const sz of matchingStairs) {
          const halfM = Math.max(0.55, Math.min(1.05, sz.radiusM * 0.65));
          if (Math.abs(sz.x) + halfM < hw && Math.abs(sz.z) + halfM < hd) {
            appendStairHole(shape, sz, halfM);
          }
        }

        const fallbackSlab = new THREE.Mesh(
          new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }),
          getSlabMat(),
        );
        fallbackSlab.rotation.x = -Math.PI / 2;
        fallbackSlab.position.y = -0.06;
        fallbackSlab.receiveShadow = true;
        fallbackSlab.castShadow = true;
        floorGroup.add(fallbackSlab);
      }
    }

    // Pisos reais dos cômodos com texturas procedurais leves
    for (const room of floor.rooms) {
      if (room.polygon.length < 3) continue;
      const shape = new THREE.Shape();
      const first = toWorld3D(room.polygon[0], centerCm);
      shape.moveTo(first.x, -first.z);
      for (let i = 1; i < room.polygon.length; i++) {
        const p = toWorld3D(room.polygon[i], centerCm);
        shape.lineTo(p.x, -p.z);
      }
      shape.closePath();

      const floorGeo = new THREE.ShapeGeometry(shape);
      const matInfo = getFloorMaterialInfo(room.floorMaterial);
      const floorColor = isDark ? matInfo.fillEscuro : matInfo.fillPapel;
      const floorKey = `${room.floorMaterial}|${floorColor}`;
      let floorMat = floorMatCache.get(floorKey);
      if (!floorMat) {
        const m = room.floorMaterial.toLowerCase();
        const texKind: ProceduralTextureKind | null =
          m.includes('madeira') || m.includes('deck') || m.includes('taco') || m.includes('laminado')
            ? 'wood'
            : m.includes('grama') || m.includes('jardim')
              ? 'grass'
              : m === 'agua-piscina' || m.includes('piscina')
                ? 'water'
                : m.includes('marmore') || m.includes('granito')
                  ? 'marble'
                  : m.includes('pedra') || m.includes('varanda') || m.includes('calcada') || m.includes('areia')
                    ? 'stone'
                    : m.includes('asfalto') || m.includes('concreto') || m.includes('cimento')
                      ? 'asphalt'
                      : m.includes('carpete') || m.includes('tapete')
                        ? 'carpet'
                        : m.includes('tijolo')
                          ? 'brick'
                          : 'tile';
        const map = texKind ? getProceduralTexture(texKind) : null;
        if (texKind === 'water' && map && !seenWaterTex.has(map)) {
          seenWaterTex.add(map);
          waterTextures.push(map);
        }

        floorMat = new THREE.MeshStandardMaterial({
          color: floorColor,
          map,
          roughness:
            texKind === 'water'
              ? 0.14
              : texKind === 'marble'
                ? 0.32
                : texKind === 'grass' || texKind === 'carpet'
                  ? 0.94
                  : 0.82,
          metalness: texKind === 'water' ? 0.18 : 0.02,
          side: THREE.DoubleSide,
        });
        floorMatCache.set(floorKey, floorMat);
      }

      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = 0.008;
      floorMesh.receiveShadow = true;
      floorGroup.add(floorMesh);
    }

    // Paredes recortadas + aberturas interativas
    for (const wall of floor.walls) {
      const lenCm = wallLength(wall);
      if (lenCm < 5) continue;

      const pStart = toWorld3D(wall.start, centerCm);
      const pEnd = toWorld3D(wall.end, centerCm);
      const angle = Math.atan2(pEnd.z - pStart.z, pEnd.x - pStart.x);
      const ux = (wall.end.x - wall.start.x) / lenCm;
      const uy = (wall.end.y - wall.start.y) / lenCm;
      const thicknessM = Math.max(0.1, cmToMeters(wall.thicknessCm));

      const normalizedWallColor = (wall.color ?? '').trim().toLowerCase();
      const resolvedWallColor =
        !normalizedWallColor || normalizedWallColor === '#2b2d2f'
          ? defaultWallColor
          : resolveWallStrokeColor(wall.color, isDark, defaultWallColor);
      const segMaterial = getWallMat(resolvedWallColor);

      const solidBoxes = sliceWallIntoSolidBoxes(wall, floor.openings, maxWallH);
      for (const sb of solidBoxes) {
        const segLenM = cmToMeters(sb.offsetEndCm - sb.offsetStartCm);
        const segHM = cmToMeters(sb.yTopCm - sb.yBottomCm);
        if (segLenM < 0.02 || segHM < 0.02) continue;

        const midOffset = (sb.offsetStartCm + sb.offsetEndCm) / 2;
        const midPt = toWorld3D(
          { x: wall.start.x + ux * midOffset, y: wall.start.y + uy * midOffset },
          centerCm,
        );

        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(segLenM, segHM, thicknessM),
          segMaterial,
        );
        mesh.position.set(midPt.x, cmToMeters(sb.yBottomCm) + segHM / 2, midPt.z);
        mesh.rotation.y = -angle;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        floorGroup.add(mesh);

        // Capeamento escuro no topo das paredes no modo Corte (dá leitura de planta cortada)
        if (isCutFloor && sb.yTopCm >= maxWallH - 1) {
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(segLenM + 0.01, 0.035, thicknessM + 0.01),
            getWallCapMat(),
          );
          cap.position.set(midPt.x, cmToMeters(sb.yTopCm) + 0.016, midPt.z);
          cap.rotation.y = -angle;
          floorGroup.add(cap);
        }
      }

      // Aberturas desta parede
      const wallOps = floor.openings.filter((o) => o.wallId === wall.id);
      for (const op of wallOps) {
        const opCenter = toWorld3D(
          { x: wall.start.x + ux * op.offsetCm, y: wall.start.y + uy * op.offsetCm },
          centerCm,
        );
        const opW = cmToMeters(op.widthCm);
        const opGroup = new THREE.Group();
        opGroup.position.set(opCenter.x, 0, opCenter.z);
        opGroup.rotation.y = -angle;

        if (isWindowOpening(op.type)) {
          const sillCm = op.type === 'janela-alta' ? 155 : WINDOW_SILL_CM;
          const winTopCm = Math.min(WINDOW_TOP_CM, maxWallH);
          if (winTopCm <= sillCm + 5) continue;
          const winH = cmToMeters(winTopCm - sillCm);
          const winY = cmToMeters(sillCm) + winH / 2;

          const glass = new THREE.Mesh(
            new THREE.BoxGeometry(opW - 0.04, winH - 0.04, 0.03),
            getWindowGlassMat(),
          );
          glass.position.y = winY;
          opGroup.add(glass);

          const frameMat = getWindowFrameMat();
          const fThick = 0.045;
          const topBar = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, thicknessM + 0.02),
            frameMat,
          );
          topBar.position.y = winY + winH / 2;
          opGroup.add(topBar);
          const botBar = new THREE.Mesh(
            new THREE.BoxGeometry(opW, fThick, thicknessM + 0.02),
            frameMat,
          );
          botBar.position.y = winY - winH / 2;
          opGroup.add(botBar);
        } else if (op.type === 'vao-aberto') {
          continue;
        } else if (op.type === 'porta-dupla' || op.type === 'portao-duplo') {
          const leafH = cmToMeters(Math.min(op.heightCm || DOOR_HEIGHT_CM, maxWallH));
          const leafMat = op.type === 'portao-duplo' ? getGateMetalMat() : getDoorLeafMat();
          const halfW = opW / 2;

          const pivotA = new THREE.Group();
          pivotA.position.set(-halfW, leafH / 2, 0);
          const leafA = new THREE.Mesh(new THREE.BoxGeometry(halfW, leafH, 0.045), leafMat);
          leafA.position.x = halfW / 2;
          pivotA.add(leafA);
          const openRotA = -(Math.PI / 2) * 0.85 * op.swingSide;
          pivotA.rotation.y = openRotA * initialOpen;
          opGroup.add(pivotA);

          const pivotB = new THREE.Group();
          pivotB.position.set(halfW, leafH / 2, 0);
          const leafB = new THREE.Mesh(new THREE.BoxGeometry(halfW, leafH, 0.045), leafMat);
          leafB.position.x = -halfW / 2;
          pivotB.add(leafB);
          const openRotB = (Math.PI / 2) * 0.85 * op.swingSide;
          pivotB.rotation.y = openRotB * initialOpen;
          opGroup.add(pivotB);

          interactiveDoors.push({
            floor: floor.level,
            x: opCenter.x,
            z: opCenter.z,
            triggerRadius: Math.max(DOOR_PROXIMITY_M, opW * 0.85),
            kind: 'double',
            pivotA,
            pivotB,
            openRotA,
            openRotB,
            openFactor: initialOpen,
          });
        } else if (op.type === 'porta-correr' || op.type === 'portao-correr') {
          const leafH = cmToMeters(Math.min(op.heightCm || DOOR_HEIGHT_CM, maxWallH));
          const triggerRadius = Math.max(DOOR_PROXIMITY_M, opW * 0.9);
          const leafMat = op.type === 'portao-correr' ? getGateMetalMat() : getWindowGlassMat();

          const fixedLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(opW * 0.5, leafH, 0.045),
            leafMat,
          );
          fixedLeaf.position.set(-opW * 0.25 * op.hingeSide, leafH / 2, 0);
          opGroup.add(fixedLeaf);

          const panel = new THREE.Mesh(
            new THREE.BoxGeometry(opW * 0.52, leafH, 0.045),
            leafMat,
          );
          const baseX = opW * 0.24 * op.hingeSide;
          const slideDist = -opW * 0.48 * op.hingeSide;
          panel.position.set(
            baseX + slideDist * initialOpen,
            leafH / 2,
            (thicknessM / 2 + 0.025) * op.swingSide,
          );
          opGroup.add(panel);

          interactiveDoors.push({
            floor: floor.level,
            x: opCenter.x,
            z: opCenter.z,
            triggerRadius,
            kind: 'slide',
            panel,
            baseX,
            slideDist,
            openFactor: initialOpen,
          });
        } else if (op.type === 'portao-garagem') {
          const leafH = cmToMeters(Math.min(op.heightCm || 220, maxWallH));
          const triggerRadius = Math.max(DOOR_PROXIMITY_M, opW * 0.9);
          const pivotA = new THREE.Group();
          pivotA.position.set(0, leafH, 0);
          const panel = new THREE.Mesh(
            new THREE.BoxGeometry(opW, leafH, 0.06),
            getGateMetalMat(),
          );
          panel.position.set(0, -leafH / 2, 0);
          pivotA.add(panel);
          const openRotA = -(Math.PI / 2) * 0.92;
          pivotA.rotation.x = openRotA * initialOpen;
          opGroup.add(pivotA);

          interactiveDoors.push({
            floor: floor.level,
            x: opCenter.x,
            z: opCenter.z,
            triggerRadius,
            kind: 'garage',
            pivotA,
            openRotA,
            openFactor: initialOpen,
          });
        } else {
          const leafH = cmToMeters(Math.min(op.heightCm || DOOR_HEIGHT_CM, maxWallH));
          const leafMat = op.type === 'portao-social' ? getGateMetalMat() : getDoorLeafMat();
          const pivotInset = op.type === 'porta-pivotante' ? Math.min(0.18, opW * 0.25) : 0;
          const hingeX = (-opW / 2 + pivotInset) * op.hingeSide;

          const swingPivot = new THREE.Group();
          swingPivot.position.set(hingeX, leafH / 2, 0);
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(opW, leafH, 0.045), leafMat);
          leaf.position.set((opW / 2 - pivotInset) * op.hingeSide, 0, 0);
          swingPivot.add(leaf);
          const openRotA = -(Math.PI / 2) * 0.88 * op.swingSide * op.hingeSide;
          swingPivot.rotation.y = openRotA * initialOpen;
          opGroup.add(swingPivot);

          interactiveDoors.push({
            floor: floor.level,
            x: opCenter.x,
            z: opCenter.z,
            triggerRadius: Math.max(DOOR_PROXIMITY_M, opW * 0.85),
            kind: 'swing',
            pivotA: swingPivot,
            openRotA,
            openFactor: initialOpen,
          });
        }
        floorGroup.add(opGroup);
      }
    }

    // Móveis low-poly deste pavimento
    const contactGeo = contactShadowMat ? new THREE.PlaneGeometry(1, 1) : null;
    if (contactGeo) contactGeo.rotateX(-Math.PI / 2);
    const emissiveCloneMap = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
    for (const item of floor.furniture) {
      const pos = toWorld3D({ x: item.x, y: item.y }, centerCm);
      const meshGroup = buildFurnitureMesh(item);
      const poolShape = findCatalogItem(item.catalogId)?.shape;
      if (poolShape === 'pool' || poolShape === 'pool-round') {
        const wt = getProceduralTexture('water');
        if (wt && !seenWaterTex.has(wt)) {
          seenWaterTex.add(wt);
          waterTextures.push(wt);
        }
      }
      meshGroup.position.set(pos.x, 0.01, pos.z);

      const idLower = item.catalogId.toLowerCase();
      const shape = findCatalogItem(item.catalogId)?.shape;
      const isFlatOrSuspended =
        shape === 'rug' ||
        shape === 'bath-rug' ||
        shape === 'pool' ||
        shape === 'pool-round' ||
        shape === 'ceiling-item' ||
        shape === 'stair' ||
        shape === 'railing' ||
        shape === 'pergola' ||
        shape === 'person' ||
        shape === 'pet' ||
        idLower.includes('tapete') ||
        idLower.includes('piscina') ||
        idLower.includes('escada') ||
        idLower.includes('elevador') ||
        idLower.includes('quadra');

      if (contactShadowMat && contactGeo && !isFlatOrSuspended) {
        const wM = Math.max(0.35, cmToMeters(item.widthCm || 60));
        const dM = Math.max(0.35, cmToMeters(item.depthCm || 60));
        const shadowPlane = new THREE.Mesh(contactGeo, contactShadowMat);
        shadowPlane.position.set(0, 0.008, 0);
        shadowPlane.scale.set(wM * 1.18, 1, dM * 1.18);
        shadowPlane.rotation.y = -((item.rotationDeg || 0) * Math.PI) / 180;
        shadowPlane.renderOrder = 1;
        meshGroup.add(shadowPlane);
      }

      const isLightFixture =
        idLower.includes('luminaria') ||
        idLower.includes('lustre') ||
        idLower.includes('abajur') ||
        idLower.includes('lareira') ||
        idLower.includes('led') ||
        idLower.includes('arandela');

      if (isLightFixture) {
        meshGroup.traverse((child) => {
          if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
            let cloned = emissiveCloneMap.get(child.material);
            if (!cloned) {
              cloned = child.material.clone();
              emissiveCloneMap.set(child.material, cloned);
              emissiveMaterials.push(cloned);
            }
            child.material = cloned;
          }
        });
      }

      floorGroup.add(meshGroup);
    }
  }

  // Telhado posicionado no topo do andar mais alto que realmente tenha paredes (não flutua sobre andar vazio)
  const { floor: effectiveRoofFloor, baseYM: effectiveRoofBaseYM } = selectRoofFloor(allFloors);
  if (activeMode === 'maquete' || activeMode === 'passear') {
    const roofRefWalls =
      effectiveRoofFloor.walls.length > 0 ? effectiveRoofFloor.walls : project.walls;
    const roofRefRooms =
      effectiveRoofFloor.rooms.length > 0 ? effectiveRoofFloor.rooms : project.rooms;
    const roofGroup = buildRoofMesh(
      {
        walls: roofRefWalls,
        rooms: roofRefRooms,
        heightCm: effectiveRoofFloor.heightCm,
        roof,
      },
      centerCm,
      effectiveRoofBaseYM,
    );
    if (roofGroup) {
      group.add(roofGroup);
    }
  }

  const adjustedSphere = {
    ...sphere,
    heightM: Math.max(sphere.heightM, totalHeightM),
    radius: Math.max(
      sphere.radius,
      Math.hypot(sphere.widthM / 2, sphere.depthM / 2, totalHeightM / 2),
    ),
  };

  return {
    group,
    interactiveDoors,
    solidSegments: solidSegmentsByFloor[1] ?? [],
    solidSegmentsByFloor,
    floorElevationsM,
    floorHeightsM,
    stairZones,
    waterTextures,
    emissiveMaterials,
    sphere: adjustedSphere,
  };
}
