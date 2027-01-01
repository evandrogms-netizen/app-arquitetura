import { formatMeters } from './geometry';

interface TouchLoupeProps {
  visible: boolean;
  screenX: number;
  screenY: number;
  lengthCm: number;
  snappedToCorner: boolean;
  containerWidth: number;
  tema: 'papel' | 'escuro';
}

/**
 * Lupa flutuante posicionada acima do dedo para mostrar o ponto de encaixe
 * e a medida em tempo real sem a mão tampar o traço.
 */
export function TouchLoupe({
  visible,
  screenX,
  screenY,
  lengthCm,
  snappedToCorner,
  containerWidth,
  tema,
}: TouchLoupeProps) {
  if (!visible) return null;

  const loupeSize = 96;
  const clampedLeft = Math.max(
    12,
    Math.min(containerWidth - loupeSize - 12, screenX - loupeSize / 2),
  );
  const top = Math.max(54, screenY - loupeSize - 42);
  const isDark = tema === 'escuro';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-40 flex flex-col items-center gap-1"
      style={{
        left: `${clampedLeft}px`,
        top: `${top}px`,
        width: `${loupeSize}px`,
      }}
    >
      <div
        className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 shadow-lg"
        style={{
          backgroundColor: isDark ? 'rgba(22, 48, 71, 0.94)' : 'rgba(252, 250, 245, 0.96)',
          borderColor: snappedToCorner ? 'var(--musgo)' : 'var(--primaria)',
        }}
      >
        {/* Grade ampliada */}
        <svg viewBox="0 0 80 80" className="h-full w-full rounded-full">
          <defs>
            <pattern
              id="lupa-grade"
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 16 0 L 0 0 0 16"
                fill="none"
                stroke={isDark ? 'rgba(255,255,255,0.16)' : 'rgba(29,78,107,0.18)'}
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <circle cx="40" cy="40" r="39" fill="url(#lupa-grade)" />
          <line
            x1="40"
            y1="14"
            x2="40"
            y2="66"
            stroke={snappedToCorner ? '#3E7B5B' : isDark ? '#68B0D8' : '#1D4E6B'}
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <line
            x1="14"
            y1="40"
            x2="66"
            y2="40"
            stroke={snappedToCorner ? '#3E7B5B' : isDark ? '#68B0D8' : '#1D4E6B'}
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <circle
            cx="40"
            cy="40"
            r={snappedToCorner ? '6' : '4'}
            fill={snappedToCorner ? '#3E7B5B' : '#D95D39'}
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      <span
        className="numero-medida whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold shadow-sm"
        style={{
          backgroundColor: 'var(--bg-superficie)',
          borderColor: snappedToCorner ? 'var(--musgo)' : 'var(--borda-forte)',
          color: snappedToCorner ? 'var(--musgo)' : 'var(--primaria)',
        }}
      >
        {formatMeters(lengthCm)}
      </span>
    </div>
  );
}
