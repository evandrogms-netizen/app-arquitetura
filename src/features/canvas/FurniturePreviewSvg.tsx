import type { FurnitureCatalogItem } from '../../data/furnitureCatalog';

interface Props {
  item: FurnitureCatalogItem;
}

export function FurniturePreviewSvg({ item }: Props) {
  const maxDim = Math.max(item.widthCm, item.depthCm, 1);
  const scale = 34 / maxDim;
  const w = Math.max(12, item.widthCm * scale);
  const h = Math.max(10, item.depthCm * scale);
  const x = (48 - w) / 2;
  const y = (40 - h) / 2;

  const isRound = item.shape === 'tree' || item.shape === 'bush' || item.shape === 'chair';

  return (
    <svg
      viewBox="0 0 48 40"
      className="h-9 w-11 shrink-0"
      aria-hidden="true"
    >
      {isRound ? (
        <>
          <circle
            cx={24}
            cy={20}
            r={Math.min(w, h) / 2}
            fill={item.defaultColor}
            stroke="currentColor"
            strokeWidth={1.6}
          />
          <circle cx={24} cy={20} r={2.5} fill="currentColor" opacity={0.4} />
        </>
      ) : (
        <>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={item.shape === 'car' ? 6 : item.shape === 'pool' ? 4 : 2.5}
            fill={item.defaultColor}
            stroke="currentColor"
            strokeWidth={1.6}
          />
          {(item.shape === 'bed-single' || item.shape === 'bed-double') && (
            <>
              <rect
                x={x + 2.5}
                y={y + 2.5}
                width={Math.min(8, w * 0.25)}
                height={item.shape === 'bed-double' ? h / 2 - 3.5 : h - 5}
                rx={1.5}
                fill="#FFFFFF"
                stroke="currentColor"
                strokeWidth={0.9}
              />
              {item.shape === 'bed-double' && (
                <rect
                  x={x + 2.5}
                  y={y + h / 2 + 1}
                  width={Math.min(8, w * 0.25)}
                  height={h / 2 - 3.5}
                  rx={1.5}
                  fill="#FFFFFF"
                  stroke="currentColor"
                  strokeWidth={0.9}
                />
              )}
            </>
          )}
          {item.shape === 'pool' && (
            <>
              <rect
                x={x + 3}
                y={y + 3}
                width={Math.max(4, w - 6)}
                height={Math.max(4, h - 6)}
                rx={2}
                fill="#69BFE0"
                stroke="currentColor"
                strokeWidth={1}
              />
              <line x1={x + 7} y1={y + h / 2} x2={x + w - 7} y2={y + h / 2} stroke="#FFFFFF" strokeWidth={1.4} opacity={0.75} />
            </>
          )}
          {item.shape === 'stove' && (
            <>
              <circle cx={x + w * 0.3} cy={y + h * 0.3} r={2.2} fill="currentColor" opacity={0.55} />
              <circle cx={x + w * 0.7} cy={y + h * 0.3} r={2.2} fill="currentColor" opacity={0.55} />
              <circle cx={x + w * 0.3} cy={y + h * 0.7} r={2.2} fill="currentColor" opacity={0.55} />
              <circle cx={x + w * 0.7} cy={y + h * 0.7} r={2.2} fill="currentColor" opacity={0.55} />
            </>
          )}
        </>
      )}
    </svg>
  );
}
