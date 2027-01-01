import type { Opening, Point, Wall } from '../../types/floorplan';
import { wallLength } from '../canvas/geometry';

export interface BrazilSunState {
  hour: number;
  northAngleDeg: number;
  /** Direção unitária 3D do Sol (de onde a luz vem). X=Leste, -Z=Norte, Y=Altura */
  direction3D: { x: number; y: number; z: number };
  /** Vetor unitário 2D na prancheta apontando para o Sol (Y para baixo = Sul) */
  sunVector2D: { x: number; y: number };
  /** Ângulo do Sol em graus na prancheta (0° = Leste, -90° = Norte, 180° = Oeste) */
  angle2DDeg: number;
  /** Altura do Sol acima do horizonte em graus */
  elevationDeg: number;
  /** Cor da luz solar */
  lightColor: string;
  /** Cor suave do céu no Modo Papel */
  skyColorPapel: string;
  /** Cor suave do céu no Modo Planta Azul Escuro */
  skyColorEscuro: string;
  /** Intensidade da luz direcional */
  intensity: number;
  /** Dica arquitetônica curtinha em português */
  tip: string;
  periodLabel: 'Manhã' | 'Meio-dia' | 'Tarde';
}

export interface LitWindowBeam {
  openingId: string;
  wallId: string;
  startCenter: Point;
  p1: Point;
  p2: Point;
  p3: Point;
  p4: Point;
  strength: number;
}

