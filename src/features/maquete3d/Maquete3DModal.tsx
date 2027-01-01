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
import type { FloorplanProject } from '../../types/floorplan';
import { computeBrazilSunState } from '../sun/sunMath';
import { SunControlBar } from '../sun/SunControlBar';
import { useFloorplanStore } from '../../store/useFloorplanStore';
import { downloadDataUrl, shareNativeBase64File } from '../../utils/shareFile';
import { slugifyFileName } from '../../utils/text';
import {
  buildHouseGroup,
  disposeObjectTree,
  type InteractiveDoor,
  type ViewMode3D,
} from './houseBuilder3D';
import { RoofControlBar } from './RoofControlBar';
import {
  cmToMeters,
  computeProjectBoundingSphere,
  getProjectCenterCm,
} from './sceneMath';
import {
  computeSmartSpawn3D,
  createAvatarMesh,
  DEFAULT_CAM_DIST,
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
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    orientation?.unlock?.();
  } catch {
    // Ignora caso o navegador não suporte desbloqueio programático
  }
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }
  } catch {
    // Ignora se já saiu da tela cheia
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
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const groundMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const sceneGroupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<CameraControls | null>(null);
  const avatarRef = useRef<AvatarController | null>(null);
  const interactiveDoorsRef = useRef<InteractiveDoor[]>([]);
  const solidSegmentsRef = useRef<SolidSegment2D[]>([]);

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

  const [mode, setMode] = useState<ViewMode3D>('maquete');
  const [webglError, setWebglError] = useState(false);
  const [photoMsg, setPhotoMsg] = useState('');
  const [sunOpen, setSunOpen] = useState(false);
  const [roofOpen, setRoofOpen] = useState(false);
  const [sunHour, setSunHour] = useState(10);
  const [sunPlaying, setSunPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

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

    // Iluminação de estúdio + Sol real do Brasil
    const hemi = new THREE.HemisphereLight(
      isDark ? '#C8E0F4' : '#FFFDF8',
      isDark ? '#1B3650' : '#C9BFA9',
      isDark ? 0.92 : 1.08,
    );
    scene.add(hemi);
    hemiLightRef.current = hemi;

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
        const speed = stepWalkPhysics(st, walkInputRef.current, dt, solidSegmentsRef.current);

        // Bonequinho animado
        avatar.group.position.set(st.x, st.y, st.z);
        avatar.group.rotation.y = st.yaw;
        avatar.group.visible = !firstPersonRef.current;
        avatar.updateAnimation(speed, st.grounded, elapsed, dt, reducedMotionRef.current);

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
          const safeDist =
            st.y >= wallHeightMRef.current
              ? camDistRef.current
              : raycastSpringArm(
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

        // Portas e portões abrem automaticamente ao chegar perto
        const doorK = frameEase(0.14, dt);
        for (const door of interactiveDoorsRef.current) {
          const distToPlayer = Math.hypot(door.x - st.x, door.z - st.z);
          const targetOpen = distToPlayer <= door.triggerRadius ? 1 : 0;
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
      groundMatRef.current = null;
      sceneGroupRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      avatarRef.current = null;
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
      },
      centerCm,
      roof,
      isDark,
      activeMode: mode,
    });

    root.add(built.group);
    interactiveDoorsRef.current = built.interactiveDoors;
    solidSegmentsRef.current = built.solidSegments;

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
    centerCm,
    roof,
    isDark,
    mode,
  ]);

  // Atualiza tema, posição do Sol, cor do céu, névoa e sombras sem recriar a cena
  useEffect(() => {
    const sun = sunLightRef.current;
    const scene = sceneRef.current;
    const hemi = hemiLightRef.current;
    if (!sun || !scene) return;

    if (hemi) {
      hemi.color.set(isDark ? '#C8E0F4' : '#FFFDF8');
      hemi.groundColor.set(isDark ? '#1B3650' : '#C9BFA9');
      hemi.intensity = isDark ? 0.92 : 1.08;
    }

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
    if (scene.background instanceof THREE.Color) {
      scene.background.set(skyHex);
    } else {
      scene.background = new THREE.Color(skyHex);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.set(skyHex);
    }
    if (groundMatRef.current) {
      groundMatRef.current.color.set(skyHex).multiplyScalar(isDark ? 0.86 : 0.94);
    }
    needsRenderRef.current = true;
  }, [isDark, northAngleDeg, sunHour]);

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
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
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
    if (document.fullscreenElement) {
      exitFullscreenAndUnlock();
      return;
    }
    try {
      const rootEl = document.documentElement;
      if (rootEl.requestFullscreen) {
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
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!canvas || !renderer || !scene || !camera) return;
    setPhotoMsg('');

    try {
      renderer.render(scene, camera);
      const dataUrl = canvas.toDataURL('image/png');
      const fileName = `${slugifyFileName(project.nome, 'maquete')}-3d.png`;
      const base64Data = dataUrl.split(',')[1] ?? '';

      const shared = await shareNativeBase64File({
        base64Data,
        fileName,
        title: `TraçoLab 3D — ${project.nome}`,
        text: 'Olha a maquete 3D que eu fiz no TraçoLab!',
        dialogTitle: 'Compartilhar foto 3D',
      });
      if (shared) {
        setPhotoMsg('Foto 3D compartilhada!');
        window.setTimeout(() => setPhotoMsg(''), 2500);
        return;
      }

      downloadDataUrl(dataUrl, fileName);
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

  const handleTeleport = useCallback((target: { x: number; z: number }) => {
    const st = walkStateRef.current;
    st.x = target.x;
    st.z = target.z;
    st.y = 0;
    st.vy = 0;
    st.grounded = true;
    const pose = { x: st.x, z: st.z, yaw: st.yaw };
    lastEmittedPoseRef.current = pose;
    setPlayerPose(pose);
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
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-2xl border px-2 text-[11px] font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor:
                    roofOpen || (roof.visible && roof.style !== 'nenhum')
                      ? 'var(--primaria)'
                      : 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
                  borderColor:
                    roofOpen || (roof.visible && roof.style !== 'nenhum')
                      ? 'var(--primaria)'
                      : 'var(--borda)',
                  color:
                    roofOpen || (roof.visible && roof.style !== 'nenhum')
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
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-2xl border px-2 text-[11px] font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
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
                aria-pressed={isFullscreen}
                aria-label={isFullscreen ? 'Sair da tela cheia deitada' : 'Tela cheia deitada'}
                title={isFullscreen ? 'Sair da tela cheia' : 'Deitar tela'}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-2xl border px-2 text-[11px] font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor: isFullscreen
                    ? 'var(--primaria)'
                    : 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
                  borderColor: isFullscreen ? 'var(--primaria)' : 'var(--borda)',
                  color: isFullscreen ? '#FFFFFF' : 'var(--texto)',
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

          <button
            id="botao-fechar-3d"
            type="button"
            onClick={handleClose}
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
                onClick={handleClose}
                className="mt-4 min-h-[44px] w-full rounded-2xl py-2.5 text-xs font-bold"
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

      {/* HUD estilo jogo ativo no modo Passear */}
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
