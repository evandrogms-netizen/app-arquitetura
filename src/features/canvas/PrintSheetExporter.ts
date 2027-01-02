import {
  getFloorMaterialInfo,
  getProjectFloors,
  isWindowOpening,
  type FloorLevel,
  type FloorLevelNumber,
  type FloorplanProject,
  type FurnitureItem,
  type Opening,
  type Wall,
} from '../../types/floorplan';
import { findCatalogItem } from '../../data/furnitureCatalog';
import {
  formatAreaM2,
  formatMeters,
  getProjectBoundsWithFurniture,
  getWallSegmentsWithOpenings,
  polygonCentroid,
  resolveWallStrokeColor,
  sortFurnitureByLayer,
  wallLength,
} from './geometry';
import { slugifyFileName } from '../../utils/text';
import { buildSimplePdfBlob, dataUrlToBytes, type PdfJpegPage } from '../../utils/simplePdf';
import {
  saveBlobToDeviceFolder,
  saveOrShareBlob,
  type NativeSaveOutcome,
} from '../../utils/shareFile';

export type SheetStyle = 'papel' | 'blueprint';
export type PrintFloorSelection = FloorLevelNumber | 'all';

const SHEET_W = 2400;
const SHEET_H = 1600;

export function drawFurnitureOnCtx(
  ctx: CanvasRenderingContext2D,
  item: FurnitureItem,
  strokeColor: string,
  detailColor: string,
) {
  const catalog = findCatalogItem(item.catalogId);
  const shape = catalog?.shape ?? 'small-table';
  const variant = catalog?.variant ?? '';
  const idLower = item.catalogId.toLowerCase();
  const fill = item.color ?? catalog?.defaultColor ?? '#DED7CB';
  const hw = item.widthCm / 2;
  const hd = item.depthCm / 2;

  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate((item.rotationDeg * Math.PI) / 180);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = fill;

  if (shape === 'stair') {
    if (variant === 'spiral') {
      const r = Math.min(hw, hd);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const steps = 10;
      for (let i = 0; i < steps; i++) {
        const a = (i * Math.PI * 2) / steps;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.fillStyle = detailColor;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, r * 0.16), 0, Math.PI * 2);
      ctx.fill();
    } else if (variant === 'l') {
      ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm * 0.45);
      ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm * 0.45);
      ctx.fillRect(hw - item.widthCm * 0.45, -hd, item.widthCm * 0.45, item.depthCm);
      ctx.strokeRect(hw - item.widthCm * 0.45, -hd, item.widthCm * 0.45, item.depthCm);
      for (let i = 1; i <= 4; i++) {
        const sx = -hw + (i * item.widthCm * 0.55) / 5;
        ctx.beginPath();
        ctx.moveTo(sx, -hd);
        ctx.lineTo(sx, -hd + item.depthCm * 0.45);
        ctx.stroke();
      }
      for (let i = 1; i <= 4; i++) {
        const sy = -hd + item.depthCm * 0.45 + (i * item.depthCm * 0.55) / 5;
        ctx.beginPath();
        ctx.moveTo(hw - item.widthCm * 0.45, sy);
        ctx.lineTo(hw, sy);
        ctx.stroke();
      }
    } else {
      ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
      ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
      const count = Math.max(5, Math.min(12, Math.round(item.depthCm / 26)));
      for (let i = 1; i < count; i++) {
        const sy = -hd + (i * item.depthCm) / count;
        ctx.beginPath();
        ctx.moveTo(-hw, sy);
        ctx.lineTo(hw, sy);
        ctx.stroke();
      }
      // Seta de subida
      ctx.beginPath();
      ctx.moveTo(0, hd - 16);
      ctx.lineTo(0, -hd + 16);
      ctx.lineTo(-10, -hd + 28);
      ctx.moveTo(0, -hd + 16);
      ctx.lineTo(10, -hd + 28);
      ctx.stroke();
    }
  } else if (shape === 'elevator') {
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw + 12, -hd + 12, item.widthCm - 24, item.depthCm - 24);
    ctx.beginPath();
    ctx.moveTo(-hw + 12, -hd + 12);
    ctx.lineTo(hw - 12, hd - 12);
    ctx.moveTo(hw - 12, -hd + 12);
    ctx.lineTo(-hw + 12, hd - 12);
    ctx.stroke();
  } else if (shape === 'sports' || idLower.includes('quadra')) {
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-hw + 18, -hd + 18, item.widthCm - 36, item.depthCm - 36);
    ctx.beginPath();
    ctx.moveTo(0, -hd + 18);
    ctx.lineTo(0, hd - 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(hw, hd) * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(-hw + 18, -hd * 0.42, item.widthCm * 0.14, item.depthCm * 0.42);
    ctx.strokeRect(hw - 18 - item.widthCm * 0.14, -hd * 0.42, item.widthCm * 0.14, item.depthCm * 0.42);
  } else if (shape === 'ceiling-item') {
    const r = Math.min(hw, hd);
    if (idLower.includes('ventilador')) {
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.fillRect(-10, -r * 0.92, 20, r * 0.8);
        ctx.strokeRect(-10, -r * 0.92, 20, r * 0.8);
        ctx.restore();
      }
      ctx.fillStyle = detailColor;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, r * 0.22), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (shape === 'tree' || shape === 'bush') {
    const r = Math.min(hw, hd);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.18, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(107,79,53,0.75)';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'pool') {
    ctx.fillStyle = '#E6E1D6';
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.fillStyle = fill;
    ctx.fillRect(-hw + 16, -hd + 16, item.widthCm - 32, item.depthCm - 32);
    ctx.strokeRect(-hw + 16, -hd + 16, item.widthCm - 32, item.depthCm - 32);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-hw + 45, 0);
    ctx.lineTo(hw - 45, 0);
    ctx.stroke();
  } else if (shape === 'bed-single' || shape === 'bed-double' || shape === 'bed-bunk') {
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.fillStyle = '#FFFFFF';
    if (shape === 'bed-double') {
      ctx.fillRect(-hw + 14, -hd + 12, 34, hd - 18);
      ctx.strokeRect(-hw + 14, -hd + 12, 34, hd - 18);
      ctx.fillRect(-hw + 14, 6, 34, hd - 18);
      ctx.strokeRect(-hw + 14, 6, 34, hd - 18);
    } else {
      ctx.fillRect(-hw + 14, -hd + 10, 34, item.depthCm - 20);
      ctx.strokeRect(-hw + 14, -hd + 10, 34, item.depthCm - 20);
    }
    ctx.beginPath();
    ctx.moveTo(-hw + 62, -hd);
    ctx.lineTo(-hw + 62, hd);
    ctx.stroke();
    if (shape === 'bed-bunk') {
      // Escada lateral do beliche
      ctx.strokeRect(hw - 42, hd - 10, 34, 14);
      ctx.beginPath();
      ctx.moveTo(-hw + 62, -hd);
      ctx.lineTo(hw, hd);
      ctx.stroke();
    }
  } else if (shape === 'car') {
    ctx.fillRect(-hw, -hd + 4, item.widthCm, item.depthCm - 8);
    ctx.strokeRect(-hw, -hd + 4, item.widthCm, item.depthCm - 8);
    ctx.fillStyle = '#CFE6F2';
    ctx.fillRect(-hw + 115, -hd + 22, 66, item.depthCm - 44);
    ctx.strokeRect(-hw + 115, -hd + 22, 66, item.depthCm - 44);
  } else if (shape === 'stove') {
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    for (const [bx, by] of [
      [-14, -13],
      [14, -13],
      [-14, 13],
      [14, 13],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (shape === 'pool-round') {
    const r = Math.min(hw, hd);
    ctx.fillStyle = '#E6E1D6';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(0, 0, Math.max(8, r - 14), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (shape === 'game-table') {
    if (variant === 'trampoline') {
      const r = Math.min(hw, hd);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2E353B';
      ctx.beginPath(); ctx.arc(0, 0, Math.max(10, r - 18), 0, Math.PI * 2); ctx.fill();
    } else if (idLower.includes('fliperama')) {
      ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
      ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
      ctx.fillStyle = '#2B2D2F';
      ctx.fillRect(-hw + 10, -hd + 10, item.widthCm - 20, item.depthCm * 0.45);
      ctx.fillStyle = '#D95D39';
      ctx.beginPath();
      ctx.arc(-hw * 0.3, hd * 0.45, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hw * 0.35, hd * 0.45, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Mesa de sinuca / totó
      ctx.fillStyle = '#7A5438';
      ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
      ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
      ctx.fillStyle = fill;
      ctx.fillRect(-hw + 14, -hd + 14, item.widthCm - 28, item.depthCm - 28);
      ctx.strokeRect(-hw + 14, -hd + 14, item.widthCm - 28, item.depthCm - 28);
      ctx.beginPath();
      ctx.moveTo(0, -hd + 14);
      ctx.lineTo(0, hd - 14);
      ctx.stroke();
    }
  } else if (idLower.includes('lareira')) {
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.fillStyle = '#D95D39';
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(hw, hd) * 0.48, 0, Math.PI * 2);
    ctx.fill();
  } else if (idLower.includes('casa-arvore')) {
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    for (let i = 1; i < 4; i++) {
      const lx = -hw + (i * item.widthCm) / 4;
      ctx.beginPath(); ctx.moveTo(lx, -hd); ctx.lineTo(lx, hd); ctx.stroke();
    }
    ctx.strokeRect(-hw + 10, -hd + 10, item.widthCm - 20, item.depthCm - 20);
  } else if (idLower.includes('escorregador') || idLower.includes('cascata')) {
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-hw + 12, 0);
    ctx.lineTo(hw - 12, 0);
    ctx.lineTo(hw - 26, -12);
    ctx.moveTo(hw - 12, 0);
    ctx.lineTo(hw - 26, 12);
    ctx.stroke();
  } else if (shape === 'person') {
    ctx.beginPath();
    ctx.ellipse(0, 0, hw, hd, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#F1CBA9';
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(14, Math.min(hw, hd) * 0.6), 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (shape === 'rug' || shape === 'bath-rug') {
    ctx.globalAlpha = 0.88;
    if (variant === 'round') {
      ctx.beginPath(); ctx.arc(0, 0, Math.min(hw, hd), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
      ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    }
    ctx.globalAlpha = 1;
  } else if (shape === 'pergola') {
    ctx.globalAlpha = 0.28;
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.globalAlpha = 0.7;
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    for (let i = 1; i <= 5; i++) {
      const lx = -hw + (i * item.widthCm) / 6;
      ctx.beginPath(); ctx.moveTo(lx, -hd); ctx.lineTo(lx, hd); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    if (shape === 'sofa-2' || shape === 'sofa-3' || shape === 'armchair') {
      ctx.fillStyle = detailColor;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(-hw, -hd, item.widthCm, 20);
      ctx.globalAlpha = 1;
      ctx.strokeRect(-hw, -hd, item.widthCm, 20);
    } else if (shape === 'roof-detail' || shape === 'instrument' || shape === 'pet' || shape === 'moto' || shape === 'boat' || shape === 'decor' || shape === 'fountain') {
      ctx.beginPath(); ctx.moveTo(-hw + 8, 0); ctx.lineTo(hw - 8, 0); ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawOpeningOnCtx(
  ctx: CanvasRenderingContext2D,
  op: Opening,
  wall: Wall,
  clearBg: string,
  accentColor: string,
  isBlue: boolean,
) {
  const len = wallLength(wall);
  if (len < 1) return;
  const angle = Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x);
  const ux = (wall.end.x - wall.start.x) / len;
  const uy = (wall.end.y - wall.start.y) / len;
  const cx = wall.start.x + ux * op.offsetCm;
  const cy = wall.start.y + uy * op.offsetCm;
  const halfW = op.widthCm / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = clearBg;
  ctx.fillRect(-halfW, -wall.thicknessCm / 2 - 2, op.widthCm, wall.thicknessCm + 4);
  ctx.strokeStyle = accentColor;
  ctx.fillStyle = accentColor;

  if (op.type === 'porta' || op.type === 'porta-pivotante' || op.type === 'portao-social') {
    const hingeX = op.type === 'porta-pivotante' ? -halfW + 18 : -halfW;
    const radius = op.type === 'porta-pivotante' ? Math.max(20, op.widthCm - 18) : op.widthCm;
    ctx.scale(op.hingeSide, op.swingSide);
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(hingeX, 0, radius, 0, Math.PI / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = op.type === 'portao-social' ? 6 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hingeX, 0);
    ctx.lineTo(hingeX, radius);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hingeX, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (op.type === 'porta-dupla' || op.type === 'portao-duplo') {
    ctx.scale(1, op.swingSide);
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(-halfW, 0, halfW, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(halfW, 0, halfW, Math.PI / 2, Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = op.type === 'portao-duplo' ? 6 : 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-halfW, 0);
    ctx.lineTo(-halfW, halfW);
    ctx.moveTo(halfW, 0);
    ctx.lineTo(halfW, halfW);
    ctx.stroke();
  } else if (op.type === 'porta-correr' || op.type === 'portao-correr') {
    ctx.lineWidth = op.type === 'portao-correr' ? 7 : 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-halfW, -5);
    ctx.lineTo(4, -5);
    ctx.moveTo(-4, 5);
    ctx.lineTo(halfW, 5);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(-halfW, 0);
    ctx.lineTo(halfW, 0);
    ctx.stroke();
  } else if (op.type === 'portao-garagem') {
    ctx.fillStyle = isBlue ? 'rgba(217,93,57,0.22)' : 'rgba(29,78,107,0.16)';
    ctx.fillRect(-halfW, -wall.thicknessCm / 2 + 1, op.widthCm, wall.thicknessCm - 2);
    ctx.lineWidth = 2.8;
    ctx.strokeRect(-halfW, -wall.thicknessCm / 2 + 1, op.widthCm, wall.thicknessCm - 2);
    ctx.lineWidth = 1.8;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(-halfW, -18);
    ctx.lineTo(halfW, -18);
    ctx.moveTo(-halfW, 18);
    ctx.lineTo(halfW, 18);
    ctx.stroke();
  } else if (op.type === 'vao-aberto') {
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(-halfW, 0);
    ctx.lineTo(halfW, 0);
    ctx.stroke();
  } else if (isWindowOpening(op.type)) {
    ctx.fillStyle = isBlue ? 'rgba(104,176,216,0.28)' : 'rgba(168,216,234,0.45)';
    ctx.fillRect(-halfW, -wall.thicknessCm / 2 + 2, op.widthCm, wall.thicknessCm - 4);
    ctx.lineWidth = op.type === 'janela-grande' ? 3 : 2.4;
    if (op.type === 'janela-alta') {
      ctx.setLineDash([6, 4]);
    }
    ctx.strokeRect(-halfW, -wall.thicknessCm / 2 + 2, op.widthCm, wall.thicknessCm - 4);
    ctx.setLineDash([]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-halfW, 0);
    ctx.lineTo(halfW, 0);
    ctx.stroke();
  }

  ctx.restore();
}

export function buildFloorSheetProject(
  project: FloorplanProject,
  floor: FloorLevel,
): FloorplanProject {
  return {
    ...project,
    heightCm: floor.heightCm,
    walls: floor.walls,
    openings: floor.openings,
    rooms: floor.rooms,
    furniture: floor.furniture,
  };
}

export function renderPrintSheetCanvas(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
  floorLabel?: string,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_W;
  canvas.height = SHEET_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');

  const isBlue = style === 'blueprint';
  const bg = isBlue ? '#13293D' : '#F7F4ED';
  const paperInner = isBlue ? '#163047' : '#FFFFFF';
  const borderColor = isBlue ? 'rgba(226,238,248,0.42)' : '#1D4E6B';
  const gridColor = isBlue ? 'rgba(226,238,248,0.09)' : 'rgba(29,78,107,0.08)';
  const wallColor = isBlue ? '#F2F5F7' : '#2B2D2F';
  const accentColor = isBlue ? '#68B0D8' : '#1D4E6B';
  const terracotta = isBlue ? '#EC7D5C' : '#D95D39';
  const textColor = isBlue ? '#F2F5F7' : '#2B2D2F';
  const mutedText = isBlue ? '#B7CADB' : '#5C5F62';

  // Fundo
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SHEET_W, SHEET_H);

  // Moldura dupla arquitetônica
  ctx.fillStyle = paperInner;
  ctx.fillRect(60, 60, SHEET_W - 120, SHEET_H - 120);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(52, 52, SHEET_W - 104, SHEET_H - 104);
  ctx.lineWidth = 2;
  ctx.strokeRect(68, 68, SHEET_W - 136, SHEET_H - 136);

  // Grade suave na folha
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1.2;
  for (let x = 120; x < SHEET_W - 80; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 70);
    ctx.lineTo(x, SHEET_H - 70);
    ctx.stroke();
  }
  for (let y = 120; y < SHEET_H - 80; y += 60) {
    ctx.beginPath();
    ctx.moveTo(70, y);
    ctx.lineTo(SHEET_W - 70, y);
    ctx.stroke();
  }

  // Área útil da planta (deixa margem para carimbo no canto inferior direito)
  const drawArea = { x: 140, y: 140, w: SHEET_W - 280, h: SHEET_H - 360 };

  const bounds = getProjectBoundsWithFurniture(project.walls, project.furniture);
  const worldW = Math.max(200, bounds.widthCm);
  const worldH = Math.max(200, bounds.heightCm);
  const scale = Math.min(
    (drawArea.w - 160) / worldW,
    (drawArea.h - 140) / worldH,
    2.6,
  );

  const planCenterX = (bounds.minX + bounds.maxX) / 2;
  const planCenterY = (bounds.minY + bounds.maxY) / 2;
  const offsetX = drawArea.x + drawArea.w / 2 - planCenterX * scale;
  const offsetY = drawArea.y + drawArea.h / 2 - planCenterY * scale;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Cômodos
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
    ctx.strokeStyle = resolveWallStrokeColor(room.wallColor, isBlue);
    ctx.lineWidth = 3;
    ctx.stroke();

    const c = polygonCentroid(room.polygon);
    ctx.fillStyle = textColor;
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(room.name, c.x, c.y - 12);
    ctx.fillStyle = mutedText;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(formatAreaM2(room.areaM2), c.x, c.y + 14);
  }

  // Móveis ordenados (tapetes embaixo -> móveis -> coberturas/telhados em cima)
  const sortedFurniture = sortFurnitureByLayer(project.furniture);
  for (const mov of sortedFurniture) {
    drawFurnitureOnCtx(ctx, mov, wallColor, textColor);
  }

  // Paredes com vãos recortados
  ctx.lineCap = 'square';
  for (const wall of project.walls) {
    ctx.strokeStyle = resolveWallStrokeColor(wall.color, isBlue, wallColor);
    ctx.lineWidth = wall.thicknessCm;
    const segs = getWallSegmentsWithOpenings(wall, project.openings);
    for (const seg of segs) {
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x, seg.end.y);
      ctx.stroke();
    }
  }

  // Portas, janelas e portões (todos os 12 tipos)
  for (const op of project.openings) {
    const wall = project.walls.find((w) => w.id === op.wallId);
    if (!wall) continue;
    drawOpeningOnCtx(ctx, op, wall, paperInner, accentColor, isBlue);
  }

  // Cotas das paredes orientadas para fora do centro da planta
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const wall of project.walls) {
    const len = wallLength(wall);
    if (len < 40) continue;
    const midX = (wall.start.x + wall.end.x) / 2;
    const midY = (wall.start.y + wall.end.y) / 2;
    let nx = -(wall.end.y - wall.start.y) / len;
    let ny = (wall.end.x - wall.start.x) / len;
    if ((midX - planCenterX) * nx + (midY - planCenterY) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    const lx = midX + nx * 34;
    const ly = midY + ny * 34;
    const label = formatMeters(len);

    ctx.fillStyle = paperInner;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.4;
    ctx.fillRect(lx - 38, ly - 12, 76, 24);
    ctx.strokeRect(lx - 38, ly - 12, 76, 24);
    ctx.fillStyle = accentColor;
    ctx.fillText(label, lx, ly + 1);
  }

  ctx.restore();

  // Título discreto no topo esquerdo
  ctx.fillStyle = terracotta;
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    floorLabel ? `TRAÇOLAB · PLANTA BAIXA · ${floorLabel.toUpperCase()}` : 'TRAÇOLAB · PLANTA BAIXA',
    110,
    122,
  );

  // Barra de escala gráfica no canto inferior esquerdo
  const barY = SHEET_H - 135;
  const barX = 110;
  const oneMeterPx = 100 * scale;
  const barSteps = Math.max(2, Math.min(5, Math.floor(420 / Math.max(10, oneMeterPx))));
  ctx.fillStyle = textColor;
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Escala gráfica', barX, barY - 22);
  for (let i = 0; i < barSteps; i++) {
    ctx.fillStyle = i % 2 === 0 ? accentColor : paperInner;
    ctx.fillRect(barX + i * oneMeterPx, barY, oneMeterPx, 16);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(barX + i * oneMeterPx, barY, oneMeterPx, 16);
  }
  ctx.fillStyle = mutedText;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('0', barX, barY + 38);
  ctx.fillText(`${barSteps} m`, barX + barSteps * oneMeterPx, barY + 38);

  // Carimbo arquitetônico bonito no canto inferior direito
  const stampW = 760;
  const stampH = 220;
  const stampX = SHEET_W - 88 - stampW;
  const stampY = SHEET_H - 88 - stampH;

  ctx.fillStyle = isBlue ? '#1B3650' : '#FFFFFF';
  ctx.fillRect(stampX, stampY, stampW, stampH);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(stampX, stampY, stampW, stampH);

  // Divisória interna do carimbo
  ctx.beginPath();
  ctx.moveTo(stampX, stampY + 95);
  ctx.lineTo(stampX + stampW, stampY + 95);
  ctx.moveTo(stampX + 460, stampY + 95);
  ctx.lineTo(stampX + 460, stampY + stampH);
  ctx.stroke();

  const hoje = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const totalArea = project.rooms.reduce((sum, r) => sum + r.areaM2, 0);

  ctx.textAlign = 'left';
  ctx.fillStyle = terracotta;
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PROJETO', stampX + 28, stampY + 34);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(project.nome.trim() || 'Minha prancheta', stampX + 28, stampY + 72, stampW - 56);

  ctx.fillStyle = mutedText;
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ARQUITETO(A)', stampX + 28, stampY + 132);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(authorName.trim() || 'Autor livre', stampX + 28, stampY + 170, 404);

  ctx.fillStyle = mutedText;
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ÁREA TOTAL', stampX + 488, stampY + 132);
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.fillText(formatAreaM2(totalArea), stampX + 488, stampY + 170, stampW - 488 - 28);

  ctx.fillStyle = mutedText;
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(hoje, stampX + stampW - 26, stampY + 42);

  return canvas;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Falha ao gerar imagem da prancha'));
    }, 'image/png');
  });
}

function resolveSelectedFloors(
  project: FloorplanProject,
  selection: PrintFloorSelection = 'all',
): FloorLevel[] {
  const all = getProjectFloors(project);
  if (selection === 'all') return all;
  return [all.find((f) => f.level === selection) ?? all[0]];
}

export async function downloadPrintSheetPng(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
  floorSelection: FloorLevelNumber = 1,
): Promise<NativeSaveOutcome> {
  const floors = getProjectFloors(project);
  const targetFloor = floors.find((f) => f.level === floorSelection) ?? floors[0];
  const floorLabel = floors.length > 1 ? `${targetFloor.level}º andar` : undefined;
  const canvas = renderPrintSheetCanvas(
    buildFloorSheetProject(project, targetFloor),
    authorName,
    style,
    floorLabel,
  );
  try {
    const blob = await canvasToPngBlob(canvas);
    const suffix = floors.length > 1 ? `-${targetFloor.level}andar` : '';
    const fileName = `tracolab-${slugifyFileName(project.nome)}${suffix}.png`;
    return await saveBlobToDeviceFolder(blob, fileName, 'gallery', {
      title: `TraçoLab — ${project.nome}${floorLabel ? ` (${floorLabel})` : ''}`,
      text: `Planta criada por ${authorName || 'Autor livre'} no TraçoLab`,
      dialogTitle: 'Salvar ou compartilhar imagem',
    });
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function buildPrintSheetPdfBlob(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
  floorSelection: PrintFloorSelection = 'all',
): Promise<{ blob: Blob; fileName: string; mimeType: 'application/pdf' }> {
  const allFloors = getProjectFloors(project);
  const selectedFloors = resolveSelectedFloors(project, floorSelection);
  const pages: PdfJpegPage[] = [];

  for (const floor of selectedFloors) {
    const floorLabel = allFloors.length > 1 ? `${floor.level}º andar` : undefined;
    const canvas = renderPrintSheetCanvas(
      buildFloorSheetProject(project, floor),
      authorName,
      style,
      floorLabel,
    );
    try {
      const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.9);
      pages.push({
        jpegBytes: dataUrlToBytes(jpegDataUrl),
        widthPx: canvas.width,
        heightPx: canvas.height,
      });
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  const blob = buildSimplePdfBlob(pages, { orientation: 'landscape', marginPt: 18 });
  const floorSuffix =
    allFloors.length > 1
      ? floorSelection === 'all'
        ? '-todos-andares'
        : `-${selectedFloors[0].level}andar`
      : '';
  return {
    blob,
    fileName: `tracolab-${slugifyFileName(project.nome)}-${style}${floorSuffix}.pdf`,
    mimeType: 'application/pdf',
  };
}

export async function downloadPrintSheetPdf(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
  floorSelection: PrintFloorSelection = 'all',
): Promise<NativeSaveOutcome> {
  const { blob, fileName } = await buildPrintSheetPdfBlob(
    project,
    authorName,
    style,
    floorSelection,
  );
  return await saveBlobToDeviceFolder(blob, fileName, 'documents', {
    title: `TraçoLab — ${project.nome} (A4)`,
    text: `Folha A4 pronta para imprimir de ${project.nome}`,
    dialogTitle: 'Salvar ou compartilhar folha A4',
  });
}

export async function sharePrintSheet(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
  floorSelection: FloorLevelNumber = 1,
): Promise<'shared' | 'downloaded'> {
  const floors = getProjectFloors(project);
  const targetFloor = floors.find((f) => f.level === floorSelection) ?? floors[0];
  const floorLabel = floors.length > 1 ? `${targetFloor.level}º andar` : undefined;
  const canvas = renderPrintSheetCanvas(
    buildFloorSheetProject(project, targetFloor),
    authorName,
    style,
    floorLabel,
  );
  try {
    const blob = await canvasToPngBlob(canvas);
    const suffix = floors.length > 1 ? `-${targetFloor.level}andar` : '';
    const fileName = `tracolab-${slugifyFileName(project.nome)}${suffix}.png`;
    return await saveOrShareBlob(
      blob,
      fileName,
      {
        title: `TraçoLab — ${project.nome}`,
        text: `Confira a planta criada por ${authorName || 'mim'} no TraçoLab!`,
        dialogTitle: 'Compartilhar prancha',
      },
      true,
    );
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function buildPrintSheetBlob(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
  floorSelection: FloorLevelNumber = 1,
): Promise<{ blob: Blob; fileName: string; mimeType: 'image/png' }> {
  const floors = getProjectFloors(project);
  const targetFloor = floors.find((f) => f.level === floorSelection) ?? floors[0];
  const floorLabel = floors.length > 1 ? `${targetFloor.level}º andar` : undefined;
  const canvas = renderPrintSheetCanvas(
    buildFloorSheetProject(project, targetFloor),
    authorName,
    style,
    floorLabel,
  );
  try {
    const blob = await canvasToPngBlob(canvas);
    const suffix = floors.length > 1 ? `-${targetFloor.level}andar` : '';
    return {
      blob,
      fileName: `tracolab-${slugifyFileName(project.nome)}-${style}${suffix}.png`,
      mimeType: 'image/png',
    };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