export function formatSunHour(hour: number): string {
  const clamped = Math.max(6, Math.min(18, hour));
  const h = Math.floor(clamped);
  const m = Math.round((clamped - h) * 60);
  const hh = String(m === 60 ? h + 1 : h).padStart(2, '0');
  const mm = String(m === 60 ? 0 : m).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Física solar real simplificada para o Brasil (Hemisfério Sul):
 * - Nasce no Leste (6h)
 * - Sobe passando pelo Norte ao meio-dia (12h) — nunca pelo Sul!
 * - Se põe no Oeste (18h)
 *
 * northAngleDeg = 0° significa que o topo da prancheta (-Y no 2D, -Z no 3D) é o Norte.
 */
export function computeBrazilSunState(
  rawHour: number,
  rawNorthAngleDeg = 0,
): BrazilSunState {
  const hour = Math.max(6, Math.min(18, rawHour));
  const northAngleDeg = ((rawNorthAngleDeg % 360) + 360) % 360;
  const t = (hour - 6) / 12; // 0 (6h) -> 0.5 (12h) -> 1 (18h)

  // Arco solar no plano do céu (0 -> π)
  const theta = t * Math.PI;
  // Elevação realista de verão/equinócio no Brasil: de 6° no horizonte a 74° ao meio-dia
  const elevationDeg = 6 + Math.sin(theta) * 68;
  const elevRad = (elevationDeg * Math.PI) / 180;
  const horizLen = Math.cos(elevRad);

  // Sem rotação do Norte:
  // t=0 (6h): x = +1 (Leste), z = 0
  // t=0.5 (12h): x = 0, z = -1 (Norte)
  // t=1 (18h): x = -1 (Oeste), z = 0
  const baseX = Math.cos(theta) * horizLen;
  const baseZ = -Math.sin(theta) * horizLen;
  const y = Math.sin(elevRad);

  // Rotaciona no sentido horário pelo ângulo do Norte escolhido pelo usuário
  const northRad = (northAngleDeg * Math.PI) / 180;
  const cosN = Math.cos(northRad);
  const sinN = Math.sin(northRad);
  const x = baseX * cosN - baseZ * sinN;
  const z = baseX * sinN + baseZ * cosN;

  // Normaliza vetor horizontal 2D
  const len2D = Math.hypot(x, z) || 1;
  const sunVector2D = { x: x / len2D, y: z / len2D };
  const angle2DDeg = (Math.atan2(sunVector2D.y, sunVector2D.x) * 180) / Math.PI;

  // Cores e dica conforme horário (06:00–11:29 Manhã, 11:30–13:30 Meio-dia, 13:31–18:00 Tarde)
  if (hour < 11.5) {
    return {
      hour,
      northAngleDeg,
      direction3D: { x, y, z },
      sunVector2D,
      angle2DDeg,
      elevationDeg,
      lightColor: '#FFDCA8',
      skyColorPapel: '#EAE6DF',
      skyColorEscuro: '#18334A',
      intensity: 1.05 + t * 0.6,
      tip: 'Sol da manhã (Leste): luz suave e fresca, ótima para quartos e cozinha!',
      periodLabel: 'Manhã',
    };
  }

  if (hour <= 13.5) {
    return {
      hour,
      northAngleDeg,
      direction3D: { x, y, z },
      sunVector2D,
      angle2DDeg,
      elevationDeg,
      lightColor: '#FFF9EC',
      skyColorPapel: '#ECE7DC',
      skyColorEscuro: '#13293D',
      intensity: 1.4,
      tip: 'Sol alto pelo Norte: no Brasil, o sol passa pelo Norte e deixa sombras curtas!',
      periodLabel: 'Meio-dia',
    };
  }

  return {
    hour,
    northAngleDeg,
    direction3D: { x, y, z },
    sunVector2D,
    angle2DDeg,
    elevationDeg,
    lightColor: '#FFB87A',
    skyColorPapel: '#E8D9C5',
    skyColorEscuro: '#1E2D40',
    intensity: Math.max(0.85, 1.35 - (t - 0.5) * 0.75),
    tip: 'Sol da tarde (Oeste): mais forte e quente — bom usar varanda, árvores ou brise!',
    periodLabel: 'Tarde',
  };
}

/**
 * Identifica janelas recebendo luz solar direta no horário escolhido e devolve
 * o polígono do feixe dourado projetado para dentro da planta 2D.
 */
export function analyzeWindowSunlight(
  walls: Wall[],
  openings: Opening[],
  hour: number,
  northAngleDeg = 0,
): LitWindowBeam[] {
  const sun = computeBrazilSunState(hour, northAngleDeg);
  // Raio da luz viaja na direção oposta à posição do sol
  const rayX = -sun.sunVector2D.x;
  const rayY = -sun.sunVector2D.y;

  // Quanto mais baixo o sol, mais comprido o feixe entra na casa
  const beamLengthCm = Math.max(70, Math.min(240, 250 - sun.elevationDeg * 2.1));

  const beams: LitWindowBeam[] = [];

  for (const op of openings) {
    if (op.type !== 'janela') continue;
    const wall = walls.find((w) => w.id === op.wallId);
    if (!wall) continue;
    const len = wallLength(wall);
    if (len < 1) continue;

    const ux = (wall.end.x - wall.start.x) / len;
    const uy = (wall.end.y - wall.start.y) / len;
    const nx = -uy;
    const ny = ux;

    const cx = wall.start.x + ux * op.offsetCm;
    const cy = wall.start.y + uy * op.offsetCm;
    const halfW = op.widthCm / 2;

    const p1: Point = { x: cx - ux * halfW, y: cy - uy * halfW };
    const p2: Point = { x: cx + ux * halfW, y: cy + uy * halfW };

    // A janela recebe luz quando o Sol não está exatamente paralelo à parede
    const alignment = Math.abs(nx * sun.sunVector2D.x + ny * sun.sunVector2D.y);
    if (alignment < 0.14) continue;

    const p3: Point = { x: p2.x + rayX * beamLengthCm, y: p2.y + rayY * beamLengthCm };
    const p4: Point = { x: p1.x + rayX * beamLengthCm, y: p1.y + rayY * beamLengthCm };

    beams.push({
      openingId: op.id,
      wallId: wall.id,
      startCenter: { x: cx, y: cy },
      p1,
      p2,
      p3,
      p4,
      strength: Math.min(1, 0.25 + alignment * 0.75),
    });
  }

  return beams;
}
