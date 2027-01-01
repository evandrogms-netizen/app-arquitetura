import {
  getFloorMaterialInfo,
  type FloorplanProject,
} from '../../types/floorplan';
import { findCatalogItem } from '../../data/furnitureCatalog';
import {
  formatAreaM2,
  formatMeters,
  getProjectBoundsWithFurniture,
  polygonCentroid,
  resolveWallStrokeColor,
  sortFurnitureByLayer,
  wallLength,
} from './geometry';
import { drawOpeningOnCtx, type SheetStyle } from './PrintSheetExporter';
import { slugifyFileName } from '../../utils/text';
import { saveOrShareBlob } from '../../utils/shareFile';

const GIF_W = 640;
const GIF_H = 420;

/**
 * Gera um GIF leve (640×420, ~24-30 quadros) mostrando a casa sendo construída
 * passo a passo, usando gifenc carregado sob demanda (100% offline).
 */
export async function generateConstructionTimelapseGif(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
  onProgress?: (pct: number) => void,
): Promise<{ blob: Blob; fileName: string; objectUrl: string }> {
  const { GIFEncoder, applyPalette, quantize } = await import('gifenc');

  const canvas = document.createElement('canvas');
  canvas.width = GIF_W;
  canvas.height = GIF_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');

  try {
    const isBlue = style === 'blueprint';
    const bg = isBlue ? '#13293D' : '#F7F4ED';
    const innerBg = isBlue ? '#163047' : '#FFFFFF';
    const borderCol = isBlue ? 'rgba(226,238,248,0.4)' : '#1D4E6B';
    const gridCol = isBlue ? 'rgba(226,238,248,0.1)' : 'rgba(29,78,107,0.09)';
    const wallCol = isBlue ? '#F2F5F7' : '#2B2D2F';
    const accentCol = isBlue ? '#68B0D8' : '#1D4E6B';
    const terracotta = isBlue ? '#EC7D5C' : '#D95D39';
    const textCol = isBlue ? '#F2F5F7' : '#2B2D2F';
    const mutedCol = isBlue ? '#B7CADB' : '#5C5F62';

    const bounds = getProjectBoundsWithFurniture(project.walls, project.furniture);
    const worldW = Math.max(200, bounds.widthCm);
    const worldH = Math.max(200, bounds.heightCm);
    const drawArea = { x: 42, y: 42, w: GIF_W - 84, h: GIF_H - 110 };
    const scale = Math.min(drawArea.w / worldW, drawArea.h / worldH, 0.9);
    const planCenterX = (bounds.minX + bounds.maxX) / 2;
    const planCenterY = (bounds.minY + bounds.maxY) / 2;
    const offsetX = drawArea.x + drawArea.w / 2 - planCenterX * scale;
    const offsetY = drawArea.y + drawArea.h / 2 - planCenterY * scale;

    const totalArea = project.rooms.reduce((sum, r) => sum + r.areaM2, 0);
    const sortedFurniture = sortFurnitureByLayer(project.furniture);

    const renderFrame = (
      wallCount: number,
      showRooms: boolean,
      openingCount: number,
      furnitureCount: number,
      showFinalDetails: boolean,
    ) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, GIF_W, GIF_H);

      ctx.fillStyle = innerBg;
      ctx.fillRect(16, 16, GIF_W - 32, GIF_H - 32);
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2;
      ctx.strokeRect(16, 16, GIF_W - 32, GIF_H - 32);

      ctx.strokeStyle = gridCol;
      ctx.lineWidth = 1;
      for (let x = 40; x < GIF_W - 20; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 18);
        ctx.lineTo(x, GIF_H - 18);
        ctx.stroke();
      }
      for (let y = 40; y < GIF_H - 20; y += 28) {
        ctx.beginPath();
        ctx.moveTo(18, y);
        ctx.lineTo(GIF_W - 18, y);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      if (showRooms) {
        for (const room of project.rooms) {
          if (room.polygon.length < 3) continue;
          const mat = getFloorMaterialInfo(room.floorMaterial);
          ctx.fillStyle = isBlue ? mat.fillEscuro : mat.fillPapel;
          ctx.beginPath();
          ctx.moveTo(room.polygon[0].x, room.polygon[0].y);
          for (let i = 1; i < room.polygon.length; i++) {
            ctx.lineTo(room.polygon[i].x, room.polygon[i].y);
          }
          ctx.closePath();
          ctx.fill();
        }
      }

      if (furnitureCount > 0) {
        for (const item of sortedFurniture.slice(0, furnitureCount)) {
          const cat = findCatalogItem(item.catalogId);
          const fill = item.color ?? cat?.defaultColor ?? '#DED7CB';
          ctx.save();
          ctx.translate(item.x, item.y);
          ctx.rotate((item.rotationDeg * Math.PI) / 180);
          ctx.fillStyle = fill;
          ctx.strokeStyle = wallCol;
          ctx.lineWidth = 2.6;
          if (
            cat?.shape === 'tree' ||
            cat?.shape === 'bush' ||
            cat?.shape === 'pool-round' ||
            (cat?.shape === 'rug' && cat?.variant === 'round') ||
            (cat?.shape === 'game-table' && cat?.variant === 'trampoline')
          ) {
            ctx.beginPath();
            ctx.arc(0, 0, Math.min(item.widthCm, item.depthCm) / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillRect(-item.widthCm / 2, -item.depthCm / 2, item.widthCm, item.depthCm);
            ctx.strokeRect(-item.widthCm / 2, -item.depthCm / 2, item.widthCm, item.depthCm);
          }
          ctx.restore();
        }
      }

      // Paredes
      ctx.lineCap = 'square';
      for (const wall of project.walls.slice(0, wallCount)) {
        ctx.strokeStyle = resolveWallStrokeColor(wall.color, isBlue, wallCol);
        ctx.lineWidth = Math.max(12, wall.thicknessCm);
        ctx.beginPath();
        ctx.moveTo(wall.start.x, wall.start.y);
        ctx.lineTo(wall.end.x, wall.end.y);
        ctx.stroke();
      }

      // Portas, janelas e portões (todos os 12 tipos)
      if (openingCount > 0) {
        for (const op of project.openings.slice(0, openingCount)) {
          const wall = project.walls.find((w) => w.id === op.wallId);
          if (!wall) continue;
          drawOpeningOnCtx(ctx, op, wall, innerBg, accentCol, isBlue);
        }
      }

      if (showFinalDetails) {
        ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const room of project.rooms) {
          if (room.polygon.length < 3) continue;
          const c = polygonCentroid(room.polygon);
          ctx.fillStyle = textCol;
          ctx.fillText(room.name, c.x, c.y - 10);
          ctx.fillStyle = mutedCol;
          ctx.font = '600 18px "JetBrains Mono", monospace';
          ctx.fillText(formatAreaM2(room.areaM2), c.x, c.y + 14);
          ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
        }

        ctx.font = '600 16px "JetBrains Mono", monospace';
        ctx.fillStyle = accentCol;
        for (const wall of project.walls) {
          const len = wallLength(wall);
          if (len < 120) continue;
          const mx = (wall.start.x + wall.end.x) / 2;
          const my = (wall.start.y + wall.end.y) / 2;
          ctx.fillText(formatMeters(len), mx, my - 18);
        }
      }

      ctx.restore();

      // Carimbo compacto no rodapé
      ctx.fillStyle = terracotta;
      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TRAÇOLAB', 28, GIF_H - 36);

      ctx.fillStyle = textCol;
      ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
      const stampText = `Projeto: ${project.nome} · Arquiteto(a): ${authorName.trim() || 'Autor livre'}`;
      ctx.fillText(stampText, 28, GIF_H - 22, GIF_W - 140);

      ctx.fillStyle = accentCol;
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(formatAreaM2(totalArea), GIF_W - 28, GIF_H - 24);
    };

    // Monta sequência enxuta (~24-30 quadros)
    const framePlan: Array<{
      walls: number;
      rooms: boolean;
      openings: number;
      furniture: number;
      details: boolean;
      delay: number;
    }> = [];

    // Quadro inicial: grade limpa
    framePlan.push({ walls: 0, rooms: false, openings: 0, furniture: 0, details: false, delay: 350 });

    // Paredes surgindo em até 8 passos (sem quadro duplicado se não houver paredes)
    const wallSteps = Math.min(8, project.walls.length);
    for (let i = 1; i <= wallSteps; i++) {
      framePlan.push({
        walls: Math.ceil((project.walls.length * i) / wallSteps),
        rooms: false,
        openings: 0,
        furniture: 0,
        details: false,
        delay: 140,
      });
    }

    // Pisos e cômodos
    if (project.rooms.length > 0) {
      framePlan.push({
        walls: project.walls.length,
        rooms: true,
        openings: 0,
        furniture: 0,
        details: false,
        delay: 280,
      });
    }

    // Portas e janelas
    const opSteps = Math.min(4, project.openings.length);
    for (let i = 1; i <= opSteps; i++) {
      framePlan.push({
        walls: project.walls.length,
        rooms: true,
        openings: Math.ceil((project.openings.length * i) / opSteps),
        furniture: 0,
        details: false,
        delay: 150,
      });
    }

    // Móveis entrando em ondas
    const movSteps = Math.min(6, sortedFurniture.length);
    for (let i = 1; i <= movSteps; i++) {
      framePlan.push({
        walls: project.walls.length,
        rooms: true,
        openings: project.openings.length,
        furniture: Math.ceil((sortedFurniture.length * i) / movSteps),
        details: false,
        delay: 150,
      });
    }

    // Quadros finais segurando a planta completa
    framePlan.push({
      walls: project.walls.length,
      rooms: true,
      openings: project.openings.length,
      furniture: sortedFurniture.length,
      details: true,
      delay: 1600,
    });

    const encoder = GIFEncoder();
    const totalFrames = framePlan.length;

    for (let idx = 0; idx < totalFrames; idx++) {
      const f = framePlan[idx];
      renderFrame(f.walls, f.rooms, f.openings, f.furniture, f.details);
      const { data, width, height } = ctx.getImageData(0, 0, GIF_W, GIF_H);
      const palette = quantize(data, 64);
      const index = applyPalette(data, palette);
      encoder.writeFrame(index, width, height, { palette, delay: f.delay });

      onProgress?.(Math.round(((idx + 1) / totalFrames) * 100));
      // Cede um tick para manter a interface fluida no Galaxy S20
      if (idx % 4 === 0) {
        await new Promise((r) => window.setTimeout(r, 0));
      }
    }

    encoder.finish();
    const bytes = encoder.bytes();
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([buffer], { type: 'image/gif' });
    const fileName = `tracolab-${slugifyFileName(project.nome)}-construcao.gif`;
    const objectUrl = URL.createObjectURL(blob);

    return { blob, fileName, objectUrl };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function downloadGifBlob(
  blob: Blob,
  fileName: string,
  projectName = 'Minha prancheta',
): Promise<'shared' | 'downloaded'> {
  return await saveOrShareBlob(blob, fileName, {
    title: `TraçoLab — ${projectName}`,
    text: 'Olha a construção da minha casa passo a passo no TraçoLab!',
    dialogTitle: 'Salvar ou compartilhar animação',
  });
}

export async function shareGifBlob(
  blob: Blob,
  fileName: string,
  projectName: string,
): Promise<'shared' | 'downloaded'> {
  return await saveOrShareBlob(
    blob,
    fileName,
    {
      title: `TraçoLab — ${projectName}`,
      text: 'Olha a construção da minha casa passo a passo no TraçoLab!',
      dialogTitle: 'Compartilhar animação da obra',
    },
    true,
  );
}
