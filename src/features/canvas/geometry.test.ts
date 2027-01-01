import { describe, expect, it } from 'vitest';
import {
  buildRectangularWalls,
  detectRooms,
  findSmartGuide,
  formatAreaM2,
  formatMeters,
  lockWallAngle,
  pointInPolygon,
  polygonAreaM2,
  resolveWallStrokeColor,
  snapEndpointToWalls,
  snapToGrid,
  wallTouchesRoom,
} from './geometry';
import {
  ARCHITECTURAL_COLOR_SWATCHES,
  FLOOR_MATERIAL_INFO,
  OPENING_CATALOG,
  ROOF_COLOR_SWATCHES,
  ROOF_STYLES,
  ROOM_KIND_LABELS,
  type Wall,
} from '../../types/floorplan';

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

  it('une automaticamente pontas de paredes próximas (até 35 cm) e corpo de parede em T', () => {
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

    const pertoPonta = snapEndpointToWalls({ x: 372, y: 18 }, walls, 35);
    expect(pertoPonta.snappedToCorner).toBe(true);
    expect(pertoPonta.point).toEqual({ x: 400, y: 0 });

    const pertoCorpo = snapEndpointToWalls({ x: 200, y: 22 }, walls, 35);
    expect(pertoCorpo.snappedToCorner).toBe(false);
    expect(pertoCorpo.snappedToWall).toBe(true);
    expect(pertoCorpo.point).toEqual({ x: 200, y: 0 });

    const longe = snapEndpointToWalls({ x: 200, y: 80 }, walls, 35);
    expect(longe.snappedToCorner).toBe(false);
    expect(longe.snappedToWall).toBe(false);
    expect(longe.point).toEqual({ x: 200, y: 80 });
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

  it('fecha cômodo com 4 paredes mesmo com pontas até 35 cm desalinhadas via snap e detecta junção em T com 10 cm de folga', () => {
    const walls: Wall[] = [];
    const pushSnapped = (id: string, rawStart: { x: number; y: number }, rawEnd: { x: number; y: number }) => {
      const s = snapEndpointToWalls(rawStart, walls, 35);
      const e = snapEndpointToWalls(rawEnd, walls, 35);
      walls.push({ id, start: s.point, end: e.point, thicknessCm: 15, heightCm: 280, color: '#2B2D2F' });
    };
    pushSnapped('w1', { x: 0, y: 0 }, { x: 400, y: 0 });
    pushSnapped('w2', { x: 418, y: 20 }, { x: 400, y: 300 });
    pushSnapped('w3', { x: 382, y: 315 }, { x: 0, y: 300 });
    pushSnapped('w4', { x: -18, y: 285 }, { x: 15, y: 15 });

    const rooms = detectRooms(walls);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].areaM2).toBe(12);

    // Divisória em T com folga de 10 cm nas duas pontas ainda fecha dois cômodos
    const withImpreciseT: Wall[] = [
      ...walls,
      {
        id: 'div-t',
        start: { x: 200, y: 10 },
        end: { x: 200, y: 290 },
        thicknessCm: 15,
        heightCm: 280,
        color: '#2B2D2F',
      },
    ];
    const dividedRooms = detectRooms(withImpreciseT);
    expect(dividedRooms).toHaveLength(2);
  });

  it('gera guias de alinhamento inteligente (smart guides) e identifica paredes de um cômodo', () => {
    const walls = buildRectangularWalls(400, 300, 0, 0);
    const rooms = detectRooms(walls);
    const guide = findSmartGuide({ x: 388, y: 500 }, walls, 25);
    expect(guide.point.x).toBe(400);
    expect(guide.guides.length).toBeGreaterThanOrEqual(1);

    expect(wallTouchesRoom(walls[0], rooms[0])).toBe(true);
    expect(resolveWallStrokeColor('#D95D39', true)).toBe('#D95D39');
    expect(resolveWallStrokeColor('#2B2D2F', true)).toBe('#EDF3F7');
    expect(resolveWallStrokeColor('#D95D39', false)).toBe('#D95D39');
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

  it('expõe 12 tipos de abertura/portões, 24 cômodos, 20 pisos, 8 telhados e 24 cores', () => {
    expect(OPENING_CATALOG).toHaveLength(12);
    expect(OPENING_CATALOG.filter((o) => o.group === 'portoes')).toHaveLength(4);
    expect(OPENING_CATALOG.filter((o) => o.group === 'janelas')).toHaveLength(3);
    expect(OPENING_CATALOG.filter((o) => o.group === 'portas')).toHaveLength(5);
    expect(Object.keys(ROOM_KIND_LABELS)).toHaveLength(24);
    expect(Object.keys(FLOOR_MATERIAL_INFO)).toHaveLength(20);
    expect(ROOF_STYLES).toHaveLength(8);
    expect(ROOF_COLOR_SWATCHES).toHaveLength(10);
    expect(ARCHITECTURAL_COLOR_SWATCHES).toHaveLength(24);
  });
});
