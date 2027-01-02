import { describe, expect, it } from 'vitest';
import {
  applyJoystickCurve,
  buildSolidWallSegments3D,
  computeSmartSpawn3D,
  computeSpringArmDistForFloor,
  evaluateStairTransitionY,
  findMatchingStairZone,
  isVerticalConnector,
  raycastSpringArm,
  resolveCircleWallCollision,
  resolveSafeFloorPosition,
  shortestAngleDelta,
  shouldOpenInteractiveDoor,
  shouldUnlockStairZone,
  smoothCameraLook,
  stepWalkPhysics,
  type StairZone3D,
  type WalkState,
} from './walkPhysics';
import { buildRectangularWalls, detectRooms, pointInPolygon } from '../canvas/geometry';
import type { Opening, Wall } from '../../types/floorplan';

function makeState(overrides: Partial<WalkState> = {}): WalkState {
  return {
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    yaw: 0,
    pitch: 0,
    grounded: true,
    flying: false,
    ...overrides,
  };
}

describe('walkPhysics — Modo Passear estilo Roblox/Fortnite', () => {
  it('anda exatamente a mesma distância em 60 Hz e 120 Hz', () => {
    const s60 = makeState();
    const s120 = makeState();
    const input = { moveX: 0, moveForward: 1, run: false, jumpPressed: false };

    for (let i = 0; i < 60; i++) stepWalkPhysics(s60, input, 1 / 60, []);
    for (let i = 0; i < 120; i++) stepWalkPhysics(s120, input, 1 / 120, []);

    expect(s60.z).toBeCloseTo(s120.z, 2);
    expect(Math.abs(s60.z)).toBeGreaterThan(2.9);
    expect(Math.abs(s60.z)).toBeLessThanOrEqual(3.21);
  });

  it('bloqueia parede sólida mas permite atravessar vão de porta', () => {
    const wall: Wall = {
      id: 'w1',
      start: { x: 0, y: 0 },
      end: { x: 400, y: 0 },
      thicknessCm: 15,
      heightCm: 280,
      color: '#2B2D2F',
    };
    const door: Opening = {
      id: 'd1',
      wallId: 'w1',
      type: 'porta',
      offsetCm: 200,
      widthCm: 100,
      heightCm: 210,
      swingSide: 1,
      hingeSide: 1,
    };

    const segs = buildSolidWallSegments3D([wall], [door], { x: 200, y: 0 });
    expect(segs).toHaveLength(2); // esquerda e direita da porta

    // Tenta atravessar o trecho sólido à esquerda (x = -1.2)
    const blocked = resolveCircleWallCollision(-1.2, 0.05, 0.28, segs);
    expect(blocked.z).toBeGreaterThanOrEqual(0.3);

    // Atravessa exatamente pelo vão da porta (x = 0)
    const throughDoor = resolveCircleWallCollision(0, 0.0, 0.28, segs);
    expect(throughDoor.z).toBeCloseTo(0, 3);
  });

  it('encurta câmera no Spring-Arm antes da parede', () => {
    const wallSegs = [{ ax: -3, az: 1.5, bx: 3, bz: 1.5, halfThickM: 0.08 }];
    const dist = raycastSpringArm(0, 0, 0, 1, 3.0, wallSegs, 0.28);
    expect(dist).toBeLessThan(1.5);
    expect(dist).toBeCloseTo(1.5 - 0.08 - 0.28, 2);

    const openDist = raycastSpringArm(0, 0, 0, -1, 3.0, wallSegs, 0.28);
    expect(openDist).toBe(3.0);
  });

  it('pula com gravidade suave e volta ao chão', () => {
    const state = makeState();
    stepWalkPhysics(state, { moveX: 0, moveForward: 0, run: false, jumpPressed: true }, 0.016, []);
    expect(state.grounded).toBe(false);
    expect(state.y).toBeGreaterThan(0);

    for (let i = 0; i < 60; i++) {
      stepWalkPhysics(state, { moveX: 0, moveForward: 0, run: false, jumpPressed: false }, 1 / 60, []);
    }
    expect(state.grounded).toBe(true);
    expect(state.y).toBe(0);
  });

  it('faz spawn inteligente no centro do maior cômodo fechado', () => {
    const smallWalls = buildRectangularWalls(200, 200, 0, 0);
    const bigWalls = buildRectangularWalls(600, 400, 200, 0);
    const rooms = detectRooms([...smallWalls, ...bigWalls]);

    const spawn = computeSmartSpawn3D({ rooms }, { x: 400, y: 200 });
    // Centro do cômodo maior (x=500cm, y=200cm) => offset +1.0m em X, 0m em Z
    expect(spawn.x).toBeCloseTo(1.0, 2);
    expect(spawn.z).toBeCloseTo(0, 2);
  });

  it('não atravessa para trás da parede no Spring-Arm quando encostado de costas', () => {
    // Parede com centro em z=0.36 e meia-espessura 0.08 => face interna em z=0.28
    const wallSegs = [{ ax: -3, az: 0.36, bx: 3, bz: 0.36, halfThickM: 0.08 }];
    const dist = raycastSpringArm(0, 0, 0, 1, 3.0, wallSegs, 0.28);
    expect(dist).toBeGreaterThanOrEqual(0.14);
    expect(dist).toBeLessThan(0.28);
  });

  it('garante spawn dentro de cômodo em L (polígono côncavo)', () => {
    // L fino cujo centróide cai no recorte externo (ex.: x=180, y=180)
    const concavePoly = [
      { x: 0, y: 0 },
      { x: 600, y: 0 },
      { x: 600, y: 120 },
      { x: 120, y: 120 },
      { x: 120, y: 600 },
      { x: 0, y: 600 },
    ];
    const spawn = computeSmartSpawn3D(
      {
        rooms: [
          {
            id: 'r-l',
            name: 'Corredor L',
            kind: 'corredor',
            polygon: concavePoly,
            areaM2: 12.96,
            floorMaterial: 'porcelanato',
            wallColor: '#2B2D2F',
            signature: 'l',
          },
        ],
      },
      { x: 0, y: 0 },
    );
    const spawnCm = { x: spawn.x * 100, y: spawn.z * 100 };
    expect(pointInPolygon(spawnCm, concavePoly)).toBe(true);
  });
});

