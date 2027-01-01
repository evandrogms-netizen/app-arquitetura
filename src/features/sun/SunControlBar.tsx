import { Compass, Pause, Play, Sun } from 'lucide-react';
import { computeBrazilSunState, formatSunHour } from './sunMath';

interface SunControlBarProps {
  hour: number;
  northAngleDeg: number;
  playing: boolean;
  onHourChange: (hour: number) => void;
  onTogglePlay: () => void;
  onRotateNorth: () => void;
  compact?: boolean;
}

export function SunControlBar({
  hour,
  northAngleDeg,
  playing,
  onHourChange,
  onTogglePlay,
  onRotateNorth,
  compact = false,
}: SunControlBarProps) {
  const sun = computeBrazilSunState(hour, northAngleDeg);

  return (
    <div
      role="region"
      aria-label="Simulador de sol do Brasil"
      className="card-papel pointer-events-auto rounded-2xl p-2.5 backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 94%, transparent)',
        borderColor: 'var(--borda-forte)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sun className="h-4 w-4 shrink-0" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
          <span className="numero-medida text-xs font-bold">{formatSunHour(hour)}</span>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-bold"
            style={{ backgroundColor: 'var(--terracota-suave)', color: 'var(--terracota)' }}
          >
            {sun.periodLabel}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            id="botao-animar-sol"
            type="button"
            onClick={onTogglePlay}
            aria-label={playing ? 'Pausar movimento do sol' : 'Animar passagem do dia'}
            className="inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition active:scale-95"
            style={{
              backgroundColor: playing ? 'var(--terracota)' : 'var(--bg-app)',
              borderColor: playing ? 'var(--terracota)' : 'var(--borda)',
              color: playing ? '#FFFFFF' : 'var(--texto)',
              minBlockSize: '36px',
            }}
          >
            {playing ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Animar</span>
              </>
            )}
          </button>

          <button
            id="botao-girar-norte"
            type="button"
            onClick={onRotateNorth}
            aria-label={`Girar Norte em 45 graus (atual ${northAngleDeg} graus)`}
            title="Girar Norte 45°"
            className="inline-flex h-9 items-center gap-1 rounded-xl border px-2 text-[11px] font-bold transition active:scale-95"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--borda)',
              color: 'var(--primaria)',
              minBlockSize: '36px',
            }}
          >
            <Compass
              className="h-4 w-4 transition-transform duration-200"
              style={{ transform: `rotate(${northAngleDeg}deg)` }}
              aria-hidden="true"
            />
            <span className="numero-medida">N {northAngleDeg}°</span>
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span className="numero-medida text-[10px] font-semibold" style={{ color: 'var(--texto-suave)' }}>
          06:00
        </span>
        <label htmlFor={compact ? 'slider-sol-2d' : 'slider-sol-3d'} className="sr-only">
          Horário do sol
        </label>
        <input
          id={compact ? 'slider-sol-2d' : 'slider-sol-3d'}
          type="range"
          min={6}
          max={18}
          step={0.25}
          value={hour}
          onChange={(e) => onHourChange(Number(e.target.value))}
          className="h-6 flex-1 cursor-pointer accent-[#D95D39]"
          style={{ minBlockSize: '28px' }}
        />
        <span className="numero-medida text-[10px] font-semibold" style={{ color: 'var(--texto-suave)' }}>
          18:00
        </span>
      </div>

      <p
        className="mt-1 text-[11px] leading-snug"
        style={{ color: 'var(--texto-suave)' }}
      >
        {sun.tip}
      </p>
    </div>
  );
}
