import 'konva/lib/shapes/Circle';
import 'konva/lib/shapes/Line';
import 'konva/lib/shapes/Rect';
import { Circle, Group, Line, Rect } from 'react-konva/es/ReactKonvaCore';
import type { FurnitureItem } from '../../types/floorplan';
import { findCatalogItem, type FurnitureShapeKind } from '../../data/furnitureCatalog';
import { snapValue } from './geometry';

interface FurnitureShapeProps {
  item: FurnitureItem;
  isSelected: boolean;
  isDark: boolean;
  draggable: boolean;
  onSelect: () => void;
  onDragEnd: (x: number, y: number) => void;
}

function renderSymbol(
  shape: FurnitureShapeKind,
  w: number,
  d: number,
  fill: string,
  stroke: string,
  detail: string,
  variant?: string,
) {
  const hw = w / 2;
  const hd = d / 2;

  switch (shape) {
    case 'bed-single':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} stroke={stroke} strokeWidth={2.5} />
          {/* Cabeceira */}
          <Rect x={-hw} y={-hd} width={12} height={d} cornerRadius={3} fill={detail} opacity={0.35} />
          {/* Travesseiro */}
          <Rect x={-hw + 16} y={-hd + 10} width={34} height={d - 20} cornerRadius={6} fill="#FFFFFF" stroke={stroke} strokeWidth={1.6} />
          {/* Cobertor dobrado */}
          <Line points={[-hw + 62, -hd, -hw + 62, hd]} stroke={stroke} strokeWidth={2} />
          <Rect x={-hw + 62} y={-hd + 2} width={w - 64} height={d - 4} cornerRadius={4} fill={detail} opacity={0.18} />
        </>
      );

    case 'bed-double':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} stroke={stroke} strokeWidth={2.5} />
          <Rect x={-hw} y={-hd} width={14} height={d} cornerRadius={3} fill={detail} opacity={0.35} />
          <Rect x={-hw + 18} y={-hd + 12} width={36} height={hd - 18} cornerRadius={6} fill="#FFFFFF" stroke={stroke} strokeWidth={1.6} />
          <Rect x={-hw + 18} y={6} width={36} height={hd - 18} cornerRadius={6} fill="#FFFFFF" stroke={stroke} strokeWidth={1.6} />
          <Line points={[-hw + 68, -hd, -hw + 68, hd]} stroke={stroke} strokeWidth={2} />
          <Rect x={-hw + 68} y={-hd + 2} width={w - 70} height={d - 4} cornerRadius={4} fill={detail} opacity={0.18} />
        </>
      );

    case 'sofa-2':
    case 'sofa-3': {
      const cushions = shape === 'sofa-3' ? 3 : 2;
      const innerW = w - 28;
      const cw = innerW / cushions;
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={8} fill={fill} stroke={stroke} strokeWidth={2.5} />
          {/* Encosto */}
          <Rect x={-hw} y={-hd} width={w} height={22} cornerRadius={6} fill={detail} opacity={0.25} stroke={stroke} strokeWidth={1.5} />
          {/* Braços */}
          <Rect x={-hw} y={-hd} width={14} height={d} cornerRadius={5} fill={detail} opacity={0.25} stroke={stroke} strokeWidth={1.5} />
          <Rect x={hw - 14} y={-hd} width={14} height={d} cornerRadius={5} fill={detail} opacity={0.25} stroke={stroke} strokeWidth={1.5} />
          {/* Almofadas */}
          {Array.from({ length: cushions - 1 }).map((_, idx) => (
            <Line
              key={idx}
              points={[-hw + 14 + cw * (idx + 1), -hd + 22, -hw + 14 + cw * (idx + 1), hd]}
              stroke={stroke}
              strokeWidth={1.6}
            />
          ))}
        </>
      );
    }

    case 'sofa-l':
      return (
        <>
          {/* Braço horizontal principal */}
          <Rect x={-hw} y={-hd} width={w} height={85} cornerRadius={8} fill={fill} stroke={stroke} strokeWidth={2.5} />
          {/* Chaise */}
          <Rect x={hw - 85} y={-hd} width={85} height={d} cornerRadius={8} fill={fill} stroke={stroke} strokeWidth={2.5} />
          <Rect x={-hw} y={-hd} width={w} height={20} cornerRadius={6} fill={detail} opacity={0.25} stroke={stroke} strokeWidth={1.4} />
          <Rect x={hw - 20} y={-hd} width={20} height={d} cornerRadius={6} fill={detail} opacity={0.25} stroke={stroke} strokeWidth={1.4} />
          <Line points={[-hw + 75, -hd + 20, -hw + 75, -hd + 85]} stroke={stroke} strokeWidth={1.5} />
          <Line points={[-hw + 150, -hd + 20, -hw + 150, -hd + 85]} stroke={stroke} strokeWidth={1.5} />
          <Line points={[hw - 85, 0, hw - 20, 0]} stroke={stroke} strokeWidth={1.5} />
        </>
      );

    case 'armchair':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={10} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Rect x={-hw} y={-hd} width={w} height={20} cornerRadius={6} fill={detail} opacity={0.25} stroke={stroke} strokeWidth={1.4} />
          <Rect x={-hw} y={-hd} width={14} height={d} cornerRadius={5} fill={detail} opacity={0.25} stroke={stroke} strokeWidth={1.4} />
          <Rect x={hw - 14} y={-hd} width={14} height={d} cornerRadius={5} fill={detail} opacity={0.25} stroke={stroke} strokeWidth={1.4} />
        </>
      );

    case 'stove':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2.4} />
          {[
            [-14, -13],
            [14, -13],
            [-14, 13],
            [14, 13],
          ].map(([bx, by], i) => (
            <Circle key={i} x={bx} y={by} radius={9} stroke={stroke} strokeWidth={2} fill={detail} opacity={0.2} />
          ))}
        </>
      );

    case 'sink-counter':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Rect x={-26} y={-hd + 10} width={52} height={d - 20} cornerRadius={6} fill="#D8ECF4" stroke={stroke} strokeWidth={1.8} />
          <Circle x={0} y={-hd + 14} radius={4} fill={stroke} />
          <Line points={[-26, 0, -hw + 14, 0]} stroke={stroke} strokeWidth={1.4} opacity={0.45} />
          <Line points={[26, 0, hw - 14, 0]} stroke={stroke} strokeWidth={1.4} opacity={0.45} />
        </>
      );

    case 'fridge':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={5} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Line points={[-hw, hd - 10, hw, hd - 10]} stroke={stroke} strokeWidth={2.4} />
          <Line points={[-12, hd - 4, 12, hd - 4]} stroke={stroke} strokeWidth={3} lineCap="round" />
        </>
      );

    case 'washer':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={5} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Circle x={0} y={2} radius={18} stroke={stroke} strokeWidth={2} fill="#D8ECF4" opacity={0.65} />
          <Line points={[-hw + 8, -hd + 9, hw - 8, -hd + 9]} stroke={stroke} strokeWidth={1.8} />
        </>
      );

    case 'toilet':
      return (
        <>
          {/* Caixa acoplada */}
          <Rect x={-hw + 2} y={-hd} width={w - 4} height={18} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2} />
          {/* Assento */}
          <Circle x={0} y={hd - 22} radius={Math.min(hw - 2, 20)} fill={fill} stroke={stroke} strokeWidth={2.2} />
          <Circle x={0} y={hd - 22} radius={Math.min(hw - 8, 12)} stroke={stroke} strokeWidth={1.3} opacity={0.6} />
        </>
      );

    case 'bath-sink':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2.2} />
          <Circle x={0} y={2} radius={Math.min(hw - 10, hd - 9)} fill="#D8ECF4" stroke={stroke} strokeWidth={1.8} />
          <Circle x={0} y={-hd + 7} radius={3} fill={stroke} />
        </>
      );

    case 'shower':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Line points={[-hw, -hd, hw, hd]} stroke={stroke} strokeWidth={1.4} opacity={0.5} />
          <Line points={[hw, -hd, -hw, hd]} stroke={stroke} strokeWidth={1.4} opacity={0.5} />
          <Circle x={0} y={0} radius={7} fill="#FFFFFF" stroke={stroke} strokeWidth={1.8} />
        </>
      );

    case 'bathtub':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={14} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Rect x={-hw + 12} y={-hd + 10} width={w - 24} height={d - 20} cornerRadius={16} fill="#D8ECF4" stroke={stroke} strokeWidth={1.8} />
          <Circle x={hw - 24} y={0} radius={5} fill={stroke} opacity={0.7} />
        </>
      );

    case 'pool':
      return (
        <>
          {/* Borda da piscina */}
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={12} fill="#E6E1D6" stroke={stroke} strokeWidth={3} />
          {/* Água */}
          <Rect x={-hw + 16} y={-hd + 16} width={w - 32} height={d - 32} cornerRadius={8} fill={fill} stroke={stroke} strokeWidth={1.8} />
          {/* Ondas sutis */}
          <Line points={[-hw + 45, -hd / 2 + 10, hw - 55, -hd / 2 + 10]} stroke="#FFFFFF" strokeWidth={2.5} opacity={0.55} lineCap="round" />
          <Line points={[-hw + 65, 6, hw - 45, 6]} stroke="#FFFFFF" strokeWidth={2.5} opacity={0.55} lineCap="round" />
          <Line points={[-hw + 40, hd / 2 - 12, hw - 70, hd / 2 - 12]} stroke="#FFFFFF" strokeWidth={2.5} opacity={0.55} lineCap="round" />
          {/* Escada */}
          <Line points={[hw - 42, -hd + 10, hw - 42, -hd + 42]} stroke="#FFFFFF" strokeWidth={3.5} />
          <Line points={[hw - 26, -hd + 10, hw - 26, -hd + 42]} stroke="#FFFFFF" strokeWidth={3.5} />
          <Line points={[hw - 42, -hd + 28, hw - 26, -hd + 28]} stroke="#FFFFFF" strokeWidth={2.5} />
        </>
      );

    case 'tree':
    case 'bush': {
      const r = Math.min(hw, hd);
      return (
        <>
          <Circle x={0} y={0} radius={r} fill={fill} stroke={stroke} strokeWidth={2.2} opacity={0.92} />
          <Circle x={-r * 0.25} y={-r * 0.2} radius={r * 0.52} fill="#FFFFFF" opacity={0.18} />
          <Circle x={r * 0.22} y={r * 0.18} radius={r * 0.42} fill="#1E3D26" opacity={0.18} />
          <Circle x={0} y={0} radius={Math.max(6, r * 0.14)} fill="#6B4F35" opacity={0.75} />
        </>
      );
    }

    case 'car':
      return (
        <>
          {/* Rodas */}
          <Rect x={-hw + 48} y={-hd - 3} width={64} height={10} cornerRadius={4} fill="#2B2D2F" />
          <Rect x={hw - 112} y={-hd - 3} width={64} height={10} cornerRadius={4} fill="#2B2D2F" />
          <Rect x={-hw + 48} y={hd - 7} width={64} height={10} cornerRadius={4} fill="#2B2D2F" />
          <Rect x={hw - 112} y={hd - 7} width={64} height={10} cornerRadius={4} fill="#2B2D2F" />
          {/* Carroceria */}
          <Rect x={-hw} y={-hd + 4} width={w} height={d - 8} cornerRadius={28} fill={fill} stroke={stroke} strokeWidth={2.8} />
          {/* Para-brisa e vidro traseiro */}
          <Rect x={-hw + 115} y={-hd + 22} width={66} height={d - 44} cornerRadius={10} fill="#CFE6F2" stroke={stroke} strokeWidth={2} />
          <Rect x={hw - 145} y={-hd + 26} width={44} height={d - 52} cornerRadius={8} fill="#CFE6F2" stroke={stroke} strokeWidth={1.8} />
          {/* Teto */}
          <Rect x={-hw + 185} y={-hd + 26} width={118} height={d - 52} cornerRadius={8} fill="#FFFFFF" opacity={0.18} />
        </>
      );

    case 'bbq':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Rect x={-hw + 12} y={-hd + 10} width={w - 24} height={d - 20} cornerRadius={4} fill="#2B2D2F" opacity={0.65} />
          <Line points={[-hw + 20, -10, hw - 20, -10]} stroke="#FFFFFF" strokeWidth={1.8} opacity={0.7} />
          <Line points={[-hw + 20, 0, hw - 20, 0]} stroke="#FFFFFF" strokeWidth={1.8} opacity={0.7} />
          <Line points={[-hw + 20, 10, hw - 20, 10]} stroke="#FFFFFF" strokeWidth={1.8} opacity={0.7} />
        </>
      );

    case 'dining-4':
    case 'dining-6':
    case 'garden-table': {
      const chairs = shape === 'dining-6' ? 3 : 2;
      const spacing = w / (chairs + 1);
      return (
        <>
          {/* Cadeiras em cima e embaixo */}
          {Array.from({ length: chairs }).map((_, i) => {
            const cx = -hw + spacing * (i + 1);
            return (
              <Group key={i}>
                <Rect x={cx - 16} y={-hd - 10} width={32} height={14} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={1.6} opacity={0.85} />
                <Rect x={cx - 16} y={hd - 4} width={32} height={14} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={1.6} opacity={0.85} />
              </Group>
            );
          })}
          {/* Tampo da mesa */}
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={8} fill={fill} stroke={stroke} strokeWidth={2.5} />
        </>
      );
    }

    case 'tv-rack':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2.2} />
          <Rect x={-hw + 24} y={-6} width={w - 48} height={10} cornerRadius={3} fill="#2B2D2F" />
        </>
      );

    case 'wardrobe':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Line points={[0, -hd, 0, hd]} stroke={stroke} strokeWidth={1.8} />
          <Line points={[-hw, -hd, hw, hd]} stroke={stroke} strokeWidth={1.2} opacity={0.28} />
          <Line points={[hw, -hd, -hw, hd]} stroke={stroke} strokeWidth={1.2} opacity={0.28} />
        </>
      );

    case 'desk':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} stroke={stroke} strokeWidth={2.4} />
          {/* Monitor gamer */}
          <Rect x={-32} y={-hd + 10} width={64} height={9} cornerRadius={3} fill="#2B2D2F" />
          {/* Teclado */}
          <Rect x={-24} y={-hd + 28} width={48} height={14} cornerRadius={2} fill="#FFFFFF" stroke={stroke} strokeWidth={1.4} />
        </>
      );

    case 'chair':
      return (
        <>
          <Circle x={0} y={0} radius={Math.min(hw, hd) - 4} fill={fill} stroke={stroke} strokeWidth={2.2} />
          <Rect x={-hw + 8} y={-hd + 4} width={w - 16} height={12} cornerRadius={5} fill={detail} opacity={0.35} stroke={stroke} strokeWidth={1.5} />
        </>
      );

    case 'lounger':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={10} fill={fill} stroke={stroke} strokeWidth={2.2} />
          <Line points={[-hw + 55, -hd, -hw + 55, hd]} stroke={stroke} strokeWidth={2} />
          <Rect x={-hw + 12} y={-hd + 10} width={34} height={d - 20} cornerRadius={6} fill="#FFFFFF" opacity={0.65} />
        </>
      );

    case 'planter':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill="#B59B82" stroke={stroke} strokeWidth={2.2} />
          <Rect x={-hw + 8} y={-hd + 8} width={w - 16} height={d - 16} cornerRadius={4} fill={fill} />
          <Circle x={-hw + 32} y={0} radius={12} fill="#4D8056" opacity={0.65} />
          <Circle x={0} y={0} radius={14} fill="#5F9668" opacity={0.75} />
          <Circle x={hw - 32} y={0} radius={12} fill="#4D8056" opacity={0.65} />
        </>
      );

    case 'bed-bunk':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} stroke={stroke} strokeWidth={2.5} />
          <Rect x={-hw + 14} y={-hd + 10} width={32} height={d - 20} cornerRadius={6} fill="#FFFFFF" stroke={stroke} strokeWidth={1.6} />
          <Line points={[-hw + 56, -hd, -hw + 56, hd]} stroke={stroke} strokeWidth={2} />
          <Line points={[hw - 42, -hd, hw - 42, hd]} stroke={stroke} strokeWidth={2} dash={[6, 4]} />
          <Line points={[hw - 26, hd - 4, hw - 26, hd + 10]} stroke={stroke} strokeWidth={2.2} />
          <Line points={[hw - 10, hd - 4, hw - 10, hd + 10]} stroke={stroke} strokeWidth={2.2} />
        </>
      );

    case 'pool-round':
      return (
        <>
          <Circle x={0} y={0} radius={Math.min(hw, hd)} fill="#EAE6DF" stroke={stroke} strokeWidth={2.5} />
          <Circle x={0} y={0} radius={Math.max(10, Math.min(hw, hd) - 14)} fill={fill} stroke={stroke} strokeWidth={1.5} />
          <Circle x={0} y={0} radius={Math.max(6, Math.min(hw, hd) - 28)} stroke="#FFFFFF" strokeWidth={1.8} opacity={0.55} dash={[10, 8]} />
        </>
      );

    case 'instrument':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={variant === 'grand' ? 18 : 6} fill={fill} stroke={stroke} strokeWidth={2.5} />
          {variant === 'drums' ? (
            <>
              <Circle x={0} y={-10} radius={26} fill="#FFFFFF" stroke={stroke} strokeWidth={2} />
              <Circle x={-38} y={10} radius={18} fill="#E2DDD2" stroke={stroke} strokeWidth={1.8} />
              <Circle x={38} y={10} radius={18} fill="#E2DDD2" stroke={stroke} strokeWidth={1.8} />
            </>
          ) : (
            <Rect x={-hw + 8} y={hd - 24} width={w - 16} height={18} cornerRadius={2} fill="#FFFFFF" stroke={stroke} strokeWidth={1.6} />
          )}
        </>
      );

    case 'game-table':
      return variant === 'trampoline' ? (
        <>
          <Circle x={0} y={0} radius={Math.min(hw, hd)} fill={fill} stroke={stroke} strokeWidth={3} />
          <Circle x={0} y={0} radius={Math.max(10, Math.min(hw, hd) - 18)} fill="#2E353B" stroke="#FFFFFF" strokeWidth={1.8} dash={[8, 6]} />
        </>
      ) : (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} stroke={stroke} strokeWidth={2.8} />
          <Line points={[0, -hd, 0, hd]} stroke="#FFFFFF" strokeWidth={2} opacity={0.8} />
          <Circle x={0} y={0} radius={Math.min(18, hd * 0.28)} stroke="#FFFFFF" strokeWidth={1.6} opacity={0.75} />
        </>
      );

    case 'gym':
    case 'sports':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={5} fill={fill} stroke={stroke} strokeWidth={2.4} opacity={variant === 'net' ? 0.55 : 0.92} />
          <Line points={[-hw + 8, 0, hw - 8, 0]} stroke={stroke} strokeWidth={2} dash={[8, 6]} opacity={0.65} />
          <Circle x={0} y={0} radius={Math.min(10, Math.min(hw, hd) * 0.25)} fill={detail} opacity={0.35} />
        </>
      );

    case 'fountain':
      return variant === 'umbrella' || variant === 'fountain' ? (
        <>
          <Circle x={0} y={0} radius={Math.min(hw, hd)} fill={fill} stroke={stroke} strokeWidth={2.2} />
          <Line points={[-hw * 0.85, 0, hw * 0.85, 0]} stroke="#FFFFFF" strokeWidth={1.6} opacity={0.6} />
          <Line points={[0, -hd * 0.85, 0, hd * 0.85]} stroke="#FFFFFF" strokeWidth={1.6} opacity={0.6} />
          <Circle x={0} y={0} radius={8} fill="#FFFFFF" stroke={stroke} strokeWidth={1.5} />
        </>
      ) : (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} stroke={stroke} strokeWidth={2.2} />
          <Line points={[-hw + 12, 0, hw - 12, 0]} stroke={stroke} strokeWidth={1.8} opacity={0.5} />
        </>
      );

    case 'moto':
    case 'boat':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={Math.min(28, hd * 0.85)} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Rect x={-hw * 0.35} y={-hd * 0.5} width={w * 0.45} height={d * 0.5} cornerRadius={6} fill="#BFE4F2" stroke={stroke} strokeWidth={1.4} opacity={0.85} />
        </>
      );

    case 'person':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={Math.min(hw, hd)} fill={fill} stroke={stroke} strokeWidth={2} />
          <Circle x={0} y={0} radius={Math.min(14, Math.min(hw, hd) * 0.55)} fill="#F1CBA9" stroke={stroke} strokeWidth={1.8} />
        </>
      );

    case 'pet':
      return variant === 'house' || variant === 'aquarium' ? (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} stroke={stroke} strokeWidth={2.2} />
          <Line points={[-hw, 0, hw, 0]} stroke={stroke} strokeWidth={1.6} opacity={0.5} />
        </>
      ) : (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={Math.min(hw, hd)} fill={fill} stroke={stroke} strokeWidth={2} />
          <Circle x={hw * 0.38} y={0} radius={Math.min(9, hd * 0.42)} fill={fill} stroke={stroke} strokeWidth={1.6} />
        </>
      );

    case 'bath-rug':
    case 'rug':
      return variant === 'round' ? (
        <>
          <Circle x={0} y={0} radius={Math.min(hw, hd)} fill={fill} stroke={stroke} strokeWidth={1.8} opacity={0.88} />
          <Circle x={0} y={0} radius={Math.max(8, Math.min(hw, hd) - 18)} stroke="#FFFFFF" strokeWidth={2} opacity={0.6} dash={[10, 6]} />
        </>
      ) : (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} stroke={stroke} strokeWidth={1.8} opacity={0.88} />
          <Rect x={-hw + 14} y={-hd + 14} width={Math.max(8, w - 28)} height={Math.max(8, d - 28)} cornerRadius={4} stroke="#FFFFFF" strokeWidth={2} opacity={0.65} />
          {variant === 'soccer' && (
            <>
              <Line points={[0, -hd + 14, 0, hd - 14]} stroke="#FFFFFF" strokeWidth={2} opacity={0.8} />
              <Circle x={0} y={0} radius={Math.min(24, hd * 0.35)} stroke="#FFFFFF" strokeWidth={2} opacity={0.8} />
            </>
          )}
          {(variant === 'striped' || variant === 'track') && (
            <>
              <Line points={[-hw + 16, -hd * 0.35, hw - 16, -hd * 0.35]} stroke="#FFFFFF" strokeWidth={2.5} opacity={0.55} dash={variant === 'track' ? [14, 10] : undefined} />
              <Line points={[-hw + 16, hd * 0.35, hw - 16, hd * 0.35]} stroke="#FFFFFF" strokeWidth={2.5} opacity={0.55} dash={variant === 'track' ? [14, 10] : undefined} />
            </>
          )}
        </>
      );

    case 'decor':
    case 'appliance':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={variant === 'plant' || variant === 'lamp' || variant === 'clock' ? Math.min(hw, hd) : 5} fill={fill} stroke={stroke} strokeWidth={2} />
          <Circle x={0} y={0} radius={Math.max(4, Math.min(hw, hd) * 0.26)} fill={detail} opacity={0.28} />
        </>
      );

    case 'pergola':
      return variant === 'round' ? (
        <>
          <Circle x={0} y={0} radius={Math.min(hw, hd)} fill={fill} opacity={0.28} stroke={stroke} strokeWidth={3} />
          <Line points={[-hw * 0.9, 0, hw * 0.9, 0]} stroke={stroke} strokeWidth={2} opacity={0.55} />
          <Line points={[0, -hd * 0.9, 0, hd * 0.9]} stroke={stroke} strokeWidth={2} opacity={0.55} />
        </>
      ) : (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} opacity={0.28} stroke={stroke} strokeWidth={3} />
          {Array.from({ length: 6 }).map((_, i) => {
            const lx = -hw + ((i + 1) * w) / 7;
            return <Line key={i} points={[lx, -hd, lx, hd]} stroke={stroke} strokeWidth={2.2} opacity={0.55} />;
          })}
        </>
      );

    case 'roof-detail':
      return variant === 'tank' || variant === 'dish' ? (
        <>
          <Circle x={0} y={0} radius={Math.min(hw, hd)} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Circle x={0} y={0} radius={Math.max(8, Math.min(hw, hd) * 0.52)} stroke="#FFFFFF" strokeWidth={1.8} opacity={0.55} />
        </>
      ) : (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={5} fill={fill} stroke={stroke} strokeWidth={2.4} />
          <Line points={[-hw, 0, hw, 0]} stroke="#FFFFFF" strokeWidth={1.6} opacity={0.55} />
          <Line points={[0, -hd, 0, hd]} stroke="#FFFFFF" strokeWidth={1.6} opacity={0.55} />
        </>
      );

    case 'stair': {
      if (variant === 'spiral') {
        const r = Math.min(hw, hd);
        return (
          <>
            <Circle x={0} y={0} radius={r} fill={fill} stroke={stroke} strokeWidth={2.2} />
            {Array.from({ length: 8 }).map((_, i) => {
              const a = (i * Math.PI) / 4;
              return (
                <Line
                  key={i}
                  points={[0, 0, Math.cos(a) * r, Math.sin(a) * r]}
                  stroke={stroke}
                  strokeWidth={1.6}
                />
              );
            })}
            <Circle x={0} y={0} radius={Math.max(8, r * 0.16)} fill={detail} />
          </>
        );
      }
      if (variant === 'l-shape') {
        const legW = Math.min(w * 0.45, 95);
        return (
          <>
            <Rect x={-hw} y={-hd} width={w} height={legW} fill={fill} stroke={stroke} strokeWidth={2.2} />
            <Rect x={hw - legW} y={-hd} width={legW} height={d} fill={fill} stroke={stroke} strokeWidth={2.2} />
            {Array.from({ length: 5 }).map((_, i) => {
              const sx = -hw + ((i + 1) * (w - legW)) / 5;
              return <Line key={`h-${i}`} points={[sx, -hd, sx, -hd + legW]} stroke={stroke} strokeWidth={1.5} />;
            })}
            {Array.from({ length: 5 }).map((_, i) => {
              const sy = -hd + legW + ((i + 1) * (d - legW)) / 5;
              return <Line key={`v-${i}`} points={[hw - legW, sy, hw, sy]} stroke={stroke} strokeWidth={1.5} />;
            })}
          </>
        );
      }
      const steps = 10;
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={3} fill={fill} stroke={stroke} strokeWidth={2.2} />
          {Array.from({ length: steps - 1 }).map((_, i) => {
            const sx = -hw + ((i + 1) * w) / steps;
            return <Line key={i} points={[sx, -hd, sx, hd]} stroke={stroke} strokeWidth={1.5} />;
          })}
          <Line points={[-hw + 14, 0, hw - 14, 0]} stroke={detail} strokeWidth={2} />
        </>
      );
    }

    case 'elevator':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2.6} />
          <Line points={[-hw, -hd, hw, hd]} stroke={stroke} strokeWidth={1.8} opacity={0.7} />
          <Line points={[hw, -hd, -hw, hd]} stroke={stroke} strokeWidth={1.8} opacity={0.7} />
          <Line points={[-hw * 0.45, hd, hw * 0.45, hd]} stroke={detail} strokeWidth={5} />
        </>
      );

    case 'railing':
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={4} fill={fill} stroke={stroke} strokeWidth={2} />
          <Line points={[-hw + 6, 0, hw - 6, 0]} stroke={stroke} strokeWidth={2.4} />
          <Circle x={-hw + 8} y={0} radius={5} fill={detail} />
          <Circle x={0} y={0} radius={5} fill={detail} />
          <Circle x={hw - 8} y={0} radius={5} fill={detail} />
        </>
      );

    case 'ceiling-item': {
      if (variant === 'fan') {
        const r = Math.min(hw, hd);
        return (
          <>
            <Circle x={0} y={0} radius={r * 0.22} fill={fill} stroke={stroke} strokeWidth={2} />
            {[0, 90, 180, 270].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <Line
                  key={deg}
                  points={[0, 0, Math.cos(rad) * r * 0.92, Math.sin(rad) * r * 0.92]}
                  stroke={stroke}
                  strokeWidth={10}
                  lineCap="round"
                  opacity={0.7}
                />
              );
            })}
            <Circle x={0} y={0} radius={r * 0.14} fill="#E5C67E" stroke={stroke} strokeWidth={1.4} />
          </>
        );
      }
      if (variant === 'chandelier') {
        const r = Math.min(hw, hd);
        return (
          <>
            <Circle x={0} y={0} radius={r * 0.92} fill={fill} opacity={0.35} stroke={stroke} strokeWidth={2} dash={[6, 4]} />
            <Circle x={0} y={0} radius={r * 0.42} fill="#FFE9B3" stroke={stroke} strokeWidth={1.8} />
            <Circle x={0} y={0} radius={Math.max(4, r * 0.14)} fill={detail} />
          </>
        );
      }
      return (
        <>
          <Rect x={-hw} y={-hd} width={w} height={d} cornerRadius={6} fill={fill} stroke={stroke} strokeWidth={2} />
          <Line points={[-hw + 10, hd - 5, hw - 10, hd - 5]} stroke="#5D8AA8" strokeWidth={3} />
        </>
      );
    }

    default:
      return (
        <Rect
          x={-hw}
          y={-hd}
          width={w}
          height={d}
          cornerRadius={6}
          fill={fill}
          stroke={stroke}
          strokeWidth={2.2}
        />
      );
  }
}

