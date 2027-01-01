import { describe, expect, it } from 'vitest';
import { CLIENT_MISSIONS, evaluateMission } from './clientMissions';
import { FLOORPLAN_TEMPLATES } from './templates';
import { buildRectangularWalls, detectRooms } from '../features/canvas/geometry';
import type { FloorplanProject } from '../types/floorplan';

function makeEmptyProject(): FloorplanProject {
  return {
    id: 'empty',
    nome: 'Vazio',
    criadoEm: '2027-01-01T00:00:00Z',
    atualizadoEm: '2027-01-01T00:00:00Z',
    origem: 'livre',
    heightCm: 280,
    walls: [],
    openings: [],
    rooms: [],
    furniture: [],
    larguraM: 0,
    comprimentoM: 0,
    areaTotalM2: 0,
  };
}

describe('CLIENT_MISSIONS — 8 Missões Opcionais', () => {
  it('contém exatamente 8 missões com critérios objetivos', () => {
    expect(CLIENT_MISSIONS).toHaveLength(8);
    for (const m of CLIENT_MISSIONS) {
      expect(m.criteria.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('o modelo Quarto gamer 12 m² completa a missão de Quarto gamer', () => {
    const mission = CLIENT_MISSIONS.find((m) => m.id === 'missao-quarto-gamer')!;
    const template = FLOORPLAN_TEMPLATES.find((t) => t.id === 'tpl-quarto-gamer-12m2')!;

    const result = evaluateMission(mission, template.project);
    expect(result.allDone).toBe(true);
    expect(result.completedCount).toBe(result.totalCount);
  });

  it('o modelo Casa moderna com piscina completa a missão Casa de praia', () => {
    const mission = CLIENT_MISSIONS.find((m) => m.id === 'missao-casa-praia')!;
    const template = FLOORPLAN_TEMPLATES.find((t) => t.id === 'tpl-casa-moderna-piscina')!;

    const result = evaluateMission(mission, template.project);
    expect(result.allDone).toBe(true);
  });

  it('uma prancheta vazia tem progresso parcial baixo sem travar', () => {
    const mission = CLIENT_MISSIONS[0];
    const result = evaluateMission(mission, makeEmptyProject());
    expect(result.allDone).toBe(false);
    expect(result.completedCount).toBeLessThan(result.totalCount);
  });

  it('atualiza critério de área ao fechar um cômodo de 12 m²', () => {
    const mission = CLIENT_MISSIONS.find((m) => m.id === 'missao-quarto-gamer')!;
    const walls = buildRectangularWalls(400, 300, 0, 0);
    const rooms = detectRooms(walls);
    const project = {
      ...makeEmptyProject(),
      walls,
      rooms,
    };

    const result = evaluateMission(mission, project);
    const c1 = result.items.find((i) => i.id === 'c1');
    const c2 = result.items.find((i) => i.id === 'c2');
    expect(c1?.done).toBe(true);
    expect(c2?.done).toBe(true);
  });
});
