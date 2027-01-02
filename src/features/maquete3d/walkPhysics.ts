import * as THREE from 'three';
import { isWindowOpening, type FloorplanProject, type Opening, type Point, type Wall } from '../../types/floorplan';
import { getWallSegmentsWithOpenings, pointInPolygon, polygonCentroid } from '../canvas/geometry';
import { getContactShadowTexture } from './proceduralTextures';
import { cmToMeters, toWorld3D } from './sceneMath';

const WALK_SPEED = 3.2;
const RUN_SPEED = 5.4;
const FLY_VERTICAL_SPEED = 3.0;
const JUMP_VELOCITY = 4.6;
const GRAVITY = 13.5;
const PLAYER_RADIUS_M = 0.28;
export const EYE_HEIGHT_M = 1.58;
export const HEAD_HEIGHT_M = 1.62;
export const MIN_CAM_DIST = 1.6;
export const MAX_CAM_DIST = 4.8;
export const DEFAULT_CAM_DIST = 3.0;
export const MIN_PITCH_RAD = (-68 * Math.PI) / 180;
export const MAX_PITCH_RAD = (70 * Math.PI) / 180;
export const DOOR_PROXIMITY_M = 1.7;

export interface SolidSegment2D {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfThickM: number;
}

export interface StairZone3D {
  floorFrom: number;
  floorTo: number;
  x: number;
  z: number;
  radiusM: number;
  baseY: number;
  topY: number;
}

export interface WalkState {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vz?: number;
  vy: number;
  yaw: number;
  pitch: number;
  targetYaw?: number;
  targetPitch?: number;
  avatarYaw?: number;
  grounded: boolean;
  flying: boolean;
  currentFloor?: number;
  coyoteTimer?: number;
  jumpBufferTimer?: number;
}

export interface WalkInput {
  /** -1 (esquerda) .. +1 (direita) */
  moveX: number;
  /** -1 (trás) .. +1 (frente) */
  moveForward: number;
  run: boolean;
  autoSprint?: boolean;
  jumpPressed: boolean;
  descendPressed?: boolean;
}

export interface StairTransitionState {
  fromFloor: number;
  toFloor: number;
  startY: number;
  targetY: number;
  elapsed: number;
  duration: number;
  zoneX: number;
  zoneZ: number;
  exitRadiusM: number;
}

export interface StairLockState {
  x: number;
  z: number;
  exitRadiusM: number;
}

/** Detecta móveis de circulação vertical (escada ou elevador) para conectar andares no 3D */
export function isVerticalConnector(catalogId: string, name: string): boolean {
  const label = `${catalogId} ${name}`.toLowerCase();
  return (
    label.includes('escada') ||
    label.includes('stair') ||
    label.includes('elevador') ||
    label.includes('elevator')
  );
}

/** Só abre portas/portões do andar em que o jogador está no momento */
export function shouldOpenInteractiveDoor(
  doorFloor: number,
  currentFloor: number,
  doorX: number,
  doorZ: number,
  playerX: number,
  playerZ: number,
  triggerRadius: number,
): boolean {
  if (doorFloor !== currentFloor) return false;
  return Math.hypot(doorX - playerX, doorZ - playerZ) <= triggerRadius;
}

/** Verifica se um ponto está dentro de alguma zona de escada/elevador do andar atual */
export function findMatchingStairZone(
  x: number,
  z: number,
  currentFloor: number,
  zones: StairZone3D[],
): { zone: StairZone3D; toFloor: number; targetY: number } | null {
  for (const sz of zones) {
    const dist = Math.hypot(x - sz.x, z - sz.z);
    if (dist > sz.radiusM) continue;
    if (currentFloor === sz.floorFrom) {
      return { zone: sz, toFloor: sz.floorTo, targetY: sz.topY };
    }
    if (currentFloor === sz.floorTo) {
      return { zone: sz, toFloor: sz.floorFrom, targetY: sz.baseY };
    }
  }
  return null;
}

