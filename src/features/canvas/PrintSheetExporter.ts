import {
  FLOOR_MATERIAL_INFO,
  type FloorplanProject,
  type FurnitureItem,
  type Opening,
  type Point,
  type Wall,
} from '../../types/floorplan';
import { findCatalogItem } from '../../data/furnitureCatalog';
import {
  formatAreaM2,
  formatMeters,
  getFloorplanBounds,
  polygonCentroid,
  resolveWallStrokeColor,
  wallLength,
} from './geometry';

export type SheetStyle = 'papel' | 'blueprint';

const SHEET_W = 2400;
const SHEET_H = 1600;

function getWallSegments(
  wall: Wall,
  openings: Opening[],
): Array<{ start: Point; end: Point }> {
  const len = wallLength(wall);
  if (len < 1) return [];
  const wallOps = openings
    .filter((o) => o.wallId === wall.id)
    .map((o) => ({
      a: Math.max(0, o.offsetCm - o.widthCm / 2),
      b: Math.min(len, o.offsetCm + o.widthCm / 2),
    }))
    .sort((x, y) => x.a - y.a);

  if (wallOps.length === 0) return [{ start: wall.start, end: wall.end }];

  const ux = (wall.end.x - wall.start.x) / len;
  const uy = (wall.end.y - wall.start.y) / len;
  const at = (d: number): Point => ({
    x: wall.start.x + ux * d,
    y: wall.start.y + uy * d,
  });

  const segments: Array<{ start: Point; end: Point }> = [];
  let cursor = 0;
  for (const op of wallOps) {
    if (op.a > cursor + 1) segments.push({ start: at(cursor), end: at(op.a) });
    cursor = Math.max(cursor, op.b);
  }
  if (cursor < len - 1) segments.push({ start: at(cursor), end: at(len) });
  return segments;
}

