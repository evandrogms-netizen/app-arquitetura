import {
  ROOF_COLOR_SWATCHES,
  ROOF_STYLES,
  type RoofConfig,
} from '../../types/floorplan';

interface RoofControlBarProps {
  roof: RoofConfig;
  onChangeRoof: (patch: Partial<RoofConfig>) => void;
}

export function RoofControlBar({ roof, onChangeRoof }: RoofControlBarProps) {
  const isOn = roof.visible && roof.style !== 'nenhum';

  return (
    <div
      role="region"
      aria-label="Controles do telhado"
      className="card-papel flex flex-col gap-2 rounded-2xl p-3 backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 94%, transparent)',
        borderColor: 'var(--borda-forte)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold">Telhado da casa</span>
        <button
          id="botao-telhado-ligar-3d"
          type="button"
          onClick={() =>
            onChangeRoof({
              visible: !roof.visible,
              style: roof.style === 'nenhum' ? 'duas-aguas' : roof.style,
            })
          }
          aria-pressed={isOn}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-3.5 text-xs font-bold transition active:scale-95"
          style={{
            backgroundColor: isOn ? 'var(--musgo)' : 'var(--bg-app)',
            color: isOn ? '#FFFFFF' : 'var(--texto)',
            border: '1px solid var(--borda)',
          }}
        >
          {isOn ? 'Ligado' : 'Desligado'}
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {ROOF_STYLES.map((st) => {
          const active =
            roof.style === st.id && (st.id === 'nenhum' ? !roof.visible : roof.visible);
          return (
            <button
              key={st.id}
              type="button"
              onClick={() =>
                onChangeRoof({
                  style: st.id,
                  visible: st.id !== 'nenhum',
                })
              }
              aria-pressed={active}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border px-3 text-xs font-bold whitespace-nowrap transition active:scale-95"
              style={{
                backgroundColor: active ? 'var(--primaria)' : 'var(--bg-app)',
                borderColor: active ? 'var(--primaria)' : 'var(--borda)',
                color: active ? 'var(--primaria-texto)' : 'var(--texto)',
              }}
            >
              {st.label}
            </button>
          );
        })}
      </div>

      <div className="flex gap-1 overflow-x-auto pb-0.5">
        {ROOF_COLOR_SWATCHES.map((sw) => {
          const active = roof.color.toLowerCase() === sw.hex.toLowerCase();
          return (
            <button
              key={sw.id}
              type="button"
              aria-label={`Cor do telhado ${sw.label}`}
              title={sw.label}
              aria-pressed={active}
              onClick={() =>
                onChangeRoof({
                  color: sw.hex,
                  visible: true,
                  style: roof.style === 'nenhum' ? 'duas-aguas' : roof.style,
                })
              }
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full p-1.5 transition active:scale-95"
            >
              <span
                className="block h-8 w-8 rounded-full border-2 shadow-xs"
                style={{
                  backgroundColor: sw.hex,
                  borderColor: active ? 'var(--terracota)' : 'rgba(0,0,0,0.22)',
                }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