/** Interpolação suave (smoothstep) de altura ao subir/descer escada ou elevador */
export function evaluateStairTransitionY(tr: StairTransitionState): { y: number; done: boolean } {
  const t = tr.duration > 0 ? Math.min(1, tr.elapsed / tr.duration) : 1;
  const smooth = t * t * (3 - 2 * t);
  return {
    y: tr.startY + (tr.targetY - tr.startY) * smooth,
    done: t >= 1,
  };
}

/** Só libera a escada/elevador novamente depois que o jogador sair do raio (evita ping-pong) */
export function shouldUnlockStairZone(
  x: number,
  z: number,
  lock: StairLockState,
): boolean {
  return Math.hypot(x - lock.x, z - lock.z) > lock.exitRadiusM;
}

export const JOYSTICK_DEADZONE = 0.12;
export const JOYSTICK_AUTO_SPRINT_THRESHOLD = 0.92;
export const COYOTE_TIME_S = 0.1;
export const JUMP_BUFFER_S = 0.1;

/** Menor diferença angular com sinal em [-PI, PI] para girar sempre pelo caminho mais curto */
export function shortestAngleDelta(fromRad: number, toRad: number): number {
  let diff = (toRad - fromRad) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Aplica zona morta radial de 12%, curva quadrática suave e detecção de corrida automática
 * ao empurrar o controle analógico até o fim (> 92%).
 */
export function applyJoystickCurve(
  rawX: number,
  rawY: number,
  deadzone = JOYSTICK_DEADZONE,
): { x: number; y: number; autoSprint: boolean } {
  const rawMag = Math.hypot(rawX, rawY);
  if (rawMag <= deadzone) {
    return { x: 0, y: 0, autoSprint: false };
  }
  const clampedMag = Math.min(1, rawMag);
  const norm = (clampedMag - deadzone) / (1 - deadzone);
  const curved = norm * (0.45 + 0.55 * norm);
  return {
    x: (rawX / rawMag) * curved,
    y: (rawY / rawMag) * curved,
    autoSprint: rawMag >= JOYSTICK_AUTO_SPRINT_THRESHOLD,
  };
}

/** Lerp independente de FPS (funciona igual em 60 Hz e 120 Hz no Galaxy S20) */
export function frameEase(easeAt60Hz: number, dt: number): number {
  return 1 - Math.pow(1 - easeAt60Hz, Math.max(0, dt) * 60);
}

/** Suaviza os ângulos de câmera (yaw/pitch) em direção aos alvos targetYaw/targetPitch */
export function smoothCameraLook(
  state: WalkState,
  dtRaw: number,
  reducedMotion = false,
): void {
  const dt = Math.min(0.05, Math.max(0, dtRaw));
  if (typeof state.targetYaw !== 'number' || typeof state.targetPitch !== 'number') {
    state.targetYaw = state.yaw;
    state.targetPitch = state.pitch;
    return;
  }
  if (reducedMotion || dt === 0) {
    state.yaw = state.targetYaw;
    state.pitch = state.targetPitch;
    return;
  }
  const k = frameEase(0.32, dt);
  state.yaw += (state.targetYaw - state.yaw) * k;
  state.pitch += (state.targetPitch - state.pitch) * k;
}

/** Converte segmentos sólidos reais (descontando vãos de portas/portões, mantendo janelas fechadas) para metros 3D */
export function buildSolidWallSegments3D(
  walls: Wall[],
  openings: Opening[],
  centerCm: Point,
): SolidSegment2D[] {
  const passableOpenings = openings.filter((o) => !isWindowOpening(o.type));
  const result: SolidSegment2D[] = [];
  for (const wall of walls) {
    const segs = getWallSegmentsWithOpenings(wall, passableOpenings);
    const halfThickM = Math.max(0.06, cmToMeters(wall.thicknessCm) / 2);
    for (const seg of segs) {
      const a = toWorld3D(seg.start, centerCm);
      const b = toWorld3D(seg.end, centerCm);
      result.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, halfThickM });
    }
  }
  return result;
}

