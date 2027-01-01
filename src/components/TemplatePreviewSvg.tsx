import { getFloorMaterialInfo, type FloorplanProject } from '../types/floorplan';
import { getFloorplanBounds } from '../features/canvas/geometry';

interface TemplatePreviewSvgProps {
  project: FloorplanProject;
  tema: 'papel' | 'escuro';
}

/**
 * Mini-prévia vetorial leve gerada diretamente das paredes, cômodos e móveis do projeto.
 */
export function TemplatePreviewSvg({ project, tema }: TemplatePreviewSvgProps) {
  const isDark = tema === 'escuro';
  const bounds = getFloorplanBounds(project.walls);
  const pad = 60;
  const vbX = bounds.minX - pad;
  const vbY = bounds.minY - pad;
  const vbW = bounds.widthCm + pad * 2;
  const vbH = bounds.heightCm + pad * 2;

  return (
    <svg
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      className="h-full w-full"
      aria-hidden="true"
    >
      {/* Cômodos com piso */}
      {project.rooms.map((room) => {
        const mat = getFloorMaterialInfo(room.floorMaterial);
        const pts = room.polygon.map((p) => `${p.x},${p.y}`).join(' ');
        return (
          <polygon
            key={room.id}
            points={pts}
            fill={isDark ? mat.fillEscuro : mat.fillPapel}
            stroke="none"
          />
        );
      })}

      {/* Móveis simplificados */}
      {project.furniture.map((f) => (
        <rect
          key={f.id}
          x={f.x - f.widthCm / 2}
          y={f.y - f.depthCm / 2}
          width={f.widthCm}
          height={f.depthCm}
          rx={10}
          fill={f.color ?? (isDark ? '#68B0D8' : '#C9D3DC')}
          stroke={isDark ? 'rgba(255,255,255,0.45)' : 'rgba(43,45,47,0.35)'}
          strokeWidth={6}
          transform={`rotate(${f.rotationDeg} ${f.x} ${f.y})`}
          opacity={0.9}
        />
      ))}

      {/* Paredes */}
      {project.walls.map((w) => (
        <line
          key={w.id}
          x1={w.start.x}
          y1={w.start.y}
          x2={w.end.x}
          y2={w.end.y}
          stroke={isDark ? '#F2F5F7' : '#2B2D2F'}
          strokeWidth={18}
          strokeLinecap="square"
        />
      ))}
    </svg>
  );
}
