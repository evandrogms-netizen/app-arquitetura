import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import CameraControls from 'camera-controls';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  Camera,
  CloudUpload,
  Eye,
  EyeOff,
  Footprints,
  Home,
  Layers,
  Moon,
  Smartphone,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import {
  getProjectFloors,
  type FloorLevelNumber,
  type FloorplanProject,
} from '../../types/floorplan';
import { computeBrazilSunState } from '../sun/sunMath';
import { SunControlBar } from '../sun/SunControlBar';
import { useDriveSyncStore } from '../../store/useDriveSyncStore';
import { useFloorplanStore } from '../../store/useFloorplanStore';
import { saveBlobToDeviceFolder } from '../../utils/shareFile';
import {
  lockScreenOrientation,
  unlockScreenOrientation,
} from '../../utils/screenOrientation';
import { slugifyFileName } from '../../utils/text';
import {
  buildHouseGroup,
  disposeObjectTree,
  type InteractiveDoor,
  type ViewMode3D,
} from './houseBuilder3D';
import { disposeProceduralTextures } from './proceduralTextures';
import { RoofControlBar } from './RoofControlBar';
import {
  cmToMeters,
  computeProjectBoundingSphere,
  getProjectCenterCm,
} from './sceneMath';
import {
  computeSmartSpawn3D,
  computeSpringArmDistForFloor,
  createAvatarMesh,
  DEFAULT_CAM_DIST,
  evaluateStairTransitionY,
  EYE_HEIGHT_M,
  findMatchingStairZone,
  frameEase,
  HEAD_HEIGHT_M,
  loadAvatarColors,
  MAX_CAM_DIST,
  MAX_PITCH_RAD,
  MIN_CAM_DIST,
  MIN_PITCH_RAD,
  resolveSafeFloorPosition,
  saveAvatarColors,
  shouldOpenInteractiveDoor,
  shouldUnlockStairZone,
  smoothCameraLook,
  stepWalkPhysics,
  type AvatarColors,
  type AvatarController,
  type SolidSegment2D,
  type StairLockState,
  type StairTransitionState,
  type StairZone3D,
  type WalkInput,
  type WalkState,
} from './walkPhysics';
import { WalkHud, type PlayerPose2D } from './WalkHud';

CameraControls.install({ THREE });

function updateSkyDomeGradient(
  geo: THREE.SphereGeometry,
  topHex: string,
  horizonHex: string,
  bottomHex: string,
): void {
  const pos = geo.getAttribute('position');
  let col = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!col) {
    col = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
    geo.setAttribute('color', col);
  }
  const top = new THREE.Color(topHex);
  const horizon = new THREE.Color(horizonHex);
  const bottom = new THREE.Color(bottomHex);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 120; // -1..1
    if (ny >= 0) {
      const t = Math.pow(Math.min(1, ny), 0.65);
      tmp.copy(horizon).lerp(top, t);
    } else {
      const t = Math.min(1, -ny * 1.6);
      tmp.copy(horizon).lerp(bottom, t);
    }
    col.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  col.needsUpdate = true;
}

function applyEmissiveGlow(
  materials: readonly THREE.MeshStandardMaterial[],
  isNight: boolean,
): void {
  for (const mat of materials) {
    mat.emissive.set(isNight ? '#FFB866' : '#000000');
    mat.emissiveIntensity = isNight ? 0.78 : 0;
  }
}

interface Maquete3DModalProps {
  project: FloorplanProject;
  tema: 'papel' | 'escuro';
  onClose: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function createWebGLSafe(canvas: HTMLCanvasElement): THREE.WebGLRenderer | null {
  try {
    return new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'default',
    });
  } catch {
    return null;
  }
}

