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
  findSmartGuide,
  formatAreaM2,
  formatMeters,
  getFloorplanBounds,
  lockWallAngle,
  pointInPolygon,
  polygonCentroid,
  resolveWallStrokeColor,
  snapEndpointToWalls,
  snapToGrid,
  wallLength,
  type SmartGuideLine,
} from './geometry';
import { useFloorplanStore } from '../../store/useFloorplanStore';
import { TouchLoupe } from './TouchLoupe';
import { FurnitureShape } from './FurnitureShapes';
import { findCatalogItem } from '../../data/furnitureCatalog';
import { computeRoofFootprint } from '../maquete3d/sceneMath';
import { analyzeWindowSunlight } from '../sun/sunMath';

const MIN_SCALE = 0.22;
const MAX_SCALE = 2.4;
const DEFAULT_SCALE = 0.58;

interface FloorplanCanvasProps {
  tema: 'papel' | 'escuro';
  sunEnabled?: boolean;
  sunHour?: number;
  onEmptyOpeningTap?: () => void;
  onViewportApiReady?: (api: {
    zoomIn: () => void;
    zoomOut: () => void;
    recenter: () => void;
    getViewportCenter: () => Point;
  }) => void;
}

interface DrawPreview {
  mode: 'comodo' | 'livre';
  start: Point;
  end: Point;
  snappedStart: boolean;
  snappedEnd: boolean;
  guides: SmartGuideLine[];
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
  onEmptyOpeningTap,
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
  const panStartClientRef = useRef<Point | null>(null);
  const didPanDragRef = useRef(false);

  const projectId = useFloorplanStore((s) => s.projectId);
  const northAngleDeg = useFloorplanStore((s) => s.northAngleDeg);
  const roof = useFloorplanStore((s) => s.roof);
  const walls = useFloorplanStore((s) => s.walls);
  const openings = useFloorplanStore((s) => s.openings);
  const rooms = useFloorplanStore((s) => s.rooms);
  const furniture = useFloorplanStore((s) => s.furniture);
  const activeTool = useFloorplanStore((s) => s.activeTool);
  const wallDrawMode = useFloorplanStore((s) => s.wallDrawMode);
  const openingPlacementType = useFloorplanStore((s) => s.openingPlacementType);
  const showDimensions = useFloorplanStore((s) => s.showDimensions);
  const selectedWallId = useFloorplanStore((s) => s.selectedWallId);
  const selectedOpeningId = useFloorplanStore((s) => s.selectedOpeningId);
  const selectedRoomId = useFloorplanStore((s) => s.selectedRoomId);
  const selectedFurnitureId = useFloorplanStore((s) => s.selectedFurnitureId);

