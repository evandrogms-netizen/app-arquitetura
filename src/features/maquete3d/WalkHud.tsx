import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Feather,
  MapPin,
  User,
  Zap,
} from 'lucide-react';
import {
  getProjectFloors,
  type FloorLevelNumber,
  type FloorplanProject,
  type Point,
} from '../../types/floorplan';
import { getFloorplanBounds, polygonCentroid } from '../canvas/geometry';
import { toWorld3D } from './sceneMath';

export interface PlayerPose2D {
  x: number;
  z: number;
  yaw: number;
}

interface WalkHudProps {
  project: FloorplanProject;
  centerCm: Point;
  playerPose: PlayerPose2D;
  currentFloor?: FloorLevelNumber;
  onSelectFloor?: (level: FloorLevelNumber) => void;
  firstPerson: boolean;
  running: boolean;
  flying: boolean;
  isDark: boolean;
  onToggleCamera: () => void;
  onToggleRun: () => void;
  onToggleFly: () => void;
  onJumpChange: (pressed: boolean) => void;
  onDescendChange: (pressed: boolean) => void;
  onMoveInput: (moveX: number, moveForward: number) => void;
  onLookDelta: (deltaYawRad: number, deltaPitchRad: number) => void;
  onPinchZoom: (deltaDistM: number) => void;
  onTeleport: (target: { x: number; z: number }, floorLevel?: FloorLevelNumber) => void;
}

const JOY_RADIUS = 44;