/** Resolve colisão círculo × segmentos com deslizamento suave ao longo das paredes */
export function resolveCircleWallCollision(
  x: number,
  z: number,
  radius: number,
  segments: SolidSegment2D[],
): { x: number; z: number } {
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (const s of segments) {
      const abx = s.bx - s.ax;
      const abz = s.bz - s.az;
      const abLenSq = abx * abx + abz * abz;
      if (abLenSq < 1e-6) continue;

      const t = Math.max(0, Math.min(1, ((px - s.ax) * abx + (pz - s.az) * abz) / abLenSq));
      const cx = s.ax + abx * t;
      const cz = s.az + abz * t;
      const dx = px - cx;
      const dz = pz - cz;
      const distSq = dx * dx + dz * dz;
      const minDist = radius + s.halfThickM;

      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = minDist - dist;
          px += (dx / dist) * push;
          pz += (dz / dist) * push;
        } else {
          // Exatamente em cima da linha: empurra pela normal da parede
          const len = Math.sqrt(abLenSq);
          px += (-abz / len) * minDist;
          pz += (abx / len) * minDist;
        }
      }
    }
  }

  return { x: px, z: pz };
}

/** Raio analítico 2D para o Spring-Arm anti-parede na câmera em 3ª pessoa */
export function raycastSpringArm(
  ox: number,
  oz: number,
  dirX: number,
  dirZ: number,
  maxDist: number,
  segments: SolidSegment2D[],
  wallBufferM = 0.28,
): number {
  let best = maxDist;
  const dirLen = Math.hypot(dirX, dirZ);
  if (dirLen < 1e-6) return maxDist;
  const rx = dirX / dirLen;
  const rz = dirZ / dirLen;

  for (const s of segments) {
    const sx = s.bx - s.ax;
    const sz = s.bz - s.az;
    const denom = rx * sz - rz * sx;
    if (Math.abs(denom) < 1e-6) continue;

    const qpx = s.ax - ox;
    const qpz = s.az - oz;
    const t = (qpx * sz - qpz * sx) / denom;
    const u = (qpx * rz - qpz * rx) / denom;

    if (t >= 0 && t < best && u >= 0 && u <= 1) {
      const safeDist = Math.max(
        0.14,
        Math.min(t - s.halfThickM - 0.08, t - s.halfThickM - wallBufferM),
      );
      if (safeDist < best) {
        best = safeDist;
      }
    }
  }

  return Math.min(maxDist, Math.max(0.14, best));
}

/** Spring-Arm consciente do andar atual: só desliga raycast acima do pé-direito do andar atual */
export function computeSpringArmDistForFloor(
  x: number,
  y: number,
  z: number,
  backX: number,
  backZ: number,
  maxDist: number,
  groundYM: number,
  floorHeightM: number,
  activeFloorSegments: SolidSegment2D[],
  wallBufferM = 0.28,
): number {
  if (y >= groundYM + floorHeightM) {
    return maxDist;
  }
  return raycastSpringArm(x, z, backX, backZ, maxDist, activeFloorSegments, wallBufferM);
}

