import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Arc,
  Circle,
  Group,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
} from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useGesture } from '@use-gesture/react';
import {
  FLOOR_MATERIAL_INFO,
  type Opening,
  type Point,
  type Room,
  type Wall,
} from '../../types/floorplan';
import {
  distance,
  findNearestWall,
  formatAreaM2,
  formatMeters,
  getFloorplanBounds,
  lockWallAngle,
  pointInPolygon,
  polygonCentroid,
  snapEndpointToWalls,
  wallLength,
} from './geometry';
import { useFloorplanStore } from '../../store/useFloorplanStore';
import { TouchLoupe } from './TouchLoupe';
import { FurnitureShape } from './FurnitureShapes';
import { analyzeWindowSunlight } from '../sun/sunMath';

const MIN_SCALE = 0.22;
const MAX_SCALE = 2.4;
const DEFAULT_SCALE = 0.58;

interface FloorplanCanvasProps {
  tema: 'papel' | 'escuro';
  sunEnabled?: boolean;
  sunHour?: number;
  onViewportApiReady?: (api: {
    zoomIn: () => void;
    zoomOut: () => void;
    recenter: () => void;
    getViewportCenter: () => Point;
  }) => void;
}

interface DrawPreview {
  start: Point;
  end: Point;
  snappedStart: boolean;
  snappedEnd: boolean;
  screenX: number;
  screenY: number;
}

function getWallSegmentsWithOpenings(
  wall: Wall,
  openings: Opening[],
): Array<{ start: Point; end: Point }> {
  const len = wallLength(wall);
  if (len < 1) return [];
  const wallOps = openings
    .filter((o) => o.wallId === wall.id)
    .map((o) => ({
      a: Math.max(0, o.offsetCm - o.widthCm / 2),
      b: Math.min(len, o.offsetCm + o.widthCm / 2),
    }))
    .sort((x, y) => x.a - y.a);

  if (wallOps.length === 0) return [{ start: wall.start, end: wall.end }];

  const ux = (wall.end.x - wall.start.x) / len;
  const uy = (wall.end.y - wall.start.y) / len;
  const at = (d: number): Point => ({
    x: wall.start.x + ux * d,
    y: wall.start.y + uy * d,
  });

  const segments: Array<{ start: Point; end: Point }> = [];
  let cursor = 0;

  for (const op of wallOps) {
    if (op.a > cursor + 1) {
      segments.push({ start: at(cursor), end: at(op.a) });
    }
    cursor = Math.max(cursor, op.b);
  }

  if (cursor < len - 1) {
    segments.push({ start: at(cursor), end: at(len) });
  }

  return segments;
}

