import * as THREE from 'three';

export type ProceduralTextureKind = 'wood' | 'tile' | 'grass' | 'roof';

const textureCache = new Map<ProceduralTextureKind, THREE.CanvasTexture>();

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
    // Leve variação entre tábuas
    const shade = i % 2 === 0 ? 'rgba(130, 92, 56, 0.08)' : 'rgba(100, 68, 38, 0.14)';
    ctx.fillStyle = shade;
    ctx.fillRect(0, y, size, plankH);

    // Veios sutis
    ctx.strokeStyle = 'rgba(92, 60, 32, 0.12)';
    ctx.lineWidth = 1;
    for (let g = 1; g <= 3; g++) {
      const gy = y + (plankH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.3, gy + 1.5, size * 0.7, gy - 1.5, size, gy);
      ctx.stroke();
    }

    // Linha de junta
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

  // Brilho suave diagonal em cada peça
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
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

  // Sementes determinísticas leves (sem Math.random para consistência)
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
    // Sombra da fileira superior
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

/**
 * Retorna uma textura procedural 128×128 em cache (zero imagens no repositório).
 */
export function getProceduralTexture(kind: ProceduralTextureKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const existing = textureCache.get(kind);
  if (existing) return existing;

  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  if (!ctx) return null;

  if (kind === 'wood') drawWoodPattern(ctx, size);
  else if (kind === 'tile') drawTilePattern(ctx, size);
  else if (kind === 'grass') drawGrassPattern(ctx, size);
  else if (kind === 'roof') drawRoofPattern(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (kind === 'roof') {
    tex.repeat.set(3, 2);
  } else if (kind === 'grass') {
    tex.repeat.set(2, 2);
  } else {
    tex.repeat.set(1.5, 1.5);
  }
  tex.needsUpdate = true;
  textureCache.set(kind, tex);
  return tex;
}

/**
 * Descarta todas as texturas procedurais em cache ao fechar o 3D.
 */
export function disposeProceduralTextures(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
}
