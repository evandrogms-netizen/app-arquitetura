import { describe, expect, it } from 'vitest';
import {
  buildSolidWallSegments3D,
  computeSmartSpawn3D,
  raycastSpringArm,
  resolveCircleWallCollision,
  stepWalkPhysics,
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

    expect(s60.z).toBeCloseTo(s120.z, 3);
    expect(Math.abs(s60.z)).toBeCloseTo(3.2, 2);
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