  const addWall = useFloorplanStore((s) => s.addWall);
  const addRectangularRoom = useFloorplanStore((s) => s.addRectangularRoom);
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
      wallHighlightGlow: isDark ? '#58B4E8' : '#2563EB',
      openingStroke: isDark ? '#68B0D8' : '#1D4E6B',
      openingSelected: '#D95D39',
      dimBg: isDark ? 'rgba(19, 41, 61, 0.94)' : 'rgba(255, 255, 255, 0.95)',
      dimText: isDark ? '#8ED0F5' : '#1D4E6B',
      dimBorder: isDark ? 'rgba(226, 238, 248, 0.24)' : '#E2DDD2',
      roomPillBg: isDark ? 'rgba(19, 41, 61, 0.86)' : 'rgba(255, 255, 255, 0.88)',
      roomPillBorder: isDark ? 'rgba(142, 208, 245, 0.25)' : 'rgba(29, 78, 107, 0.18)',
      roomLabel: isDark ? '#F2F5F7' : '#2B2D2F',
      roomArea: isDark ? '#9BD4F5' : '#1D4E6B',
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
        isPanningSingleRef.current = false;
        setDrawPreview(null);
      },
      onPinch: ({ offset: [scale], origin: [ox, oy] }) => {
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

  const snapThresholdCm = Math.max(35, Math.round(28 / stageScale));

  const handleStageDown = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (isPinchingRef.current) return;
    if ('touches' in e.evt && e.evt.touches.length >= 2) {
      setDrawPreview(null);
      return;
    }

    // Se tocou diretamente em um móvel no modo Mover, deixa o próprio móvel arrastar/selecionar
    if (activeTool === 'mover' && e.target !== e.target.getStage()) {
      return;
    }

    const clientPt = getPointerClient(e);
    if (!clientPt) return;
    const worldPt = clientToWorld(clientPt.x, clientPt.y);

    if (activeTool === 'parede') {
      if (wallDrawMode === 'comodo') {
        const startSnap = snapEndpointToWalls(worldPt, walls, snapThresholdCm);
        const startPt =
          startSnap.snappedToCorner || startSnap.snappedToWall
            ? startSnap.point
            : snapToGrid(worldPt);
        setDrawPreview({
          mode: 'comodo',
          start: startPt,
          end: startPt,
          snappedStart: startSnap.snappedToCorner || startSnap.snappedToWall,
          snappedEnd: false,
          guides: [],
          screenX: clientPt.x,
          screenY: clientPt.y,
        });
      } else {
        const startSnap = snapEndpointToWalls(worldPt, walls, snapThresholdCm);
        setDrawPreview({
          mode: 'livre',
          start: startSnap.point,
          end: startSnap.point,
          snappedStart: startSnap.snappedToCorner || startSnap.snappedToWall,
          snappedEnd: false,
          guides: [],
          screenX: clientPt.x,
          screenY: clientPt.y,
        });
      }
      return;
    }

    if (activeTool === 'abertura') {
      const clickedOpening = openings.find((op) => {
        const w = walls.find((wall) => wall.id === op.wallId);
        if (!w) return false;
        const len = wallLength(w);
        if (len < 1) return false;
        const ux = (w.end.x - w.start.x) / len;
        const uy = (w.end.y - w.start.y) / len;
        const center = { x: w.start.x + ux * op.offsetCm, y: w.start.y + uy * op.offsetCm };
        return distance(worldPt, center) <= Math.max(48, op.widthCm / 2 + 14);
      });
      if (clickedOpening) {
        selectOpening(clickedOpening.id);
        return;
      }

      const openingHitRadius = Math.max(55, Math.round(42 / stageScale));
      const eligibleWalls = walls.filter((w) => wallLength(w) >= 60);
      const nearest = findNearestWall(worldPt, eligibleWalls, openingHitRadius);
      if (nearest) {
        addOpeningOnWall(nearest.wall.id, nearest.offsetCm, openingPlacementType);
      } else {
        clearSelection();
        onEmptyOpeningTap?.();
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

    // Ferramenta Mover: começa sempre preparado para pan; toque curto (<= 8px) resolve seleção no pointerUp
    isPanningSingleRef.current = true;
    lastPanPosRef.current = clientPt;
    panStartClientRef.current = clientPt;
    didPanDragRef.current = false;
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
      if (drawPreview.mode === 'comodo') {
        const endSnap = snapEndpointToWalls(worldPt, walls, Math.min(28, snapThresholdCm));
        const endPt =
          endSnap.snappedToCorner || endSnap.snappedToWall
            ? endSnap.point
            : snapToGrid(worldPt);
        setDrawPreview({
          ...drawPreview,
          end: endPt,
          snappedEnd: endSnap.snappedToCorner || endSnap.snappedToWall,
          guides: [],
          screenX: clientPt.x,
          screenY: clientPt.y,
        });
        return;
      }

      const locked = lockWallAngle(drawPreview.start, worldPt, 10);
      const endSnap = snapEndpointToWalls(locked, walls, snapThresholdCm);
      if (endSnap.snappedToCorner || endSnap.snappedToWall) {
        setDrawPreview({
          ...drawPreview,
          end: endSnap.point,
          snappedEnd: true,
          guides: [],
          screenX: clientPt.x,
          screenY: clientPt.y,
        });
      } else {
        const smart = findSmartGuide(locked, walls, 25);
        setDrawPreview({
          ...drawPreview,
          end: smart.point,
          snappedEnd: false,
          guides: smart.guides,
          screenX: clientPt.x,
          screenY: clientPt.y,
        });
      }
      return;
    }

    if (isPanningSingleRef.current && lastPanPosRef.current) {
      if (
        panStartClientRef.current &&
        distance(clientPt, panStartClientRef.current) > 8
      ) {
        didPanDragRef.current = true;
      }
      const dx = clientPt.x - lastPanPosRef.current.x;
      const dy = clientPt.y - lastPanPosRef.current.y;
      lastPanPosRef.current = clientPt;
      if (didPanDragRef.current) {
        setStagePos((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      }
    }
  };

  const handleStageUp = () => {
    if (drawPreview && activeTool === 'parede') {
      if (drawPreview.mode === 'comodo') {
        const w = Math.abs(drawPreview.end.x - drawPreview.start.x);
        const h = Math.abs(drawPreview.end.y - drawPreview.start.y);
        if (w >= 60 && h >= 60) {
          addRectangularRoom(drawPreview.start, drawPreview.end);
        }
      } else if (distance(drawPreview.start, drawPreview.end) >= 20) {
        addWall(drawPreview.start, drawPreview.end, snapThresholdCm);
      }
      setDrawPreview(null);
    }

    if (
      activeTool === 'mover' &&
      isPanningSingleRef.current &&
      !didPanDragRef.current &&
      panStartClientRef.current
    ) {
      const worldPt = clientToWorld(panStartClientRef.current.x, panStartClientRef.current.y);
      const hitOpening = openings.find((op) => {
        const w = walls.find((wall) => wall.id === op.wallId);
        if (!w) return false;
        const len = wallLength(w);
        if (len < 1) return false;
        const ux = (w.end.x - w.start.x) / len;
        const uy = (w.end.y - w.start.y) / len;
        const center = { x: w.start.x + ux * op.offsetCm, y: w.start.y + uy * op.offsetCm };
        return distance(worldPt, center) <= Math.max(42, op.widthCm / 2 + 10);
      });
      if (hitOpening) {
        selectOpening(hitOpening.id);
      } else {
        const hitWall = findNearestWall(worldPt, walls, Math.max(28, Math.round(22 / stageScale)));
        if (hitWall) {
          selectWall(hitWall.wall.id);
        } else {
          // Não abre painel de pintura acidentalmente em Mover; apenas deseleciona
          clearSelection();
        }
      }
    }

    isPanningSingleRef.current = false;
    lastPanPosRef.current = null;
    panStartClientRef.current = null;
    didPanDragRef.current = false;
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
    const isSelected = room.id === selectedRoomId;

    return (
      <Group key={room.id} listening={false}>
        <Line
          points={flatPoints}
          closed
          fill={fill}
          stroke={isSelected ? '#D95D39' : resolveWallStrokeColor(room.wallColor, isDark)}
          strokeWidth={isSelected ? 8 : 3}
          opacity={isDark ? 0.92 : 0.95}
        />
      </Group>
    );
  };

  const renderRoomLabelPill = (room: Room) => {
    const center = polygonCentroid(room.polygon);
    const invScale = 1 / Math.max(0.45, Math.min(1.15, stageScale));
    const nameFontSize = Math.max(11, Math.min(20, 12.5 * invScale));
    const areaFontSize = Math.max(10, Math.min(17, 11 * invScale));
    const pillW = Math.max(
      96,
      Math.max(room.name.length * nameFontSize * 0.62, 10 * areaFontSize * 0.65) + 22,
    );
    const pillH = nameFontSize + areaFontSize + 18;
    const isSelected = room.id === selectedRoomId;

    return (
      <Group key={`lbl-${room.id}`} x={center.x} y={center.y} listening={false}>
        <Rect
          x={-pillW / 2}
          y={-pillH / 2}
          width={pillW}
          height={pillH}
          cornerRadius={12}
          fill={palette.roomPillBg}
          stroke={isSelected ? '#D95D39' : palette.roomPillBorder}
          strokeWidth={isSelected ? 2.4 : 1.4}
        />
        <Text
          x={-pillW / 2}
          y={-pillH / 2 + 6}
          width={pillW}
          align="center"
          text={room.name}
          fontFamily="Plus Jakarta Sans"
          fontSize={nameFontSize}
          fontStyle="bold"
          fill={palette.roomLabel}
        />
        <Text
          x={-pillW / 2}
          y={-pillH / 2 + 6 + nameFontSize + 5}
          width={pillW}
          align="center"
          text={formatAreaM2(room.areaM2)}
          fontFamily="JetBrains Mono"
          fontSize={areaFontSize}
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

        {(op.type === 'porta' || op.type === 'porta-pivotante' || op.type === 'portao-social') && (
          <Group scaleX={op.hingeSide} scaleY={op.swingSide}>
            <Arc
              x={op.type === 'porta-pivotante' ? -halfW + 18 : -halfW}
              y={0}
              innerRadius={op.type === 'porta-pivotante' ? op.widthCm - 18 : op.widthCm}
              outerRadius={op.type === 'porta-pivotante' ? op.widthCm - 18 : op.widthCm}
              angle={90}
              rotation={0}
              stroke={strokeColor}
              strokeWidth={isSelected ? 3.5 : 2.2}
              dash={[8, 6]}
            />
            <Line
              points={[
                op.type === 'porta-pivotante' ? -halfW + 18 : -halfW,
                0,
                op.type === 'porta-pivotante' ? -halfW + 18 : -halfW,
                op.type === 'porta-pivotante' ? op.widthCm - 18 : op.widthCm,
              ]}
              stroke={strokeColor}
              strokeWidth={isSelected ? 7 : op.type === 'portao-social' ? 6 : 5}
              lineCap="round"
            />
            <Circle x={op.type === 'porta-pivotante' ? -halfW + 18 : -halfW} y={0} radius={5} fill={strokeColor} />
          </Group>
        )}

        {(op.type === 'porta-dupla' || op.type === 'portao-duplo') && (
          <Group scaleY={op.swingSide}>
            <Arc x={-halfW} y={0} innerRadius={halfW} outerRadius={halfW} angle={90} rotation={0} stroke={strokeColor} strokeWidth={2} dash={[7, 5]} />
            <Arc x={halfW} y={0} innerRadius={halfW} outerRadius={halfW} angle={90} rotation={90} stroke={strokeColor} strokeWidth={2} dash={[7, 5]} />
            <Line points={[-halfW, 0, -halfW, halfW]} stroke={strokeColor} strokeWidth={op.type === 'portao-duplo' ? 6 : 4.5} lineCap="round" />
            <Line points={[halfW, 0, halfW, halfW]} stroke={strokeColor} strokeWidth={op.type === 'portao-duplo' ? 6 : 4.5} lineCap="round" />
          </Group>
        )}

        {(op.type === 'porta-correr' || op.type === 'portao-correr') && (
          <Group>
            <Line points={[-halfW, -5, 4, -5]} stroke={strokeColor} strokeWidth={op.type === 'portao-correr' ? 7 : 4.5} lineCap="round" />
            <Line points={[-4, 5, halfW, 5]} stroke={strokeColor} strokeWidth={op.type === 'portao-correr' ? 7 : 4.5} lineCap="round" />
            <Line points={[-halfW, 0, halfW, 0]} stroke={strokeColor} strokeWidth={1.6} dash={[6, 5]} />
          </Group>
        )}

        {op.type === 'portao-garagem' && (
          <Group>
            <Rect x={-halfW} y={-wall.thicknessCm / 2 + 1} width={op.widthCm} height={wall.thicknessCm - 2} stroke={strokeColor} strokeWidth={2.8} fill={isDark ? 'rgba(217,93,57,0.22)' : 'rgba(29,78,107,0.16)'} />
            <Line points={[-halfW, -18, halfW, -18]} stroke={strokeColor} strokeWidth={1.8} dash={[10, 6]} />
            <Line points={[-halfW, 18, halfW, 18]} stroke={strokeColor} strokeWidth={1.8} dash={[10, 6]} />
          </Group>
        )}

        {op.type === 'vao-aberto' && (
          <Line points={[-halfW, 0, halfW, 0]} stroke={strokeColor} strokeWidth={1.8} dash={[10, 8]} opacity={0.6} />
        )}

        {(op.type === 'janela' || op.type === 'janela-grande' || op.type === 'janela-alta') && (
          <Group>
            <Rect
              x={-halfW}
              y={-wall.thicknessCm / 2 + 2}
              width={op.widthCm}
              height={wall.thicknessCm - 4}
              stroke={strokeColor}
              strokeWidth={isSelected ? 3.5 : op.type === 'janela-grande' ? 3 : 2.2}
              dash={op.type === 'janela-alta' ? [6, 4] : undefined}
              fill={isDark ? 'rgba(104, 176, 216, 0.25)' : 'rgba(168, 216, 234, 0.45)'}
            />
            <Line points={[-halfW, 0, halfW, 0]} stroke={strokeColor} strokeWidth={isSelected ? 3.5 : 2} />
          </Group>
        )}
      </Group>
    );
  };

  const planBounds = useMemo(() => getFloorplanBounds(walls), [walls]);
  const planCenter = useMemo(
    () => ({
      x: (planBounds.minX + planBounds.maxX) / 2,
      y: (planBounds.minY + planBounds.maxY) / 2,
    }),
    [planBounds],
  );

  const renderDimensionLabel = (wall: Wall) => {
    const len = wallLength(wall);
    if (len < 30) return null;

    const midX = (wall.start.x + wall.end.x) / 2;
    const midY = (wall.start.y + wall.end.y) / 2;
    const ux = (wall.end.x - wall.start.x) / len;
    const uy = (wall.end.y - wall.start.y) / len;
    // Normal apontando para fora do centro da planta para não cobrir arcos de porta nem móveis
    let nx = -uy;
    let ny = ux;
    const outX = midX - planCenter.x;
    const outY = midY - planCenter.y;
    if (outX * nx + outY * ny < 0) {
      nx = -nx;
      ny = -ny;
    }

    const hasSwingDoor = openings.some((o) => o.wallId === wall.id && o.type === 'porta');
    const offset = hasSwingDoor ? 42 : 34;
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
  const previewRectW =
    drawPreview && drawPreview.mode === 'comodo'
      ? Math.abs(drawPreview.end.x - drawPreview.start.x)
      : 0;
  const previewRectH =
    drawPreview && drawPreview.mode === 'comodo'
      ? Math.abs(drawPreview.end.y - drawPreview.start.y)
      : 0;
  const previewRectAreaM2 = Number(((previewRectW * previewRectH) / 10000).toFixed(2));
  const previewRectX =
    drawPreview && drawPreview.mode === 'comodo'
      ? Math.min(drawPreview.start.x, drawPreview.end.x)
      : 0;
  const previewRectY =
    drawPreview && drawPreview.mode === 'comodo'
      ? Math.min(drawPreview.start.y, drawPreview.end.y)
      : 0;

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

        {/* Camada 2: Cômodos preenchidos (sem rótulos aqui para não sumirem atrás dos móveis) */}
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

        {/* Camada 2.5: Móveis ordenados (tapetes embaixo -> móveis -> coberturas/telhados em cima) */}
        <Layer listening={activeTool === 'mover'}>
          {[...furniture]
            .sort((a, b) => {
              const rank = (id: string) => {
                const sh = findCatalogItem(id)?.shape;
                if (sh === 'rug' || sh === 'bath-rug') return 0;
                if (sh === 'pergola' || sh === 'roof-detail') return 2;
                return 1;
              };
              return rank(a.catalogId) - rank(b.catalogId);
            })
            .map((item) => (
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

        {/* Camada 2.8: Projeção opcional do beiral do telhado */}
        {roof?.visible && roof.style !== 'nenhum' && (() => {
          const fp = computeRoofFootprint(walls, rooms, roof.style === 'colonial' ? 70 : 40);
          if (!fp) return null;
          return (
            <Layer listening={false}>
              <Rect
                x={fp.minX}
                y={fp.minY}
                width={fp.widthCm}
                height={fp.depthCm}
                stroke={roof.color}
                strokeWidth={3.5}
                dash={[18, 12]}
                opacity={0.7}
              />
            </Layer>
          );
        })()}

        {/* Camada 3: Paredes, aberturas, destaques de Portas e cotas */}
        <Layer listening={false}>
          {/* Realce azul convidativo nas paredes elegíveis quando Portas está ativo */}
          {activeTool === 'abertura' &&
            walls
              .filter((w) => wallLength(w) >= 60)
              .map((wall) => (
                <Line
                  key={`glow-${wall.id}`}
                  points={[wall.start.x, wall.start.y, wall.end.x, wall.end.y]}
                  stroke={palette.wallHighlightGlow}
                  strokeWidth={wall.thicknessCm + 22}
                  lineCap="round"
                  opacity={isDark ? 0.34 : 0.24}
                />
              ))}

          {walls.map((wall) => {
            const segments = getWallSegmentsWithOpenings(wall, openings);
            const isSelected = wall.id === selectedWallId;
            const wallColor = isSelected
              ? palette.wallSelected
              : activeTool === 'abertura' && wallLength(wall) >= 60
                ? palette.wallHighlightGlow
                : resolveWallStrokeColor(wall.color, isDark, palette.wall);
            return (
              <Fragment key={wall.id}>
                {segments.map((seg, i) => (
                  <Line
                    key={`${wall.id}-s-${i}`}
                    points={[seg.start.x, seg.start.y, seg.end.x, seg.end.y]}
                    stroke={wallColor}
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
              radius={activeTool === 'parede' ? 7.5 : 5.5}
              fill={palette.cornerDot}
              opacity={activeTool === 'parede' ? 0.92 : 0.45}
            />
          ))}

          {/* Rótulos dos cômodos sempre legíveis ACIMA dos móveis */}
          {rooms.map(renderRoomLabelPill)}

          {/* Cotas automáticas */}
          {showDimensions && walls.map(renderDimensionLabel)}

          {/* Guias inteligentes tracejadas (Smart Guides) */}
          {drawPreview &&
            drawPreview.guides.map((g, idx) => (
              <Line
                key={`guide-${idx}`}
                points={[g.start.x, g.start.y, g.end.x, g.end.y]}
                stroke={palette.wallHighlightGlow}
                strokeWidth={2.5 / Math.max(0.5, stageScale)}
                dash={[12, 8]}
                opacity={0.85}
              />
            ))}

          {/* Pré-visualização de Cômodo pronto (retângulo com área ao vivo) */}
          {drawPreview && drawPreview.mode === 'comodo' && (
            <Group>
              <Rect
                x={previewRectX}
                y={previewRectY}
                width={previewRectW}
                height={previewRectH}
                fill={isDark ? 'rgba(104, 176, 216, 0.22)' : 'rgba(29, 78, 107, 0.14)'}
                stroke={palette.wallPreview}
                strokeWidth={12}
                dash={[20, 12]}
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

          {/* Pré-visualização da parede livre sendo desenhada */}
          {drawPreview && drawPreview.mode === 'livre' && (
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
            {wallDrawMode === 'comodo'
              ? 'Arraste na diagonal para criar um cômodo'
              : 'Arraste o dedo para traçar uma parede'}
          </p>
          <p
            className="mt-1 text-xs leading-relaxed"
            style={{ color: 'var(--texto-suave)' }}
          >
            {wallDrawMode === 'comodo'
              ? 'As 4 paredes e a área em m² aparecem na hora.'
              : 'Encaixe os cantos para fechar o espaço e ver o m².'}
          </p>
        </div>
      )}

      {/* Medida ao vivo acima do dedo ao arrastar um Cômodo pronto */}
      {drawPreview && drawPreview.mode === 'comodo' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-40 rounded-full border px-3 py-1.5 text-xs font-bold shadow-lg"
          style={{
            left: `${Math.max(12, Math.min(size.width - 210, drawPreview.screenX - 95))}px`,
            top: `${Math.max(64, drawPreview.screenY - 58)}px`,
            backgroundColor: 'var(--bg-superficie)',
            borderColor:
              previewRectW >= 60 && previewRectH >= 60
                ? 'var(--musgo)'
                : 'var(--borda-forte)',
            color:
              previewRectW >= 60 && previewRectH >= 60
                ? 'var(--primaria)'
                : 'var(--texto-suave)',
          }}
        >
          <span className="numero-medida">
            {formatMeters(previewRectW).replace(' m', '')} × {formatMeters(previewRectH)}
          </span>
          {previewRectW >= 60 && previewRectH >= 60 && (
            <span className="numero-medida ml-1.5" style={{ color: 'var(--musgo)' }}>
              · {formatAreaM2(previewRectAreaM2)}
            </span>
          )}
        </div>
      )}

      {/* Lupa flutuante acima do dedo ao desenhar parede livre */}
      <TouchLoupe
        visible={Boolean(drawPreview && drawPreview.mode === 'livre')}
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
