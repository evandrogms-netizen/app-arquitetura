import { useMemo, useState } from 'react';
import { Drawer } from 'vaul';
import { ArrowLeft, ChevronRight, Search, X } from 'lucide-react';
import {
  FURNITURE_CATALOG,
  FURNITURE_CATEGORIES,
  FURNITURE_CATEGORY_FULL_LABELS,
  FURNITURE_CATEGORY_LABELS,
  getItemsBySubgroup,
  getSubgroupsByCategory,
  searchCatalogItems,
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
  const [subgroupId, setSubgroupId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const trimmedSearch = search.trim();

  const subgroups = useMemo(() => getSubgroupsByCategory(category), [category]);
  const activeSubgroup = useMemo(
    () => subgroups.find((sg) => sg.id === subgroupId) ?? null,
    [subgroups, subgroupId],
  );

  const itemsToShow = useMemo(() => {
    if (trimmedSearch) {
      return searchCatalogItems(trimmedSearch);
    }
    if (activeSubgroup) {
      return getItemsBySubgroup(activeSubgroup.id);
    }
    return [];
  }, [activeSubgroup, trimmedSearch]);

  const handleSelectCategory = (cat: FurnitureCategory) => {
    setCategory(cat);
    setSubgroupId(null);
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay
          className="fixed inset-0 z-40"
          style={{ backgroundColor: 'rgba(19, 41, 61, 0.42)' }}
        />
        <Drawer.Content
          aria-describedby={undefined}
          className="card-papel fixed right-0 bottom-0 left-0 z-50 mx-auto flex max-h-[84dvh] w-full max-w-lg flex-col rounded-t-3xl outline-none"
          style={{
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
          }}
        >
          {/* Alça de arraste */}
          <div
            className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full"
            style={{ backgroundColor: 'var(--borda-forte)' }}
          />

          <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
            <div className="min-w-0">
              <Drawer.Title className="text-base font-bold">
                Catálogo completo
              </Drawer.Title>
              <p className="text-xs" style={{ color: 'var(--texto-suave)' }}>
                {FURNITURE_CATALOG.length} opções em escala real para criar livremente.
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

          {/* Busca rápida sem precisar de acento */}
          <div className="px-4 pb-2.5">
            <div
              className="flex items-center gap-2 rounded-2xl border px-3"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--borda)',
              }}
            >
              <Search
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--texto-suave)' }}
                aria-hidden="true"
              />
              <label htmlFor="busca-moveis" className="sr-only">
                Buscar item no catálogo
              </label>
              <input
                id="busca-moveis"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cama, carro, piscina, pessoa, telhado..."
                className="w-full bg-transparent py-2.5 text-sm outline-none"
                style={{ color: 'var(--texto)' }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpar busca"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{ color: 'var(--texto-suave)' }}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Nível 1: 9 categorias em grade compacta rolável horizontalmente */}
          {!trimmedSearch && (
            <div className="flex gap-1.5 overflow-x-auto px-4 pb-2.5">
              {FURNITURE_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    id={`cat-${cat}`}
                    type="button"
                    onClick={() => handleSelectCategory(cat)}
                    className="shrink-0 rounded-xl border px-3 py-2 text-xs font-bold whitespace-nowrap transition active:scale-95"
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

          {/* Barra de navegação do Nível 3 (Voltar para subgrupos) */}
          {!trimmedSearch && activeSubgroup && (
            <div className="flex items-center gap-2 px-4 pb-2">
              <button
                type="button"
                id="voltar-subgrupos"
                onClick={() => setSubgroupId(null)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-2.5 text-xs font-bold active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--borda)',
                  color: 'var(--primaria)',
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{FURNITURE_CATEGORY_LABELS[category]}</span>
              </button>
              <span className="truncate text-xs font-bold" style={{ color: 'var(--texto)' }}>
                {activeSubgroup.label}
              </span>
            </div>
          )}

          {/* Conteúdo principal: Busca | Pastinhas (Nível 2) | Itens (Nível 3) */}
          <div className="flex-1 overflow-y-auto px-4 pt-1 pb-2">
            {!trimmedSearch && !activeSubgroup ? (
              <div>
                <p
                  className="mb-2 text-[11px] font-bold uppercase tracking-wide"
                  style={{ color: 'var(--texto-suave)' }}
                >
                  {FURNITURE_CATEGORY_FULL_LABELS[category]} · Escolha uma pasta
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {subgroups.map((sg) => (
                    <button
                      key={sg.id}
                      id={`subgrupo-${sg.id}`}
                      type="button"
                      onClick={() => setSubgroupId(sg.id)}
                      className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition active:scale-[0.98]"
                      style={{
                        backgroundColor: 'var(--bg-app)',
                        borderColor: 'var(--borda)',
                        color: 'var(--texto)',
                      }}
                    >
                      <div
                        className="flex h-11 w-12 shrink-0 items-center justify-center rounded-xl border"
                        style={{
                          backgroundColor: 'var(--bg-superficie)',
                          borderColor: 'var(--borda)',
                        }}
                      >
                        <FurniturePreviewSvg item={sg.sampleItem} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{sg.label}</p>
                        <p
                          className="numero-medida text-[11px] font-medium"
                          style={{ color: 'var(--texto-suave)' }}
                        >
                          {sg.count} {sg.count === 1 ? 'opção' : 'opções'}
                        </p>
                      </div>
                      <ChevronRight
                        className="h-4 w-4 shrink-0"
                        style={{ color: 'var(--texto-suave)' }}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : itemsToShow.length === 0 ? (
              <p className="py-8 text-center text-sm" style={{ color: 'var(--texto-suave)' }}>
                Nenhum item encontrado para essa busca.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {itemsToShow.map((item) => (
                  <button
                    key={item.id}
                    id={`movel-${item.id}`}
                    type="button"
                    onClick={() => {
                      onPickItem(item);
                      onOpenChange(false);
                    }}
                    className="flex min-h-[84px] flex-col items-start justify-between rounded-2xl border p-2.5 text-left transition active:scale-[0.97]"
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
