import { Drawer } from 'vaul';
import { Ruler, X } from 'lucide-react';
import { GOLDEN_MEASURES } from '../../data/glossary';

interface QuickMeasuresDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QuickMeasuresDrawer({
  open,
  onOpenChange,
}: QuickMeasuresDrawerProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay
          className="fixed inset-0 z-40"
          style={{ backgroundColor: 'rgba(19, 41, 61, 0.42)' }}
        />
        <Drawer.Content
          aria-describedby={undefined}
          className="card-papel fixed right-0 bottom-0 left-0 z-50 mx-auto flex max-h-[80dvh] w-full max-w-lg flex-col rounded-t-3xl outline-none"
          style={{
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
          }}
        >
          <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full" style={{ backgroundColor: 'var(--borda-forte)' }} />

          <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--primaria-suave)', color: 'var(--primaria)' }}
                aria-hidden="true"
              >
                <Ruler className="h-4 w-4" />
              </span>
              <div>
                <Drawer.Title className="text-base font-bold">
                  Cola de medidas
                </Drawer.Title>
                <p className="text-xs" style={{ color: 'var(--texto-suave)' }}>
                  Tamanhos reais para consultar sem sair do desenho.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Fechar cola de medidas"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{ color: 'var(--texto-suave)' }}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-2">
            <div
              className="divide-y overflow-hidden rounded-2xl border"
              style={{ borderColor: 'var(--borda)', backgroundColor: 'var(--bg-app)' }}
            >
              {GOLDEN_MEASURES.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  style={{ borderColor: 'var(--borda)' }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold">{item.nome}</p>
                    <p className="text-[11px]" style={{ color: 'var(--texto-suave)' }}>
                      {item.detalhe}
                    </p>
                  </div>
                  <span
                    className="numero-medida shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--bg-superficie)',
                      color: 'var(--primaria)',
                      border: '1px solid var(--borda)',
                    }}
                  >
                    {item.valor}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
