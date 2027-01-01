import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import CameraControls from 'camera-controls';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  Camera,
  Footprints,
  Home,
  Layers,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import {
  FLOOR_MATERIAL_INFO,
  isWindowOpening,
  ROOF_COLOR_SWATCHES,
  ROOF_STYLES,
  type FloorplanProject,
} from '../../types/floorplan';
import { resolveWallStrokeColor, wallLength } from '../canvas/geometry';
import { computeBrazilSunState } from '../sun/sunMath';
import { SunControlBar } from '../sun/SunControlBar';
import { useFloorplanStore } from '../../store/useFloorplanStore';
import { buildFurnitureMesh } from './furniture3D';
import { buildRoofMesh } from './roof3D';
import {
  cmToMeters,
  computeProjectBoundingSphere,
  DOOR_HEIGHT_CM,
  getProjectCenterCm,
  HALF_WALL_HEIGHT_CM,
  sliceWallIntoSolidBoxes,
  toWorld3D,
  WINDOW_SILL_CM,
  WINDOW_TOP_CM,
} from './sceneMath';
import {
  buildSolidWallSegments3D,
  computeSmartSpawn3D,
  createAvatarMesh,
  DEFAULT_CAM_DIST,
  DOOR_PROXIMITY_M,
  EYE_HEIGHT_M,
  frameEase,
  HEAD_HEIGHT_M,
  MAX_CAM_DIST,
  MAX_PITCH_RAD,
  MIN_CAM_DIST,
  MIN_PITCH_RAD,
  raycastSpringArm,
  stepWalkPhysics,
  type AvatarController,
  type SolidSegment2D,
  type WalkInput,
  type WalkState,
} from './walkPhysics';
import { WalkHud, type PlayerPose2D } from './WalkHud';

CameraControls.install({ THREE });

type ViewMode = 'maquete' | 'meia-parede' | 'passear';

interface InteractiveDoor {
  x: number;
  z: number;
  kind: 'swing' | 'double' | 'slide' | 'garage';
  pivotA?: THREE.Group;
  pivotB?: THREE.Group;
  panel?: THREE.Mesh;
  baseX?: number;
  baseY?: number;
  openRotA?: number;
  openRotB?: number;
  slideDist?: number;
  liftDist?: number;
  openFactor: number;
}

interface Maquete3DModalProps {
  project: FloorplanProject;
  tema: 'papel' | 'escuro';
  onClose: () => void;
}

function disposeObjectTree(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material?.dispose();
      }
    }
  });
}

function createWebGLSafe(canvas: HTMLCanvasElement): THREE.WebGLRenderer | null {
  try {
    return new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
  } catch {
    return null;
  }
}