export function WalkHud({
  project,
  centerCm,
  playerPose,
  currentFloor = 1,
  onSelectFloor,
  firstPerson,
  running,
  flying,
  isDark,
  onToggleCamera,
  onToggleRun,
  onToggleFly,
  onJumpChange,
  onDescendChange,
  onMoveInput,
  onLookDelta,
  onPinchZoom,
  onTeleport,
}: WalkHudProps) {
  const [joyVisual, setJoyVisual] = useState<{
    active: boolean;
    originX: number;
    originY: number;
    dx: number;
    dy: number;
  }>({ active: false, originX: 0, originY: 0, dx: 0, dy: 0 });
  const [mapOpen, setMapOpen] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const joyMoveRef = useRef({ x: 0, y: 0 });

  const lookPointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDist = useRef<number | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const shiftActivatedRunRef = useRef(false);

  const runningRef = useRef(running);
  const callbacksRef = useRef({
    onMoveInput,
    onJumpChange,
    onDescendChange,
    onToggleRun,
  });
  useEffect(() => {
    runningRef.current = running;
    callbacksRef.current = {
      onMoveInput,
      onJumpChange,
      onDescendChange,
      onToggleRun,
    };
  }, [running, onMoveInput, onJumpChange, onDescendChange, onToggleRun]);

  // Combina entrada do joystick e do teclado (WASD / Setas)
  const syncMove = (keySet: Set<string>) => {
    let kx = 0;
    let kf = 0;
    if (keySet.has('KeyA') || keySet.has('ArrowLeft')) kx -= 1;
    if (keySet.has('KeyD') || keySet.has('ArrowRight')) kx += 1;
    if (keySet.has('KeyW') || keySet.has('ArrowUp')) kf += 1;
    if (keySet.has('KeyS') || keySet.has('ArrowDown')) kf -= 1;

    const jx = joyMoveRef.current.x;
    const jf = joyMoveRef.current.y;
    const mx = Math.abs(jx) > 0.01 ? jx : kx;
    const mf = Math.abs(jf) > 0.01 ? jf : kf;
    callbacksRef.current.onMoveInput(mx, mf);
  };

  // Suporte completo no PC: WASD / Setas + Shift + Espaço + Q/C (descer ao voar)
  useEffect(() => {
    const isInputFocused = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isInputFocused(e.target)) return;
      if (e.repeat) return;
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
      syncMove(keysRef.current);
      if (e.code === 'Space') callbacksRef.current.onJumpChange(true);
      if (e.code === 'KeyQ' || e.code === 'KeyC') callbacksRef.current.onDescendChange(true);
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !runningRef.current) {
        shiftActivatedRunRef.current = true;
        callbacksRef.current.onToggleRun();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      syncMove(keysRef.current);
      if (e.code === 'Space') callbacksRef.current.onJumpChange(false);
      if (e.code === 'KeyQ' || e.code === 'KeyC') callbacksRef.current.onDescendChange(false);
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && shiftActivatedRunRef.current) {
        shiftActivatedRunRef.current = false;
        if (runningRef.current) {
          callbacksRef.current.onToggleRun();
        }
      }
    };

    const handleBlur = () => {
      keysRef.current.clear();
      joyPointerId.current = null;
      joyMoveRef.current = { x: 0, y: 0 };
      setJoyVisual({ active: false, originX: 0, originY: 0, dx: 0, dy: 0 });
      lookPointers.current.clear();
      lastPinchDist.current = null;
      if (shiftActivatedRunRef.current) {
        shiftActivatedRunRef.current = false;
        if (runningRef.current) {
          callbacksRef.current.onToggleRun();
        }
      }
      callbacksRef.current.onMoveInput(0, 0);
      callbacksRef.current.onJumpChange(false);
      callbacksRef.current.onDescendChange(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const allFloors = useMemo(() => getProjectFloors(project), [project]);
  const activeFloorData = useMemo(
    () => allFloors.find((f) => f.level === currentFloor) ?? allFloors[0],
    [allFloors, currentFloor],
  );

  // Limites do mini-mapa SVG em centímetros
  const miniMap = useMemo(() => {
    const b = getFloorplanBounds(activeFloorData.walls);
    if (!Number.isFinite(b.minX)) {
      return { minX: -400, minY: -400, width: 800, height: 800 };
    }
    const pad = Math.max(120, Math.max(b.maxX - b.minX, b.maxY - b.minY) * 0.14);
    return {
      minX: b.minX - pad,
      minY: b.minY - pad,
      width: Math.max(400, b.maxX - b.minX + pad * 2),
      height: Math.max(400, b.maxY - b.minY + pad * 2),
    };
  }, [activeFloorData.walls]);

  const strokeW = Math.max(10, Math.max(miniMap.width, miniMap.height) * 0.02);
  const dotR = Math.max(24, Math.max(miniMap.width, miniMap.height) * 0.045);

  // Camada estática do mini-mapa memoizada para não reconstruir polígonos a cada quadro
  const staticMiniMapLayer = useMemo(
    () => (
      <>
        {activeFloorData.rooms.map((r) => (
          <polygon
            key={r.id}
            points={r.polygon.map((p) => `${p.x},${p.y}`).join(' ')}
            fill={isDark ? 'rgba(104, 176, 216, 0.16)' : 'rgba(29, 78, 107, 0.1)'}
          />
        ))}
        {activeFloorData.walls.map((w) => (
          <line
            key={w.id}
            x1={w.start.x}
            y1={w.start.y}
            x2={w.end.x}
            y2={w.end.y}
            stroke={isDark ? '#DCE6EE' : '#2B2D2F'}
            strokeWidth={strokeW}
            strokeLinecap="round"
          />
        ))}
      </>
    ),
    [activeFloorData.rooms, activeFloorData.walls, isDark, strokeW],
  );

  const playerCmX = centerCm.x + playerPose.x * 100;
  const playerCmY = centerCm.y + playerPose.z * 100;
  const coneLen = Math.max(miniMap.width, miniMap.height) * 0.18;
  const coneHalfW = coneLen * 0.45;
  const fx = -Math.sin(playerPose.yaw);
  const fy = -Math.cos(playerPose.yaw);
  const rx = Math.cos(playerPose.yaw);
  const ry = -Math.sin(playerPose.yaw);
  const conePoints = [
    `${playerCmX},${playerCmY}`,
    `${playerCmX + fx * coneLen + rx * coneHalfW},${playerCmY + fy * coneLen + ry * coneHalfW}`,
    `${playerCmX + fx * coneLen - rx * coneHalfW},${playerCmY + fy * coneLen - ry * coneHalfW}`,
  ].join(' ');

  // Handlers do Joystick flutuante (metade esquerda)
  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyOrigin.current = { x: e.clientX, y: e.clientY };
    setJoyVisual({
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      dx: 0,
      dy: 0,
    });
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    const rawDx = e.clientX - joyOrigin.current.x;
    const rawDy = e.clientY - joyOrigin.current.y;
    const dist = Math.hypot(rawDx, rawDy);
    const scale = dist > JOY_RADIUS ? JOY_RADIUS / dist : 1;
    const dx = rawDx * scale;
    const dy = rawDy * scale;

    joyMoveRef.current = {
      x: dx / JOY_RADIUS,
      y: -dy / JOY_RADIUS, // para cima = frente (+1)
    };
    syncMove(keysRef.current);
    setJoyVisual({
      active: true,
      originX: joyOrigin.current.x,
      originY: joyOrigin.current.y,
      dx,
      dy,
    });
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    joyPointerId.current = null;
    joyMoveRef.current = { x: 0, y: 0 };
    syncMove(keysRef.current);
    setJoyVisual((prev) => ({ ...prev, active: false, dx: 0, dy: 0 }));
  };

  const computeTwoPointerDist = () => {
    const iter = lookPointers.current.values();
    const a = iter.next().value;
    const b = iter.next().value;
    if (!a || !b) return null;
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  // Handlers de olhar 360° e pinça para aproximar/afastar (metade direita)
  const onLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (lookPointers.current.size === 2) {
      lastPinchDist.current = computeTwoPointerDist();
    }
  };

  const onLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lookPointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    lookPointers.current.set(e.pointerId, next);

    if (lookPointers.current.size >= 2) {
      const d = computeTwoPointerDist();
      if (d !== null && lastPinchDist.current !== null) {
        const diff = lastPinchDist.current - d;
        onPinchZoom(diff * 0.012);
      }
      lastPinchDist.current = d;
    } else {
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      onLookDelta(-dx * 0.0062, -dy * 0.0052);
    }
  };

  const onLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointers.current.delete(e.pointerId);
    if (lookPointers.current.size === 2) {
      lastPinchDist.current = computeTwoPointerDist();
    } else if (lookPointers.current.size < 2) {
      lastPinchDist.current = null;
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Metade esquerda: Joystick flutuante dinâmico */}
      <div
        className="pointer-events-auto absolute left-0 w-1/2"
        style={{
          touchAction: 'none',
          top: 'max(3.5rem, calc(env(safe-area-inset-top, 0px) + 3.25rem))',
          bottom: 'max(5rem, calc(env(safe-area-inset-bottom, 0px) + 4.5rem))',
        }}
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        aria-label="Controle para andar"
      />

      {/* Metade direita: Olhar 360° e pinça para aproximar */}
      <div
        className="pointer-events-auto absolute right-0 w-1/2"
        style={{
          touchAction: 'none',
          top: 'max(3.5rem, calc(env(safe-area-inset-top, 0px) + 3.25rem))',
          bottom: 'max(5rem, calc(env(safe-area-inset-bottom, 0px) + 4.5rem))',
        }}
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
        aria-label="Arraste para olhar ao redor"
      />

      {/* Visual do joystick flutuante (aparece onde o polegar tocou) */}
      {joyVisual.active && (
        <div
          className="pointer-events-none fixed z-30 flex items-center justify-center rounded-full border-2"
          style={{
            left: joyVisual.originX - 54,
            top: joyVisual.originY - 54,
            width: 108,
            height: 108,
            backgroundColor: 'rgba(29, 78, 107, 0.22)',
            borderColor: 'rgba(255, 255, 255, 0.72)',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            className="h-12 w-12 rounded-full border-2 shadow-lg"
            style={{
              transform: `translate(${joyVisual.dx}px, ${joyVisual.dy}px)`,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              borderColor: '#1D4E6B',
            }}
          />
        </div>
      )}

      {/* Guia discreto no lado esquerdo quando parado */}
      {!joyVisual.active && (
        <div
          className="pointer-events-none fixed z-20 flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed opacity-55"
          style={{
            left: 'max(1rem, calc(env(safe-area-inset-left, 0px) + 0.75rem))',
            bottom: 'max(5.5rem, calc(env(safe-area-inset-bottom, 0px) + 5rem))',
            borderColor: isDark ? '#DCE6EE' : '#1D4E6B',
            backgroundColor: isDark ? 'rgba(19,41,61,0.35)' : 'rgba(255,255,255,0.35)',
          }}
        >
          <div
            className="h-5 w-5 rounded-full"
            style={{ backgroundColor: isDark ? '#DCE6EE' : '#1D4E6B' }}
          />
        </div>
      )}

      {/* Mini-mapa 2D interativo no canto superior esquerdo (toque para ir direto!) */}
      <div
        className="pointer-events-auto fixed z-20 flex flex-col items-start gap-1.5"
        style={{
          top: 'max(4rem, calc(env(safe-area-inset-top, 0px) + 3.5rem))',
          left: 'max(0.75rem, env(safe-area-inset-left, 0px))',
        }}
      >
        <button
          id="botao-minimapa-3d"
          type="button"
          onClick={() => setMapOpen((prev) => !prev)}
          aria-label="Abrir mapa dos cômodos para ir direto"
          className="relative overflow-hidden rounded-2xl border p-1 shadow-md backdrop-blur-md transition active:scale-95"
          style={{
            width: 86,
            height: 70,
            backgroundColor: isDark
              ? 'rgba(19, 41, 61, 0.86)'
              : 'rgba(247, 244, 237, 0.9)',
            borderColor: 'var(--borda-forte)',
          }}
        >
          <svg
            viewBox={`${miniMap.minX} ${miniMap.minY} ${miniMap.width} ${miniMap.height}`}
            className="h-full w-full"
            aria-hidden="true"
          >
            {staticMiniMapLayer}
            <polygon points={conePoints} fill="rgba(29, 134, 200, 0.48)" />
            <circle
              cx={playerCmX}
              cy={playerCmY}
              r={dotR}
              fill="#D95D39"
              stroke="#FFFFFF"
              strokeWidth={strokeW * 0.6}
            />
          </svg>
        </button>

        {allFloors.length > 1 && !mapOpen && (
          <div
            className="flex items-center gap-1 rounded-2xl border p-1 shadow-md backdrop-blur-md"
            style={{
              backgroundColor: isDark
                ? 'rgba(19, 41, 61, 0.86)'
                : 'rgba(247, 244, 237, 0.9)',
              borderColor: 'var(--borda-forte)',
            }}
            role="group"
            aria-label="Trocar de andar rapidamente"
          >
            {allFloors.map((f) => {
              const selected = f.level === currentFloor;
              return (
                <button
                  key={`quick-floor-${f.level}`}
                  type="button"
                  onClick={() => {
                    onSelectFloor?.(f.level);
                    onTeleport({ x: playerPose.x, z: playerPose.z }, f.level);
                  }}
                  aria-pressed={selected}
                  aria-label={`Ir para o ${f.level}º andar`}
                  className="numero-medida inline-flex min-h-[44px] min-w-[40px] items-center justify-center rounded-xl px-1.5 text-[11px] font-bold transition active:scale-95"
                  style={{
                    backgroundColor: selected ? 'var(--primaria)' : 'transparent',
                    color: selected ? 'var(--primaria-texto)' : 'var(--texto-suave)',
                  }}
                >
                  {f.level}º
                </button>
              );
            })}
          </div>
        )}

        {mapOpen && (activeFloorData.rooms.length > 0 || allFloors.length > 1) && (
          <div
            className="card-papel flex max-h-[46dvh] max-w-[220px] flex-col gap-1.5 overflow-y-auto rounded-2xl p-2 shadow-lg"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 95%, transparent)',
            }}
          >
            {allFloors.length > 1 && (
              <div className="flex items-center gap-1 pb-1" role="group" aria-label="Escolher andar">
                {allFloors.map((f) => {
                  const selected = f.level === currentFloor;
                  return (
                    <button
                      key={f.level}
                      type="button"
                      onClick={() => {
                        onSelectFloor?.(f.level);
                        onTeleport({ x: playerPose.x, z: playerPose.z }, f.level);
                      }}
                      className="numero-medida inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl px-1.5 text-[11px] font-bold transition active:scale-95"
                      style={{
                        backgroundColor: selected ? 'var(--primaria)' : 'var(--bg-app)',
                        color: selected ? 'var(--primaria-texto)' : 'var(--texto-suave)',
                      }}
                    >
                      {f.level}º
                    </button>
                  );
                })}
              </div>
            )}

            {activeFloorData.rooms.length > 0 && (
              <>
                <p className="px-1.5 text-[10px] font-bold" style={{ color: 'var(--texto-suave)' }}>
                  Ir direto para ({currentFloor}º andar):
                </p>
                {activeFloorData.rooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      const c = polygonCentroid(room.polygon);
                      onTeleport(toWorld3D(c, centerCm), currentFloor);
                      setMapOpen(false);
                    }}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-bold transition active:scale-95"
                    style={{
                      backgroundColor: 'var(--bg-app)',
                      color: 'var(--texto)',
                    }}
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
                    <span className="truncate">{room.name}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* Botões de ação estilo jogo (canto inferior direito, >= 44px) */}
      <div
        className="pointer-events-auto fixed z-20 flex flex-col items-end gap-2"
        style={{
          bottom: 'max(5.2rem, calc(env(safe-area-inset-bottom, 0px) + 4.8rem))',
          right: 'max(0.75rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="flex items-center gap-1.5">
          <button
            id="botao-voar-3d"
            type="button"
            onClick={onToggleFly}
            aria-pressed={flying}
            className="flex h-11 items-center gap-1 rounded-2xl border px-3 text-[11px] font-bold shadow-md backdrop-blur-md transition active:scale-95"
            style={{
              backgroundColor: flying
                ? '#3E7B5B'
                : 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
              borderColor: flying ? '#3E7B5B' : 'var(--borda-forte)',
              color: flying ? '#FFFFFF' : 'var(--texto)',
            }}
          >
            <Feather className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Voar</span>
          </button>

          <button
            id="botao-camera-pessoa-3d"
            type="button"
            onClick={onToggleCamera}
            aria-label={firstPerson ? 'Trocar para terceira pessoa' : 'Trocar para primeira pessoa'}
            className="flex h-11 items-center gap-1 rounded-2xl border px-3 text-[11px] font-bold shadow-md backdrop-blur-md transition active:scale-95"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 88%, transparent)',
              borderColor: 'var(--borda-forte)',
              color: 'var(--primaria)',
            }}
          >
            {firstPerson ? (
              <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{firstPerson ? '1ª' : '3ª'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="botao-correr-3d"
            type="button"
            onClick={onToggleRun}
            aria-pressed={running}
            className="flex h-12 items-center gap-1 rounded-full border px-3.5 text-xs font-bold shadow-md backdrop-blur-md transition active:scale-95"
            style={{
              backgroundColor: running
                ? '#D95D39'
                : 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
              borderColor: running ? '#D95D39' : 'var(--borda-forte)',
              color: running ? '#FFFFFF' : 'var(--texto)',
            }}
          >
            <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Correr</span>
          </button>

          {flying && (
            <button
              id="botao-descer-3d"
              type="button"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onDescendChange(true);
              }}
              onPointerUp={() => onDescendChange(false)}
              onPointerCancel={() => onDescendChange(false)}
              aria-label="Descer"
              className="flex h-12 w-12 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition active:scale-95"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
                borderColor: 'var(--borda-forte)',
                color: 'var(--texto)',
                touchAction: 'none',
              }}
            >
              <ArrowDown className="h-5 w-5" aria-hidden="true" />
            </button>
          )}

          <button
            id="botao-pular-3d"
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onJumpChange(true);
            }}
            onPointerUp={() => onJumpChange(false)}
            onPointerCancel={() => onJumpChange(false)}
            aria-label={flying ? 'Subir' : 'Pular'}
            className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold shadow-lg transition active:scale-95"
            style={{
              backgroundColor: '#1D4E6B',
              borderColor: 'rgba(255,255,255,0.65)',
              color: '#FFFFFF',
              touchAction: 'none',
            }}
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
            <span>{flying ? 'Subir' : 'Pular'}</span>
          </button>
        </div>
      </div>

    </div>
  );
}