function exitFullscreenAndUnlock(): void {
  void unlockScreenOrientation();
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
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const interiorLightRef = useRef<THREE.PointLight | null>(null);
  const groundMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const sceneGroupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<CameraControls | null>(null);
  const avatarRef = useRef<AvatarController | null>(null);
  const interactiveDoorsRef = useRef<InteractiveDoor[]>([]);
  const solidSegmentsRef = useRef<SolidSegment2D[]>([]);
  const solidSegmentsByFloorRef = useRef<Record<number, SolidSegment2D[]>>({});
  const floorElevationsMRef = useRef<Record<number, number>>({ 1: 0 });
  const floorHeightsMRef = useRef<Record<number, number>>({ 1: cmToMeters(project.heightCm || 280) });
  const stairZonesRef = useRef<StairZone3D[]>([]);
  const waterTexturesRef = useRef<THREE.CanvasTexture[]>([]);
  const emissiveMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const skyDomeGeoRef = useRef<THREE.SphereGeometry | null>(null);
  const starsRef = useRef<THREE.Points | null>(null);
  const currentWalkFloorRef = useRef<FloorLevelNumber>(1);
  const stairTransitionRef = useRef<StairTransitionState | null>(null);
  const stairLockedRef = useRef<StairLockState | null>(null);

  const modeRef = useRef<ViewMode3D>('maquete');
  const firstPersonRef = useRef(false);
  const runningRef = useRef(false);
  const flyingRef = useRef(false);
  const camDistRef = useRef(DEFAULT_CAM_DIST);
  const smoothCamDistRef = useRef(DEFAULT_CAM_DIST);
  const needsRenderRef = useRef(true);
  const reducedMotionRef = useRef(prefersReducedMotion());
  const wallHeightMRef = useRef(cmToMeters(project.heightCm || 280));
  const lastEmittedPoseRef = useRef<PlayerPose2D>({ x: 0, z: 0, yaw: 0 });

  const walkStateRef = useRef<WalkState>({
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    yaw: 0,
    pitch: -0.14,
    grounded: true,
    flying: false,
    currentFloor: 1,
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
  const activeFloor = useFloorplanStore((s) => s.activeFloor);

  const [mode, setMode] = useState<ViewMode3D>('maquete');
  const [webglError, setWebglError] = useState(false);
  const [photoMsg, setPhotoMsg] = useState('');
  const [photoCanSendDrive, setPhotoCanSendDrive] = useState(false);
  const [photoDriveBusy, setPhotoDriveBusy] = useState(false);
  const lastPhotoRef = useRef<{ blob: Blob; fileName: string } | null>(null);
  const photoTimerRef = useRef<number | null>(null);
  const [sunOpen, setSunOpen] = useState(false);
  const [roofOpen, setRoofOpen] = useState(false);
  const [sunHour, setSunHour] = useState(10);
  const [sunPlaying, setSunPlaying] = useState(false);
  const [timePreset, setTimePreset] = useState<'manha' | 'tarde' | 'noite'>('manha');
  const timePresetRef = useRef(timePreset);
  useEffect(() => {
    timePresetRef.current = timePreset;
  }, [timePreset]);
  const [isLandscape, setIsLandscape] = useState(
    () => typeof window !== 'undefined' && window.innerWidth > window.innerHeight,
  );
  const [currentWalkFloor, setCurrentWalkFloor] = useState<FloorLevelNumber>(1);
  const [avatarColors, setAvatarColors] = useState<AvatarColors>(() => loadAvatarColors());
  const avatarColorsRef = useRef<AvatarColors>(avatarColors);
  const handleChangeAvatarColors = useCallback((next: AvatarColors) => {
    avatarColorsRef.current = next;
    setAvatarColors(next);
    saveAvatarColors(next);
    avatarRef.current?.setColors(next);
    needsRenderRef.current = true;
  }, []);

  const [firstPerson, setFirstPerson] = useState(false);
  const [running, setRunning] = useState(false);
  const [flying, setFlying] = useState(false);
  const [playerPose, setPlayerPose] = useState<PlayerPose2D>({ x: 0, z: 0, yaw: 0 });

  const isDark = tema === 'escuro';
  const centerCm = useMemo(
    () => getProjectCenterCm({ walls: project.walls, furniture: project.furniture }),
    [project.walls, project.furniture],
  );

  const projectRef = useRef(project);
  const centerCmRef = useRef(centerCm);
  useEffect(() => {
    projectRef.current = project;
    centerCmRef.current = centerCm;
    wallHeightMRef.current = cmToMeters(project.heightCm || 280);
  }, [project, centerCm]);

  const applyCameraForMode = useCallback(
    (nextMode: ViewMode3D, instant = false) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const proj = projectRef.current;
      const curCenter = centerCmRef.current;
      const sphere = computeProjectBoundingSphere(proj);

      if (nextMode === 'passear') {
        controls.enabled = false;
        const aspect = Math.max(0.35, camera.aspect || 1);
        camera.fov = aspect < 0.85 ? 82 : 70;
        camera.updateProjectionMatrix();

        const spawn = computeSmartSpawn3D(proj, curCenter, solidSegmentsRef.current);
        stairTransitionRef.current = null;
        stairLockedRef.current = null;
        currentWalkFloorRef.current = 1;
        setCurrentWalkFloor(1);
        walkStateRef.current = {
          x: spawn.x,
          y: 0,
          z: spawn.z,
          vx: 0,
          vz: 0,
          vy: 0,
          yaw: spawn.yaw,
          pitch: -0.14,
          targetYaw: spawn.yaw,
          targetPitch: -0.14,
          avatarYaw: spawn.yaw,
          grounded: true,
          flying: flyingRef.current,
          currentFloor: 1,
          coyoteTimer: 0.1,
          jumpBufferTimer: 0,
        };
        camDistRef.current = DEFAULT_CAM_DIST;
        smoothCamDistRef.current = DEFAULT_CAM_DIST;
        lastEmittedPoseRef.current = { x: spawn.x, z: spawn.z, yaw: spawn.yaw };
        setPlayerPose({ x: spawn.x, z: spawn.z, yaw: spawn.yaw });
      } else {
        controls.enabled = true;
        camera.fov = 48;
        camera.updateProjectionMatrix();

        const halfW = sphere.widthM / 2 + 1.2;
        const halfD = sphere.depthM / 2 + 1.2;
        const targetY = sphere.center.y * 0.4;
        const box = new THREE.Box3(
          new THREE.Vector3(-halfW, 0, -halfD),
          new THREE.Vector3(
            halfW,
            sphere.heightM * (nextMode === 'meia-parede' ? 0.5 : 1),
            halfD,
          ),
        );

        const dir = new THREE.Vector3(
          0.68,
          nextMode === 'meia-parede' ? 0.72 : 0.62,
          0.82,
        ).normalize();
        const dist = Math.max(9, sphere.radius * 2.1);
        const animateCam = !(instant || reducedMotionRef.current);

        // Define o ângulo de forma síncrona antes de enquadrar para evitar transições concorrentes
        void controls.setLookAt(
          sphere.center.x + dir.x * dist,
          Math.max(3.5, targetY + dir.y * dist),
          sphere.center.z + dir.z * dist,
          sphere.center.x,
          targetY,
          sphere.center.z,
          false,
        );
        void controls.fitToBox(box, animateCam, {
          paddingTop: 1.6,
          paddingBottom: 1.8,
          paddingLeft: 1.4,
          paddingRight: 1.4,
        });
      }

      needsRenderRef.current = true;
    },
    [],
  );

  // Mantém preferência de movimento reduzido sincronizada
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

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

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
      needsRenderRef.current = true;
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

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

    // Iluminação calibrada: céu quente + Sol com bias anti-artefato + preenchimento + luz interna
    const hemi = new THREE.HemisphereLight(
      isDark ? '#A7CBE8' : '#CFE6FA',
      isDark ? '#1B3650' : '#D9C8AA',
      isDark ? 0.72 : 0.88,
    );
    scene.add(hemi);
    hemiLightRef.current = hemi;

    const sun = new THREE.DirectionalLight('#FFF5DF', isDark ? 1.15 : 1.55);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 52;
    const d = 16;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);
    sunLightRef.current = sun;

    // Luz de preenchimento suave oposta ao sol (sem sombras, evita áreas lavadas/pretas)
    const fill = new THREE.DirectionalLight('#C7DEF5', isDark ? 0.34 : 0.42);
    fill.position.set(-14, 10, -10);
    scene.add(fill);
    fillLightRef.current = fill;

    // Luz interna quente para iluminar cômodos cobertos e modo Noite/Passear
    const interior = new THREE.PointLight('#FFE8C2', 1.6, 18, 1.5);
    interior.position.set(0, Math.max(1.8, wallHeightMRef.current - 0.35), 0);
    scene.add(interior);
    interiorLightRef.current = interior;

    // Domo de céu em gradiente leve (vertex colors, zero iluminação necessária)
    const skyDomeGeo = new THREE.SphereGeometry(120, 24, 16);
    updateSkyDomeGradient(
      skyDomeGeo,
      isDark ? '#1A3B5C' : '#7DB4E8',
      isDark ? '#13293D' : '#E8EEF2',
      isDark ? '#0D1E2E' : '#D6CFC0',
    );
    const skyDomeMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
    scene.add(skyDome);
    skyDomeGeoRef.current = skyDomeGeo;

    // ~180 estrelas leves visíveis apenas no modo Noite
    const starCount = 180;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      // Distribuição determinística no hemisfério superior
      const u = ((i * 73 + 19) % 1000) / 1000;
      const v = ((i * 197 + 41) % 1000) / 1000;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(0.12 + v * 0.88);
      const r = 108;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({
      color: '#F4F7FC',
      size: 1.5,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    const stars = new THREE.Points(starsGeo, starsMat);
    stars.visible = false;
    scene.add(stars);
    starsRef.current = stars;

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
    const avatar = createAvatarMesh(avatarColorsRef.current);
    avatar.group.visible = false;
    scene.add(avatar.group);
    avatarRef.current = avatar;

    applyCameraForMode(modeRef.current, true);
    needsRenderRef.current = true;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastPoseEmit = 0;

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      let shouldRender = needsRenderRef.current;

      if (modeRef.current === 'passear') {
        const st = walkStateRef.current;
        st.flying = flyingRef.current;
        const curFloor = currentWalkFloorRef.current;
        const activeSegments =
          solidSegmentsByFloorRef.current[curFloor] ?? solidSegmentsRef.current;
        const groundYM = floorElevationsMRef.current[curFloor] ?? 0;
        const curFloorH = floorHeightsMRef.current[curFloor] ?? wallHeightMRef.current;

        smoothCameraLook(st, dt, reducedMotionRef.current);
        const speed = stepWalkPhysics(
          st,
          walkInputRef.current,
          dt,
          activeSegments,
          groundYM,
          firstPersonRef.current,
        );

        // Transição suave entre andares ao caminhar por escadas ou elevadores (sem teleporte nem ping-pong)
        const activeTransition = stairTransitionRef.current;
        if (activeTransition) {
          if (st.flying) {
            stairTransitionRef.current = null;
          } else {
            activeTransition.elapsed += dt;
            const { y: interpY, done } = evaluateStairTransitionY(activeTransition);
            st.y = interpY;
            st.vy = 0;
            st.grounded = true;
            if (done) {
              const nextFloor = activeTransition.toFloor as FloorLevelNumber;
              currentWalkFloorRef.current = nextFloor;
              st.currentFloor = nextFloor;
              stairLockedRef.current = {
                x: activeTransition.zoneX,
                z: activeTransition.zoneZ,
                exitRadiusM: activeTransition.exitRadiusM,
              };
              stairTransitionRef.current = null;
              setCurrentWalkFloor(nextFloor);
            }
          }
        } else {
          const locked = stairLockedRef.current;
          if (locked && shouldUnlockStairZone(st.x, st.z, locked)) {
            stairLockedRef.current = null;
          }
          if (!stairLockedRef.current && !st.flying && stairZonesRef.current.length > 0 && speed > 0.25) {
            const match = findMatchingStairZone(st.x, st.z, curFloor, stairZonesRef.current);
            if (match) {
              const { zone, toFloor, targetY } = match;
              const duration = reducedMotionRef.current ? 0 : 0.48;
              const exitRadiusM = Math.max(zone.radiusM * 1.25, zone.radiusM + 0.35);
              if (duration === 0) {
                const nextFloor = toFloor as FloorLevelNumber;
                currentWalkFloorRef.current = nextFloor;
                st.currentFloor = nextFloor;
                st.y = targetY;
                st.vy = 0;
                st.grounded = true;
                stairLockedRef.current = {
                  x: zone.x,
                  z: zone.z,
                  exitRadiusM,
                };
                setCurrentWalkFloor(nextFloor);
              } else {
                stairTransitionRef.current = {
                  fromFloor: curFloor,
                  toFloor,
                  startY: st.y,
                  targetY,
                  elapsed: 0,
                  duration,
                  zoneX: zone.x,
                  zoneZ: zone.z,
                  exitRadiusM,
                };
              }
            }
          }
        }

        // Luz interna acompanha o cômodo e o andar atual sem alocar Vector3 por frame
        const interiorLight = interiorLightRef.current;
        if (interiorLight) {
          const lightY =
            (floorElevationsMRef.current[currentWalkFloorRef.current] ?? 0) +
            Math.max(1.8, curFloorH - 0.35);
          const lk = frameEase(0.18, dt);
          interiorLight.position.x += (st.x - interiorLight.position.x) * lk;
          interiorLight.position.y += (lightY - interiorLight.position.y) * lk;
          interiorLight.position.z += (st.z - interiorLight.position.z) * lk;
        }

        // Bonequinho animado (gira desacoplado da câmera em 3ª pessoa, estilo Roblox)
        avatar.group.position.set(st.x, st.y, st.z);
        avatar.group.rotation.y = st.avatarYaw ?? st.yaw;
        avatar.group.visible = !firstPersonRef.current;
        avatar.updateAnimation(speed, st.grounded, elapsed, dt, reducedMotionRef.current);

        // Câmera 1ª ou 3ª pessoa com Spring-Arm anti-parede do andar atual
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
          const safeDist = computeSpringArmDistForFloor(
            st.x,
            st.y,
            st.z,
            backX,
            backZ,
            camDistRef.current,
            groundYM,
            curFloorH,
            activeSegments,
          );
          smoothCamDistRef.current += (safeDist - smoothCamDistRef.current) * frameEase(0.24, dt);
          const dist = smoothCamDistRef.current;
          const camX = st.x + backX * dist;
          const camZ = st.z + backZ * dist;
          const camY = Math.max(groundYM + 0.28, targetY - sinP * dist + 0.32);
          camera.position.set(camX, camY, camZ);
          camera.lookAt(st.x, targetY - 0.14, st.z);
        }

        // Portas e portões abrem automaticamente apenas no andar atual
        const doorK = frameEase(0.14, dt);
        const doorFloorNow = currentWalkFloorRef.current;
        for (const door of interactiveDoorsRef.current) {
          const targetOpen = shouldOpenInteractiveDoor(
            door.floor,
            doorFloorNow,
            door.x,
            door.z,
            st.x,
            st.z,
            door.triggerRadius,
          )
            ? 1
            : 0;
          door.openFactor += (targetOpen - door.openFactor) * doorK;

          if (door.kind === 'swing' && door.pivotA && door.openRotA !== undefined) {
            door.pivotA.rotation.y = door.openRotA * door.openFactor;
          } else if (door.kind === 'double' && door.pivotA && door.pivotB) {
            door.pivotA.rotation.y = (door.openRotA ?? 0) * door.openFactor;
            door.pivotB.rotation.y = (door.openRotB ?? 0) * door.openFactor;
          } else if (door.kind === 'slide' && door.panel && door.baseX !== undefined) {
            door.panel.position.x = door.baseX + (door.slideDist ?? 0) * door.openFactor;
          } else if (door.kind === 'garage' && door.pivotA) {
            door.pivotA.rotation.x = (door.openRotA ?? -(Math.PI / 2) * 0.92) * door.openFactor;
          }
        }

        // Atualiza mini-mapa (~15 Hz) apenas quando o jogador realmente se moveu ou girou
        if (elapsed - lastPoseEmit >= 0.065) {
          lastPoseEmit = elapsed;
          const prev = lastEmittedPoseRef.current;
          if (
            Math.abs(st.x - prev.x) > 0.01 ||
            Math.abs(st.z - prev.z) > 0.01 ||
            Math.abs(st.yaw - prev.yaw) > 0.01
          ) {
            lastEmittedPoseRef.current = { x: st.x, z: st.z, yaw: st.yaw };
            setPlayerPose({ x: st.x, z: st.z, yaw: st.yaw });
          }
        }

        shouldRender = true;
      } else {
        avatar.group.visible = false;
        if (controls.update(dt)) {
          shouldRender = true;
        }
      }

      // Anima cáusticas da piscina somente se existir piscina na cena e movimento reduzido estiver desligado
      if (waterTexturesRef.current.length > 0 && !reducedMotionRef.current) {
        const ox = (elapsed * 0.045) % 1;
        const oy = (elapsed * 0.032) % 1;
        for (const tex of waterTexturesRef.current) {
          tex.offset.set(ox, oy);
        }
        shouldRender = true;
      }

      if (shouldRender) {
        needsRenderRef.current = false;
        renderer.render(scene, camera);
      }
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
      needsRenderRef.current = true;
    });
    ro.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      disposeObjectTree(rootGroup);
      disposeObjectTree(avatar.group);
      skyDomeGeo.dispose();
      skyDomeMat.dispose();
      starsGeo.dispose();
      starsMat.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      envRT.dispose();
      pmrem.dispose();
      scene.environment = null;
      scene.clear();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      hemiLightRef.current = null;
      sunLightRef.current = null;
      fillLightRef.current = null;
      interiorLightRef.current = null;
      groundMatRef.current = null;
      skyDomeGeoRef.current = null;
      starsRef.current = null;
      waterTexturesRef.current = [];
      emissiveMaterialsRef.current = [];
      sceneGroupRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      avatarRef.current = null;
      disposeProceduralTextures();
      exitFullscreenAndUnlock();
    };
    // Inicializa WebGL uma única vez no mount para evitar perda de contexto/câmera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyCameraForMode]);

  // Reconstrói apenas a geometria da casa sem reiniciar o contexto WebGL nem a câmera
  useEffect(() => {
    const root = sceneGroupRef.current;
    if (!root) return;

    while (root.children.length > 0) {
      const child = root.children[0];
      disposeObjectTree(child);
      root.remove(child);
    }

    const built = buildHouseGroup({
      project: {
        walls: project.walls,
        openings: project.openings,
        rooms: project.rooms,
        furniture: project.furniture,
        heightCm: project.heightCm,
        roof,
        floors: project.floors,
      },
      centerCm,
      roof,
      isDark,
      activeMode: mode,
      activeFloor,
    });

    root.add(built.group);
    interactiveDoorsRef.current = built.interactiveDoors;
    solidSegmentsRef.current = built.solidSegments;
    solidSegmentsByFloorRef.current = built.solidSegmentsByFloor;
    floorElevationsMRef.current = built.floorElevationsM;
    floorHeightsMRef.current = built.floorHeightsM;
    stairZonesRef.current = built.stairZones;
    waterTexturesRef.current = built.waterTextures;
    emissiveMaterialsRef.current = built.emissiveMaterials;

    const isNightNow = timePresetRef.current === 'noite';
    for (const mat of built.emissiveMaterials) {
      mat.emissive.set(isNightNow ? '#FFB866' : '#000000');
      mat.emissiveIntensity = isNightNow ? 0.78 : 0;
    }

    const sun = sunLightRef.current;
    if (sun) {
      const d = Math.max(14, built.sphere.radius * 1.45);
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.camera.far = Math.max(52, d * 3);
      sun.shadow.camera.updateProjectionMatrix();
    }

    needsRenderRef.current = true;
  }, [
    project.walls,
    project.openings,
    project.rooms,
    project.furniture,
    project.heightCm,
    project.floors,
    centerCm,
    roof,
    isDark,
    mode,
    activeFloor,
  ]);

  // Atualiza tema, posição do Sol, preenchimento, luzes internas (Dia/Noite), domo de céu, estrelas e névoa
  useEffect(() => {
    const sun = sunLightRef.current;
    const scene = sceneRef.current;
    const hemi = hemiLightRef.current;
    const fill = fillLightRef.current;
    const interior = interiorLightRef.current;
    if (!sun || !scene) return;

    const isNight = timePreset === 'noite';

    if (hemi) {
      if (isNight) {
        hemi.color.set('#3A5A80');
        hemi.groundColor.set('#0F1E2E');
        hemi.intensity = 0.42;
      } else {
        hemi.color.set(isDark ? '#A7CBE8' : '#CFE6FA');
        hemi.groundColor.set(isDark ? '#1B3650' : '#D9C8AA');
        hemi.intensity = isDark ? 0.72 : 0.88;
      }
    }

    const effectiveHour = isNight ? 18 : sunHour;
    const state = computeBrazilSunState(effectiveHour, northAngleDeg);
    const radius = 22;
    sun.position.set(
      state.direction3D.x * radius,
      Math.max(2.5, state.direction3D.y * radius),
      state.direction3D.z * radius,
    );

    if (isNight) {
      sun.color.set('#89A8D0');
      sun.intensity = 0.34;
    } else {
      sun.color.set(state.lightColor);
      sun.intensity = isDark ? state.intensity * 0.95 : state.intensity * 1.12;
    }

    if (fill) {
      fill.position.set(-sun.position.x * 0.65, 10, -sun.position.z * 0.65);
      fill.color.set(isNight ? '#2B4A6E' : timePreset === 'tarde' ? '#F3D2B3' : '#C7DEF5');
      fill.intensity = isNight ? 0.22 : isDark ? 0.34 : 0.44;
    }

    if (interior) {
      const coveredWalk = mode === 'passear' && roof.visible && roof.style !== 'nenhum';
      interior.color.set(isNight ? '#FFD89B' : '#FFF1D6');
      interior.intensity = isNight ? 5.2 : coveredWalk ? 3.2 : 1.4;
      interior.distance = isNight ? 24 : 18;
      if (mode !== 'passear') {
        interior.position.set(0, Math.max(1.8, wallHeightMRef.current - 0.35), 0);
      }
    }

    const skyHex = isNight
      ? '#102235'
      : isDark
        ? state.skyColorEscuro
        : state.skyColorPapel;
    const skyTopHex = isNight
      ? '#050C16'
      : timePreset === 'tarde'
        ? isDark
          ? '#263854'
          : '#5C7DA6'
        : isDark
          ? '#1A3B5C'
          : '#5E9EDB';
    const skyBottomHex = isNight ? '#0A1624' : isDark ? '#0D1E2E' : '#CFC7B8';

    if (skyDomeGeoRef.current) {
      updateSkyDomeGradient(skyDomeGeoRef.current, skyTopHex, skyHex, skyBottomHex);
    }
    if (starsRef.current) {
      starsRef.current.visible = isNight;
    }

    applyEmissiveGlow(emissiveMaterialsRef.current, isNight);

    if (scene.background instanceof THREE.Color) {
      scene.background.set(skyHex);
    } else {
      scene.background = new THREE.Color(skyHex);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.set(skyHex);
    }
    if (groundMatRef.current) {
      groundMatRef.current.color.set(skyHex).multiplyScalar(isNight ? 0.72 : isDark ? 0.86 : 0.94);
    }
    needsRenderRef.current = true;
  }, [isDark, mode, northAngleDeg, roof.style, roof.visible, sunHour, timePreset]);

  // Animação suave da passagem do dia (6h -> 18h)
  useEffect(() => {
    if (!sunPlaying) return;
    const id = window.setInterval(() => {
      setSunHour((prev) => (prev >= 18 ? 6 : Number((prev + 0.1).toFixed(2))));
    }, 80);
    return () => window.clearInterval(id);
  }, [sunPlaying]);

  // Sincroniza estado de tela cheia e fecha com a tecla Escape
  const handleClose = useCallback(() => {
    exitFullscreenAndUnlock();
    onClose();
  }, [onClose]);

  useEffect(() => {
    const syncOrientation = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    document.addEventListener('fullscreenchange', syncOrientation);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      document.removeEventListener('fullscreenchange', syncOrientation);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleClose]);

  const handleModeChange = (nextMode: ViewMode3D) => {
    modeRef.current = nextMode;
    setMode(nextMode);
    if (nextMode !== 'passear') {
      walkInputRef.current.moveX = 0;
      walkInputRef.current.moveForward = 0;
      walkInputRef.current.run = false;
      walkInputRef.current.autoSprint = false;
      walkInputRef.current.jumpPressed = false;
      walkInputRef.current.descendPressed = false;
      runningRef.current = false;
      setRunning(false);
    } else {
      setRoofOpen(false);
      setSunOpen(false);
    }
    applyCameraForMode(nextMode);
  };

  const handleRotateLandscape = async () => {
    const nextMode = isLandscape ? 'portrait' : 'landscape';
    const locked = await lockScreenOrientation(nextMode);
    if (locked) {
      setIsLandscape(nextMode === 'landscape');
    } else {
      setIsLandscape(window.innerWidth > window.innerHeight);
    }
  };

  const scheduleClearPhotoToast = useCallback((delayMs = 5000) => {
    if (photoTimerRef.current !== null) {
      window.clearTimeout(photoTimerRef.current);
    }
    photoTimerRef.current = window.setTimeout(() => {
      setPhotoMsg('');
      setPhotoCanSendDrive(false);
      photoTimerRef.current = null;
    }, delayMs);
  }, []);

  useEffect(() => {
    return () => {
      if (photoTimerRef.current !== null) {
        window.clearTimeout(photoTimerRef.current);
      }
    };
  }, []);

  const handlePhoto3D = async () => {
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!canvas || !renderer || !scene || !camera) return;
    setPhotoMsg('');
    setPhotoCanSendDrive(false);

    try {
      renderer.render(scene, camera);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((res) => {
          if (res) resolve(res);
          else reject(new Error('blob_failed'));
        }, 'image/png');
      });
      const fileName = `${slugifyFileName(project.nome, 'maquete')}-3d.png`;
      lastPhotoRef.current = { blob, fileName };

      const outcome = await saveBlobToDeviceFolder(blob, fileName, 'gallery', {
        title: `TraçoLab 3D — ${project.nome}`,
        text: 'Olha a maquete 3D que eu fiz no TraçoLab!',
        dialogTitle: 'Compartilhar foto 3D',
      });
      setPhotoMsg(
        outcome === 'saved-gallery'
          ? 'Foto salva na galeria!'
          : outcome === 'saved-documents'
            ? 'Foto salva em Documentos!'
            : outcome === 'shared'
              ? 'Foto pronta para compartilhar.'
              : 'Foto 3D salva no aparelho!',
      );
      setPhotoCanSendDrive(true);
      scheduleClearPhotoToast(5500);
    } catch {
      setPhotoMsg('Não foi possível salvar a foto agora.');
      setPhotoCanSendDrive(false);
      scheduleClearPhotoToast(3000);
    }
  };

  const handleSendPhotoToDrive = async () => {
    const last = lastPhotoRef.current;
    if (!last || photoDriveBusy) return;
    if (photoTimerRef.current !== null) {
      window.clearTimeout(photoTimerRef.current);
      photoTimerRef.current = null;
    }
    setPhotoDriveBusy(true);
    setPhotoMsg('Enviando foto pro Drive...');
    try {
      const res = await useDriveSyncStore
        .getState()
        .uploadSheet(last.blob, last.fileName, 'image/png');
      setPhotoMsg(res.message);
      setPhotoCanSendDrive(false);
    } catch {
      setPhotoMsg('Não foi possível enviar a foto pro Drive.');
      setPhotoCanSendDrive(false);
    } finally {
      setPhotoDriveBusy(false);
      scheduleClearPhotoToast(3500);
    }
  };

  const handleMoveInput = useCallback((moveX: number, moveForward: number, autoSprint = false) => {
    walkInputRef.current.moveX = moveX;
    walkInputRef.current.moveForward = moveForward;
    walkInputRef.current.autoSprint = autoSprint;
  }, []);

  const handleLookDelta = useCallback((dYaw: number, dPitch: number) => {
    const st = walkStateRef.current;
    const nextYaw = (st.targetYaw ?? st.yaw) + dYaw;
    const nextPitch = Math.max(
      MIN_PITCH_RAD,
      Math.min(MAX_PITCH_RAD, (st.targetPitch ?? st.pitch) + dPitch),
    );
    st.targetYaw = nextYaw;
    st.targetPitch = nextPitch;
    if (reducedMotionRef.current) {
      st.yaw = nextYaw;
      st.pitch = nextPitch;
    }
  }, []);

  const handlePinchZoom = useCallback((deltaDistM: number) => {
    camDistRef.current = Math.max(
      MIN_CAM_DIST,
      Math.min(MAX_CAM_DIST, camDistRef.current + deltaDistM),
    );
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

  const handleTeleport = useCallback(
    (target: { x: number; z: number }, floorLevel?: FloorLevelNumber) => {
      const nextFloor = floorLevel ?? currentWalkFloorRef.current;
      const groundYM = floorElevationsMRef.current[nextFloor] ?? 0;
      const targetSegments =
        solidSegmentsByFloorRef.current[nextFloor] ?? solidSegmentsRef.current;
      const targetFloorData = getProjectFloors(projectRef.current).find(
        (f) => f.level === nextFloor,
      );
      const safePos = resolveSafeFloorPosition(
        target,
        targetFloorData?.rooms ?? [],
        centerCmRef.current,
        targetSegments,
      );

      stairTransitionRef.current = null;
      stairLockedRef.current = null;
      currentWalkFloorRef.current = nextFloor;
      setCurrentWalkFloor(nextFloor);
      const st = walkStateRef.current;
      st.x = safePos.x;
      st.z = safePos.z;
      st.y = groundYM;
      st.vy = 0;
      st.grounded = true;
      st.currentFloor = nextFloor;
      const pose = { x: st.x, z: st.z, yaw: st.yaw };
      lastEmittedPoseRef.current = pose;
      setPlayerPose(pose);
    },
    [],
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Visualização em maquete 3D"
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: isDark ? '#13293D' : '#ECE7DC' }}
    >
      {/* Topo compacto da maquete (máximo 5 botões confortáveis em 360px/390px) */}
      <div
        className="pointer-events-none fixed top-0 right-0 left-0 z-20 flex items-center justify-between gap-1.5 px-2.5 py-1.5"
        style={{ paddingTop: 'max(0.45rem, env(safe-area-inset-top, 0px))' }}
      >
        <div
          className="pointer-events-auto hidden min-w-0 max-w-xs items-center gap-1.5 rounded-2xl border px-2.5 py-2 shadow-sm backdrop-blur-md sm:flex"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
            borderColor: 'var(--borda)',
          }}
        >
          <Box className="h-4 w-4 shrink-0" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
          <span className="truncate text-xs font-bold">{project.nome}</span>
        </div>

        <div className="pointer-events-auto ml-auto flex items-center gap-1.5">
          {!webglError && (
            <>
              {/* 1. Mostrar / Esconder telhado */}
              <button
                id="botao-visibilidade-telhado-3d"
                type="button"
                onClick={() => {
                  const hasRoofStyle = roof.style !== 'nenhum';
                  if (roof.visible && hasRoofStyle) {
                    setRoof({ ...roof, visible: false });
                  } else {
                    setRoof({
                      ...roof,
                      style: hasRoofStyle ? roof.style : 'duas-aguas',
                      visible: true,
                    });
                  }
                }}
                aria-pressed={roof.visible && roof.style !== 'nenhum'}
                aria-label={
                  roof.visible && roof.style !== 'nenhum'
                    ? 'Esconder telhado'
                    : 'Mostrar telhado'
                }
                title={
                  roof.visible && roof.style !== 'nenhum'
                    ? 'Esconder telhado'
                    : 'Mostrar telhado'
                }
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-2xl border px-2.5 text-[11px] font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor:
                    roof.visible && roof.style !== 'nenhum'
                      ? 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)'
                      : 'var(--musgo)',
                  borderColor:
                    roof.visible && roof.style !== 'nenhum'
                      ? 'var(--borda)'
                      : 'var(--musgo)',
                  color:
                    roof.visible && roof.style !== 'nenhum'
                      ? 'var(--primaria)'
                      : '#FFFFFF',
                }}
              >
                {roof.visible && roof.style !== 'nenhum' ? (
                  <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden min-[520px]:inline">
                  {roof.visible && roof.style !== 'nenhum' ? 'Esconder' : 'Telhado'}
                </span>
              </button>

              {/* 2. Dia / Noite (Manhã / Tarde / Noite) */}
              <button
                id="botao-periodo-3d"
                type="button"
                onClick={() => {
                  setSunPlaying(false);
                  if (timePreset === 'manha') {
                    setTimePreset('tarde');
                    setSunHour(16);
                  } else if (timePreset === 'tarde') {
                    setTimePreset('noite');
                    setSunHour(18);
                  } else {
                    setTimePreset('manha');
                    setSunHour(9);
                  }
                }}
                aria-label={`Trocar horário (atual: ${timePreset})`}
                title={
                  timePreset === 'manha'
                    ? 'Manhã — tocar para Tarde'
                    : timePreset === 'tarde'
                      ? 'Tarde — tocar para Noite'
                      : 'Noite — tocar para Manhã'
                }
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-2xl border px-2.5 text-[11px] font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor:
                    timePreset === 'noite'
                      ? '#13293D'
                      : timePreset === 'tarde'
                        ? '#D95D39'
                        : 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor:
                    timePreset === 'noite'
                      ? '#68B0D8'
                      : timePreset === 'tarde'
                        ? '#D95D39'
                        : 'var(--borda)',
                  color: timePreset === 'manha' ? 'var(--terracota)' : '#FFFFFF',
                }}
              >
                {timePreset === 'manha' ? (
                  <Sunrise className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : timePreset === 'tarde' ? (
                  <Sunset className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden min-[520px]:inline">
                  {timePreset === 'manha' ? 'Manhã' : timePreset === 'tarde' ? 'Tarde' : 'Noite'}
                </span>
              </button>

              {/* 3. Deitar / Em pé */}
              <button
                id="botao-deitar-3d"
                type="button"
                onClick={() => void handleRotateLandscape()}
                aria-pressed={isLandscape}
                aria-label={isLandscape ? 'Voltar tela em pé' : 'Deitar tela'}
                title={isLandscape ? 'Em pé' : 'Deitar tela'}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-2xl border px-2.5 text-[11px] font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor: isLandscape
                    ? 'var(--primaria)'
                    : 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
                  borderColor: isLandscape ? 'var(--primaria)' : 'var(--borda)',
                  color: isLandscape ? 'var(--primaria-texto)' : 'var(--texto)',
                }}
              >
                <Smartphone
                  className={`h-4 w-4 shrink-0 transition-transform ${isLandscape ? '' : 'rotate-90'}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{isLandscape ? 'Em pé' : 'Deitar'}</span>
              </button>

              {/* 4. Foto */}
              <button
                id="botao-foto-3d"
                type="button"
                onClick={() => void handlePhoto3D()}
                aria-label="Salvar foto 3D"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-2xl px-2.5 text-[11px] font-bold whitespace-nowrap shadow-sm transition active:scale-95"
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

          {/* 5. Fechar */}
          <button
            id="botao-fechar-3d"
            type="button"
            onClick={handleClose}
            aria-label="Voltar para a prancheta 2D"
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border shadow-sm backdrop-blur-md transition active:scale-95"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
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
                onClick={handleClose}
                className="mt-4 min-h-[44px] w-full rounded-2xl py-2.5 text-xs font-bold"
                style={{ backgroundColor: 'var(--primaria)', color: 'var(--primaria-texto)' }}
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
            role="status"
            className="pointer-events-auto absolute top-16 left-1/2 z-30 flex max-w-[92vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-bold shadow-lg"
            style={{ backgroundColor: 'var(--musgo)', color: '#FFFFFF' }}
          >
            <span>{photoMsg}</span>
            {photoCanSendDrive && (
              <button
                id="botao-enviar-foto-3d-drive"
                type="button"
                disabled={photoDriveBusy}
                onClick={() => void handleSendPhotoToDrive()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-[11px] font-bold transition active:scale-95 disabled:opacity-70"
                style={{ backgroundColor: '#FFFFFF', color: '#1D4E6B' }}
              >
                <CloudUpload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Enviar foto 3D pro Drive</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* HUD estilo jogo ativo no modo Passear */}
      {!webglError && mode === 'passear' && (
        <WalkHud
          project={project}
          centerCm={centerCm}
          playerPose={playerPose}
          currentFloor={currentWalkFloor}
          onSelectFloor={(lvl) => {
            currentWalkFloorRef.current = lvl;
            setCurrentWalkFloor(lvl);
          }}
          firstPerson={firstPerson}
          running={running}
          flying={flying}
          isDark={isDark}
          avatarColors={avatarColors}
          onChangeAvatarColors={handleChangeAvatarColors}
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
            {roofOpen && <RoofControlBar roof={roof} onChangeRoof={setRoof} />}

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

            {/* Painel inferior recolhível: Estilo do telhado e Simulador de sol */}
            {mode !== 'passear' && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  id="botao-telhado-3d"
                  type="button"
                  onClick={() => {
                    setRoofOpen((prev) => !prev);
                    setSunOpen(false);
                  }}
                  aria-pressed={roofOpen}
                  aria-label="Opções de telhado"
                  title="Estilo e cor do telhado"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                  style={{
                    backgroundColor: roofOpen
                      ? 'var(--primaria)'
                      : 'color-mix(in srgb, var(--bg-superficie) 92%, transparent)',
                    borderColor: roofOpen ? 'var(--primaria)' : 'var(--borda-forte)',
                    color: roofOpen ? 'var(--primaria-texto)' : 'var(--primaria)',
                  }}
                >
                  <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Estilo do telhado</span>
                </button>

                <button
                  id="botao-sol-3d"
                  type="button"
                  onClick={() => {
                    setSunOpen((prev) => !prev);
                    setRoofOpen(false);
                    if (timePreset === 'noite') {
                      setTimePreset('manha');
                    }
                  }}
                  aria-pressed={sunOpen}
                  aria-label="Simulador de sol"
                  title="Ajustar posição do sol"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                  style={{
                    backgroundColor: sunOpen
                      ? '#D95D39'
                      : 'color-mix(in srgb, var(--bg-superficie) 92%, transparent)',
                    borderColor: sunOpen ? '#D95D39' : 'var(--borda-forte)',
                    color: sunOpen ? '#FFFFFF' : 'var(--terracota)',
                  }}
                >
                  <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Sol</span>
                </button>
              </div>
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
                  {
                    id: 'maquete',
                    label: 'Maquete',
                    icon: Box,
                    title: 'Visão externa da maquete inteira',
                    ariaLabel: 'Modo maquete completa',
                  },
                  {
                    id: 'meia-parede',
                    label: 'Corte',
                    icon: Layers,
                    title: 'Ver por dentro (meia-parede)',
                    ariaLabel: 'Modo corte (meia-parede para ver por dentro)',
                  },
                  {
                    id: 'passear',
                    label: 'Passear',
                    icon: Footprints,
                    title: 'Andar por dentro da casa',
                    ariaLabel: 'Modo passear por dentro da casa',
                  },
                ] as const
              ).map(({ id, label, icon: Icon, title, ariaLabel }) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    id={`modo-3d-${id}`}
                    type="button"
                    onClick={() => handleModeChange(id)}
                    aria-pressed={active}
                    aria-label={ariaLabel}
                    title={title}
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
