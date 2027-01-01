import { describe, expect, it } from 'vitest';
import {
  buildRectangularWalls,
  detectRooms,
  formatAreaM2,
  formatMeters,
  lockWallAngle,
  pointInPolygon,
  polygonAreaM2,
  snapEndpointToWalls,
  snapToGrid,
} from './geometry';
import type { Wall } from '../../types/floorplan';

describe('geometry — TraçoLab', () => {
  it('faz encaixe magnético (snap) na grade de 10 em 10 cm', () => {
    expect(snapToGrid({ x: 14, y: 26 })).toEqual({ x: 10, y: 30 });
    expect(snapToGrid({ x: -16, y: 5 })).toEqual({ x: -20, y: 10 });
    expect(snapToGrid({ x: 400, y: 300 })).toEqual({ x: 400, y: 300 });
  });

  it('trava o ângulo em 0°, 90° e 45° quando próximo', () => {
    // Quase horizontal (0°)
    const horiz = lockWallAngle({ x: 0, y: 0 }, { x: 300, y: 18 });
    expect(horiz.y).toBe(0);
    expect(horiz.x).toBe(300);

    // Quase vertical (90°)
    const vert = lockWallAngle({ x: 100, y: 100 }, { x: 112, y: 400 });
    expect(vert.x).toBe(100);
    expect(vert.y).toBe(400);

    // Quase 45°
    const diag = lockWallAngle({ x: 0, y: 0 }, { x: 205, y: 195 });
    expect(diag.x).toBe(diag.y);
    expect(diag.x).toBe(200);
  });

  it('une automaticamente pontas de paredes próximas (<= 20 cm)', () => {
    const walls: Wall[] = [
      {
        id: 'w1',
        start: { x: 0, y: 0 },
        end: { x: 400, y: 0 },
        thicknessCm: 15,
        heightCm: 280,
        color: '#2B2D2F',
      },
    ];

    const perto = snapEndpointToWalls({ x: 388, y: 12 }, walls, 20);
    expect(perto.snappedToCorner).toBe(true);
    expect(perto.point).toEqual({ x: 400, y: 0 });

    const longe = snapEndpointToWalls({ x: 350, y: 50 }, walls, 20);
    expect(longe.snappedToCorner).toBe(false);
    expect(longe.point).toEqual({ x: 350, y: 50 });
  });

  it('calcula área exata em m² pela fórmula de Shoelace', () => {
    const retangulo = [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 300 },
      { x: 0, y: 300 },
    ];
    expect(polygonAreaM2(retangulo)).toBe(12);
    expect(formatAreaM2(12)).toBe('12,00 m²');
    expect(formatMeters(340)).toBe('3,40 m');
  });

  it('detecta automaticamente um quarto fechado a partir de 4 paredes', () => {
    const walls = buildRectangularWalls(400, 300, 0, 0);
    const rooms = detectRooms(walls);

    expect(rooms).toHaveLength(1);
    expect(rooms[0].areaM2).toBe(12);
    expect(pointInPolygon({ x: 200, y: 150 }, rooms[0].polygon)).toBe(true);
  });

  it('detecta dois cômodos ao dividir um retângulo com parede interna', () => {
    const outer = buildRectangularWalls(600, 400, 0, 0);
    const divisor: Wall = {
      id: 'w-div',
      start: { x: 300, y: 0 },
      end: { x: 300, y: 400 },
      thicknessCm: 15,
      heightCm: 280,
      color: '#2B2D2F',
    };
    const rooms = detectRooms([...outer, divisor]);
    expect(rooms).toHaveLength(2);
    const areas = rooms.map((r) => r.areaM2).sort((a, b) => a - b);
    expect(areas).toEqual([12, 12]);
  });

  it('preserva nome e piso de um cômodo existente após redetecção', () => {
    const walls = buildRectangularWalls(400, 300, 0, 0);
    const initial = detectRooms(walls);
    const customized = initial.map((r) => ({
      ...r,
      name: 'Quarto do Azer',
      kind: 'quarto' as const,
      floorMaterial: 'deck-madeira' as const,
    }));

    const redetected = detectRooms(walls, customized);
    expect(redetected).toHaveLength(1);
    expect(redetected[0].name).toBe('Quarto do Azer');
    expect(redetected[0].floorMaterial).toBe('deck-madeira');
  });

  it('não trava e retorna vazio com 3 paredes abertas ou desconectadas', () => {
    const openChain: Wall[] = [
      { id: 'w1', start: { x: 0, y: 0 }, end: { x: 300, y: 0 }, thicknessCm: 15, heightCm: 280, color: '#2B2D2F' },
      { id: 'w2', start: { x: 300, y: 0 }, end: { x: 300, y: 300 }, thicknessCm: 15, heightCm: 280, color: '#2B2D2F' },
      { id: 'w3', start: { x: 300, y: 300 }, end: { x: 0, y: 300 }, thicknessCm: 15, heightCm: 280, color: '#2B2D2F' },
    ];
    expect(detectRooms(openChain)).toEqual([]);

    const disconnected: Wall[] = [
      { id: 'd1', start: { x: 0, y: 0 }, end: { x: 200, y: 0 }, thicknessCm: 15, heightCm: 280, color: '#2B2D2F' },
      { id: 'd2', start: { x: 0, y: 150 }, end: { x: 200, y: 150 }, thicknessCm: 15, heightCm: 280, color: '#2B2D2F' },
      { id: 'd3', start: { x: 0, y: 300 }, end: { x: 200, y: 300 }, thicknessCm: 15, heightCm: 280, color: '#2B2D2F' },
    ];
    expect(detectRooms(disconnected)).toEqual([]);
  });
});