export default function Maquete3DModal({
  project,
  tema,
  onClose,
}: Maquete3DModalProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const groundMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const sceneGroupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<CameraControls | null>(null);
  const avatarRef = useRef<AvatarController | null>(null);
  const interactiveDoorsRef = useRef<InteractiveDoor[]>([]);
  const solidSegmentsRef = useRef<SolidSegment2D[]>([]);

  const modeRef = useRef<ViewMode>('maquete');
  const firstPersonRef = useRef(false);
  const runningRef = useRef(false);
  const flyingRef = useRef(false);
  const camDistRef = useRef(DEFAULT_CAM_DIST);
  const smoothCamDistRef = useRef(DEFAULT_CAM_DIST);

  const walkStateRef = useRef<WalkState>({
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    yaw: 0,
    pitch: -0.14,
    grounded: true,
    flying: false,
  });
  const walkInputRef = useRef<WalkInput>({
    moveX: 0,
    moveForward: 0,
    run: false,
    jumpPressed: false,
    descendPressed: false,
  });

  const northAngleDeg = useFloorplanStore((s) => s.northAngleDeg);
  const rotateNorth45 = useFloorplanStore((s) => s.rotateNorth45);
  const roof = useFloorplanStore((s) => s.roof);
  const setRoof = useFloorplanStore((s) => s.setRoof);

  const [mode, setMode] = useState<ViewMode>('maquete');
  const [webglError, setWebglError] = useState(false);
  const [photoMsg, setPhotoMsg] = useState('');
  const [sunOpen, setSunOpen] = useState(false);
  const [roofOpen, setRoofOpen] = useState(false);
  const [sunHour, setSunHour] = useState(10);
  const [sunPlaying, setSunPlaying] = useState(false);

  const [firstPerson, setFirstPerson] = useState(false);
  const [running, setRunning] = useState(false);
  const [flying, setFlying] = useState(false);
  const [playerPose, setPlayerPose] = useState<PlayerPose2D>({ x: 0, z: 0, yaw: 0 });

  const isDark = tema === 'escuro';
  const centerCm = useMemo(() => getProjectCenterCm(project), [project]);

  const applyCameraForMode = useCallback(
    (nextMode: ViewMode, instant = false) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const sphere = computeProjectBoundingSphere(project);
      if (nextMode === 'passear') {
        controls.enabled = false;
        const aspect = Math.max(0.35, camera.aspect || 1);
        camera.fov = aspect < 0.85 ? 82 : 70;
        camera.updateProjectionMatrix();

        const spawn = computeSmartSpawn3D(project, centerCm);
        walkStateRef.current = {
          x: spawn.x,
          y: 0,
          z: spawn.z,
          vy: 0,
          yaw: spawn.yaw,
          pitch: -0.14,
          grounded: true,
          flying: flyingRef.current,
        };
        camDistRef.current = DEFAULT_CAM_DIST;
        smoothCamDistRef.current = DEFAULT_CAM_DIST;
        setPlayerPose({ x: spawn.x, z: spawn.z, yaw: spawn.yaw });
      } else {
        controls.enabled = true;
        camera.fov = 48;
        camera.updateProjectionMatrix();

        // Enquadra confortavelmente com margem generosa em celular em pé e deitado
        const halfW = sphere.widthM / 2 + 1.2;
        const halfD = sphere.depthM / 2 + 1.2;
        const targetY = sphere.center.y * 0.4;
        const box = new THREE.Box3(
          new THREE.Vector3(-halfW, 0, -halfD),
          new THREE.Vector3(halfW, sphere.heightM * (nextMode === 'meia-parede' ? 0.5 : 1), halfD),
        );

        const dir = new THREE.Vector3(
          0.68,
          nextMode === 'meia-parede' ? 0.72 : 0.62,
          0.82,
        ).normalize();
        const dist = Math.max(9, sphere.radius * 2.1);

        void controls.setLookAt(
          sphere.center.x + dir.x * dist,
          Math.max(3.5, targetY + dir.y * dist),
          sphere.center.z + dir.z * dist,
          sphere.center.x,
          targetY,
          sphere.center.z,
          !instant,
        );
        void controls.fitToBox(box, !instant, {
          paddingTop: 1.6,
          paddingBottom: 1.8,
          paddingLeft: 1.4,
          paddingRight: 1.4,
        });
      }
    },
    [centerCm, project],
  );

  // Constrói a cena 3D (pisos, paredes recortadas, portas/janelas interativas, móveis e telhado)
  const rebuildHouseGeometry = useCallback(
    (activeMode: ViewMode) => {
      const root = sceneGroupRef.current;
      if (!root) return;

      while (root.children.length > 0) {
        const child = root.children[0];
        disposeObjectTree(child);
        root.remove(child);
      }
      interactiveDoorsRef.current = [];
      solidSegmentsRef.current = buildSolidWallSegments3D(project.walls, project.openings, centerCm);

      const sphere = computeProjectBoundingSphere(project);
      const maxWallH =
        activeMode === 'meia-parede' ? HALF_WALL_HEIGHT_CM : project.heightCm || 280;

      // Base/terreno elegante estilo maquete arquitetônica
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
      root.add(baseMesh);

      // Grade sutil na base
      const gridSize = Math.ceil(Math.max(baseW, baseD));
      const grid = new THREE.GridHelper(
        gridSize,
        gridSize,
        isDark ? 0x68b0d8 : 0xbab09e,
        isDark ? 0x264866 : 0xd9d2c4,
      );
      grid.position.y = -0.005;
      root.add(grid);

      // Pisos reais dos cômodos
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
        const matInfo = FLOOR_MATERIAL_INFO[room.floorMaterial];
        const floorMat = new THREE.MeshStandardMaterial({
          color: isDark ? matInfo.fillEscuro : matInfo.fillPapel,
          roughness: room.floorMaterial === 'agua-piscina' ? 0.16 : 0.85,
          metalness: room.floorMaterial === 'agua-piscina' ? 0.18 : 0.02,
          side: THREE.DoubleSide,
        });
        const floorMesh = new THREE.Mesh(floorGeo, floorMat);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.y = 0.008;
        floorMesh.receiveShadow = true;
        root.add(floorMesh);
      }

      // Paredes recortadas com vãos reais
      const defaultWallColor = isDark ? '#DCE6EE' : '#F6F3EC';
      const capColor = isDark ? '#68B0D8' : '#2B2D2F';
      const wallMat = new THREE.MeshStandardMaterial({ color: defaultWallColor, roughness: 0.82 });
      const wallCapMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.7 });
      const doorLeafMat = new THREE.MeshStandardMaterial({ color: '#C29A6D', roughness: 0.65 });
      const gateMetalMat = new THREE.MeshStandardMaterial({
        color: isDark ? '#6B7E8C' : '#4A5560',
        roughness: 0.42,
        metalness: 0.55,
      });
      const windowGlassMat = new THREE.MeshPhysicalMaterial({
        color: '#A9DFF4',
        transparent: true,
        opacity: 0.36,
        roughness: 0.08,
        metalness: 0.1,
        reflectivity: 0.85,
      });
      const windowFrameMat = new THREE.MeshStandardMaterial({
        color: isDark ? '#68B0D8' : '#1D4E6B',
        roughness: 0.45,
        metalness: 0.25,
      });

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

          const segmentMat = wallMat.clone();
          segmentMat.color.set(resolvedWallColor);

          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(segLenM, segHM, thicknessM),
            segmentMat,
          );
          mesh.position.set(midPt.x, cmToMeters(sb.yBottomCm) + segHM / 2, midPt.z);
          mesh.rotation.y = -angle;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          root.add(mesh);

          if (activeMode === 'meia-parede' && sb.yTopCm >= maxWallH - 1) {
            const cap = new THREE.Mesh(
              new THREE.BoxGeometry(segLenM + 0.005, 0.04, thicknessM + 0.01),
              wallCapMat.clone(),
            );
            cap.position.set(midPt.x, cmToMeters(sb.yTopCm) + 0.02, midPt.z);
            cap.rotation.y = -angle;
            root.add(cap);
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
          if (isWindowOpening(op.type)) {
            const sillCm = op.type === 'janela-alta' ? 155 : WINDOW_SILL_CM;
            const bottom = cmToMeters(Math.min(sillCm, maxWallH));
            const top = cmToMeters(Math.min(WINDOW_TOP_CM, maxWallH));
            const winH = Math.max(0.05, top - bottom);
            if (maxWallH > sillCm + 5) {
              const glass = new THREE.Mesh(
                new THREE.BoxGeometry(opW, winH, 0.04),
                windowGlassMat.clone(),
              );
              glass.position.set(0, bottom + winH / 2, 0);
              opGroup.add(glass);

              const bar = new THREE.Mesh(
                new THREE.BoxGeometry(opW, 0.04, 0.07),
                windowFrameMat.clone(),
              );
              bar.position.set(0, bottom + 0.02, 0);
              opGroup.add(bar);
            }
          } else if (op.type === 'vao-aberto') {
            // Passagem aberta: sem folha!
          } else if (op.type === 'porta-dupla' || op.type === 'portao-duplo') {
            const leafH = cmToMeters(Math.min(op.heightCm || DOOR_HEIGHT_CM, maxWallH));
            const mat = op.type === 'portao-duplo' ? gateMetalMat : doorLeafMat;
            const halfW = opW / 2;

            const pivotA = new THREE.Group();
            pivotA.position.set(-halfW, leafH / 2, 0);
            const leafA = new THREE.Mesh(new THREE.BoxGeometry(halfW - 0.01, leafH, 0.045), mat.clone());
            leafA.position.set(halfW / 2, 0, 0);
            pivotA.add(leafA);
            const openRotA = (Math.PI / 2) * 0.85 * op.swingSide;
            pivotA.rotation.y = openRotA * initialOpen;
            opGroup.add(pivotA);

            const pivotB = new THREE.Group();
            pivotB.position.set(halfW, leafH / 2, 0);
            const leafB = new THREE.Mesh(new THREE.BoxGeometry(halfW - 0.01, leafH, 0.045), mat.clone());
            leafB.position.set(-halfW / 2, 0, 0);
            pivotB.add(leafB);
            const openRotB = -(Math.PI / 2) * 0.85 * op.swingSide;
            pivotB.rotation.y = openRotB * initialOpen;
            opGroup.add(pivotB);

            interactiveDoorsRef.current.push({
              x: opCenter.x,
              z: opCenter.z,
              kind: 'double',
              pivotA,
              pivotB,
              openRotA,
              openRotB,
              openFactor: initialOpen,
            });
          } else if (op.type === 'porta-correr' || op.type === 'portao-correr') {
            const leafH = cmToMeters(Math.min(op.heightCm || DOOR_HEIGHT_CM, maxWallH));
            const mat = op.type === 'portao-correr' ? gateMetalMat : windowGlassMat;
            const panel = new THREE.Mesh(new THREE.BoxGeometry(opW * 0.6, leafH, 0.05), mat.clone());
            const baseX = -opW * 0.2;
            const slideDist = opW * 0.42;
            panel.position.set(baseX + slideDist * initialOpen, leafH / 2, 0.03);
            opGroup.add(panel);

            interactiveDoorsRef.current.push({
              x: opCenter.x,
              z: opCenter.z,
              kind: 'slide',
              panel,
              baseX,
              slideDist,
              openFactor: initialOpen,
            });
          } else if (op.type === 'portao-garagem') {
            const leafH = cmToMeters(Math.min(op.heightCm || 220, maxWallH));
            const panel = new THREE.Mesh(
              new THREE.BoxGeometry(opW, leafH, 0.06),
              gateMetalMat.clone(),
            );
            const baseY = leafH / 2;
            const liftDist = leafH * 0.86;
            panel.position.set(0, baseY + liftDist * initialOpen, 0);
            opGroup.add(panel);

            interactiveDoorsRef.current.push({
              x: opCenter.x,
              z: opCenter.z,
              kind: 'garage',
              panel,
              baseY,
              liftDist,
              openFactor: initialOpen,
            });
          } else {
            // porta, porta-pivotante, portao-social
            const leafH = cmToMeters(Math.min(op.heightCm || DOOR_HEIGHT_CM, maxWallH));
            const mat = op.type === 'portao-social' ? gateMetalMat : doorLeafMat;
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(opW, leafH, 0.045), mat.clone());
            const hingeX = (-opW / 2) * op.hingeSide;
            const swingPivot = new THREE.Group();
            swingPivot.position.set(hingeX, leafH / 2, 0);
            leaf.position.set((opW / 2) * op.hingeSide, 0, 0);
            swingPivot.add(leaf);
            const openRotA = (Math.PI / 2) * 0.88 * op.swingSide * op.hingeSide;
            swingPivot.rotation.y = openRotA * initialOpen;
            opGroup.add(swingPivot);

            interactiveDoorsRef.current.push({
              x: opCenter.x,
              z: opCenter.z,
              kind: 'swing',
              pivotA: swingPivot,
              openRotA,
              openFactor: initialOpen,
            });
          }
          root.add(opGroup);
        }
      }

      // 280+ móveis low-poly em escala real
      for (const item of project.furniture) {
        const pos = toWorld3D({ x: item.x, y: item.y }, centerCm);
        const meshGroup = buildFurnitureMesh(item);
        meshGroup.position.set(pos.x, 0.01, pos.z);
        root.add(meshGroup);
      }

      // Telhado visível em Maquete e por dentro em Passear (oculto em Corte!)
      if (activeMode === 'maquete' || activeMode === 'passear') {
        const roofGroup = buildRoofMesh({ ...project, roof }, centerCm);
        if (roofGroup) {
          root.add(roofGroup);
        }
      }

      wallMat.dispose();
      wallCapMat.dispose();
      doorLeafMat.dispose();
      gateMetalMat.dispose();
      windowGlassMat.dispose();
      windowFrameMat.dispose();
    },
    [centerCm, isDark, project, roof],
  );

  // Inicialização única do Three.js + limpeza rigorosa ao fechar
  useEffect(() => {
    const container = mountRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const renderer = createWebGLSafe(canvas);
    if (!renderer) {
      setWebglError(true);
      return;
    }

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(200, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    const initialBg = isDark ? '#13293D' : '#ECE7DC';
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.Fog(initialBg, 28, 82);
    sceneRef.current = scene;

    // Ambiente de estúdio leve em memória (reflexos vivos em vidros, piscina e carros)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 160);
    cameraRef.current = camera;

    const controls = new CameraControls(camera, canvas);
    controls.smoothTime = 0.22;
    controls.draggingSmoothTime = 0.14;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 1.8;
    controls.maxDistance = 68;
    controlsRef.current = controls;

    // Iluminação de estúdio + Sol real do Brasil
    const hemi = new THREE.HemisphereLight(
      isDark ? '#C8E0F4' : '#FFFDF8',
      isDark ? '#1B3650' : '#C9BFA9',
      isDark ? 0.92 : 1.08,
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF7E8', isDark ? 1.05 : 1.35);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 52;
    const d = 16;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);
    sunLightRef.current = sun;

    // Chão amplo suave ao redor da maquete (elimina vazio ao olhar pela janela no Passear)
    const groundGeo = new THREE.CircleGeometry(68, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: isDark ? '#0F2233' : '#DFD9CC',
      roughness: 0.98,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.19;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);
    groundMatRef.current = groundMat;

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);
    sceneGroupRef.current = rootGroup;

    // Bonequinho arquiteto low-poly (visível apenas em 3ª pessoa no modo Passear)
    const avatar = createAvatarMesh();
    avatar.group.visible = false;
    scene.add(avatar.group);
    avatarRef.current = avatar;

    rebuildHouseGeometry(modeRef.current);
    applyCameraForMode(modeRef.current, true);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastPoseEmit = 0;

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (modeRef.current === 'passear') {
        const st = walkStateRef.current;
        st.flying = flyingRef.current;
        const speed = stepWalkPhysics(st, walkInputRef.current, dt, solidSegmentsRef.current);

        // Bonequinho animado
        avatar.group.position.set(st.x, st.y, st.z);
        avatar.group.rotation.y = st.yaw;
        avatar.group.visible = !firstPersonRef.current;
        avatar.updateAnimation(speed, st.grounded, elapsed, dt);

        // Câmera 1ª ou 3ª pessoa com Spring-Arm anti-parede
        const cosP = Math.cos(st.pitch);
        const sinP = Math.sin(st.pitch);
        if (firstPersonRef.current) {
          const fwdX = -Math.sin(st.yaw) * cosP;
          const fwdY = sinP;
          const fwdZ = -Math.cos(st.yaw) * cosP;
          camera.position.set(st.x, st.y + EYE_HEIGHT_M, st.z);
          camera.lookAt(st.x + fwdX * 5, st.y + EYE_HEIGHT_M + fwdY * 5, st.z + fwdZ * 5);
        } else {
          const backX = Math.sin(st.yaw) * cosP;
          const backZ = Math.cos(st.yaw) * cosP;
          const targetY = st.y + HEAD_HEIGHT_M;
          const safeDist = raycastSpringArm(
            st.x,
            st.z,
            backX,
            backZ,
            camDistRef.current,
            solidSegmentsRef.current,
          );
          smoothCamDistRef.current += (safeDist - smoothCamDistRef.current) * frameEase(0.24, dt);
          const dist = smoothCamDistRef.current;
          const camX = st.x + backX * dist;
          const camZ = st.z + backZ * dist;
          const camY = Math.max(0.28, targetY - sinP * dist + 0.32);
          camera.position.set(camX, camY, camZ);
          camera.lookAt(st.x, targetY - 0.14, st.z);
        }

        // Portas e portões abrem automaticamente ao chegar perto!
        const doorK = frameEase(0.14, dt);
        for (const door of interactiveDoorsRef.current) {
          const distToPlayer = Math.hypot(door.x - st.x, door.z - st.z);
          const targetOpen = distToPlayer <= DOOR_PROXIMITY_M ? 1 : 0;
          door.openFactor += (targetOpen - door.openFactor) * doorK;

          if (door.kind === 'swing' && door.pivotA && door.openRotA !== undefined) {
            door.pivotA.rotation.y = door.openRotA * door.openFactor;
          } else if (door.kind === 'double' && door.pivotA && door.pivotB) {
            door.pivotA.rotation.y = (door.openRotA ?? 0) * door.openFactor;
            door.pivotB.rotation.y = (door.openRotB ?? 0) * door.openFactor;
          } else if (door.kind === 'slide' && door.panel && door.baseX !== undefined) {
            door.panel.position.x = door.baseX + (door.slideDist ?? 0) * door.openFactor;
          } else if (door.kind === 'garage' && door.panel && door.baseY !== undefined) {
            door.panel.position.y = door.baseY + (door.liftDist ?? 0) * door.openFactor;
          }
        }

        // Atualiza mini-mapa (~15 Hz para poupar bateria no Galaxy S20)
        if (elapsed - lastPoseEmit >= 0.065) {
          lastPoseEmit = elapsed;
          setPlayerPose({ x: st.x, z: st.z, yaw: st.yaw });
        }
      } else {
        avatar.group.visible = false;
        controls.update(dt);
      }

      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(animate);

    const ro = new ResizeObserver(() => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(200, mountRef.current.clientWidth);
      const h = Math.max(200, mountRef.current.clientHeight);
      cameraRef.current.aspect = w / h;
      if (modeRef.current === 'passear') {
        cameraRef.current.fov = w / h < 0.85 ? 82 : 70;
      }
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h, false);
    });
    ro.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      disposeObjectTree(rootGroup);
      disposeObjectTree(avatar.group);
      groundGeo.dispose();
      groundMat.dispose();
      envRT.dispose();
      pmrem.dispose();
      scene.environment = null;
      scene.clear();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      sunLightRef.current = null;
      groundMatRef.current = null;
      sceneGroupRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      avatarRef.current = null;
    };
  }, [applyCameraForMode, isDark, rebuildHouseGeometry]);

  // Atualiza posição do Sol, cor do céu, névoa e sombras em tempo real
  useEffect(() => {
    const sun = sunLightRef.current;
    const scene = sceneRef.current;
    if (!sun || !scene) return;

    const state = computeBrazilSunState(sunHour, northAngleDeg);
    const radius = 22;
    sun.position.set(
      state.direction3D.x * radius,
      Math.max(2.5, state.direction3D.y * radius),
      state.direction3D.z * radius,
    );
    sun.color.set(state.lightColor);
    sun.intensity = isDark ? state.intensity * 0.85 : state.intensity;
    const skyHex = isDark ? state.skyColorEscuro : state.skyColorPapel;
    scene.background = new THREE.Color(skyHex);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.set(skyHex);
    }
    if (groundMatRef.current) {
      groundMatRef.current.color.set(skyHex).multiplyScalar(isDark ? 0.86 : 0.94);
    }
  }, [isDark, northAngleDeg, sunHour]);

  // Animação suave da passagem do dia (6h -> 18h)
  useEffect(() => {
    if (!sunPlaying) return;
    const id = window.setInterval(() => {
      setSunHour((prev) => (prev >= 18 ? 6 : Number((prev + 0.1).toFixed(2))));
    }, 80);
    return () => window.clearInterval(id);
  }, [sunPlaying]);

  const handleModeChange = (nextMode: ViewMode) => {
    modeRef.current = nextMode;
    setMode(nextMode);
    if (nextMode !== 'passear') {
      walkInputRef.current.moveX = 0;
      walkInputRef.current.moveForward = 0;
      walkInputRef.current.jumpPressed = false;
      walkInputRef.current.descendPressed = false;
    } else {
      setRoofOpen(false);
      setSunOpen(false);
    }
    rebuildHouseGeometry(nextMode);
    applyCameraForMode(nextMode);
  };

  const handleRotateLandscape = async () => {
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
      }
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation?.lock) {
        await orientation.lock('landscape');
      }
    } catch {
      // Fallback silencioso caso o navegador exija virar o celular manualmente
    }
  };

  const handlePhoto3D = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setPhotoMsg('');

    try {
      const dataUrl = canvas.toDataURL('image/png');
      const fileName = 'tracolab-maquete-3d.png';

      const { Capacitor } = await import('@capacitor/core');
      if (Capacitor.isNativePlatform()) {
        const [{ Filesystem, Directory }, { Share }] = await Promise.all([
          import('@capacitor/filesystem'),
          import('@capacitor/share'),
        ]);
        const base64Data = dataUrl.split(',')[1] ?? '';
        const saved = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
        });
        await Share.share({
          title: `TraçoLab 3D — ${project.nome}`,
          text: 'Olha a maquete 3D que eu fiz no TraçoLab!',
          url: saved.uri,
          dialogTitle: 'Compartilhar foto 3D',
        });
        setPhotoMsg('Foto 3D compartilhada!');
        return;
      }

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = fileName;
      link.click();
      setPhotoMsg('Foto 3D salva no aparelho!');
      window.setTimeout(() => setPhotoMsg(''), 2500);
    } catch {
      setPhotoMsg('Não foi possível salvar a foto agora.');
    }
  };

  const handleMoveInput = useCallback((moveX: number, moveForward: number) => {
    walkInputRef.current.moveX = moveX;
    walkInputRef.current.moveForward = moveForward;
  }, []);

  const handleLookDelta = useCallback((dYaw: number, dPitch: number) => {
    const st = walkStateRef.current;
    st.yaw += dYaw;
    st.pitch = Math.max(MIN_PITCH_RAD, Math.min(MAX_PITCH_RAD, st.pitch + dPitch));
  }, []);

  const handlePinchZoom = useCallback((deltaDistM: number) => {
    camDistRef.current = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, camDistRef.current + deltaDistM));
  }, []);

  const handleJumpChange = useCallback((pressed: boolean) => {
    walkInputRef.current.jumpPressed = pressed;
  }, []);

  const handleDescendChange = useCallback((pressed: boolean) => {
    walkInputRef.current.descendPressed = pressed;
  }, []);

  const handleToggleRun = useCallback(() => {
    setRunning((prev) => {
      const next = !prev;
      runningRef.current = next;
      walkInputRef.current.run = next;
      return next;
    });
  }, []);

  const handleToggleCamera = useCallback(() => {
    setFirstPerson((prev) => {
      const next = !prev;
      firstPersonRef.current = next;
      if (avatarRef.current) avatarRef.current.group.visible = !next;
      return next;
    });
  }, []);

  const handleToggleFly = useCallback(() => {
    setFlying((prev) => {
      const next = !prev;
      flyingRef.current = next;
      walkStateRef.current.flying = next;
      if (!next) {
        walkInputRef.current.descendPressed = false;
      }
      return next;
    });
  }, []);

  const handleTeleport = useCallback((target: { x: number; z: number }) => {
    const st = walkStateRef.current;
    st.x = target.x;
    st.z = target.z;
    st.y = 0;
    st.vy = 0;
    st.grounded = true;
    setPlayerPose({ x: st.x, z: st.z, yaw: st.yaw });
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Visualização em maquete 3D"
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: isDark ? '#13293D' : '#ECE7DC' }}
    >
      {/* Topo compacto da maquete (cabe com folga em 390px em pé e deitado) */}
      <div
        className="pointer-events-none fixed top-0 right-0 left-0 z-20 flex items-center justify-between gap-1.5 px-2.5 py-1.5"
        style={{ paddingTop: 'max(0.45rem, env(safe-area-inset-top, 0px))' }}
      >
        <div
          className="pointer-events-auto flex min-w-0 max-w-[116px] items-center gap-1.5 rounded-2xl border px-2.5 py-2 shadow-sm backdrop-blur-md sm:max-w-xs"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
            borderColor: 'var(--borda)',
          }}
        >
          <Box className="h-4 w-4 shrink-0" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
          <span className="truncate text-[11px] font-bold sm:text-xs">{project.nome}</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1">
          {!webglError && (
            <>
              <button
                id="botao-telhado-3d"
                type="button"
                onClick={() => {
                  setRoofOpen((prev) => !prev);
                  setSunOpen(false);
                }}
                aria-pressed={roofOpen}
                aria-label="Opções de telhado"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl border px-2 text-[11px] font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor: roofOpen || (roof.visible && roof.style !== 'nenhum')
                    ? 'var(--primaria)'
                    : 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
                  borderColor: roofOpen || (roof.visible && roof.style !== 'nenhum')
                    ? 'var(--primaria)'
                    : 'var(--borda)',
                  color: roofOpen || (roof.visible && roof.style !== 'nenhum')
                    ? '#FFFFFF'
                    : 'var(--primaria)',
                }}
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden min-[420px]:inline">Telhado</span>
              </button>

              <button
                id="botao-sol-3d"
                type="button"
                onClick={() => {
                  setSunOpen((prev) => !prev);
                  setRoofOpen(false);
                }}
                aria-pressed={sunOpen}
                aria-label="Simulador de sol"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl border px-2 text-[11px] font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor: sunOpen
                    ? '#D95D39'
                    : 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
                  borderColor: sunOpen ? '#D95D39' : 'var(--borda)',
                  color: sunOpen ? '#FFFFFF' : 'var(--terracota)',
                }}
              >
                <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden min-[420px]:inline">Sol</span>
              </button>

              <button
                id="botao-deitar-3d"
                type="button"
                onClick={() => void handleRotateLandscape()}
                aria-label="Tela cheia deitada"
                title="Deitar tela"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl border px-2 text-[11px] font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
                  borderColor: 'var(--borda)',
                  color: 'var(--texto)',
                }}
              >
                <Smartphone className="h-4 w-4 shrink-0 rotate-90" aria-hidden="true" />
                <span className="hidden sm:inline">Deitar</span>
              </button>

              <button
                id="botao-foto-3d"
                type="button"
                onClick={() => void handlePhoto3D()}
                aria-label="Salvar foto 3D"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl px-2.5 text-[11px] font-bold whitespace-nowrap shadow-sm transition active:scale-95"
                style={{
                  backgroundColor: 'var(--terracota)',
                  color: '#FFFFFF',
                }}
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Foto</span>
              </button>
            </>
          )}

          <button
            id="botao-fechar-3d"
            type="button"
            onClick={onClose}
            aria-label="Voltar para a prancheta 2D"
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border shadow-sm backdrop-blur-md transition active:scale-95"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
              borderColor: 'var(--borda)',
              color: 'var(--texto)',
            }}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Área do canvas 3D */}
      <div ref={mountRef} className="relative h-full w-full flex-1">
        {webglError ? (
          <div className="flex h-full items-center justify-center p-6 text-center">
            <div className="card-papel max-w-sm rounded-3xl p-5">
              <p className="text-sm font-bold">Visualização 3D indisponível neste aparelho</p>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
                O navegador ou celular não conseguiu abrir a maquete 3D agora. Você pode continuar desenhando normalmente na prancheta 2D.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 w-full rounded-2xl py-2.5 text-xs font-bold"
                style={{ backgroundColor: 'var(--primaria)', color: '#FFFFFF' }}
              >
                Voltar para a prancheta
              </button>
            </div>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            className="block h-full w-full"
            style={{ touchAction: 'none' }}
            data-testid="maquete-3d-canvas"
          />
        )}

        {photoMsg && (
          <div
            className="pointer-events-none absolute top-16 left-1/2 z-30 -translate-x-1/2 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-md"
            style={{ backgroundColor: 'var(--musgo)', color: '#FFFFFF' }}
          >
            {photoMsg}
          </div>
        )}
      </div>

      {/* HUD estilo Roblox/Fortnite ativo no modo Passear */}
      {!webglError && mode === 'passear' && (
        <WalkHud
          project={project}
          centerCm={centerCm}
          playerPose={playerPose}
          firstPerson={firstPerson}
          running={running}
          flying={flying}
          isDark={isDark}
          onToggleCamera={handleToggleCamera}
          onToggleRun={handleToggleRun}
          onToggleFly={handleToggleFly}
          onJumpChange={handleJumpChange}
          onDescendChange={handleDescendChange}
          onMoveInput={handleMoveInput}
          onLookDelta={handleLookDelta}
          onPinchZoom={handlePinchZoom}
          onTeleport={handleTeleport}
        />
      )}

      {/* Barra inferior da maquete (compacta e adaptada para paisagem) */}
      {!webglError && (
        <div
          className="pointer-events-none fixed right-0 bottom-0 left-0 z-20 px-3"
          style={{ paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="pointer-events-auto mx-auto flex max-w-sm flex-col gap-2">
            {roofOpen && (
              <div className="card-papel flex flex-col gap-2 rounded-2xl p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">Telhado da casa</span>
                  <button
                    type="button"
                    onClick={() =>
                      setRoof({
                        visible: !roof.visible,
                        style: roof.style === 'nenhum' ? 'duas-aguas' : roof.style,
                      })
                    }
                    className="rounded-xl px-3 py-1.5 text-[11px] font-bold active:scale-95"
                    style={{
                      backgroundColor: roof.visible && roof.style !== 'nenhum' ? 'var(--musgo)' : 'var(--bg-app)',
                      color: roof.visible && roof.style !== 'nenhum' ? '#FFFFFF' : 'var(--texto)',
                      border: '1px solid var(--borda)',
                    }}
                  >
                    {roof.visible && roof.style !== 'nenhum' ? 'Ligado' : 'Desligado'}
                  </button>
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {ROOF_STYLES.map((st) => {
                    const active = roof.style === st.id && (st.id === 'nenhum' ? !roof.visible : roof.visible);
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() =>
                          setRoof({
                            style: st.id,
                            visible: st.id !== 'nenhum',
                          })
                        }
                        className="shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap active:scale-95"
                        style={{
                          backgroundColor: active ? 'var(--primaria)' : 'var(--bg-app)',
                          borderColor: active ? 'var(--primaria)' : 'var(--borda)',
                          color: active ? '#FFFFFF' : 'var(--texto)',
                        }}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {ROOF_COLOR_SWATCHES.map((sw) => {
                    const active = roof.color.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        aria-label={`Cor do telhado ${sw.label}`}
                        title={sw.label}
                        onClick={() => setRoof({ color: sw.hex, visible: true })}
                        className="h-8 w-8 shrink-0 rounded-full border-2 active:scale-95"
                        style={{
                          backgroundColor: sw.hex,
                          borderColor: active ? 'var(--terracota)' : 'rgba(0,0,0,0.2)',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {sunOpen && (
              <SunControlBar
                hour={sunHour}
                northAngleDeg={northAngleDeg}
                playing={sunPlaying}
                onHourChange={setSunHour}
                onTogglePlay={() => setSunPlaying((p) => !p)}
                onRotateNorth={rotateNorth45}
              />
            )}

            {/* 3 modos: Maquete / Corte / Passear */}
            <div
              className="grid grid-cols-3 gap-1.5 rounded-2xl border p-1 shadow-lg backdrop-blur-md"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 94%, transparent)',
                borderColor: 'var(--borda-forte)',
              }}
            >
              {(
                [
                  { id: 'maquete', label: 'Maquete', icon: Box },
                  { id: 'meia-parede', label: 'Corte', icon: Layers },
                  { id: 'passear', label: 'Passear', icon: Footprints },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    id={`modo-3d-${id}`}
                    type="button"
                    onClick={() => handleModeChange(id)}
                    aria-pressed={active}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold whitespace-nowrap transition active:scale-95"
                    style={{
                      backgroundColor: active ? 'var(--primaria)' : 'transparent',
                      color: active ? 'var(--primaria-texto)' : 'var(--texto-suave)',
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
