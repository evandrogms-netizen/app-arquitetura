import { describe, expect, it } from 'vitest';
import { analyzeFloorplan } from './architectRules';
import { buildRectangularWalls, detectRooms } from '../features/canvas/geometry';
import type { FloorplanProject } from '../types/floorplan';

function makeBaseProject(
  widthCm: number,
  lengthCm: number,
  overrides: Partial<FloorplanProject> = {},
): FloorplanProject {
  const walls = buildRectangularWalls(widthCm, lengthCm, 0, 0);
  const rooms = detectRooms(walls).map((r) => ({
    ...r,
    name: 'Quarto do Azer',
    kind: 'quarto' as const,
  }));

  return {
    id: 'test-proj',
    nome: 'Teste',
    criadoEm: '2027-01-01T00:00:00Z',
    atualizadoEm: '2027-01-01T00:00:00Z',
    origem: 'livre',
    heightCm: 280,
    walls,
    openings: [],
    rooms,
    furniture: [],
    larguraM: widthCm / 100,
    comprimentoM: lengthCm / 100,
    areaTotalM2: Number(((widthCm * lengthCm) / 10000).toFixed(2)),
    ...overrides,
  };
}

describe('architectRules — Revisor Offline', () => {
  it('avisa quando um quarto fechado não tem janela', () => {
    const project = makeBaseProject(400, 300);
    const result = analyzeFloorplan(project);

    const winAlert = result.items.find((i) => i.category === 'iluminacao' && i.level === 'aviso');
    expect(winAlert).toBeDefined();
    expect(winAlert?.title).toContain('sem janela');
  });

  it('avisa quando há cômodo fechado mas nenhuma porta na planta', () => {
    const project = makeBaseProject(400, 300);
    const eastWall = project.walls[1];
    project.openings = [
      {
        id: 'win-only',
        wallId: eastWall.id,
        type: 'janela',
        offsetCm: 150,
        widthCm: 120,
        heightCm: 120,
        swingSide: 1,
        hingeSide: 1,
      },
    ];
    const result = analyzeFloorplan(project);

    const doorAlert = result.items.find((i) => i.id === 'sem-porta' && i.level === 'aviso');
    expect(doorAlert).toBeDefined();
    expect(doorAlert?.message).toContain('Portas');
    expect(result.items.some((i) => i.id === 'elogio-portas')).toBe(false);
  });

  it('avisa quando o giro de abertura de uma porta colide com um móvel', () => {
    const project = makeBaseProject(400, 300);
    const northWall = project.walls[0];

    project.openings = [
      {
        id: 'door-1',
        wallId: northWall.id,
        type: 'porta',
        offsetCm: 100,
        widthCm: 80,
        heightCm: 210,
        swingSide: 1,
        hingeSide: 1,
      },
    ];
    project.furniture = [
      {
        id: 'bed-1',
        catalogId: 'cama-solteiro',
        name: 'Cama de solteiro',
        x: 110,
        y: 50,
        widthCm: 190,
        depthCm: 90,
        heightCm: 55,
        rotationDeg: 0,
      },
    ];

    const result = analyzeFloorplan(project);
    const doorAlert = result.items.find((i) => i.category === 'portas' && i.level === 'aviso');
    expect(doorAlert).toBeDefined();
    expect(doorAlert?.title).toContain('Cama de solteiro');
  });

  it('elogia uma planta bem resolvida com janela, porta livre e boas medidas', () => {
    const project = makeBaseProject(400, 350);
    const northWall = project.walls[0];
    const eastWall = project.walls[1];

    project.openings = [
      {
        id: 'door-ok',
        wallId: northWall.id,
        type: 'porta',
        offsetCm: 80,
        widthCm: 80,
        heightCm: 210,
        swingSide: 1,
        hingeSide: 1,
      },
      {
        id: 'win-ok',
        wallId: eastWall.id,
        type: 'janela',
        offsetCm: 175,
        widthCm: 120,
        heightCm: 120,
        swingSide: 1,
        hingeSide: 1,
      },
    ];
    project.furniture = [
      {
        id: 'bed-ok',
        catalogId: 'cama-solteiro',
        name: 'Cama de solteiro',
        x: 280,
        y: 260,
        widthCm: 190,
        depthCm: 90,
        heightCm: 55,
        rotationDeg: 0,
      },
    ];

    const result = analyzeFloorplan(project);
    expect(result.alertsCount).toBe(0);
    expect(result.praisesCount).toBeGreaterThanOrEqual(2);
    expect(result.badge).toBe('Projeto muito caprichado!');
  });
});
