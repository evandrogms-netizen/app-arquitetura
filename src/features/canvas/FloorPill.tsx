import { useState } from 'react';
import { Copy, Layers, Plus, Square, Trash2 } from 'lucide-react';
import { MAX_FLOORS, type FloorLevel, type FloorLevelNumber } from '../../types/floorplan';

interface FloorPillProps {
  activeFloor: FloorLevelNumber;
  floors: FloorLevel[];
  onSelectFloor: (level: FloorLevelNumber) => void;
  onAddFloor: (copyFromBelow: boolean) => void;
  onRemoveTopFloor: () => void;
}

export function FloorPill({
  activeFloor,
  floors,
  onSelectFloor,
  onAddFloor,
  onRemoveTopFloor,
}: FloorPillProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const canAdd = floors.length < MAX_FLOORS;
  const topLevel = floors[floors.length - 1]?.level ?? 1;
  const isOnRemovableTop = floors.length > 1 && activeFloor === topLevel;

  return (
    <div className="pointer-events-auto relative flex flex-col items-start gap-1.5">
      <div
        className="card-papel flex items-center gap-1 rounded-2xl p-1 shadow-sm backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 92%, transparent)',
        }}
        role="group"
        aria-label="Seletor de andares"
      >
        <span
          className="flex h-9 w-8 shrink-0 items-center justify-center"
          style={{ color: 'var(--primaria)' }}
          aria-hidden="true"
        >
          <Layers className="h-4 w-4" />
        </span>

        {floors.map((floor) => {
          const active = floor.level === activeFloor;
          return (
            <button
              key={floor.level}
              id={`botao-andar-${floor.level}`}
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setConfirmDeleteOpen(false);
                onSelectFloor(floor.level);
              }}
              aria-pressed={active}
              aria-label={`Ir para o ${floor.level}º andar`}
              className="numero-medida inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl px-2 text-xs font-bold transition active:scale-95"
              style={{
                backgroundColor: active ? 'var(--primaria)' : 'transparent',
                color: active ? 'var(--primaria-texto)' : 'var(--texto-suave)',
              }}
            >
              {floor.level}º
            </button>
          );
        })}

        {canAdd && (
          <button
            id="botao-adicionar-andar"
            type="button"
            onClick={() => {
              setConfirmDeleteOpen(false);
              setMenuOpen((prev) => !prev);
            }}
            aria-expanded={menuOpen}
            aria-label="Adicionar andar"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold whitespace-nowrap transition active:scale-95"
            style={{
              backgroundColor: menuOpen ? 'var(--terracota)' : 'var(--musgo-suave)',
              color: menuOpen ? '#FFFFFF' : 'var(--musgo)',
            }}
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Andar</span>
          </button>
        )}

        {isOnRemovableTop && (
          <button
            id="botao-remover-andar"
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setConfirmDeleteOpen((prev) => !prev);
            }}
            aria-expanded={confirmDeleteOpen}
            aria-label={`Apagar ${topLevel}º andar`}
            title={`Apagar ${topLevel}º andar`}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition active:scale-95"
            style={{
              backgroundColor: confirmDeleteOpen ? 'var(--terracota-suave)' : 'transparent',
              color: 'var(--terracota)',
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {confirmDeleteOpen && isOnRemovableTop && (
        <div
          className="card-papel flex w-64 flex-col gap-2 rounded-2xl p-3 shadow-lg"
          role="dialog"
          aria-label={`Confirmar exclusão do ${topLevel}º andar`}
        >
          <p className="text-xs font-bold" style={{ color: 'var(--texto)' }}>
            Apagar o {topLevel}º andar?
          </p>
          <p className="text-[11px] leading-snug" style={{ color: 'var(--texto-suave)' }}>
            As paredes e móveis deste andar serão removidos.
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              id="botao-cancelar-apagar-andar"
              type="button"
              onClick={() => setConfirmDeleteOpen(false)}
              className="min-h-[44px] rounded-xl border px-2 text-xs font-bold transition active:scale-95"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--borda)',
                color: 'var(--texto)',
              }}
            >
              Cancelar
            </button>
            <button
              id="botao-confirmar-apagar-andar"
              type="button"
              onClick={() => {
                setConfirmDeleteOpen(false);
                onRemoveTopFloor();
              }}
              className="min-h-[44px] rounded-xl px-2 text-xs font-bold transition active:scale-95"
              style={{
                backgroundColor: 'var(--terracota)',
                color: '#FFFFFF',
              }}
            >
              Apagar
            </button>
          </div>
        </div>
      )}

      {menuOpen && canAdd && (
        <div
          className="card-papel flex w-64 flex-col gap-1.5 rounded-2xl p-2 shadow-lg"
          role="menu"
          aria-label="Opções para novo andar"
        >
          <p className="px-1.5 text-[11px] font-bold" style={{ color: 'var(--texto-suave)' }}>
            Criar {topLevel + 1}º andar:
          </p>
          <button
            id="botao-copiar-andar-baixo"
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onAddFloor(true);
            }}
            className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--primaria-suave)',
              color: 'var(--primaria)',
            }}
          >
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Copiar paredes do andar de baixo</span>
          </button>
          <button
            id="botao-andar-vazio"
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onAddFloor(false);
            }}
            className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--borda)',
              color: 'var(--texto)',
            }}
          >
            <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Começar andar vazio</span>
          </button>
        </div>
      )}
    </div>
  );
}