/** Spawn inteligente no centro do maior cômodo fechado (seguro também em polígonos côncavos) */
export function computeSmartSpawn3D(
  project: Pick<FloorplanProject, 'rooms'>,
  centerCm: Point,
  segments?: SolidSegment2D[],
): { x: number; z: number; yaw: number } {
  if (project.rooms.length === 0) {
    return { x: 0, z: 0, yaw: 0 };
  }
  const largest = [...project.rooms].sort((a, b) => b.areaM2 - a.areaM2)[0];
  const poly = largest.polygon;
  let spawnCm = polygonCentroid(poly);

  if (poly.length >= 3 && !pointInPolygon(spawnCm, poly)) {
    let found: Point | null = null;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const c = poly[(i + 2) % poly.length];
      const candidate = {
        x: (a.x + b.x + c.x) / 3,
        y: (a.y + b.y + c.y) / 3,
      };
      if (pointInPolygon(candidate, poly)) {
        found = candidate;
        break;
      }
    }
    if (!found) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of poly) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      outer: for (let gx = 1; gx <= 5; gx++) {
        for (let gy = 1; gy <= 5; gy++) {
          const candidate = {
            x: minX + ((maxX - minX) * gx) / 6,
            y: minY + ((maxY - minY) * gy) / 6,
          };
          if (pointInPolygon(candidate, poly)) {
            found = candidate;
            break outer;
          }
        }
      }
    }
    if (found) {
      spawnCm = found;
    }
  }

  let world = toWorld3D(spawnCm, centerCm);
  if (segments && segments.length > 0) {
    world = resolveCircleWallCollision(world.x, world.z, PLAYER_RADIUS_M, segments);
  }
  return { x: world.x, z: world.z, yaw: 0 };
}

/**
 * Ao trocar de andar, garante que o jogador nunca nasça dentro de parede nem fora da casa:
 * se o ponto estiver fora de todos os cômodos do andar de destino (e houver cômodos),
 * spawna no maior cômodo; em seguida resolve colisão contra as paredes do andar de destino.
 */
export function resolveSafeFloorPosition(
  target: { x: number; z: number },
  targetRooms: FloorplanProject['rooms'],
  centerCm: Point,
  targetSegments: SolidSegment2D[],
): { x: number; z: number } {
  let tx = target.x;
  let tz = target.z;

  if (targetRooms.length > 0) {
    const targetCm = { x: centerCm.x + tx * 100, y: centerCm.y + tz * 100 };
    const insideAnyRoom = targetRooms.some(
      (r) => r.polygon.length >= 3 && pointInPolygon(targetCm, r.polygon),
    );
    if (!insideAnyRoom) {
      const smart = computeSmartSpawn3D({ rooms: targetRooms }, centerCm, targetSegments);
      tx = smart.x;
      tz = smart.z;
    }
  }

  if (targetSegments.length > 0) {
    return resolveCircleWallCollision(tx, tz, PLAYER_RADIUS_M, targetSegments);
  }
  return { x: tx, z: tz };
}

