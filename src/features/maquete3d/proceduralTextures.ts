import * as THREE from 'three';

export type ProceduralTextureKind =
  | 'wood'
  | 'tile'
  | 'grass'
  | 'roof'
  | 'plaster'
  | 'brick'
  | 'marble'
  | 'stone'
  | 'asphalt'
  | 'carpet'
  | 'water'
  | 'metalRoof';

const textureCache = new Map<ProceduralTextureKind, THREE.CanvasTexture>();
const clonedTextures = new Set<THREE.CanvasTexture>();
let contactShadowTexture: THREE.CanvasTexture | null = null;

function createCanvas(size = 128): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

function drawWoodPattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const planks = 4;
  const plankH = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const shade = i % 2 === 0 ? 'rgba(130, 92, 56, 0.08)' : 'rgba(100, 68, 38, 0.14)';
    ctx.fillStyle = shade;
    ctx.fillRect(0, y, size, plankH);

    ctx.strokeStyle = 'rgba(92, 60, 32, 0.12)';
    ctx.lineWidth = 1;
    for (let g = 1; g <= 3; g++) {
      const gy = y + (plankH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.3, gy + 1.5, size * 0.7, gy - 1.5, size, gy);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(70, 45, 22, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
}

function drawTilePattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const step = size / 4;
  ctx.strokeStyle = 'rgba(60, 68, 76, 0.18)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  for (let x = 0; x < 4; x++) {
    for (let y = 0; y < 4; y++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.035)';
        ctx.fillRect(x * step + 1, y * step + 1, step - 2, step - 2);
      }
    }
  }
}

function drawGrassPattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#F4F8F2';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 220; i++) {
    const x = (i * 73) % size;
    const y = (i * 41 + (i % 7) * 13) % size;
    const r = 1 + (i % 3);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(54, 102, 48, 0.16)'
        : i % 2 === 0
          ? 'rgba(92, 146, 68, 0.14)'
          : 'rgba(180, 210, 140, 0.16)';
    ctx.fillRect(x, y, r, r + 1.5);
  }
}

function drawRoofPattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.fillStyle = 'rgba(30, 18, 12, 0.14)';
    ctx.fillRect(0, y, size, 3);

    const offset = r % 2 === 0 ? 0 : colW / 2;
    ctx.strokeStyle = 'rgba(30, 18, 12, 0.16)';
    ctx.lineWidth = 1.4;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      ctx.beginPath();
      ctx.arc(x + colW / 2, y + rowH * 0.6, colW * 0.45, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }
}

function drawPlasterPattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = (i * 53 + (i % 11) * 7) % size;
    const y = (i * 97 + (i % 13) * 5) % size;
    const w = 1 + (i % 3);
    const h = 1 + ((i * 3) % 2);
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(110, 102, 92, 0.045)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x, y, w, h);
  }
}

function drawBrickPattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#D9D2C7';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = r % 2 === 0 ? 0 : colW / 2;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const shade = ((r * 7 + c * 13) & 3) * 0.04;
      ctx.fillStyle = `rgba(176, 86, 56, ${0.72 + shade})`;
      ctx.fillRect(x + 1.5, y + 1.5, colW - 3, rowH - 3);
    }
  }
}

function drawMarblePattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#F7F6F3';
  ctx.fillRect(0, 0, size, size);

  ctx.lineWidth = 1.2;
  for (let i = 0; i < 7; i++) {
    const y0 = (i * size) / 6;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(130, 138, 146, 0.16)' : 'rgba(180, 175, 166, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(
      size * 0.25,
      y0 + ((i % 3) - 1) * 14,
      size * 0.72,
      y0 - ((i % 2) * 2 - 1) * 12,
      size,
      y0 + 6,
    );
    ctx.stroke();
  }
}

function drawStonePattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#C9C3B8';
  ctx.fillRect(0, 0, size, size);

  const cells = 4;
  const step = size / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const shift = r % 2 === 0 ? 0 : step * 0.35;
      const x = ((c * step + shift) % size);
      const y = r * step;
      const tone = 212 + ((r * 19 + c * 31) % 24);
      ctx.fillStyle = `rgb(${tone}, ${tone - 3}, ${tone - 8})`;
      ctx.fillRect(x + 2, y + 2, step - 5, step - 4);
      if (x + step > size) {
        ctx.fillRect(x - size + 2, y + 2, step - 5, step - 4);
      }
    }
  }
}

function drawAsphaltPattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#E6E8EA';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = (i * 47 + (i % 17) * 5) % size;
    const y = (i * 83 + (i % 13) * 7) % size;
    ctx.fillStyle =
      i % 5 === 0
        ? 'rgba(255, 255, 255, 0.22)'
        : i % 2 === 0
          ? 'rgba(38, 42, 46, 0.16)'
          : 'rgba(72, 78, 84, 0.12)';
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawCarpetPattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(60, 56, 52, 0.06)' : 'rgba(60, 56, 52, 0.025)';
    ctx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(60, 56, 52, 0.045)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(x, 0, 2, size);
  }
}

function drawWaterPattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#D9F3FC';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const cx = (c + 0.5) * (size / 4) + ((r % 2) * 8 - 4);
      const cy = (r + 0.5) * (size / 4);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 15, 9, ((r + c) % 3) * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawMetalRoofPattern(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const ribs = 12;
  const ribW = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    ctx.fillStyle = 'rgba(25, 34, 42, 0.14)';
    ctx.fillRect(x, 0, ribW * 0.38, size);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(x + ribW * 0.38, 0, ribW * 0.22, size);
  }
}

/**
 * Retorna uma textura procedural 128×128 em cache (zero imagens externas no repositório).
 */
export function getProceduralTexture(kind: ProceduralTextureKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const existing = textureCache.get(kind);
  if (existing) return existing;

  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  if (!ctx) return null;

  switch (kind) {
    case 'wood':
      drawWoodPattern(ctx, size);
      break;
    case 'tile':
      drawTilePattern(ctx, size);
      break;
    case 'grass':
      drawGrassPattern(ctx, size);
      break;
    case 'roof':
      drawRoofPattern(ctx, size);
      break;
    case 'plaster':
      drawPlasterPattern(ctx, size);
      break;
    case 'brick':
      drawBrickPattern(ctx, size);
      break;
    case 'marble':
      drawMarblePattern(ctx, size);
      break;
    case 'stone':
      drawStonePattern(ctx, size);
      break;
    case 'asphalt':
      drawAsphaltPattern(ctx, size);
      break;
    case 'carpet':
      drawCarpetPattern(ctx, size);
      break;
    case 'water':
      drawWaterPattern(ctx, size);
      break;
    case 'metalRoof':
      drawMetalRoofPattern(ctx, size);
      break;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (kind === 'roof' || kind === 'metalRoof') {
    tex.repeat.set(3, 2);
  } else if (kind === 'grass' || kind === 'stone') {
    tex.repeat.set(2, 2);
  } else {
    tex.repeat.set(1.5, 1.5);
  }
  tex.needsUpdate = true;
  textureCache.set(kind, tex);
  return tex;
}

/**
 * Clona uma textura em cache com repeat proporcional às dimensões reais em metros
 * (compartilha o mesmo canvas leve em memória e descarta automaticamente ao fechar o 3D).
 */
export function getRepeatedProceduralTexture(
  kind: ProceduralTextureKind,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture | null {
  const base = getProceduralTexture(kind);
  if (!base) return null;
  const clone = base.clone();
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.colorSpace = THREE.SRGBColorSpace;
  clone.repeat.set(Math.max(0.5, repeatX), Math.max(0.5, repeatY));
  clone.needsUpdate = true;
  clonedTextures.add(clone);
  return clone;
}

/**
 * Textura radial suave para sombras de contato (oclusão ambiente leve sob avatar e móveis).
 */
export function getContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (contactShadowTexture) return contactShadowTexture;

  const size = 64;
  const [canvas, ctx] = createCanvas(size);
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(15, 22, 28, 0.34)');
  grad.addColorStop(0.55, 'rgba(15, 22, 28, 0.14)');
  grad.addColorStop(1, 'rgba(15, 22, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  contactShadowTexture = tex;
  return tex;
}

/**
 * Descarta todas as texturas procedurais em cache ao fechar o 3D.
 */
export function disposeProceduralTextures(): void {
  for (const tex of clonedTextures) {
    tex.dispose();
  }
  clonedTextures.clear();
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
  if (contactShadowTexture) {
    contactShadowTexture.dispose();
    contactShadowTexture = null;
  }
}
