import { useState } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Minus,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  FLOOR_MATERIAL_INFO,
  OPENING_TYPE_LABELS,
  ROOM_KIND_LABELS,
  WALL_COLOR_SWATCHES,
  isWindowOpening,
  type FloorMaterial,
  type FurnitureItem,
  type Opening,
  type Room,
  type RoomKind,
  type Wall,
} from '../../types/floorplan';
import { FURNITURE_COLOR_SWATCHES } from '../../data/furnitureCatalog';
import { formatAreaM2, formatMeters, wallLength } from './geometry';

const ROOM_KINDS = Object.keys(ROOM_KIND_LABELS) as RoomKind[];
const FLOOR_MATERIALS = Object.keys(FLOOR_MATERIAL_INFO) as FloorMaterial[];

interface OpeningBarProps {
  opening: Opening;
  onFlip: () => void;
  onResize: (deltaCm: number) => void;
  onCycleType: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function OpeningContextBar({
  opening,
  onFlip,
  onResize,
  onCycleType,
  onDelete,
  onClose,
}: OpeningBarProps) {
  const canFlip = !(
    isWindowOpening(opening.type) ||
    opening.type === 'vao-aberto' ||
    opening.type === 'porta-correr' ||
    opening.type === 'portao-correr' ||
    opening.type === 'portao-garagem'
  );

  return (
    <div
      role="region"
      aria-label="Controles da porta ou janela"
      className="card-papel rounded-2xl p-2.5"
    >
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold" style={{ color: 'var(--primaria)' }}>
            {OPENING_TYPE_LABELS[opening.type]}
          </span>
          <span
            className="numero-medida rounded-md px-2 py-0.5 text-[11px] font-bold"
            style={{ backgroundColor: 'var(--bg-app)', color: 'var(--texto)' }}
          >
            {formatMeters(opening.widthCm)}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar controles da abertura"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl"
          style={{ color: 'var(--texto-suave)' }}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className={canFlip ? 'grid grid-cols-5 gap-1.5' : 'grid grid-cols-4 gap-1.5'}>
        {canFlip && (
          <button
            type="button"
            id="acao-inverter-abertura"
            onClick={onFlip}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-bold active:scale-95"
            style={{ borderColor: 'var(--borda)', backgroundColor: 'var(--bg-app)' }}
          >
            <ArrowLeftRight className="h-4 w-4" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
            <span>Inverter</span>
          </button>
        )}

        <button
          type="button"
          id="acao-diminuir-abertura"
          onClick={() => onResize(-10)}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-bold active:scale-95"
          style={{ borderColor: 'var(--borda)', backgroundColor: 'var(--bg-app)' }}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
          <span className="numero-medida">-10 cm</span>
        </button>

        <button
          type="button"
          id="acao-aumentar-abertura"
          onClick={() => onResize(10)}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-bold active:scale-95"
          style={{ borderColor: 'var(--borda)', backgroundColor: 'var(--bg-app)' }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span className="numero-medida">+10 cm</span>
        </button>

        <button
          type="button"
          id="acao-trocar-tipo-abertura"
          onClick={onCycleType}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-bold active:scale-95"
          style={{ borderColor: 'var(--borda)', backgroundColor: 'var(--bg-app)' }}
        >
          <RefreshCw className="h-4 w-4" style={{ color: 'var(--musgo)' }} aria-hidden="true" />
          <span>Tipo</span>
        </button>

        <button
          type="button"
          id="acao-apagar-abertura"
          onClick={onDelete}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-bold active:scale-95"
          style={{
            borderColor: 'color-mix(in srgb, var(--terracota) 35%, transparent)',
            backgroundColor: 'var(--terracota-suave)',
            color: 'var(--terracota)',
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Apagar</span>
        </button>
      </div>
    </div>
  );
}

interface RoomBarProps {
  room: Room;
  tema: 'papel' | 'escuro';
  autoFocusName?: boolean;
  onUpdate: (updates: Partial<Pick<Room, 'name' | 'kind' | 'floorMaterial' | 'wallColor'>>) => void;
  onClose: () => void;
}

export function RoomContextBar({
  room,
  tema,
  autoFocusName = false,
  onUpdate,
  onClose,
}: RoomBarProps) {
  const [tab, setTab] = useState<'ambiente' | 'piso' | 'paredes'>('ambiente');
  const [nameDraft, setNameDraft] = useState<{
    roomId: string;
    baseName: string;
    value: string;
  }>({ roomId: room.id, baseName: room.name, value: room.name });

  const currentDraft =
    nameDraft.roomId === room.id && nameDraft.baseName === room.name
      ? nameDraft.value
      : room.name;

  const commitName = (val: string) => {
    if (val !== room.name) {
      onUpdate({ name: val });
    }
  };

  return (
    <div
      role="region"
      aria-label="Personalizar cômodo"
      className="card-papel rounded-2xl p-2.5"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border pl-2.5 pr-0.5"
          style={{
            backgroundColor: 'var(--bg-app)',
            borderColor: 'var(--borda)',
          }}
        >
          <Pencil className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
          <label htmlFor="nome-comodo" className="sr-only">
            Nome do cômodo
          </label>
          <input
            id="nome-comodo"
            type="text"
            autoFocus={autoFocusName}
            value={currentDraft}
            maxLength={24}
            placeholder="Nome do cômodo"
            onChange={(e) =>
              setNameDraft({
                roomId: room.id,
                baseName: room.name,
                value: e.target.value,
              })
            }
            onBlur={() => commitName(currentDraft)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            className="min-h-[44px] w-full bg-transparent py-1.5 text-xs font-bold outline-none"
            style={{
              color: 'var(--texto)',
            }}
          />
          {currentDraft && (
            <button
              type="button"
              onClick={() => {
                setNameDraft({ roomId: room.id, baseName: '', value: '' });
                if (room.name !== '') {
                  onUpdate({ name: '' });
                }
              }}
              aria-label="Limpar nome do cômodo"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
              style={{ color: 'var(--texto-suave)' }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <span
          className="numero-medida shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold"
          style={{ backgroundColor: 'var(--musgo-suave)', color: 'var(--musgo)' }}
        >
          {formatAreaM2(room.areaM2)}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar controles do cômodo"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{ color: 'var(--texto-suave)' }}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Abas compactas para caber sem cortar em 390px */}
      <div
        role="tablist"
        aria-label="Opções do cômodo"
        className="mb-2.5 grid grid-cols-3 gap-1 rounded-xl border p-1"
        style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--borda)' }}
      >
        {(
          [
            { id: 'ambiente', label: 'Ambiente' },
            { id: 'piso', label: 'Piso' },
            { id: 'paredes', label: 'Paredes' },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              id={`aba-comodo-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className="min-h-[44px] rounded-lg px-2 text-xs font-bold transition active:scale-95"
              style={{
                backgroundColor: active ? 'var(--primaria)' : 'transparent',
                color: active ? 'var(--primaria-texto)' : 'var(--texto-suave)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'ambiente' && (
        <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-0.5">
          {ROOM_KINDS.map((kind) => {
            const active = room.kind === kind;
            return (
              <button
                key={kind}
                type="button"
                onClick={() => onUpdate({ kind })}
                className="min-h-[44px] rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition active:scale-95"
                style={{
                  backgroundColor: active ? 'var(--primaria)' : 'var(--bg-app)',
                  borderColor: active ? 'var(--primaria)' : 'var(--borda)',
                  color: active ? 'var(--primaria-texto)' : 'var(--texto)',
                }}
              >
                {ROOM_KIND_LABELS[kind]}
              </button>
            );
          })}
        </div>
      )}

      {tab === 'piso' && (
        <div className="grid max-h-40 grid-cols-4 gap-1.5 overflow-y-auto pr-0.5">
          {FLOOR_MATERIALS.map((mat) => {
            const info = FLOOR_MATERIAL_INFO[mat];
            const active = room.floorMaterial === mat;
            const swatchColor = tema === 'escuro' ? info.fillEscuro : info.fillPapel;
            return (
              <button
                key={mat}
                type="button"
                onClick={() => onUpdate({ floorMaterial: mat })}
                className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-center transition active:scale-95"
                style={{
                  borderColor: active ? 'var(--primaria)' : 'var(--borda)',
                  backgroundColor: active ? 'var(--primaria-suave)' : 'var(--bg-app)',
                }}
              >
                <span
                  className="h-4 w-7 rounded border"
                  style={{ backgroundColor: swatchColor, borderColor: 'var(--borda-forte)' }}
                  aria-hidden="true"
                />
                <span className="text-[10px] leading-tight font-semibold">{info.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'paredes' && (
        <div>
          <p className="mb-1.5 text-[11px] font-medium" style={{ color: 'var(--texto-suave)' }}>
            Escolha a cor das paredes deste cômodo (24 cores):
          </p>
          <div className="grid max-h-40 grid-cols-6 gap-1.5 overflow-y-auto pr-0.5">
            {WALL_COLOR_SWATCHES.map((swatch) => {
              const active = room.wallColor.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.id}
                  id={`cor-parede-${swatch.id}`}
                  type="button"
                  onClick={() => onUpdate({ wallColor: swatch.hex })}
                  aria-label={`Cor de parede ${swatch.label}`}
                  title={swatch.label}
                  className="flex h-11 items-center justify-center rounded-xl border-2 transition active:scale-95"
                  style={{
                    borderColor: active ? 'var(--terracota)' : 'var(--borda)',
                    backgroundColor: active ? 'var(--terracota-suave)' : 'var(--bg-app)',
                  }}
                >
                  <span
                    className="h-6 w-6 rounded-full border"
                    style={{ backgroundColor: swatch.hex, borderColor: 'rgba(0,0,0,0.2)' }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface WallBarProps {
  wall: Wall;
  onDelete: () => void;
  onClose: () => void;
}

export function WallContextBar({ wall, onDelete, onClose }: WallBarProps) {
  return (
    <div
      role="region"
      aria-label="Controles da parede"
      className="card-papel flex items-center justify-between gap-2 rounded-2xl px-3 py-2"
    >
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold" style={{ color: 'var(--primaria)' }}>
          Parede
        </span>
        <span
          className="numero-medida rounded-md px-2 py-0.5 text-xs font-bold"
          style={{ backgroundColor: 'var(--bg-app)', color: 'var(--texto)' }}
        >
          {formatMeters(wallLength(wall))}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold active:scale-95"
          style={{
            backgroundColor: 'var(--terracota-suave)',
            color: 'var(--terracota)',
          }}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Apagar</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar seleção da parede"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl"
          style={{ color: 'var(--texto-suave)' }}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface FurnitureBarProps {
  item: FurnitureItem;
  onRotate: () => void;
  onChangeColor: (color: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function FurnitureContextBar({
  item,
  onRotate,
  onChangeColor,
  onDuplicate,
  onDelete,
  onClose,
}: FurnitureBarProps) {
  const [colorMenuForId, setColorMenuForId] = useState<string | null>(null);
  const showColors = colorMenuForId === item.id;

  return (
    <div
      role="region"
      aria-label="Controles do móvel"
      className="card-papel rounded-2xl p-2.5"
    >
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <div className="min-w-0 flex items-center gap-2">
          <span className="truncate text-xs font-bold" style={{ color: 'var(--primaria)' }}>
            {item.name}
          </span>
          <span
            className="numero-medida shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold"
            style={{ backgroundColor: 'var(--bg-app)', color: 'var(--texto)' }}
          >
            {formatMeters(item.widthCm).replace(' m', '')}×{formatMeters(item.depthCm)}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar controles do móvel"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{ color: 'var(--texto-suave)' }}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {showColors && (
        <div className="mb-2.5 grid max-h-36 grid-cols-6 gap-1.5 overflow-y-auto rounded-xl border p-2" style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--borda)' }}>
          {FURNITURE_COLOR_SWATCHES.map((sw) => {
            const active = item.color?.toLowerCase() === sw.hex.toLowerCase();
            return (
              <button
                key={sw.id}
                type="button"
                aria-label={`Cor ${sw.label}`}
                title={sw.label}
                onClick={() => onChangeColor(sw.hex)}
                className="flex min-h-[44px] items-center justify-center rounded-xl border-2 transition active:scale-95"
                style={{
                  borderColor: active ? 'var(--terracota)' : 'var(--borda)',
                  backgroundColor: 'var(--bg-superficie)',
                }}
              >
                <span
                  className="h-6 w-6 rounded-full border"
                  style={{ backgroundColor: sw.hex, borderColor: 'rgba(0,0,0,0.18)' }}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          id="acao-girar-movel"
          onClick={onRotate}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-bold active:scale-95"
          style={{ borderColor: 'var(--borda)', backgroundColor: 'var(--bg-app)' }}
        >
          <RotateCw className="h-4 w-4" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
          <span>Girar 90°</span>
        </button>

        <button
          type="button"
          id="acao-cor-movel"
          onClick={() => setColorMenuForId((prev) => (prev === item.id ? null : item.id))}
          aria-expanded={showColors}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-bold active:scale-95"
          style={{
            borderColor: showColors ? 'var(--primaria)' : 'var(--borda)',
            backgroundColor: showColors ? 'var(--primaria-suave)' : 'var(--bg-app)',
          }}
        >
          <Palette className="h-4 w-4" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
          <span>Cor</span>
        </button>

        <button
          type="button"
          id="acao-duplicar-movel"
          onClick={onDuplicate}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-bold active:scale-95"
          style={{ borderColor: 'var(--borda)', backgroundColor: 'var(--bg-app)' }}
        >
          <Copy className="h-4 w-4" style={{ color: 'var(--musgo)' }} aria-hidden="true" />
          <span>Duplicar</span>
        </button>

        <button
          type="button"
          id="acao-apagar-movel"
          onClick={onDelete}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-bold active:scale-95"
          style={{
            borderColor: 'color-mix(in srgb, var(--terracota) 35%, transparent)',
            backgroundColor: 'var(--terracota-suave)',
            color: 'var(--terracota)',
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Apagar</span>
        </button>
      </div>
    </div>
  );
}
