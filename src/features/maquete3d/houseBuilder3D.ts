import * as THREE from 'three';
import {
  getFloorMaterialInfo,
  isWindowOpening,
  type FloorplanProject,
  type Point,
  type RoofConfig,
} from '../../types/floorplan';
import { resolveWallStrokeColor, wallLength } from '../canvas/geometry';
import { buildFurnitureMesh } from './furniture3D';
import { getProceduralTexture } from './proceduralTextures';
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
  type SolidSegment2D,
} from './walkPhysics';

export type ViewMode3D = 'maquete' | 'meia-parede' | 'passear';

export interface InteractiveDoor {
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
    'walls' | 'openings' | 'rooms' | 'furniture' | 'heightCm' | 'roof'
  >;
  centerCm: Point;
  roof: RoofConfig;
  isDark: boolean;
  activeMode: ViewMode3D;
}

export interface BuildHouseGroupResult {
  group: THREE.Group;
  interactiveDoors: InteractiveDoor[];
  solidSegments: SolidSegment2D[];
  sphere: ReturnType<typeof computeProjectBoundingSphere>;
}

/**
 * Constrói toda a geometria 3D da casa (base, pisos, paredes recortadas,
 * aberturas interativas, móveis e telhado) com compartilhamento de materiais.
 */
export function buildHouseGroup({
  project,
  centerCm,
  roof,
  isDark,
  activeMode,
}: BuildHouseGroupParams): BuildHouseGroupResult {
  const group = new THREE.Group();
  const interactiveDoors: InteractiveDoor[] = [];
  const solidSegments = buildSolidWallSegments3D(project.walls, project.openings, centerCm);
  const sphere = computeProjectBoundingSphere(project);
  const maxWallH =
    activeMode === 'meia-parede' ? HALF_WALL_HEIGHT_CM : project.heightCm || 280;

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

  // Pisos reais dos cômodos (compartilhando materiais por tipo)
  const floorMatCache = new Map<string, THREE.MeshStandardMaterial>();
  for (const room of project.rooms) {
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
      const m = room.floorMaterial;
      const texKind =
        m.includes('madeira') || m.includes('deck') || m.includes('taco') || m.includes('laminado')
          ? 'wood'
          : m.includes('grama') || m.includes('jardim')
            ? 'grass'
            : m === 'agua-piscina' || m.includes('concreto') || m.includes('cimento')
              ? null
              : 'tile';
      const map = texKind ? getProceduralTexture(texKind) : null;

      floorMat = new THREE.MeshStandardMaterial({
        color: floorColor,
        map,
        roughness: room.floorMaterial === 'agua-piscina' ? 0.16 : texKind === 'grass' ? 0.94 : 0.82,
        metalness: room.floorMaterial === 'agua-piscina' ? 0.18 : 0.02,
        side: THREE.DoubleSide,
      });
      floorMatCache.set(floorKey, floorMat);
    }

    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0.008;
    floorMesh.receiveShadow = true;
    group.add(floorMesh);
  }

  // Materiais compartilhados sob demanda para paredes e aberturas (sem .clone() nem vazamentos)
  const defaultWallColor = isDark ? '#DCE6EE' : '#F6F3EC';
  const capColor = isDark ? '#68B0D8' : '#2B2D2F';
  const wallMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const getWallMat = (colorHex: string) => {
    let mat = wallMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.82 });
      wallMatCache.set(colorHex, mat);
    }
    return mat;
  };

  let wallCapMat: THREE.MeshStandardMaterial | null = null;
  let doorLeafMat: THREE.MeshStandardMaterial | null = null;
  let gateMetalMat: THREE.MeshStandardMaterial | null = null;
  let windowGlassMat: THREE.MeshStandardMaterial | null = null;
  let windowFrameMat: THREE.MeshStandardMaterial | null = null;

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

  for (const wall of project.walls) {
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

    const solidBoxes = sliceWallIntoSolidBoxes(wall, project.openings, maxWallH);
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
      group.add(mesh);

      if (activeMode === 'meia-parede' && sb.yTopCm >= maxWallH - 1) {
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(segLenM + 0.005, 0.04, thicknessM + 0.01),
          getWallCapMat(),
        );
        cap.position.set(midPt.x, cmToMeters(sb.yTopCm) + 0.02, midPt.z);
        cap.rotation.y = -angle;
        group.add(cap);
      }
    }

    // Portas, janelas e portões (com abertura automática ao se aproximar no Passear)
    const wallOps = project.openings.filter((o) => o.wallId === wall.id);
    for (const op of wallOps) {
      const opCenter = toWorld3D(
        { x: wall.start.x + ux * op.offsetCm, y: wall.start.y + uy * op.offsetCm },
        centerCm,
      );
      const opGroup = new THREE.Group();
      opGroup.position.set(opCenter.x, 0, opCenter.z);
      opGroup.rotation.y = -angle;

      const opW = cmToMeters(op.widthCm);
      const triggerRadius = Math.max(DOOR_PROXIMITY_M, opW * 0.5 + 0.9);

      if (isWindowOpening(op.type)) {
        const sillCm = op.type === 'janela-alta' ? 155 : WINDOW_SILL_CM;
        const bottom = cmToMeters(Math.min(sillCm, maxWallH));
        const top = cmToMeters(Math.min(WINDOW_TOP_CM, maxWallH));
        const winH = Math.max(0.05, top - bottom);
        if (maxWallH > sillCm + 5) {
          const glass = new THREE.Mesh(
            new THREE.BoxGeometry(opW, winH, 0.04),
            getWindowGlassMat(),
          );
          glass.position.set(0, bottom + winH / 2, 0);
          opGroup.add(glass);

          const bar = new THREE.Mesh(
            new THREE.BoxGeometry(opW, 0.04, 0.07),
            getWindowFrameMat(),
          );
          bar.position.set(0, bottom + 0.02, 0);
          opGroup.add(bar);
        }
      } else if (op.type === 'vao-aberto') {
        // Passagem aberta: sem folha
      } else if (op.type === 'porta-dupla' || op.type === 'portao-duplo') {
        const leafH = cmToMeters(Math.min(op.heightCm || DOOR_HEIGHT_CM, maxWallH));
        const leafMat = op.type === 'portao-duplo' ? getGateMetalMat() : getDoorLeafMat();
        const halfW = opW / 2;

        const pivotA = new THREE.Group();
        pivotA.position.set(-halfW, leafH / 2, 0);
        const leafA = new THREE.Mesh(new THREE.BoxGeometry(halfW - 0.01, leafH, 0.045), leafMat);
        leafA.position.set(halfW / 2, 0, 0);
        pivotA.add(leafA);
        const openRotA = -(Math.PI / 2) * 0.85 * op.swingSide;
        pivotA.rotation.y = openRotA * initialOpen;
        opGroup.add(pivotA);

        const pivotB = new THREE.Group();
        pivotB.position.set(halfW, leafH / 2, 0);
        const leafB = new THREE.Mesh(new THREE.BoxGeometry(halfW - 0.01, leafH, 0.045), leafMat);
        leafB.position.set(-halfW / 2, 0, 0);
        pivotB.add(leafB);
        const openRotB = (Math.PI / 2) * 0.85 * op.swingSide;
        pivotB.rotation.y = openRotB * initialOpen;
        opGroup.add(pivotB);

        interactiveDoors.push({
          x: opCenter.x,
          z: opCenter.z,
          triggerRadius,
          kind: 'double',
          pivotA,
          pivotB,
          openRotA,
          openRotB,
          openFactor: initialOpen,
        });
      } else if (op.type === 'porta-correr' || op.type === 'portao-correr') {
        const leafH = cmToMeters(Math.min(op.heightCm || DOOR_HEIGHT_CM, maxWallH));
        const leafMat = op.type === 'portao-correr' ? getGateMetalMat() : getWindowGlassMat();

        // Folha fixa cobrindo metade do vão + folha móvel correndo rente à face da parede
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
          x: opCenter.x,
          z: opCenter.z,
          triggerRadius,
          kind: 'garage',
          pivotA,
          openRotA,
          openFactor: initialOpen,
        });
      } else {
        // porta, porta-pivotante, portao-social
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
          x: opCenter.x,
          z: opCenter.z,
          triggerRadius,
          kind: 'swing',
          pivotA: swingPivot,
          openRotA,
          openFactor: initialOpen,
        });
      }
      group.add(opGroup);
    }
  }

  // Móveis low-poly em escala real
  for (const item of project.furniture) {
    const pos = toWorld3D({ x: item.x, y: item.y }, centerCm);
    const meshGroup = buildFurnitureMesh(item);
    meshGroup.position.set(pos.x, 0.01, pos.z);
    group.add(meshGroup);
  }

  // Telhado visível em Maquete e por dentro em Passear (oculto em Corte)
  if (activeMode === 'maquete' || activeMode === 'passear') {
    const roofGroup = buildRoofMesh({ ...project, roof }, centerCm);
    if (roofGroup) {
      group.add(roofGroup);
    }
  }

  return { group, interactiveDoors, solidSegments, sphere };
}