function drawFurnitureOnCtx(
  ctx: CanvasRenderingContext2D,
  item: FurnitureItem,
  strokeColor: string,
  detailColor: string,
) {
  const catalog = findCatalogItem(item.catalogId);
  const shape = catalog?.shape ?? 'small-table';
  const fill = item.color ?? catalog?.defaultColor ?? '#DED7CB';
  const hw = item.widthCm / 2;
  const hd = item.depthCm / 2;

  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate((item.rotationDeg * Math.PI) / 180);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = fill;

  if (shape === 'tree' || shape === 'bush') {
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
  } else if (shape === 'bed-single' || shape === 'bed-double') {
    ctx.fillRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.strokeRect(-hw, -hd, item.widthCm, item.depthCm);
    ctx.fillStyle = '#FFFFFF';
    if (shape === 'bed-single') {
      ctx.fillRect(-hw + 14, -hd + 10, 34, item.depthCm - 20);
      ctx.strokeRect(-hw + 14, -hd + 10, 34, item.depthCm - 20);
    } else {
      ctx.fillRect(-hw + 14, -hd + 12, 34, hd - 18);
      ctx.strokeRect(-hw + 14, -hd + 12, 34, hd - 18);
      ctx.fillRect(-hw + 14, 6, 34, hd - 18);
      ctx.strokeRect(-hw + 14, 6, 34, hd - 18);
    }
    ctx.beginPath();
    ctx.moveTo(-hw + 62, -hd);
    ctx.lineTo(-hw + 62, hd);
    ctx.stroke();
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
  } else if (shape === 'person') {
    ctx.beginPath();
    ctx.ellipse(0, 0, hw, hd, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#F1CBA9';
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(14, Math.min(hw, hd) * 0.6), 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (shape === 'rug') {
    ctx.globalAlpha = 0.88;
    if (catalog?.variant === 'round') {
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
    } else if (shape === 'roof-detail' || shape === 'instrument' || shape === 'sports' || shape === 'pet' || shape === 'moto' || shape === 'boat' || shape === 'decor' || shape === 'fountain' || shape === 'bed-bunk') {
      ctx.beginPath(); ctx.moveTo(-hw + 8, 0); ctx.lineTo(hw - 8, 0); ctx.stroke();
    }
  }

  ctx.restore();
}

export function renderPrintSheetCanvas(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_W;
  canvas.height = SHEET_H;
  const ctx = canvas.getContext('2d')!;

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
  const scale = Math.min(
    (drawArea.w - 160) / worldW,
    (drawArea.h - 140) / worldH,
    2.6,
  );

  const offsetX =
    drawArea.x + drawArea.w / 2 - ((allMinX + allMaxX) / 2) * scale;
  const offsetY =
    drawArea.y + drawArea.h / 2 - ((allMinY + allMaxY) / 2) * scale;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Cômodos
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
    ctx.strokeStyle = room.wallColor;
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
  const sortedFurniture = [...project.furniture].sort((a, b) => {
    const rank = (id: string) => {
      const sh = findCatalogItem(id)?.shape;
      if (sh === 'rug' || sh === 'bath-rug') return 0;
      if (sh === 'pergola' || sh === 'roof-detail') return 2;
      return 1;
    };
    return rank(a.catalogId) - rank(b.catalogId);
  });
  for (const mov of sortedFurniture) {
    drawFurnitureOnCtx(ctx, mov, wallColor, textColor);
  }

  // Paredes com vãos recortados
  ctx.lineCap = 'square';
  for (const wall of project.walls) {
    ctx.strokeStyle = resolveWallStrokeColor(wall.color, isBlue, wallColor);
    ctx.lineWidth = wall.thicknessCm;
    const segs = getWallSegments(wall, project.openings);
    for (const seg of segs) {
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x, seg.end.y);
      ctx.stroke();
    }
  }

  // Portas e janelas
  for (const op of project.openings) {
    const wall = project.walls.find((w) => w.id === op.wallId);
    if (!wall) continue;
    const len = wallLength(wall);
    if (len < 1) continue;
    const angle = Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x);
    const ux = (wall.end.x - wall.start.x) / len;
    const uy = (wall.end.y - wall.start.y) / len;
    const cx = wall.start.x + ux * op.offsetCm;
    const cy = wall.start.y + uy * op.offsetCm;
    const halfW = op.widthCm / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = paperInner;
    ctx.fillRect(-halfW, -wall.thicknessCm / 2 - 2, op.widthCm, wall.thicknessCm + 4);
    ctx.strokeStyle = accentColor;

    if (op.type === 'porta') {
      ctx.scale(op.hingeSide, op.swingSide);
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(-halfW, 0, op.widthCm, 0, Math.PI / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      ctx.lineTo(-halfW, op.widthCm);
      ctx.stroke();
    } else if (op.type === 'porta-correr') {
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-halfW, -5);
      ctx.lineTo(4, -5);
      ctx.moveTo(-4, 5);
      ctx.lineTo(halfW, 5);
      ctx.stroke();
    } else {
      ctx.fillStyle = isBlue ? 'rgba(104,176,216,0.28)' : 'rgba(168,216,234,0.45)';
      ctx.fillRect(-halfW, -wall.thicknessCm / 2 + 2, op.widthCm, wall.thicknessCm - 4);
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-halfW, -wall.thicknessCm / 2 + 2, op.widthCm, wall.thicknessCm - 4);
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      ctx.lineTo(halfW, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Cotas das paredes
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const wall of project.walls) {
    const len = wallLength(wall);
    if (len < 40) continue;
    const midX = (wall.start.x + wall.end.x) / 2;
    const midY = (wall.start.y + wall.end.y) / 2;
    const nx = -(wall.end.y - wall.start.y) / len;
    const ny = (wall.end.x - wall.start.x) / len;
    const lx = midX + nx * 32;
    const ly = midY + ny * 32;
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
  ctx.fillText('TRAÇOLAB · PLANTA BAIXA', 110, 122);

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
  ctx.fillText(project.nome.slice(0, 28) || 'Minha prancheta', stampX + 28, stampY + 72);

  ctx.fillStyle = mutedText;
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ARQUITETO(A)', stampX + 28, stampY + 132);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(authorName.trim() || 'Autor livre', stampX + 28, stampY + 170);

  ctx.fillStyle = mutedText;
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ÁREA TOTAL', stampX + 488, stampY + 132);
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.fillText(formatAreaM2(totalArea), stampX + 488, stampY + 170);

  ctx.fillStyle = mutedText;
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(hoje, stampX + stampW - 26, stampY + 42);

  return canvas;
}

function slugFileName(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `tracolab-${clean || 'planta'}`;
}

export function downloadPrintSheetPng(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
): void {
  const canvas = renderPrintSheetCanvas(project, authorName, style);
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slugFileName(project.nome)}.png`;
  link.click();
}

export async function downloadPrintSheetPdf(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const canvas = renderPrintSheetCanvas(project, authorName, style);
  const imgData = canvas.toDataURL('image/png');

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  // A4 paisagem: 297 × 210 mm
  pdf.addImage(imgData, 'PNG', 8, 8, 281, 187);
  pdf.save(`${slugFileName(project.nome)}.pdf`);
}

export async function sharePrintSheet(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
): Promise<'shared' | 'downloaded'> {
  const canvas = renderPrintSheetCanvas(project, authorName, style);
  const fileName = `${slugFileName(project.nome)}.png`;

  // Dentro do aplicativo Android, usa compartilhamento nativo (WhatsApp, galeria, etc.)
  const { Capacitor } = await import('@capacitor/core');
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const dataUrl = canvas.toDataURL('image/png');
    const base64Data = dataUrl.split(',')[1] ?? '';
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: `TraçoLab — ${project.nome}`,
      text: `Confira a planta criada por ${authorName || 'mim'} no TraçoLab!`,
      url: saved.uri,
      dialogTitle: 'Compartilhar prancha',
    });
    return 'shared';
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );

  if (blob && typeof navigator !== 'undefined' && navigator.share) {
    const file = new File([blob], fileName, {
      type: 'image/png',
    });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        title: `TraçoLab — ${project.nome}`,
        text: `Confira a planta criada por ${authorName || 'mim'} no TraçoLab!`,
        files: [file],
      });
      return 'shared';
    }
  }

  downloadPrintSheetPng(project, authorName, style);
  return 'downloaded';
}

export async function buildPrintSheetBlob(
  project: FloorplanProject,
  authorName: string,
  style: SheetStyle,
): Promise<{ blob: Blob; fileName: string; mimeType: 'image/png' }> {
  const canvas = renderPrintSheetCanvas(project, authorName, style);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Falha ao gerar imagem da prancha'));
    }, 'image/png');
  });

  return {
    blob,
    fileName: `${slugFileName(project.nome)}-${style}.png`,
    mimeType: 'image/png',
  };
}