/** Passo de física independente de FPS para o modo Passear (aceleração suave, giro desacoplado, coyote time e buffer de pulo) */
export function stepWalkPhysics(
  state: WalkState,
  input: WalkInput,
  dtRaw: number,
  segments: SolidSegment2D[],
  groundYM = 0,
  firstPerson = true,
): number {
  const dt = Math.min(0.05, Math.max(0, dtRaw));
  if (dt === 0) return Math.hypot(state.vx ?? 0, state.vz ?? 0);

  let mx = input.moveX;
  let mf = input.moveForward;
  const mag = Math.hypot(mx, mf);
  if (mag > 1) {
    mx /= mag;
    mf /= mag;
  }

  const isSprinting = Boolean(input.run || input.autoSprint);
  const maxSpeed = isSprinting ? RUN_SPEED : WALK_SPEED;
  // yaw = 0 olha para -Z
  const forwardX = -Math.sin(state.yaw);
  const forwardZ = -Math.cos(state.yaw);
  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);

  const targetVx = (forwardX * mf + rightX * mx) * maxSpeed;
  const targetVz = (forwardZ * mf + rightZ * mx) * maxSpeed;

  // Aceleração e desaceleração suaves (~0.08s) independentes de FPS (60/120 Hz)
  const velK = frameEase(0.28, dt);
  const prevVx = state.vx ?? 0;
  const prevVz = state.vz ?? 0;
  const nextVx = prevVx + (targetVx - prevVx) * velK;
  const nextVz = prevVz + (targetVz - prevVz) * velK;
  state.vx = Math.abs(nextVx) < 0.005 && mag < 0.01 ? 0 : nextVx;
  state.vz = Math.abs(nextVz) < 0.005 && mag < 0.01 ? 0 : nextVz;

  const nextX = state.x + (prevVx + state.vx) * 0.5 * dt;
  const nextZ = state.z + (prevVz + state.vz) * 0.5 * dt;
  const actualSpeed = Math.hypot(state.vx, state.vz);

  // Em 3ª pessoa, o bonequinho gira suavemente na direção real do movimento (estilo Roblox)
  if (firstPerson) {
    state.avatarYaw = state.yaw;
  } else if (mag > 0.08) {
    const moveAngle = Math.atan2(-(forwardX * mf + rightX * mx), -(forwardZ * mf + rightZ * mx));
    const curAvatarYaw = state.avatarYaw ?? state.yaw;
    const delta = shortestAngleDelta(curAvatarYaw, moveAngle);
    state.avatarYaw = curAvatarYaw + delta * frameEase(0.24, dt);
  } else if (typeof state.avatarYaw !== 'number') {
    state.avatarYaw = state.yaw;
  }

  if (state.flying) {
    state.x = nextX;
    state.z = nextZ;
    state.vy = 0;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    const vert = (input.jumpPressed ? 1 : 0) - (input.descendPressed ? 1 : 0);
    state.y = Math.max(0, Math.min(22, state.y + vert * FLY_VERTICAL_SPEED * dt));
  } else {
    const resolved = resolveCircleWallCollision(nextX, nextZ, PLAYER_RADIUS_M, segments);
    state.x = resolved.x;
    state.z = resolved.z;

    // Coyote time & jump buffer (~100 ms) para pulos sempre responsivos
    let coyote = state.grounded ? COYOTE_TIME_S : Math.max(0, (state.coyoteTimer ?? 0) - dt);
    let jumpBuf = input.jumpPressed
      ? JUMP_BUFFER_S
      : Math.max(0, (state.jumpBufferTimer ?? 0) - dt);

    if (jumpBuf > 0 && coyote > 0) {
      state.vy = JUMP_VELOCITY;
      state.grounded = false;
      coyote = 0;
      jumpBuf = 0;
    }
    state.coyoteTimer = coyote;
    state.jumpBufferTimer = jumpBuf;

    state.vy -= GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= groundYM) {
      state.y = groundYM;
      state.vy = 0;
      state.grounded = true;
      state.coyoteTimer = COYOTE_TIME_S;
    }
  }

  return actualSpeed;
}

export interface AvatarColors {
  shirt: string;
  cap: string;
  hair: string;
}

export const DEFAULT_AVATAR_COLORS: AvatarColors = {
  shirt: '#1D4E6B',
  cap: '#D95D39',
  hair: '#3A281E',
};

export const AVATAR_SHIRT_PRESETS: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#1D4E6B', label: 'Azul técnico' },
  { hex: '#D95D39', label: 'Terracota' },
  { hex: '#3E7B5B', label: 'Verde musgo' },
  { hex: '#C99A2E', label: 'Mostarda' },
  { hex: '#2F3A44', label: 'Grafite' },
  { hex: '#7A548E', label: 'Ameixa' },
];

export const AVATAR_CAP_PRESETS: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#D95D39', label: 'Terracota' },
  { hex: '#1D4E6B', label: 'Azul' },
  { hex: '#3E7B5B', label: 'Verde' },
  { hex: '#E0B23D', label: 'Amarelo' },
  { hex: '#ECEAE4', label: 'Branco' },
  { hex: '#2B2D2F', label: 'Preto' },
];

