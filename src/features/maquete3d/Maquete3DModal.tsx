import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Camera,
  Footprints,
  Home,
  Layers,
  RotateCcw,
  RotateCw,
  Sun,
  X,
} from 'lucide-react';
import {
  FLOOR_MATERIAL_INFO,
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

type ViewMode = 'maquete' | 'meia-parede' | 'passear';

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
  const sceneGroupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const walkStateRef = useRef({ x: 0, z: 0, yaw: 0 });
  const modeRef = useRef<ViewMode>('maquete');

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

  const isDark = tema === 'escuro';

  const applyCameraForMode = useCallback(
    (nextMode: ViewMode) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const sphere = computeProjectBoundingSphere(project);
      if (nextMode === 'passear') {
        controls.enabled = false;
        const startX = 0;
        const startZ = sphere.depthM * 0.25;
        walkStateRef.current = { x: startX, z: startZ, yaw: 0 };
        camera.position.set(startX, 1.65, startZ);
        camera.lookAt(startX, 1.55, startZ - 2);
      } else {
        controls.enabled = true;
        // Considera tanto o FOV vertical quanto o horizontal (essencial em celular em pé ~390x844)
        const vFov = THREE.MathUtils.degToRad(camera.fov);
        const aspect = Math.max(0.35, camera.aspect || 1);
        const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
        const limitingFov = Math.min(vFov, hFov);
        const margin = nextMode === 'meia-parede' ? 1.18 : 1.28;
        const rawDist = (sphere.radius / Math.sin(limitingFov / 2)) * margin;
        const dist = Math.max(6, Math.min(controls.maxDistance * 0.92, rawDist));

        const dir = new THREE.Vector3(0.68, nextMode === 'meia-parede' ? 0.72 : 0.62, 0.82).normalize();
        const targetY = sphere.center.y * 0.45;
        camera.position.set(
          sphere.center.x + dir.x * dist,
          Math.max(2.5, targetY + dir.y * dist),
          sphere.center.z + dir.z * dist,
        );
        controls.target.set(sphere.center.x, targetY, sphere.center.z);
        controls.update();
      }
    },
    [project],
  );

  // Constrói a cena 3D (pisos, paredes recortadas, portas/janelas e móveis)
  const rebuildHouseGeometry = useCallback(
    (activeMode: ViewMode) => {
      const root = sceneGroupRef.current;
      if (!root) return;

      while (root.children.length > 0) {
        const child = root.children[0];
        disposeObjectTree(child);
        root.remove(child);
      }

      const centerCm = getProjectCenterCm(project);
      const sphere = computeProjectBoundingSphere(project);
      const maxWallH =
        activeMode === 'meia-parede' ? HALF_WALL_HEIGHT_CM : project.heightCm || 280;

      // Base/terreno elegante estilo maquete arquitetônica
      const baseW = sphere.widthM + 4.2;
      const baseD = sphere.depthM + 4.2;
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
          roughness: room.floorMaterial === 'agua-piscina' ? 0.2 : 0.85,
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
      const wallMat = new THREE.MeshStandardMaterial({
        color: defaultWallColor,
        roughness: 0.82,
      });
      const wallCapMat = new THREE.MeshStandardMaterial({
        color: capColor,
        roughness: 0.7,
      });
      const doorLeafMat = new THREE.MeshStandardMaterial({
        color: '#C29A6D',
        roughness: 0.7,
      });
      const windowGlassMat = new THREE.MeshStandardMaterial({
        color: '#9CD8F0',
        transparent: true,
        opacity: 0.42,
        roughness: 0.1,
        metalness: 0.15,
      });
      const windowFrameMat = new THREE.MeshStandardMaterial({
        color: isDark ? '#68B0D8' : '#1D4E6B',
        roughness: 0.5,
      });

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

          // Borda superior nítida no modo meia-parede estilo corte de maquete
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

        // Portas e janelas dentro desta parede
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
          if (op.type === 'janela') {
            const bottom = cmToMeters(Math.min(WINDOW_SILL_CM, maxWallH));
            const top = cmToMeters(Math.min(WINDOW_TOP_CM, maxWallH));
            const winH = Math.max(0.05, top - bottom);
            if (maxWallH > WINDOW_SILL_CM + 5) {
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
          } else {
            const leafH = cmToMeters(Math.min(DOOR_HEIGHT_CM, maxWallH));
            const leaf = new THREE.Mesh(
              new THREE.BoxGeometry(opW, leafH, 0.045),
              doorLeafMat.clone(),
            );
            if (op.type === 'porta') {
              // Folha aberta para dentro no lado configurado
              const hingeX = (-opW / 2) * op.hingeSide;
              const swingPivot = new THREE.Group();
              swingPivot.position.set(hingeX, leafH / 2, 0);
              leaf.position.set((opW / 2) * op.hingeSide, 0, 0);
              swingPivot.add(leaf);
              swingPivot.rotation.y = (Math.PI / 2) * 0.68 * op.swingSide * op.hingeSide;
              opGroup.add(swingPivot);
            } else {
              // Porta de correr semi-aberta
              const panel = new THREE.Mesh(
                new THREE.BoxGeometry(opW * 0.54, leafH, 0.05),
                windowGlassMat.clone(),
              );
              panel.position.set(-opW * 0.2, leafH / 2, 0.02);
              opGroup.add(panel);
            }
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

      // Telhado real da casa inteira (oculto automaticamente em Corte e Passear)
      if (activeMode === 'maquete') {
        const roofGroup = buildRoofMesh({ ...project, roof }, centerCm);
        if (roofGroup) {
          root.add(roofGroup);
        }
      }

      // Libera materiais base temporários não usados diretamente
      wallMat.dispose();
      wallCapMat.dispose();
      doorLeafMat.dispose();
      windowGlassMat.dispose();
      windowFrameMat.dispose();
    },
    [isDark, project, roof],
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
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? '#13293D' : '#ECE7DC');
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04; // Nunca atravessa o chão
    controls.minDistance = 1.8;
    controls.maxDistance = 64;
    controlsRef.current = controls;

    // Iluminação solar real do Brasil (Hemisfério Sul)
    const ambient = new THREE.HemisphereLight(
      isDark ? '#C8E0F4' : '#FFFDF8',
      isDark ? '#1B3650' : '#C9BFA9',
      isDark ? 0.9 : 1.05,
    );
    scene.add(ambient);

    const sun = new THREE.DirectionalLight('#FFF7E8', isDark ? 1.05 : 1.35);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 50;
    const d = 14;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);
    sunLightRef.current = sun;

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);
    sceneGroupRef.current = rootGroup;

    rebuildHouseGeometry(modeRef.current);
    applyCameraForMode(modeRef.current);

    let rafId = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (modeRef.current !== 'passear') {
        controls.update();
      }
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(200, mountRef.current.clientWidth);
      const h = Math.max(200, mountRef.current.clientHeight);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h, false);
    });
    ro.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      disposeObjectTree(rootGroup);
      scene.clear();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      sunLightRef.current = null;
      sceneGroupRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, [applyCameraForMode, isDark, rebuildHouseGeometry]);

  // Atualiza posição do Sol, cor do céu e sombras em tempo real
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
    scene.background = new THREE.Color(
      isDark ? state.skyColorEscuro : state.skyColorPapel,
    );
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
    rebuildHouseGeometry(nextMode);
    applyCameraForMode(nextMode);
  };

  const stepWalk = (forwardDist: number, turnAngleRad: number) => {
    const camera = cameraRef.current;
    if (!camera) return;
    const st = walkStateRef.current;
    st.yaw += turnAngleRad;
    st.x -= Math.sin(st.yaw) * forwardDist;
    st.z -= Math.cos(st.yaw) * forwardDist;
    camera.position.set(st.x, 1.65, st.z);
    camera.lookAt(
      st.x - Math.sin(st.yaw) * 3,
      1.55,
      st.z - Math.cos(st.yaw) * 3,
    );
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Visualização em maquete 3D"
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: isDark ? '#13293D' : '#ECE7DC' }}
    >
      {/* Topo da maquete */}
      <div
        className="pointer-events-none fixed top-0 right-0 left-0 z-20 flex items-center justify-between gap-2 px-3 py-2"
        style={{ paddingTop: 'max(0.6rem, env(safe-area-inset-top, 0px))' }}
      >
        <div
          className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-2xl border px-3 py-2 shadow-sm backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
            borderColor: 'var(--borda)',
          }}
        >
          <Box className="h-4 w-4 shrink-0" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
          <span className="truncate text-xs font-bold">{project.nome}</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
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
                className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl border px-2.5 py-2 text-xs font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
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
                <span>Telhado</span>
              </button>

              <button
                id="botao-sol-3d"
                type="button"
                onClick={() => {
                  setSunOpen((prev) => !prev);
                  setRoofOpen(false);
                }}
                aria-pressed={sunOpen}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl border px-2.5 py-2 text-xs font-bold whitespace-nowrap shadow-sm backdrop-blur-md transition active:scale-95"
                style={{
                  backgroundColor: sunOpen
                    ? '#D95D39'
                    : 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
                  borderColor: sunOpen ? '#D95D39' : 'var(--borda)',
                  color: sunOpen ? '#FFFFFF' : 'var(--terracota)',
                }}
              >
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span>Sol</span>
              </button>

              <button
                id="botao-foto-3d"
                type="button"
                onClick={() => void handlePhoto3D()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold whitespace-nowrap shadow-sm transition active:scale-95"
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
            className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-md"
            style={{ backgroundColor: 'var(--musgo)', color: '#FFFFFF' }}
          >
            {photoMsg}
          </div>
        )}
      </div>

      {/* Barra inferior da maquete */}
      {!webglError && (
        <div
          className="fixed right-0 bottom-0 left-0 z-20 px-3"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="mx-auto flex max-w-md flex-col gap-2">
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

            {/* Controles grandes para caminhar no modo Passear */}
            {mode === 'passear' && (
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => stepWalk(0, 0.35)}
                  className="card-papel flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-bold active:scale-95"
                >
                  <RotateCcw className="h-4 w-4" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
                  <span>Girar esq.</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepWalk(0.7, 0)}
                  className="card-papel flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-bold active:scale-95"
                >
                  <ArrowUp className="h-4 w-4" style={{ color: 'var(--musgo)' }} aria-hidden="true" />
                  <span>Frente</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepWalk(-0.7, 0)}
                  className="card-papel flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-bold active:scale-95"
                >
                  <ArrowDown className="h-4 w-4" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
                  <span>Trás</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepWalk(0, -0.35)}
                  className="card-papel flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-bold active:scale-95"
                >
                  <RotateCw className="h-4 w-4" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
                  <span>Girar dir.</span>
                </button>
              </div>
            )}

            {/* 3 modos: Maquete / Meia-parede / Passear */}
            <div
              className="grid grid-cols-3 gap-1.5 rounded-2xl border p-1.5 shadow-lg backdrop-blur-md"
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
                    className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold whitespace-nowrap transition active:scale-95"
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
