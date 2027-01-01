import {
  FLOOR_MATERIAL_INFO,
  type FloorplanProject,
} from '../../types/floorplan';
import { findCatalogItem } from '../../data/furnitureCatalog';
import {
  formatAreaM2,
  formatMeters,
  getFloorplanBounds,
  polygonCentroid,
  wallLength,
} from './geometry';
import type { SheetStyle } from './PrintSheetExporter';

const GIF_W = 640;
const GIF_H = 420;

function slugFileName(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `tracolab-${clean || 'planta'}-construcao.gif`;
}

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
  const ctx = canvas.getContext('2d')!;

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

  const bounds = getFloorplanBounds(project.walls);
  const allMinX = project.furniture.reduce(
    (m, f) => Math.min(m, f.x - Math.max(f.widthCm, f.depthCm) / 2),
    bounds.minX,
  );
  const allMaxX = project.furniture.reduce(
    (m, f) => Math.max(m, f.x + Math.max(f.widthCm, f.depthCm) / 2),
    bounds.maxX,
  );
  const allMinY = project.furniture.reduce(
    (m, f) => Math.min(m, f.y - Math.max(f.widthCm, f.depthCm) / 2),
    bounds.minY,
  );
  const allMaxY = project.furniture.reduce(
    (m, f) => Math.max(m, f.y + Math.max(f.widthCm, f.depthCm) / 2),
    bounds.maxY,
  );

  const worldW = Math.max(200, allMaxX - allMinX);
  const worldH = Math.max(200, allMaxY - allMinY);
  const drawArea = { x: 42, y: 42, w: GIF_W - 84, h: GIF_H - 110 };
  const scale = Math.min(drawArea.w / worldW, drawArea.h / worldH, 0.9);
  const offsetX = drawArea.x + drawArea.w / 2 - ((allMinX + allMaxX) / 2) * scale;
  const offsetY = drawArea.y + drawArea.h / 2 - ((allMinY + allMaxY) / 2) * scale;

  const totalArea = project.rooms.reduce((sum, r) => sum + r.areaM2, 0);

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
        const mat = FLOOR_MATERIAL_INFO[room.floorMaterial];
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
      for (const item of project.furniture.slice(0, furnitureCount)) {
        const cat = findCatalogItem(item.catalogId);
        const fill = item.color ?? cat?.defaultColor ?? '#DED7CB';
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate((item.rotationDeg * Math.PI) / 180);
        ctx.fillStyle = fill;
        ctx.strokeStyle = wallCol;
        ctx.lineWidth = 2.6;
        if (cat?.shape === 'tree' || cat?.shape === 'bush') {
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
    ctx.strokeStyle = wallCol;
    ctx.lineCap = 'square';
    for (const wall of project.walls.slice(0, wallCount)) {
      ctx.lineWidth = Math.max(12, wall.thicknessCm);
      ctx.beginPath();
      ctx.moveTo(wall.start.x, wall.start.y);
      ctx.lineTo(wall.end.x, wall.end.y);
      ctx.stroke();
    }

    // Portas e janelas
    if (openingCount > 0) {
      for (const op of project.openings.slice(0, openingCount)) {
        const wall = project.walls.find((w) => w.id === op.wallId);
        if (!wall) continue;
        const len = wallLength(wall);
        if (len < 1) continue;
        const angle = Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x);
        const ux = (wall.end.x - wall.start.x) / len;
        const uy = (wall.end.y - wall.start.y) / len;
        ctx.save();
        ctx.translate(wall.start.x + ux * op.offsetCm, wall.start.y + uy * op.offsetCm);
        ctx.rotate(angle);
        ctx.fillStyle = innerBg;
        ctx.fillRect(-op.widthCm / 2, -10, op.widthCm, 20);
        ctx.strokeStyle = accentCol;
        ctx.lineWidth = 4;
        if (op.type === 'porta') {
          ctx.scale(op.hingeSide, op.swingSide);
          ctx.beginPath();
          ctx.arc(-op.widthCm / 2, 0, op.widthCm, 0, Math.PI / 2);
          ctx.stroke();
        } else {
          ctx.strokeRect(-op.widthCm / 2, -6, op.widthCm, 12);
        }
        ctx.restore();
      }
    }

    if (showFinalDetails) {
      ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const room of project.rooms) {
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
    ctx.fillText(stampText.slice(0, 62), 28, GIF_H - 22);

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

  // Paredes surgindo em até 8 passos
  const wallSteps = Math.min(8, Math.max(1, project.walls.length));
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
  const movSteps = Math.min(6, project.furniture.length);
  for (let i = 1; i <= movSteps; i++) {
    framePlan.push({
      walls: project.walls.length,
      rooms: true,
      openings: project.openings.length,
      furniture: Math.ceil((project.furniture.length * i) / movSteps),
      details: false,
      delay: 150,
    });
  }

  // Quadros finais segurando a planta completa
  framePlan.push({
    walls: project.walls.length,
    rooms: true,
    openings: project.openings.length,
    furniture: project.furniture.length,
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
  const fileName = slugFileName(project.nome);
  const objectUrl = URL.createObjectURL(blob);

  return { blob, fileName, objectUrl };
}

export function downloadGifBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareGifBlob(
  blob: Blob,
  fileName: string,
  projectName: string,
): Promise<'shared' | 'downloaded'> {
  const { Capacitor } = await import('@capacitor/core');
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    });
    const base64Data = dataUrl.split(',')[1] ?? '';
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: `TraçoLab — ${projectName}`,
      text: 'Olha a construção da minha casa passo a passo no TraçoLab!',
      url: saved.uri,
      dialogTitle: 'Compartilhar GIF da construção',
    });
    return 'shared';
  }

  const file = new File([blob], fileName, { type: 'image/gif' });
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({
      title: `TraçoLab — ${projectName}`,
      text: 'Olha a construção da minha casa passo a passo no TraçoLab!',
      files: [file],
    });
    return 'shared';
  }

  downloadGifBlob(blob, fileName);
  return 'downloaded';
}
