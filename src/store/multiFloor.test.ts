import { describe, expect, it, beforeEach } from 'vitest';
import {
  DEFAULT_WALL_HEIGHT_CM,
  getProjectFloors,
  MAX_FLOORS,
  type FloorplanProject,
} from '../types/floorplan';
import { normalizeProject } from '../db/localDb';
import { parseMetersInput, useFloorplanStore } from './useFloorplanStore';
import { wallLength } from '../features/canvas/geometry';
import { stepWalkPhysics, type WalkState } from '../features/maquete3d/walkPhysics';

describe('múltiplos pavimentos (1º ao 4º andar)', () => {
  beforeEach(() => {
    useFloorplanStore.setState({
      projectId: 'test-multi-floor',
      nome: 'Casa Teste',
      heightCm: DEFAULT_WALL_HEIGHT_CM,
      walls: [],
      openings: [],
      rooms: [],
      furniture: [],
      activeFloor: 1,
      floors: [
        {
          level: 1,
          heightCm: DEFAULT_WALL_HEIGHT_CM,
          walls: [],
          openings: [],
          rooms: [],
          furniture: [],
        },
      ],
      past: [],
      future: [],
      historyByFloor: {},
    });
  });

  it('mantém 100% de compatibilidade com projetos antigos de 1 andar sem campo floors', () => {
    const legacy: FloorplanProject = {
      id: 'legado-1',
      nome: 'Casa Térrea',
      criadoEm: '2026-01-01T00:00:00.000Z',
      atualizadoEm: '2026-01-01T00:00:00.000Z',
      origem: 'livre',
      heightCm: 280,
      walls: [
        {
          id: 'w1',
          start: { x: 0, y: 0 },
          end: { x: 400, y: 0 },
          thicknessCm: 15,
          heightCm: 280,
          color: '#2B2D2F',
        },
      ],
      openings: [],
      rooms: [],
      furniture: [],
      larguraM: 4,
      comprimentoM: 0,
      areaTotalM2: 0,
    };

    const floors = getProjectFloors(legacy);
    expect(floors).toHaveLength(1);
    expect(floors[0].level).toBe(1);
    expect(floors[0].walls).toHaveLength(1);
    expect(normalizeProject(legacy).floors).toBeUndefined();
  });

  it('permite criar até 4 andares (copiando paredes ou vazio) e isola cada andar', () => {
    const store = useFloorplanStore.getState();
    store.addWall({ x: 0, y: 0 }, { x: 500, y: 0 });
    expect(useFloorplanStore.getState().walls).toHaveLength(1);

    // 2º andar copiando paredes do 1º
    const f2 = useFloorplanStore.getState().addFloor(true);
    expect(f2).toBe(2);
    expect(useFloorplanStore.getState().activeFloor).toBe(2);
    expect(useFloorplanStore.getState().walls).toHaveLength(1);
    const f1WallId = useFloorplanStore.getState().floors[0].walls[0].id;
    const f2WallId = useFloorplanStore.getState().walls[0].id;
    expect(f2WallId).not.toBe(f1WallId);

    // 3º andar começando vazio
    const f3 = useFloorplanStore.getState().addFloor(false);
    expect(f3).toBe(3);
    expect(useFloorplanStore.getState().walls).toHaveLength(0);

    // 4º andar (limite máximo)
    const f4 = useFloorplanStore.getState().addFloor(false);
    expect(f4).toBe(MAX_FLOORS);

    // 5º andar deve ser recusado
    const f5 = useFloorplanStore.getState().addFloor(false);
    expect(f5).toBeNull();
    expect(useFloorplanStore.getState().floors).toHaveLength(4);

    // Voltar ao 1º andar preserva as paredes originais
    useFloorplanStore.getState().setActiveFloor(1);
    expect(useFloorplanStore.getState().activeFloor).toBe(1);
    expect(useFloorplanStore.getState().walls[0].id).toBe(f1WallId);
  });

  it('removeTopFloor remove apenas o andar mais alto e nunca remove o 1º andar', () => {
    useFloorplanStore.getState().addFloor(false);
    useFloorplanStore.getState().addFloor(false);
    expect(useFloorplanStore.getState().floors).toHaveLength(3);

    useFloorplanStore.getState().removeTopFloor();
    expect(useFloorplanStore.getState().floors).toHaveLength(2);
    expect(useFloorplanStore.getState().activeFloor).toBe(2);

    useFloorplanStore.getState().removeTopFloor();
    expect(useFloorplanStore.getState().floors).toHaveLength(1);
    expect(useFloorplanStore.getState().activeFloor).toBe(1);

    // Nunca remove o térreo
    useFloorplanStore.getState().removeTopFloor();
    expect(useFloorplanStore.getState().floors).toHaveLength(1);
  });

  it('stepWalkPhysics mantém o jogador apoiado na laje do andar atual (groundYM)', () => {
    const state: WalkState = {
      x: 0,
      y: 2.8,
      z: 0,
      vy: 0,
      yaw: 0,
      pitch: 0,
      grounded: true,
      flying: false,
      currentFloor: 2,
    };

    stepWalkPhysics(
      state,
      { moveX: 0, moveForward: 0, run: false, jumpPressed: false },
      0.016,
      [],
      2.8,
    );
    expect(state.y).toBe(2.8);
    expect(state.grounded).toBe(true);
  });

  it('undo e redo preservam outros andares e sincronizam floors imediatamente', () => {
    const store = useFloorplanStore.getState();
    store.addWall({ x: 0, y: 0 }, { x: 400, y: 0 });
    store.addFloor(false);
    useFloorplanStore.getState().addWall({ x: 0, y: 0 }, { x: 300, y: 0 });
    expect(useFloorplanStore.getState().walls).toHaveLength(1);

    useFloorplanStore.getState().undo();
    expect(useFloorplanStore.getState().walls).toHaveLength(0);
    expect(useFloorplanStore.getState().floors[1].walls).toHaveLength(0);
    expect(useFloorplanStore.getState().floors[0].walls).toHaveLength(1);

    useFloorplanStore.getState().redo();
    expect(useFloorplanStore.getState().walls).toHaveLength(1);
    expect(useFloorplanStore.getState().floors[1].walls).toHaveLength(1);
    expect(useFloorplanStore.getState().floors[0].walls).toHaveLength(1);
  });

  it('preserva histórico undo/redo separado por andar ao alternar entre pavimentos', () => {
    useFloorplanStore.getState().addWall({ x: 0, y: 0 }, { x: 400, y: 0 });
    useFloorplanStore.getState().addFloor(false);
    useFloorplanStore.getState().addWall({ x: 0, y: 0 }, { x: 250, y: 0 });

    // Troca para o 1º andar: histórico do 1º continua intacto
    useFloorplanStore.getState().setActiveFloor(1);
    expect(useFloorplanStore.getState().past).toHaveLength(1);
    expect(useFloorplanStore.getState().walls).toHaveLength(1);

    // Troca de volta para o 2º andar: histórico do 2º também continua intacto
    useFloorplanStore.getState().setActiveFloor(2);
    expect(useFloorplanStore.getState().past).toHaveLength(1);
    expect(useFloorplanStore.getState().walls).toHaveLength(1);

    // Desfaz apenas no 2º andar
    useFloorplanStore.getState().undo();
    expect(useFloorplanStore.getState().walls).toHaveLength(0);
    useFloorplanStore.getState().setActiveFloor(1);
    expect(useFloorplanStore.getState().walls).toHaveLength(1);
  });

  it('parseMetersInput aceita vírgula/ponto e limita entre 0,4 m e 30 m', () => {
    expect(parseMetersInput('4,5')).toBeCloseTo(4.5, 3);
    expect(parseMetersInput('4.50 m')).toBeCloseTo(4.5, 3);
    expect(parseMetersInput('0.1')).toBeCloseTo(0.4, 3);
    expect(parseMetersInput('99')).toBeCloseTo(30, 3);
    expect(parseMetersInput('abc')).toBeNull();
    expect(parseMetersInput('-2')).toBeNull();
  });

  it('resizeWallLength preserva o ângulo, move ponta conectada, limita aberturas e permite desfazer', () => {
    const store = useFloorplanStore.getState();
    store.addWall({ x: 0, y: 0 }, { x: 400, y: 0 });
    store.addWall({ x: 400, y: 0 }, { x: 400, y: 300 });
    const wall1 = useFloorplanStore.getState().walls[0];
    const op = useFloorplanStore.getState().addOpeningOnWall(wall1.id, 320, 'porta');
    expect(op).not.toBeNull();

    // Encurta a parede de 400 cm para 200 cm: ângulo horizontal preservado, ponta conectada acompanha e porta é reposicionada
    useFloorplanStore.getState().resizeWallLength(wall1.id, 200);
    const updated1 = useFloorplanStore.getState().walls[0];
    const updated2 = useFloorplanStore.getState().walls[1];
    expect(wallLength(updated1)).toBeCloseTo(200, 1);
    expect(updated1.end.y).toBe(0);
    expect(updated2.start.x).toBeCloseTo(200, 1);

    const clampedOp = useFloorplanStore.getState().openings[0];
    expect(clampedOp.offsetCm + clampedOp.widthCm / 2).toBeLessThanOrEqual(200);

    // Desfazer restaura o comprimento anterior
    useFloorplanStore.getState().undo();
    expect(wallLength(useFloorplanStore.getState().walls[0])).toBeCloseTo(400, 1);
  });
});