describe('walkPhysics — Multi-andar (v1.4.1)', () => {
  it('só abre portas do andar atual', () => {
    expect(shouldOpenInteractiveDoor(1, 1, 0, 0, 0.5, 0.5, 1.7)).toBe(true);
    expect(shouldOpenInteractiveDoor(1, 2, 0, 0, 0.5, 0.5, 1.7)).toBe(false);
    expect(shouldOpenInteractiveDoor(2, 2, 0, 0, 0.2, 0.1, 1.7)).toBe(true);
    expect(shouldOpenInteractiveDoor(2, 2, 0, 0, 3.0, 0, 1.7)).toBe(false);
  });

  it('usa segmentos do 2º andar no Spring-Arm e só desabilita acima de groundYM + floorHeightM', () => {
    const secondFloorWalls = [{ ax: -3, az: 1.5, bx: 3, bz: 1.5, halfThickM: 0.08 }];
    const groundY = 2.8;
    const floorH = 2.8;

    // No 2º andar (y = 2.8 < 5.6), a câmera deve respeitar a parede do 2º andar
    const clipped = computeSpringArmDistForFloor(
      0,
      groundY,
      0,
      0,
      1,
      3.0,
      groundY,
      floorH,
      secondFloorWalls,
    );
    expect(clipped).toBeCloseTo(1.5 - 0.08 - 0.28, 2);

    // Voando acima do 2º andar (y = 5.6 >= 5.6), o raycast é desativado
    const flyingFree = computeSpringArmDistForFloor(
      0,
      groundY + floorH,
      0,
      0,
      1,
      3.0,
      groundY,
      floorH,
      secondFloorWalls,
    );
    expect(flyingFree).toBe(3.0);
  });

  it('reconhece escada e elevador residencial como conectores verticais', () => {
    expect(isVerticalConnector('escada-reta', 'Escada')).toBe(true);
    expect(isVerticalConnector('wooden-stair', 'Staircase')).toBe(true);
    expect(isVerticalConnector('elevador-residencial', 'Elevador')).toBe(true);
    expect(isVerticalConnector('home-elevator', 'Lift')).toBe(true);
    expect(isVerticalConnector('sofa-3-lugares', 'Sofá')).toBe(false);
  });

  it('interpola altura suavemente na escada/elevador e evita ping-pong até sair do raio', () => {
    const zones: StairZone3D[] = [
      { floorFrom: 1, floorTo: 2, x: 1, z: 1, radiusM: 1.0, baseY: 0, topY: 2.8 },
    ];

    const matchUp = findMatchingStairZone(1.2, 1.0, 1, zones);
    expect(matchUp?.toFloor).toBe(2);
    expect(matchUp?.targetY).toBe(2.8);

    const matchDown = findMatchingStairZone(1.0, 1.2, 2, zones);
    expect(matchDown?.toFloor).toBe(1);
    expect(matchDown?.targetY).toBe(0);

    // Interpolação smoothstep: início = 0, meio = 1.4, fim = 2.8
    expect(
      evaluateStairTransitionY({
        fromFloor: 1,
        toFloor: 2,
        startY: 0,
        targetY: 2.8,
        elapsed: 0,
        duration: 0.5,
        zoneX: 1,
        zoneZ: 1,
        exitRadiusM: 1.35,
      }),
    ).toEqual({ y: 0, done: false });

    const mid = evaluateStairTransitionY({
      fromFloor: 1,
      toFloor: 2,
      startY: 0,
      targetY: 2.8,
      elapsed: 0.25,
      duration: 0.5,
      zoneX: 1,
      zoneZ: 1,
      exitRadiusM: 1.35,
    });
    expect(mid.y).toBeCloseTo(1.4, 3);
    expect(mid.done).toBe(false);

    const end = evaluateStairTransitionY({
      fromFloor: 1,
      toFloor: 2,
      startY: 0,
      targetY: 2.8,
      elapsed: 0.5,
      duration: 0.5,
      zoneX: 1,
      zoneZ: 1,
      exitRadiusM: 1.35,
    });
    expect(end.y).toBeCloseTo(2.8, 3);
    expect(end.done).toBe(true);

    // Bloqueio só libera após sair do raio de saída
    const lock = { x: 1, z: 1, exitRadiusM: 1.35 };
    expect(shouldUnlockStairZone(1.2, 1.0, lock)).toBe(false);
    expect(shouldUnlockStairZone(2.3, 1.0, lock)).toBe(false);
    expect(shouldUnlockStairZone(2.5, 1.0, lock)).toBe(true);
  });

  it('ao trocar de andar empurra para fora de parede ou spawna no maior cômodo se fora dele', () => {
    const walls = buildRectangularWalls(400, 400, 0, 0);
    const rooms = detectRooms(walls);
    const centerCm = { x: 200, y: 200 };
    const segs = buildSolidWallSegments3D(walls, [], centerCm);

    // Ponto fora da casa no 2º andar => spawna no centro do maior cômodo (0, 0)
    const outside = resolveSafeFloorPosition({ x: 8, z: 8 }, rooms, centerCm, segs);
    expect(outside.x).toBeCloseTo(0, 2);
    expect(outside.z).toBeCloseTo(0, 2);

    // Ponto em cima da parede direita (x = 2.0m) => empurrado para dentro com folga
    const onWall = resolveSafeFloorPosition({ x: 1.98, z: 0 }, rooms, centerCm, segs);
    expect(Math.abs(onWall.x)).toBeLessThan(1.7);
  });
});