export const AVATAR_HAIR_PRESETS: ReadonlyArray<{ hex: string; label: string }> = [
  { hex: '#3A281E', label: 'Castanho escuro' },
  { hex: '#1E1B18', label: 'Preto' },
  { hex: '#7A4F2B', label: 'Castanho claro' },
  { hex: '#C69749', label: 'Loiro' },
  { hex: '#9E472A', label: 'Ruivo' },
  { hex: '#8E9296', label: 'Grisalho' },
];

const AVATAR_COLORS_STORAGE_KEY = 'tracolab_avatar_colors_v1';

export function loadAvatarColors(): AvatarColors {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_AVATAR_COLORS };
    }
    const raw = window.localStorage.getItem(AVATAR_COLORS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AVATAR_COLORS };
    const parsed = JSON.parse(raw) as Partial<AvatarColors>;
    const isHex = (v: unknown): v is string =>
      typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
    return {
      shirt: isHex(parsed.shirt) ? parsed.shirt : DEFAULT_AVATAR_COLORS.shirt,
      cap: isHex(parsed.cap) ? parsed.cap : DEFAULT_AVATAR_COLORS.cap,
      hair: isHex(parsed.hair) ? parsed.hair : DEFAULT_AVATAR_COLORS.hair,
    };
  } catch {
    return { ...DEFAULT_AVATAR_COLORS };
  }
}

export function saveAvatarColors(colors: AvatarColors): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(AVATAR_COLORS_STORAGE_KEY, JSON.stringify(colors));
    }
  } catch {
    // Sem bloqueio caso o armazenamento esteja cheio ou restrito
  }
}

export interface AvatarController {
  group: THREE.Group;
  setColors: (colors: Partial<AvatarColors>) => void;
  updateAnimation: (
    speedMps: number,
    grounded: boolean,
    elapsed: number,
    dt: number,
    reducedMotion?: boolean,
  ) => void;
}

