import { describe, expect, it } from 'vitest';
import { FLOORPLAN_TEMPLATES } from './templates';
import { detectRooms } from '../features/canvas/geometry';
import { analyzeFloorplan } from '../services/architectRules';

describe('FLOORPLAN_TEMPLATES — Validação das 4 Plantas Modelo', () => {
  it('contém exatamente 4 plantas modelo completas', () => {
    expect(FLOORPLAN_TEMPLATES).toHaveLength(4);
  });

  it('o Quarto gamer tem exatamente 12,00 m² (400×300 cm)', () => {
    const gamer = FLOORPLAN_TEMPLATES.find((t) => t.id === 'tpl-quarto-gamer-12m2');
    expect(gamer).toBeDefined();
    expect(gamer!.project.rooms).toHaveLength(1);
    expect(gamer!.project.rooms[0].areaM2).toBe(12);
  });

  for (const tpl of FLOORPLAN_TEMPLATES) {
    it(`${tpl.nome}: detecta cômodos, wallIds válidos e zero erros de porta/janela`, () => {
      const p = tpl.project;
      const detected = detectRooms(p.walls);
      expect(detected.length).toBeGreaterThanOrEqual(1);
      expect(p.rooms.length).toBe(detected.length);

      const wallIds = new Set(p.walls.map((w) => w.id));
      for (const op of p.openings) {
        expect(wallIds.has(op.wallId)).toBe(true);
      }

      const review = analyzeFloorplan(p);
      const windowErrors = review.items.filter(
        (i) => i.level === 'aviso' && i.category === 'iluminacao',
      );
      const doorErrors = review.items.filter(
        (i) => i.level === 'aviso' && i.category === 'portas',
      );

      expect(windowErrors).toEqual([]);
      expect(doorErrors).toEqual([]);
    });
  }
});