describe('walkPhysics — Controles suaves estilo Roblox (v1.4.1-E)', () => {
  it('aplica zona morta radial de 12%, curva suave e auto-corrida acima de 92%', () => {
    expect(applyJoystickCurve(0.05, 0.05)).toEqual({ x: 0, y: 0, autoSprint: false });
    const mid = applyJoystickCurve(0, 0.56);
    expect(mid.y).toBeGreaterThan(0);
    expect(mid.y).toBeLessThan(0.56);
    expect(mid.autoSprint).toBe(false);

    const full = applyJoystickCurve(0, 0.95);
    expect(full.autoSprint).toBe(true);
    expect(full.y).toBeGreaterThan(0.85);
  });

  it('gira avatarYaw pelo caminho mais curto na direção real do movimento em 3ª pessoa', () => {
    const st = makeState({ yaw: 0, avatarYaw: 0 });
    // Câmera olha para -Z, mas jogador anda para a direita (+X) -> ângulo alvo = -PI/2
    for (let i = 0; i < 30; i++) {
      stepWalkPhysics(
        st,
        { moveX: 1, moveForward: 0, run: false, jumpPressed: false },
        1 / 60,
        [],
        0,
        false,
      );
    }
    expect(st.avatarYaw).toBeCloseTo(-Math.PI / 2, 1);

    // Quando parado, girar a câmera não gira o bonequinho à força
    st.yaw = Math.PI;
    stepWalkPhysics(
      st,
      { moveX: 0, moveForward: 0, run: false, jumpPressed: false },
      1 / 60,
      [],
      0,
      false,
    );
    expect(st.avatarYaw).toBeCloseTo(-Math.PI / 2, 1);

    expect(shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 3);
  });

  it('suaviza targetYaw/targetPitch em movimento normal e aplica direto com reducedMotion', () => {
    const smooth = makeState({ yaw: 0, pitch: 0, targetYaw: 1.0, targetPitch: -0.3 });
    smoothCameraLook(smooth, 1 / 60, false);
    expect(smooth.yaw).toBeGreaterThan(0);
    expect(smooth.yaw).toBeLessThan(1.0);
    expect(smooth.pitch).toBeLessThan(0);
    expect(smooth.pitch).toBeGreaterThan(-0.3);

    const instant = makeState({ yaw: 0, pitch: 0, targetYaw: 1.0, targetPitch: -0.3 });
    smoothCameraLook(instant, 1 / 60, true);
    expect(instant.yaw).toBe(1.0);
    expect(instant.pitch).toBe(-0.3);
  });
});