export function FurnitureShape({
  item,
  isSelected,
  isDark,
  draggable,
  onSelect,
  onDragEnd,
}: FurnitureShapeProps) {
  const catalog = findCatalogItem(item.catalogId);
  const shape: FurnitureShapeKind = catalog?.shape ?? 'small-table';
  const fill = item.color ?? catalog?.defaultColor ?? '#DED7CB';
  const stroke = isSelected ? '#D95D39' : isDark ? '#DCE8F2' : '#2B2D2F';
  const detail = isDark ? '#F2F5F7' : '#2B2D2F';

  return (
    <Group
      x={item.x}
      y={item.y}
      rotation={item.rotationDeg}
      draggable={draggable}
      onMouseDown={(e) => {
        if (!draggable) return;
        e.cancelBubble = true;
        onSelect();
      }}
      onTouchStart={(e) => {
        if (!draggable) return;
        e.cancelBubble = true;
        onSelect();
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        onSelect();
      }}
      onClick={(e) => {
        e.cancelBubble = true;
        onSelect();
      }}
      onDragStart={(e) => {
        e.cancelBubble = true;
        onSelect();
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        const snappedX = snapValue(e.target.x());
        const snappedY = snapValue(e.target.y());
        e.target.position({ x: snappedX, y: snappedY });
        onDragEnd(snappedX, snappedY);
      }}
    >
      {isSelected && (
        <Rect
          x={-item.widthCm / 2 - 10}
          y={-item.depthCm / 2 - 10}
          width={item.widthCm + 20}
          height={item.depthCm + 20}
          cornerRadius={12}
          stroke="#D95D39"
          strokeWidth={3.5}
          dash={[10, 6]}
          fill="rgba(217, 93, 57, 0.08)"
          listening={false}
        />
      )}
      {renderSymbol(shape, item.widthCm, item.depthCm, fill, stroke, detail, catalog?.variant)}
    </Group>
  );
}
