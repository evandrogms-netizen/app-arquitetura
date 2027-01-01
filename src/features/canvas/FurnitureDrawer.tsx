import { useMemo, useState } from 'react';
import { Drawer } from 'vaul';
import { Search, X } from 'lucide-react';
import {
  FURNITURE_CATALOG,
  FURNITURE_CATEGORIES,
  FURNITURE_CATEGORY_LABELS,
  type FurnitureCatalogItem,
  type FurnitureCategory,
} from '../../data/furnitureCatalog';
import { formatMeters } from './geometry';
import { FurniturePreviewSvg } from './FurniturePreviewSvg';

interface FurnitureDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPickItem: (item: FurnitureCatalogItem) => void;
}

export function FurnitureDrawer({
  open,
  onOpenChange,
  onPickItem,
}: FurnitureDrawerProps) {
  const [category, setCategory] = useState<FurnitureCategory>('quarto');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FURNITURE_CATALOG.filter((item) => {
      if (q) {
        return item.name.toLowerCase().includes(q);
      }
      return item.category === category;
    });
  }, [category, search]);

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay
          className="fixed inset-0 z-40"
          style={{ backgroundColor: 'rgba(19, 41, 61, 0.42)' }}
        />
        <Drawer.Content
          aria-describedby={undefined}
          className="card-papel fixed right-0 bottom-0 left-0 z-50 mx-auto flex max-h-[82dvh] w-full max-w-lg flex-col rounded-t-3xl outline-none"
          style={{
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
          }}
        >
          {/* Alça de arraste */}
          <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full" style={{ backgroundColor: 'var(--borda-forte)' }} />

          <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
            <div>
              <Drawer.Title className="text-base font-bold">
                Catálogo de móveis e área externa
              </Drawer.Title>
              <p className="text-xs" style={{ color: 'var(--texto-suave)' }}>
                Toque para colocar na prancheta em escala real.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Fechar gaveta de móveis"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{ color: 'var(--texto-suave)' }}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Busca simples */}
          <div className="px-4 pb-2.5">
            <div
              className="flex items-center gap-2 rounded-2xl border px-3"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--borda)',
              }}
            >
              <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--texto-suave)' }} aria-hidden="true" />
              <label htmlFor="busca-moveis" className="sr-only">
                Buscar móvel ou item externo
              </label>
              <input
                id="busca-moveis"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cama, sofá, piscina, árvore..."
                className="w-full bg-transparent py-2.5 text-sm outline-none"
                style={{ color: 'var(--texto)' }}
              />
            </div>
          </div>

          {/* 5 categorias */}
          {!search.trim() && (
            <div className="grid grid-cols-5 gap-1 px-4 pb-2.5">
              {FURNITURE_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className="flex min-h-[40px] items-center justify-center rounded-xl border px-1 py-1.5 text-[11px] font-bold transition active:scale-95"
                    style={{
                      backgroundColor: active ? 'var(--primaria)' : 'var(--bg-app)',
                      borderColor: active ? 'var(--primaria)' : 'var(--borda)',
                      color: active ? 'var(--primaria-texto)' : 'var(--texto)',
                      minBlockSize: '40px',
                    }}
                  >
                    {FURNITURE_CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>
          )}

          {/* Lista de móveis */}
          <div className="flex-1 overflow-y-auto px-4 pt-1 pb-2">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-sm" style={{ color: 'var(--texto-suave)' }}>
                Nenhum item encontrado para essa busca.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {filtered.map((item) => (
                  <button
                    key={item.id}
                    id={`movel-${item.id}`}
                    type="button"
                    onClick={() => {
                      onPickItem(item);
                      onOpenChange(false);
                    }}
                    className="flex min-h-[82px] flex-col items-start justify-between rounded-2xl border p-2.5 text-left transition active:scale-[0.97]"
                    style={{
                      backgroundColor: 'var(--bg-app)',
                      borderColor: 'var(--borda)',
                      color: 'var(--texto)',
                    }}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <FurniturePreviewSvg item={item} />
                    </div>
                    <div className="mt-1.5 w-full">
                      <p className="text-xs font-bold leading-snug">{item.name}</p>
                      <p
                        className="numero-medida mt-0.5 text-[10px] font-medium"
                        style={{ color: 'var(--texto-suave)' }}
                      >
                        {formatMeters(item.widthCm).replace(' m', '')} × {formatMeters(item.depthCm)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
