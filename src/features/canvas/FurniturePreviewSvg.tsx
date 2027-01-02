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
  const r = Math.min(w, h) / 2;

  const isRound =
    item.shape === 'tree' ||
    item.shape === 'bush' ||
    item.shape === 'chair' ||
    item.shape === 'pool-round' ||
    (item.shape === 'game-table' && item.variant === 'trampoline') ||
    (item.shape === 'rug' && item.variant === 'round') ||
    (item.shape === 'stair' && item.variant === 'spiral') ||
    (item.shape === 'ceiling-item' && (item.variant === 'fan' || item.variant === 'chandelier')) ||
    (item.shape === 'fountain' && (item.variant === 'umbrella' || item.variant === 'fountain')) ||
    (item.shape === 'roof-detail' && (item.variant === 'tank' || item.variant === 'dish'));

  const isTrampoline = item.shape === 'game-table' && item.variant === 'trampoline';

  return (
    <svg viewBox="0 0 48 40" className="h-9 w-11 shrink-0" aria-hidden="true">
      {item.shape === 'person' ? (
        <>
          <ellipse cx={24} cy={20} rx={Math.min(12, w * 0.48)} ry={Math.min(8, h * 0.42)} fill={item.defaultColor} stroke="currentColor" strokeWidth={1.4} />
          <circle cx={24} cy={20} r={Math.min(5.5, Math.min(w, h) * 0.28)} fill="#F1CBA9" stroke="currentColor" strokeWidth={1.3} />
        </>
      ) : item.shape === 'pergola' ? (
        <>
          <rect x={x} y={y} width={w} height={h} rx={item.variant === 'round' ? r : 2} fill={item.defaultColor} fillOpacity={0.32} stroke="currentColor" strokeWidth={1.5} />
          {Array.from({ length: 4 }).map((_, i) => {
            const lx = x + ((i + 1) * w) / 5;
            return <line key={i} x1={lx} y1={y} x2={lx} y2={y + h} stroke="currentColor" strokeWidth={1.2} opacity={0.65} />;
          })}
        </>
      ) : isRound ? (
        <>
          <circle cx={24} cy={20} r={r} fill={item.defaultColor} stroke="currentColor" strokeWidth={1.6} />
          {item.shape === 'pool-round' && (
            <circle cx={24} cy={20} r={Math.max(4, r - 3)} fill="#76C9E8" stroke="#FFFFFF" strokeWidth={1} opacity={0.85} />
          )}
          {isTrampoline && (
            <circle cx={24} cy={20} r={Math.max(4, r - 3.5)} fill="#2E353B" stroke="#FFFFFF" strokeWidth={0.9} strokeDasharray="2.5 2" />
          )}
          {item.shape === 'tree' && item.variant === 'palm' && (
            <>
              <line x1={24 - r * 0.7} y1={20} x2={24 + r * 0.7} y2={20} stroke="currentColor" strokeWidth={1.1} opacity={0.5} />
              <line x1={24} y1={20 - r * 0.7} x2={24} y2={20 + r * 0.7} stroke="currentColor" strokeWidth={1.1} opacity={0.5} />
            </>
          )}
          {item.shape !== 'pool-round' && !isTrampoline && (
            <circle cx={24} cy={20} r={2.4} fill="currentColor" opacity={0.45} />
          )}
        </>
      ) : (
        <>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={
              item.shape === 'car' || item.shape === 'boat'
                ? 6
                : item.shape === 'pool' || item.shape === 'moto' || item.shape === 'bath-rug'
                  ? 4
                  : 2.5
            }
            fill={item.defaultColor}
            stroke="currentColor"
            strokeWidth={1.6}
          />
          {(item.shape === 'bed-single' || item.shape === 'bed-double' || item.shape === 'bed-bunk') && (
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
              <rect x={x + 3} y={y + 3} width={Math.max(4, w - 6)} height={Math.max(4, h - 6)} rx={2} fill="#69BFE0" stroke="currentColor" strokeWidth={1} />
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
          {item.shape === 'car' && (
            <rect x={x + w * 0.26} y={y + 2.5} width={w * 0.44} height={Math.max(5, h - 5)} rx={2} fill="#BFE4F2" stroke="currentColor" strokeWidth={0.8} opacity={0.85} />
          )}
          {item.shape === 'roof-detail' && (item.variant === 'solar' || item.variant === 'solar-4') && (
            <>
              <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke="#FFFFFF" strokeWidth={0.9} opacity={0.7} />
              <line x1={x} y1={y + h / 2} x2={x + w} y2={y + h / 2} stroke="#FFFFFF" strokeWidth={0.9} opacity={0.7} />
            </>
          )}
          {(item.shape === 'rug' || item.shape === 'bath-rug') && (
            <rect x={x + 3} y={y + 3} width={Math.max(4, w - 6)} height={Math.max(4, h - 6)} rx={1.5} fill="none" stroke="#FFFFFF" strokeWidth={1} opacity={0.75} />
          )}
          {item.shape === 'game-table' && (
            <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke="#FFFFFF" strokeWidth={1.1} opacity={0.8} />
          )}
          {item.shape === 'pet' && (
            <circle cx={x + w * 0.7} cy={y + h / 2} r={Math.min(3.2, h * 0.26)} fill="currentColor" opacity={0.4} />
          )}
        </>
      )}
    </svg>
  );
}