export function FloorplanCanvas({
  tema,
  sunEnabled = false,
  sunHour = 10,
  onViewportApiReady,
}: FloorplanCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 390, height: 640 });
  const [stagePos, setStagePos] = useState({ x: 80, y: 180 });
  const [stageScale, setStageScale] = useState(DEFAULT_SCALE);
  const [drawPreview, setDrawPreview] = useState<DrawPreview | null>(null);
  const isPinchingRef = useRef(false);
  const isPanningSingleRef = useRef(false);
  const lastPanPosRef = useRef<Point | null>(null);

  const projectId = useFloorplanStore((s) => s.projectId);
  const northAngleDeg = useFloorplanStore((s) => s.northAngleDeg);
  const walls = useFloorplanStore((s) => s.walls);
  const openings = useFloorplanStore((s) => s.openings);
  const rooms = useFloorplanStore((s) => s.rooms);
  const furniture = useFloorplanStore((s) => s.furniture);
  const activeTool = useFloorplanStore((s) => s.activeTool);
  const showDimensions = useFloorplanStore((s) => s.showDimensions);
  const selectedWallId = useFloorplanStore((s) => s.selectedWallId);
  const selectedOpeningId = useFloorplanStore((s) => s.selectedOpeningId);
  const selectedRoomId = useFloorplanStore((s) => s.selectedRoomId);
  const selectedFurnitureId = useFloorplanStore((s) => s.selectedFurnitureId);

  const addWall = useFloorplanStore((s) => s.addWall);
  const addOpeningOnWall = useFloorplanStore((s) => s.addOpeningOnWall);
  const selectWall = useFloorplanStore((s) => s.selectWall);
  const selectOpening = useFloorplanStore((s) => s.selectOpening);
  const selectRoom = useFloorplanStore((s) => s.selectRoom);
  const selectFurniture = useFloorplanStore((s) => s.selectFurniture);
  const moveFurniture = useFloorplanStore((s) => s.moveFurniture);
  const clearSelection = useFloorplanStore((s) => s.clearSelection);

  const isDark = tema === 'escuro';

  const palette = useMemo(
    () => ({
      bg: isDark ? '#163047' : '#FCFAF5',
      gridMinor: isDark ? 'rgba(226, 238, 248, 0.08)' : 'rgba(29, 78, 107, 0.08)',
      gridMajor: isDark ? 'rgba(226, 238, 248, 0.18)' : 'rgba(29, 78, 107, 0.16)',
      wall: isDark ? '#EDF3F7' : '#2B2D2F',
      wallSelected: '#D95D39',
      wallPreview: isDark ? '#68B0D8' : '#1D4E6B',
      openingStroke: isDark ? '#68B0D8' : '#1D4E6B',
      openingSelected: '#D95D39',
      dimBg: isDark ? 'rgba(19, 41, 61, 0.92)' : 'rgba(255, 255, 255, 0.94)',
      dimText: isDark ? '#8ED0F5' : '#1D4E6B',
      dimBorder: isDark ? 'rgba(226, 238, 248, 0.22)' : '#E2DDD2',
      roomLabel: isDark ? '#F2F5F7' : '#2B2D2F',
      roomArea: isDark ? '#B7CADB' : '#4E5358',
      cornerDot: isDark ? '#68B0D8' : '#1D4E6B',
    }),
    [isDark],
  );

  // Mede o container da prancheta para ocupar tela cheia no S20
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const recenter = useCallback(() => {
    const bounds = getFloorplanBounds(walls);
    const pad = 120;
    const fitScaleX = size.width / (bounds.widthCm + pad * 2);
    const fitScaleY = (size.height - 130) / (bounds.heightCm + pad * 2);
    const nextScale =
      walls.length === 0
        ? DEFAULT_SCALE
        : Math.max(MIN_SCALE, Math.min(1.05, Math.min(fitScaleX, fitScaleY)));

    const centerX = walls.length === 0 ? 200 : (bounds.minX + bounds.maxX) / 2;
    const centerY = walls.length === 0 ? 150 : (bounds.minY + bounds.maxY) / 2;

    setStageScale(nextScale);
    setStagePos({
      x: size.width / 2 - centerX * nextScale,
      y: (size.height - 40) / 2 - centerY * nextScale,
    });
  }, [size.height, size.width, walls]);

  const zoomBy = useCallback(
    (factor: number) => {
      setStageScale((prevScale) => {
        const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prevScale * factor));
        const cx = size.width / 2;
        const cy = size.height / 2;
        setStagePos((prevPos) => {
          const worldX = (cx - prevPos.x) / prevScale;
          const worldY = (cy - prevPos.y) / prevScale;
          return {
            x: cx - worldX * nextScale,
            y: cy - worldY * nextScale,
          };
        });
        return nextScale;
      });
    },
    [size.height, size.width],
  );

  // Centraliza na primeira vez e sempre que trocar de projeto/modelo
  const lastCenteredProjectRef = useRef<string | null>(null);
  useEffect(() => {
    if (size.width <= 100 || size.height <= 100) return;
    if (lastCenteredProjectRef.current !== projectId) {
      lastCenteredProjectRef.current = projectId;
      recenter();
    }
  }, [projectId, recenter, size.height, size.width]);

  useEffect(() => {
    onViewportApiReady?.({
      zoomIn: () => zoomBy(1.22),
      zoomOut: () => zoomBy(0.82),
      recenter,
      getViewportCenter: () => ({
        x: (size.width / 2 - stagePos.x) / stageScale,
        y: ((size.height - 60) / 2 - stagePos.y) / stageScale,
      }),
    });
  }, [onViewportApiReady, recenter, size.height, size.width, stagePos.x, stagePos.y, stageScale, zoomBy]);

  // Pinch-to-zoom centrado nos dedos + arrastar com 2 dedos
  useGesture(
    {
      onPinchStart: () => {
        isPinchingRef.current = true;
        setDrawPreview(null);
      },
      onPinch: ({ offset: [scale], origin: [ox, oy], delta: [, ] }) => {
        const containerRect = containerRef.current?.getBoundingClientRect();
        if (!containerRect) return;
        const cx = ox - containerRect.left;
        const cy = oy - containerRect.top;
        const clampedScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));

        setStageScale((prevScale) => {
          const worldX = (cx - stagePos.x) / prevScale;
          const worldY = (cy - stagePos.y) / prevScale;
          setStagePos({
            x: cx - worldX * clampedScale,
            y: cy - worldY * clampedScale,
          });
          return clampedScale;
        });
      },
      onPinchEnd: () => {
        isPinchingRef.current = false;
      },
      onWheel: ({ event, delta: [, dy] }) => {
        event.preventDefault();
        const factor = dy > 0 ? 0.92 : 1.08;
        zoomBy(factor);
      },
    },
    {
      target: containerRef,
      pinch: {
        scaleBounds: { min: MIN_SCALE, max: MAX_SCALE },
        from: () => [stageScale, 0],
      },
      eventOptions: { passive: false },
    },
  );

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = containerRef.current?.getBoundingClientRect();
      const sx = rect ? clientX - rect.left : clientX;
      const sy = rect ? clientY - rect.top : clientY;
      return {
        x: (sx - stagePos.x) / stageScale,
        y: (sy - stagePos.y) / stageScale,
      };
    },
    [stagePos.x, stagePos.y, stageScale],
  );

  const getPointerClient = (e: KonvaEventObject<MouseEvent | TouchEvent>): Point | null => {
    const evt = e.evt;
    if ('touches' in evt) {
      if (evt.touches.length !== 1) return null;
      return { x: evt.touches[0].clientX, y: evt.touches[0].clientY };
    }
    return { x: evt.clientX, y: evt.clientY };
  };

  const handleStageDown = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (isPinchingRef.current) return;
    if ('touches' in e.evt && e.evt.touches.length >= 2) {
      setDrawPreview(null);
      return;
    }

    const clientPt = getPointerClient(e);
    if (!clientPt) return;
    const worldPt = clientToWorld(clientPt.x, clientPt.y);

    if (activeTool === 'parede') {
      const startSnap = snapEndpointToWalls(worldPt, walls);
      setDrawPreview({
        start: startSnap.point,
        end: startSnap.point,
        snappedStart: startSnap.snappedToCorner,
        snappedEnd: false,
        screenX: clientPt.x,
        screenY: clientPt.y,
      });
      return;
    }

    if (activeTool === 'abertura') {
      // Verifica primeiro se tocou perto de uma abertura existente
      const clickedOpening = openings.find((op) => {
        const w = walls.find((wall) => wall.id === op.wallId);
        if (!w) return false;
        const len = wallLength(w);
        if (len < 1) return false;
        const ux = (w.end.x - w.start.x) / len;
        const uy = (w.end.y - w.start.y) / len;
        const center = { x: w.start.x + ux * op.offsetCm, y: w.start.y + uy * op.offsetCm };
        return distance(worldPt, center) <= Math.max(45, op.widthCm / 2 + 12);
      });
      if (clickedOpening) {
        selectOpening(clickedOpening.id);
        return;
      }

      const nearest = findNearestWall(worldPt, walls, 48);
      if (nearest) {
        addOpeningOnWall(nearest.wall.id, nearest.offsetCm, 'porta');
      } else {
        clearSelection();
      }
      return;
    }

    if (activeTool === 'pintar') {
      const hitRoom = [...rooms].reverse().find((r) => pointInPolygon(worldPt, r.polygon));
      if (hitRoom) {
        selectRoom(hitRoom.id);
      } else {
        clearSelection();
      }
      return;
    }

    // Ferramenta Mover: permite selecionar abertura, parede, cômodo ou arrastar a prancheta
    const hitOpening = openings.find((op) => {
      const w = walls.find((wall) => wall.id === op.wallId);
      if (!w) return false;
      const len = wallLength(w);
      if (len < 1) return false;
      const ux = (w.end.x - w.start.x) / len;
      const uy = (w.end.y - w.start.y) / len;
      const center = { x: w.start.x + ux * op.offsetCm, y: w.start.y + uy * op.offsetCm };
      return distance(worldPt, center) <= Math.max(40, op.widthCm / 2 + 10);
    });
    if (hitOpening) {
      selectOpening(hitOpening.id);
      return;
    }

    const hitWall = findNearestWall(worldPt, walls, 30);
    if (hitWall) {
      selectWall(hitWall.wall.id);
      return;
    }

    const hitRoom = [...rooms].reverse().find((r) => pointInPolygon(worldPt, r.polygon));
    if (hitRoom) {
      selectRoom(hitRoom.id);
      return;
    }

    clearSelection();
    isPanningSingleRef.current = true;
    lastPanPosRef.current = clientPt;
  };

  const handleStageMove = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (isPinchingRef.current) return;
    if ('touches' in e.evt && e.evt.touches.length >= 2) {
      setDrawPreview(null);
      return;
    }

    const clientPt = getPointerClient(e);
    if (!clientPt) return;

    if (drawPreview && activeTool === 'parede') {
      const worldPt = clientToWorld(clientPt.x, clientPt.y);
      const locked = lockWallAngle(drawPreview.start, worldPt, 10);
      const endSnap = snapEndpointToWalls(locked, walls);
      setDrawPreview({
        ...drawPreview,
        end: endSnap.snappedToCorner ? endSnap.point : locked,
        snappedEnd: endSnap.snappedToCorner,
        screenX: clientPt.x,
        screenY: clientPt.y,
      });
      return;
    }

    if (isPanningSingleRef.current && lastPanPosRef.current) {
      const dx = clientPt.x - lastPanPosRef.current.x;
      const dy = clientPt.y - lastPanPosRef.current.y;
      lastPanPosRef.current = clientPt;
      setStagePos((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
    }
  };

  const handleStageUp = () => {
    if (drawPreview && activeTool === 'parede') {
      if (distance(drawPreview.start, drawPreview.end) >= 20) {
        addWall(drawPreview.start, drawPreview.end);
      }
      setDrawPreview(null);
    }
    isPanningSingleRef.current = false;
    lastPanPosRef.current = null;
  };

  // Grade infinita cobrindo a tela atual
  const gridLines = useMemo(() => {
    const minorStep = 50; // 0,50 m
    const majorStep = 100; // 1,00 m
    const minWorldX = Math.floor((-stagePos.x / stageScale) / minorStep) * minorStep - majorStep;
    const maxWorldX =
      Math.ceil(((size.width - stagePos.x) / stageScale) / minorStep) * minorStep + majorStep;
    const minWorldY = Math.floor((-stagePos.y / stageScale) / minorStep) * minorStep - majorStep;
    const maxWorldY =
      Math.ceil(((size.height - stagePos.y) / stageScale) / minorStep) * minorStep + majorStep;

    const vertical: Array<{ x: number; major: boolean }> = [];
    for (let x = minWorldX; x <= maxWorldX; x += minorStep) {
      vertical.push({ x, major: x % majorStep === 0 });
    }
    const horizontal: Array<{ y: number; major: boolean }> = [];
    for (let y = minWorldY; y <= maxWorldY; y += minorStep) {
      horizontal.push({ y, major: y % majorStep === 0 });
    }
    return { vertical, horizontal, minWorldX, maxWorldX, minWorldY, maxWorldY };
  }, [size.height, size.width, stagePos.x, stagePos.y, stageScale]);

  const cornerPoints = useMemo(() => {
    const seen = new Map<string, Point>();
    for (const w of walls) {
      seen.set(`${w.start.x},${w.start.y}`, w.start);
      seen.set(`${w.end.x},${w.end.y}`, w.end);
    }
    return Array.from(seen.values());
  }, [walls]);

  const renderRoom = (room: Room) => {
    const matInfo = FLOOR_MATERIAL_INFO[room.floorMaterial];
    const fill = isDark ? matInfo.fillEscuro : matInfo.fillPapel;
    const flatPoints = room.polygon.flatMap((p) => [p.x, p.y]);
    const center = polygonCentroid(room.polygon);
    const isSelected = room.id === selectedRoomId;

    return (
      <Group key={room.id} listening={false}>
        <Line
          points={flatPoints}
          closed
          fill={fill}
          stroke={isSelected ? '#D95D39' : room.wallColor}
          strokeWidth={isSelected ? 8 : 3}
          opacity={isDark ? 0.92 : 0.95}
        />
        <Text
          x={center.x - 90}
          y={center.y - 18}
          width={180}
          align="center"
          text={room.name}
          fontFamily="Plus Jakarta Sans"
          fontSize={Math.max(15, Math.min(26, 20 / Math.max(0.55, stageScale) * 0.72))}
          fontStyle="bold"
          fill={palette.roomLabel}
        />
        <Text
          x={center.x - 90}
          y={center.y + 6}
          width={180}
          align="center"
          text={formatAreaM2(room.areaM2)}
          fontFamily="JetBrains Mono"
          fontSize={Math.max(13, Math.min(22, 16 / Math.max(0.55, stageScale) * 0.72))}
          fontStyle="600"
          fill={palette.roomArea}
        />
      </Group>
    );
  };

  const renderOpening = (op: Opening) => {
    const wall = walls.find((w) => w.id === op.wallId);
    if (!wall) return null;
    const len = wallLength(wall);
    if (len < 1) return null;

    const angleDeg =
      (Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x) * 180) /
      Math.PI;
    const ux = (wall.end.x - wall.start.x) / len;
    const uy = (wall.end.y - wall.start.y) / len;
    const cx = wall.start.x + ux * op.offsetCm;
    const cy = wall.start.y + uy * op.offsetCm;
    const halfW = op.widthCm / 2;
    const isSelected = op.id === selectedOpeningId;
    const strokeColor = isSelected ? palette.openingSelected : palette.openingStroke;

    return (
      <Group
        key={op.id}
        x={cx}
        y={cy}
        rotation={angleDeg}
        listening={false}
      >
        {/* Fundo sutil limpando o vão da parede */}
        <Rect
          x={-halfW}
          y={-wall.thicknessCm / 2 - 2}
          width={op.widthCm}
          height={wall.thicknessCm + 4}
          fill={palette.bg}
        />

        {op.type === 'porta' && (
          <Group
            scaleX={op.hingeSide}
            scaleY={op.swingSide}
          >
            {/* Arco técnico de abertura 90° */}
            <Arc
              x={-halfW}
              y={0}
              innerRadius={op.widthCm}
              outerRadius={op.widthCm}
              angle={90}
              rotation={0}
              stroke={strokeColor}
              strokeWidth={isSelected ? 3.5 : 2.2}
              dash={[8, 6]}
            />
            {/* Folha da porta */}
            <Line
              points={[-halfW, 0, -halfW, op.widthCm]}
              stroke={strokeColor}
              strokeWidth={isSelected ? 7 : 5}
              lineCap="round"
            />
            {/* Ponto da dobradiça */}
            <Circle x={-halfW} y={0} radius={5} fill={strokeColor} />
          </Group>
        )}

        {op.type === 'porta-correr' && (
          <Group>
            <Line
              points={[-halfW, -5, 4, -5]}
              stroke={strokeColor}
              strokeWidth={isSelected ? 6 : 4.5}
              lineCap="round"
            />
            <Line
              points={[-4, 5, halfW, 5]}
              stroke={strokeColor}
              strokeWidth={isSelected ? 6 : 4.5}
              lineCap="round"
            />
            <Line
              points={[-halfW, 0, halfW, 0]}
              stroke={strokeColor}
              strokeWidth={1.5}
              dash={[6, 5]}
            />
          </Group>
        )}

        {op.type === 'janela' && (
          <Group>
            <Rect
              x={-halfW}
              y={-wall.thicknessCm / 2 + 2}
              width={op.widthCm}
              height={wall.thicknessCm - 4}
              stroke={strokeColor}
              strokeWidth={isSelected ? 3.5 : 2.4}
              fill={isDark ? 'rgba(104, 176, 216, 0.25)' : 'rgba(168, 216, 234, 0.45)'}
            />
            <Line
              points={[-halfW, 0, halfW, 0]}
              stroke={strokeColor}
              strokeWidth={isSelected ? 3.5 : 2}
            />
          </Group>
        )}
      </Group>
    );
  };

  const renderDimensionLabel = (wall: Wall) => {
    const len = wallLength(wall);
    if (len < 30) return null;

    const midX = (wall.start.x + wall.end.x) / 2;
    const midY = (wall.start.y + wall.end.y) / 2;
    const ux = (wall.end.x - wall.start.x) / len;
    const uy = (wall.end.y - wall.start.y) / len;
    // Normal apontando para fora/cima
    const nx = -uy;
    const ny = ux;
    const offset = 30;
    const label = formatMeters(len);
    const pillW = 68;
    const pillH = 22;

    return (
      <Group
        key={`dim-${wall.id}`}
        x={midX + nx * offset}
        y={midY + ny * offset}
        listening={false}
      >
        <Rect
          x={-pillW / 2}
          y={-pillH / 2}
          width={pillW}
          height={pillH}
          cornerRadius={8}
          fill={palette.dimBg}
          stroke={palette.dimBorder}
          strokeWidth={1.2}
        />
        <Text
          x={-pillW / 2}
          y={-pillH / 2 + 4}
          width={pillW}
          align="center"
          text={label}
          fontFamily="JetBrains Mono"
          fontSize={12}
          fontStyle="600"
          fill={palette.dimText}
        />
      </Group>
    );
  };

  const previewLength = drawPreview ? distance(drawPreview.start, drawPreview.end) : 0;

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden select-none"
      style={{
        backgroundColor: palette.bg,
        touchAction: 'none',
      }}
      data-testid="prancheta-canvas"
    >
      <Stage
        width={size.width}
        height={size.height}
        x={stagePos.x}
        y={stagePos.y}
        scaleX={stageScale}
        scaleY={stageScale}
        onMouseDown={handleStageDown}
        onMouseMove={handleStageMove}
        onMouseUp={handleStageUp}
        onMouseLeave={handleStageUp}
        onTouchStart={handleStageDown}
        onTouchMove={handleStageMove}
        onTouchEnd={handleStageUp}
      >
        {/* Camada 1: Grade técnica em metros */}
        <Layer listening={false}>
          {gridLines.vertical.map((line) => (
            <Line
              key={`gv-${line.x}`}
              points={[line.x, gridLines.minWorldY, line.x, gridLines.maxWorldY]}
              stroke={line.major ? palette.gridMajor : palette.gridMinor}
              strokeWidth={line.major ? 1.6 / Math.max(0.5, stageScale) : 1 / Math.max(0.5, stageScale)}
            />
          ))}
          {gridLines.horizontal.map((line) => (
            <Line
              key={`gh-${line.y}`}
              points={[gridLines.minWorldX, line.y, gridLines.maxWorldX, line.y]}
              stroke={line.major ? palette.gridMajor : palette.gridMinor}
              strokeWidth={line.major ? 1.6 / Math.max(0.5, stageScale) : 1 / Math.max(0.5, stageScale)}
            />
          ))}
        </Layer>

        {/* Camada 2: Cômodos preenchidos */}
        <Layer listening={false}>{rooms.map(renderRoom)}</Layer>

        {/* Camada 2.2: Feixes dourados de sol entrando pelas janelas */}
        {sunEnabled && (
          <Layer listening={false}>
            {analyzeWindowSunlight(walls, openings, sunHour, northAngleDeg).map((beam) => (
              <Line
                key={beam.openingId}
                points={[
                  beam.p1.x,
                  beam.p1.y,
                  beam.p2.x,
                  beam.p2.y,
                  beam.p3.x,
                  beam.p3.y,
                  beam.p4.x,
                  beam.p4.y,
                ]}
                closed
                fill={isDark ? '#FFD166' : '#F4B942'}
                opacity={0.18 + beam.strength * 0.24}
              />
            ))}
          </Layer>
        )}

        {/* Camada 2.5: Móveis e itens de área externa em escala real */}
        <Layer listening={activeTool === 'mover'}>
          {furniture.map((item) => (
            <FurnitureShape
              key={item.id}
              item={item}
              isSelected={item.id === selectedFurnitureId}
              isDark={isDark}
              draggable={activeTool === 'mover'}
              onSelect={() => selectFurniture(item.id)}
              onDragEnd={(x, y) => moveFurniture(item.id, x, y, true)}
            />
          ))}
        </Layer>

        {/* Camada 3: Paredes, aberturas e cotas */}
        <Layer listening={false}>
          {walls.map((wall) => {
            const segments = getWallSegmentsWithOpenings(wall, openings);
            const isSelected = wall.id === selectedWallId;
            return (
              <Fragment key={wall.id}>
                {segments.map((seg, i) => (
                  <Line
                    key={`${wall.id}-s-${i}`}
                    points={[seg.start.x, seg.start.y, seg.end.x, seg.end.y]}
                    stroke={isSelected ? palette.wallSelected : palette.wall}
                    strokeWidth={wall.thicknessCm}
                    lineCap="square"
                  />
                ))}
              </Fragment>
            );
          })}

          {openings.map(renderOpening)}

          {/* Nós/cantos sutis */}
          {cornerPoints.map((pt) => (
            <Circle
              key={`pt-${pt.x}-${pt.y}`}
              x={pt.x}
              y={pt.y}
              radius={5.5}
              fill={palette.cornerDot}
              opacity={activeTool === 'parede' ? 0.9 : 0.45}
            />
          ))}

          {/* Cotas automáticas */}
          {showDimensions && walls.map(renderDimensionLabel)}

          {/* Pré-visualização da parede sendo desenhada */}
          {drawPreview && (
            <Group>
              <Line
                points={[
                  drawPreview.start.x,
                  drawPreview.start.y,
                  drawPreview.end.x,
                  drawPreview.end.y,
                ]}
                stroke={palette.wallPreview}
                strokeWidth={14}
                lineCap="round"
                dash={[20, 12]}
                opacity={0.85}
              />
              <Circle
                x={drawPreview.start.x}
                y={drawPreview.start.y}
                radius={9}
                fill={drawPreview.snappedStart ? '#3E7B5B' : palette.wallPreview}
              />
              <Circle
                x={drawPreview.end.x}
                y={drawPreview.end.y}
                radius={11}
                fill={drawPreview.snappedEnd ? '#3E7B5B' : '#D95D39'}
                stroke="#FFFFFF"
                strokeWidth={3}
              />
            </Group>
          )}
        </Layer>
      </Stage>

      {/* Dica discreta quando a prancheta está vazia */}
      {walls.length === 0 && !drawPreview && (
        <div
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 px-8 text-center"
          aria-hidden="true"
        >
          <p
            className="text-base font-bold"
            style={{ color: palette.wallPreview }}
          >
            Arraste o dedo para traçar uma parede
          </p>
          <p
            className="mt-1 text-xs leading-relaxed"
            style={{ color: 'var(--texto-suave)' }}
          >
            Feche 4 paredes para o cômodo mostrar a área em m² sozinho.
          </p>
        </div>
      )}

      {/* Lupa flutuante acima do dedo ao desenhar */}
      <TouchLoupe
        visible={Boolean(drawPreview)}
        screenX={drawPreview?.screenX ?? 0}
        screenY={drawPreview?.screenY ?? 0}
        lengthCm={previewLength}
        snappedToCorner={Boolean(drawPreview?.snappedEnd)}
        containerWidth={size.width}
        tema={tema}
      />
    </div>
  );
}
