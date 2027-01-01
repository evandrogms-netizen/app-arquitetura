import { describe, expect, it } from 'vitest';
import {
  cmToMeters,
  computeProjectBoundingSphere,
  computeRoofFootprint,
  getProjectCenterCm,
  HALF_WALL_HEIGHT_CM,
  sliceWallIntoSolidBoxes,
  toWorld3D,
} from './sceneMath';
import { FLOORPLAN_TEMPLATES } from '../../data/templates';
import type { Opening, Wall } from '../../types/floorplan';

describe('sceneMath — Conversão 2D para 3D', () => {
  it('converte centímetros para metros 3D centrados na origem', () => {
    expect(cmToMeters(400)).toBe(4);
    expect(cmToMeters(125)).toBe(1.25);

    const center = { x: 200, y: 150 };
    expect(toWorld3D({ x: 200, y: 150 }, center)).toEqual({ x: 0, z: 0 });
    expect(toWorld3D({ x: 400, y: 300 }, center)).toEqual({ x: 2, z: 1.5 });
  });

  it('recorta parede com porta deixando vão livre e bandeira superior', () => {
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
      offsetCm: 100,
      widthCm: 80,
      heightCm: 210,
      swingSide: 1,
      hingeSide: 1,
    };

    const boxes = sliceWallIntoSolidBoxes(wall, [door], 280);
    // Lateral esquerda (0..60), bandeira (60..140, y 210..280), lateral direita (140..400)
    expect(boxes).toHaveLength(3);
    expect(boxes[0]).toEqual({ offsetStartCm: 0, offsetEndCm: 60, yBottomCm: 0, yTopCm: 280 });
    expect(boxes[1]).toEqual({ offsetStartCm: 60, offsetEndCm: 140, yBottomCm: 210, yTopCm: 280 });
    expect(boxes[2]).toEqual({ offsetStartCm: 140, offsetEndCm: 400, yBottomCm: 0, yTopCm: 280 });

    // No modo meia-parede (125 cm), não há bandeira acima de 210 cm
    const halfBoxes = sliceWallIntoSolidBoxes(wall, [door], HALF_WALL_HEIGHT_CM);
    expect(halfBoxes).toHaveLength(2);
    expect(halfBoxes[0].yTopCm).toBe(125);
  });

  it('recorta parede com janela criando peitoril e verga', () => {
    const wall: Wall = {
      id: 'w1',
      start: { x: 0, y: 0 },
      end: { x: 400, y: 0 },
      thicknessCm: 15,
      heightCm: 280,
      color: '#2B2D2F',
    };
    const win: Opening = {
      id: 'j1',
      wallId: 'w1',
      type: 'janela',
      offsetCm: 200,
      widthCm: 120,
      heightCm: 120,
      swingSide: 1,
      hingeSide: 1,
    };

    const boxes = sliceWallIntoSolidBoxes(wall, [win], 280);
    // Esquerda + peitoril (0..100) + verga (210..280) + direita
    expect(boxes).toHaveLength(4);
    expect(boxes[1]).toEqual({ offsetStartCm: 140, offsetEndCm: 260, yBottomCm: 0, yTopCm: 100 });
    expect(boxes[2]).toEqual({ offsetStartCm: 140, offsetEndCm: 260, yBottomCm: 210, yTopCm: 280 });
  });

  it('calcula centro e raio de enquadramento válidos para as 4 Plantas Modelo', () => {
    for (const tpl of FLOORPLAN_TEMPLATES) {
      const center = getProjectCenterCm(tpl.project);
      expect(Number.isFinite(center.x)).toBe(true);
      expect(Number.isFinite(center.y)).toBe(true);

      const sphere = computeProjectBoundingSphere(tpl.project);
      expect(sphere.radius).toBeGreaterThan(2);
      expect(sphere.widthM).toBeGreaterThan(2);
      expect(sphere.depthM).toBeGreaterThan(2);

      const roofFp = computeRoofFootprint(tpl.project.walls, tpl.project.rooms, 40);
      expect(roofFp).not.toBeNull();
      expect(roofFp!.overhangCm).toBe(40);
      expect(roofFp!.widthCm).toBeGreaterThan(100);
    }

    expect(computeRoofFootprint([], [])).toBeNull();
  });

  it('respeita heightCm de 220 cm para portão de garagem e porta pivotante sem sobrepor bandeira', () => {
    const wall: Wall = {
      id: 'w1',
      start: { x: 0, y: 0 },
      end: { x: 500, y: 0 },
      thicknessCm: 15,
      heightCm: 280,
      color: '#2B2D2F',
    };
    const garage: Opening = {
      id: 'g1',
      wallId: 'w1',
      type: 'portao-garagem',
      offsetCm: 200,
      widthCm: 280,
      heightCm: 220,
      swingSide: 1,
      hingeSide: 1,
    };
    const pivot: Opening = {
      id: 'p1',
      wallId: 'w1',
      type: 'porta-pivotante',
      offsetCm: 420,
      widthCm: 110,
      heightCm: 220,
      swingSide: 1,
      hingeSide: 1,
    };

    const boxes = sliceWallIntoSolidBoxes(wall, [garage, pivot], 280);
    const lintels = boxes.filter((b) => b.yBottomCm > 0);
    expect(lintels).toHaveLength(2);
    expect(lintels[0]).toEqual({ offsetStartCm: 60, offsetEndCm: 340, yBottomCm: 220, yTopCm: 280 });
    expect(lintels[1]).toEqual({ offsetStartCm: 365, offsetEndCm: 475, yBottomCm: 220, yTopCm: 280 });
  });

  it('trata aberturas sobrepostas sem gerar caixas duplicadas ou invertidas', () => {
    const wall: Wall = {
      id: 'w1',
      start: { x: 0, y: 0 },
      end: { x: 400, y: 0 },
      thicknessCm: 15,
      heightCm: 280,
      color: '#2B2D2F',
    };
    const opA: Opening = {
      id: 'a',
      wallId: 'w1',
      type: 'porta',
      offsetCm: 150,
      widthCm: 100,
      heightCm: 210,
      swingSide: 1,
      hingeSide: 1,
    };
    const opB: Opening = {
      id: 'b',
      wallId: 'w1',
      type: 'porta',
      offsetCm: 180,
      widthCm: 100,
      heightCm: 210,
      swingSide: 1,
      hingeSide: 1,
    };

    const boxes = sliceWallIntoSolidBoxes(wall, [opA, opB], 280);
    for (const b of boxes) {
      expect(b.offsetEndCm).toBeGreaterThan(b.offsetStartCm);
    }
    const lintels = boxes.filter((b) => b.yBottomCm === 210);
    expect(lintels).toEqual([
      { offsetStartCm: 100, offsetEndCm: 200, yBottomCm: 210, yTopCm: 280 },
      { offsetStartCm: 200, offsetEndCm: 230, yBottomCm: 210, yTopCm: 280 },
    ]);
  });

  it('centraliza projeto só com móveis sem puxar retângulo fantasma 600x400', () => {
    const project = {
      walls: [],
      heightCm: 280,
      furniture: [
        {
          id: 'f1',
          catalogId: 'sofa-3',
          name: 'Sofá',
          x: 1200,
          y: 900,
          widthCm: 200,
          depthCm: 100,
          heightCm: 80,
          rotationDeg: 0,
        },
      ],
    };
    expect(getProjectCenterCm(project)).toEqual({ x: 1200, y: 900 });
    const sphere = computeProjectBoundingSphere(project);
    expect(sphere.widthM).toBeCloseTo(2, 2);
    expect(sphere.depthM).toBeCloseTo(2, 2);
  });
});
