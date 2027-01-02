import { describe, expect, it } from 'vitest';
import { selectRoofFloor } from './houseBuilder3D';

describe('houseBuilder3D — selectRoofFloor', () => {
  it('não flutua o telhado sobre um 2º andar vazio (walls.length === 0)', () => {
    const res = selectRoofFloor([
      { level: 1, heightCm: 280, walls: [{ id: 'w1' }] },
      { level: 2, heightCm: 280, walls: [] },
    ]);
    expect(res.floor.level).toBe(1);
    expect(res.baseYM).toBeCloseTo(2.8, 3);
  });

  it('apoia o telhado no andar mais alto que realmente tem paredes', () => {
    const res = selectRoofFloor([
      { level: 1, heightCm: 300, walls: [{ id: 'w1' }] },
      { level: 2, heightCm: 280, walls: [{ id: 'w2' }] },
      { level: 3, heightCm: 280, walls: [] },
    ]);
    expect(res.floor.level).toBe(2);
    expect(res.baseYM).toBeCloseTo(5.8, 3);
  });

  it('faz fallback seguro para o 1º andar quando nenhum andar tem paredes', () => {
    const res = selectRoofFloor([
      { level: 1, heightCm: 280, walls: [] },
      { level: 2, heightCm: 280, walls: [] },
    ]);
    expect(res.floor.level).toBe(1);
    expect(res.baseYM).toBeCloseTo(2.8, 3);
  });
});