/** Bonequinho arquiteto low-poly articulado estilo Roblox/maquete */
export function createAvatarMesh(initialColors?: Partial<AvatarColors>): AvatarController {
  const colors: AvatarColors = {
    shirt: initialColors?.shirt ?? DEFAULT_AVATAR_COLORS.shirt,
    cap: initialColors?.cap ?? DEFAULT_AVATAR_COLORS.cap,
    hair: initialColors?.hair ?? DEFAULT_AVATAR_COLORS.hair,
  };

  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: '#F1CBA9', roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: colors.shirt, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#2F3A44', roughness: 0.78 });
  const capMat = new THREE.MeshStandardMaterial({ color: colors.cap, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: colors.hair, roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#ECEAE4', roughness: 0.75 });

  // Sombra de contato radial leve sob os pés do arquiteto
  const shadowTex = getContactShadowTexture();
  if (shadowTex) {
    const shadowGeo = new THREE.PlaneGeometry(0.92, 0.92);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.position.y = 0.014;
    shadowDisc.renderOrder = 2;
    group.add(shadowDisc);
  }

  const makeBox = (w: number, h: number, d: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Pernas articuladas no quadril (y = 0.72)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.72, 0);
  const llMesh = makeBox(0.16, 0.62, 0.16, pantsMat);
  llMesh.position.y = -0.31;
  const lShoe = makeBox(0.17, 0.1, 0.24, shoeMat);
  lShoe.position.set(0, -0.67, -0.03);
  leftLeg.add(llMesh, lShoe);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.72, 0);
  const rlMesh = makeBox(0.16, 0.62, 0.16, pantsMat);
  rlMesh.position.y = -0.31;
  const rShoe = makeBox(0.17, 0.1, 0.24, shoeMat);
  rShoe.position.set(0, -0.67, -0.03);
  rightLeg.add(rlMesh, rShoe);
  group.add(rightLeg);

  // Tronco
  const body = new THREE.Group();
  const torso = makeBox(0.42, 0.56, 0.24, shirtMat);
  torso.position.y = 1.0;
  body.add(torso);

  // Crachá no peito acompanha cor do boné
  const badge = makeBox(0.12, 0.12, 0.03, capMat);
  badge.position.set(0.1, 1.1, -0.13);
  body.add(badge);

  // Braços articulados nos ombros (y = 1.24)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 1.24, 0);
  const laMesh = makeBox(0.13, 0.5, 0.13, shirtMat);
  laMesh.position.y = -0.22;
  const lHand = makeBox(0.11, 0.11, 0.11, skinMat);
  lHand.position.y = -0.49;
  leftArm.add(laMesh, lHand);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 1.24, 0);
  const raMesh = makeBox(0.13, 0.5, 0.13, shirtMat);
  raMesh.position.y = -0.22;
  const rHand = makeBox(0.11, 0.11, 0.11, skinMat);
  rHand.position.y = -0.49;
  rightArm.add(raMesh, rHand);
  body.add(rightArm);

  // Cabeça + cabelo + boné
  const head = makeBox(0.32, 0.32, 0.32, skinMat);
  head.position.y = 1.46;
  body.add(head);

  const hairBack = makeBox(0.34, 0.18, 0.1, hairMat);
  hairBack.position.set(0, 1.49, 0.14);
  body.add(hairBack);

  const hairLeft = makeBox(0.05, 0.12, 0.24, hairMat);
  hairLeft.position.set(-0.16, 1.52, 0.02);
  body.add(hairLeft);

  const hairRight = makeBox(0.05, 0.12, 0.24, hairMat);
  hairRight.position.set(0.16, 1.52, 0.02);
  body.add(hairRight);

  const capCrown = makeBox(0.35, 0.12, 0.35, capMat);
  capCrown.position.y = 1.64;
  body.add(capCrown);

  const capVisor = makeBox(0.34, 0.04, 0.2, capMat);
  capVisor.position.set(0, 1.59, -0.2);
  body.add(capVisor);

  group.add(body);

  let phase = 0;

  return {
    group,
    setColors: (next) => {
      if (next.shirt) shirtMat.color.set(next.shirt);
      if (next.cap) capMat.color.set(next.cap);
      if (next.hair) hairMat.color.set(next.hair);
    },
    updateAnimation: (speedMps, grounded, elapsed, dt, reducedMotion = false) => {
      const k = frameEase(0.22, dt);
      if (speedMps > 0.15 && grounded) {
        phase += dt * (4.5 + speedMps * 2.2);
        const swing = Math.sin(phase) * Math.min(0.85, speedMps * 0.17);
        leftLeg.rotation.x += (swing - leftLeg.rotation.x) * k;
        rightLeg.rotation.x += (-swing - rightLeg.rotation.x) * k;
        leftArm.rotation.x += (-swing * 0.85 - leftArm.rotation.x) * k;
        rightArm.rotation.x += (swing * 0.85 - rightArm.rotation.x) * k;
        body.position.y += (Math.abs(Math.sin(phase)) * 0.045 - body.position.y) * k;
      } else if (!grounded) {
        leftLeg.rotation.x += (0.35 - leftLeg.rotation.x) * k;
        rightLeg.rotation.x += (-0.28 - rightLeg.rotation.x) * k;
        leftArm.rotation.x += (-0.6 - leftArm.rotation.x) * k;
        rightArm.rotation.x += (-0.6 - rightArm.rotation.x) * k;
        body.position.y += (0 - body.position.y) * k;
      } else {
        const breathe = reducedMotion ? 0 : Math.sin(elapsed * 2.1) * 0.012;
        leftLeg.rotation.x += (0 - leftLeg.rotation.x) * k;
        rightLeg.rotation.x += (0 - rightLeg.rotation.x) * k;
        leftArm.rotation.x += (0 - leftArm.rotation.x) * k;
        rightArm.rotation.x += (0 - rightArm.rotation.x) * k;
        body.position.y += (breathe - body.position.y) * k;
      }
    },
  };
}
