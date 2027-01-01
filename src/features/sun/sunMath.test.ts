import { describe, expect, it } from 'vitest';
import {
  analyzeWindowSunlight,
  computeBrazilSunState,
  formatSunHour,
} from './sunMath';
import type { Opening, Wall } from '../../types/floorplan';

describe('sunMath — Sol real do Brasil (Hemisfério Sul)', () => {
  it('formata o horário solar com precisão', () => {
    expect(formatSunHour(6)).toBe('06:00');
    expect(formatSunHour(12.5)).toBe('12:30');
    expect(formatSunHour(17)).toBe('17:00');
  });

  it('nasce no Leste às 7h, passa alto pelo Norte ao meio-dia (12h) e se põe no Oeste às 17h', () => {
    const morning = computeBrazilSunState(7, 0);
    expect(morning.direction3D.x).toBeGreaterThan(0.5); // Leste (+X)
    expect(morning.periodLabel).toBe('Manhã');

    const lateMorning = computeBrazilSunState(10, 0);
    expect(lateMorning.periodLabel).toBe('Manhã');

    const noon = computeBrazilSunState(12, 0);
    expect(noon.elevationDeg).toBeGreaterThan(65); // Sol bem alto
    expect(noon.direction3D.z).toBeLessThan(0); // Norte (-Z no Hemisfério Sul!)
    expect(Math.abs(noon.direction3D.x)).toBeLessThan(0.05);
    expect(noon.periodLabel).toBe('Meio-dia');

    const earlyAfternoon = computeBrazilSunState(14, 0);
    expect(earlyAfternoon.periodLabel).toBe('Tarde');

    const afternoon = computeBrazilSunState(17, 0);
    expect(afternoon.direction3D.x).toBeLessThan(-0.5); // Oeste (-X)
    expect(afternoon.periodLabel).toBe('Tarde');
  });

  it('girar o ângulo do Norte (northAngleDeg) rotaciona corretamente a direção solar', () => {
    const noon0 = computeBrazilSunState(12, 0);
    const noon90 = computeBrazilSunState(12, 90);

    // Ao girar o Norte em 90° horário, o Sol do meio-dia vai para o lado Leste (+X)
    expect(noon0.sunVector2D.y).toBeCloseTo(-1, 3);
    expect(noon90.sunVector2D.x).toBeCloseTo(1, 3);
    expect(Math.abs(noon90.sunVector2D.y)).toBeLessThan(0.01);
  });

  it('detecta janelas iluminadas e projeta feixes na direção oposta ao Sol', () => {
    const northWall: Wall = {
      id: 'w-norte',
      start: { x: 0, y: 0 },
      end: { x: 400, y: 0 },
      thicknessCm: 15,
      heightCm: 280,
      color: '#2B2D2F',
    };
    const win: Opening = {
      id: 'j1',
      wallId: 'w-norte',
      type: 'janela',
      offsetCm: 200,
      widthCm: 120,
      heightCm: 120,
      swingSide: 1,
      hingeSide: 1,
    };

    const beams = analyzeWindowSunlight([northWall], [win], 12, 0);
    expect(beams).toHaveLength(1);
    // Sol ao Norte (-Y) empurra o feixe para o Sul (+Y)
    expect(beams[0].p3.y).toBeGreaterThan(beams[0].p2.y);
  });
});
