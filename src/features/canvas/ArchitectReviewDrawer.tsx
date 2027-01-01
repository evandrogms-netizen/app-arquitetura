import { Drawer } from 'vaul';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Sparkles,
  X,
} from 'lucide-react';
import type { ArchitectReviewResult } from '../../services/architectRules';
import { formatAreaM2 } from './geometry';

interface ArchitectReviewDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  result: ArchitectReviewResult | null;
}

export function ArchitectReviewDrawer({
  open,
  onOpenChange,
  result,
}: ArchitectReviewDrawerProps) {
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
          <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full" style={{ backgroundColor: 'var(--borda-forte)' }} />

          <div className="flex items-start justify-between gap-2 px-4 pt-3 pb-2">
            <div>
              <Drawer.Title className="text-base font-bold">
                Arquiteto revisor
              </Drawer.Title>
              <p className="text-xs" style={{ color: 'var(--texto-suave)' }}>
                Análise feita na hora, sem precisar de internet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Fechar análise"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{ color: 'var(--texto-suave)' }}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {result && (
            <div className="flex-1 overflow-y-auto px-4 pb-2">
              {/* Selo motivador + resumo de áreas */}
              <div
                className="mb-3 rounded-2xl border p-3.5"
                style={{
                  backgroundColor:
                    result.alertsCount === 0
                      ? 'var(--musgo-suave)'
                      : 'var(--primaria-suave)',
                  borderColor: 'var(--borda)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: 'var(--bg-superficie)',
                      color:
                        result.alertsCount === 0
                          ? 'var(--musgo)'
                          : 'var(--primaria)',
                    }}
                    aria-hidden="true"
                  >
                    <Award className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-tight">{result.badge}</p>
                    <p className="mt-0.5 text-xs leading-snug" style={{ color: 'var(--texto-suave)' }}>
                      {result.summary}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{
                      backgroundColor: 'var(--bg-superficie)',
                      borderColor: 'var(--borda)',
                    }}
                  >
                    <p className="text-[10px] font-semibold uppercase" style={{ color: 'var(--texto-suave)' }}>
                      Área interna
                    </p>
                    <p className="numero-medida text-sm font-bold" style={{ color: 'var(--primaria)' }}>
                      {formatAreaM2(result.builtAreaM2)}
                    </p>
                  </div>
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{
                      backgroundColor: 'var(--bg-superficie)',
                      borderColor: 'var(--borda)',
                    }}
                  >
                    <p className="text-[10px] font-semibold uppercase" style={{ color: 'var(--texto-suave)' }}>
                      Área externa
                    </p>
                    <p className="numero-medida text-sm font-bold" style={{ color: 'var(--musgo)' }}>
                      {formatAreaM2(result.outdoorAreaM2)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Lista de avisos e elogios */}
              <ul className="flex flex-col gap-2">
                {result.items.map((item) => {
                  const isWarn = item.level === 'aviso';
                  return (
                    <li
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-2xl border p-3"
                      style={{
                        backgroundColor: 'var(--bg-app)',
                        borderColor: isWarn
                          ? 'color-mix(in srgb, var(--terracota) 35%, transparent)'
                          : 'var(--borda)',
                      }}
                    >
                      {isWarn ? (
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          style={{ color: 'var(--terracota)' }}
                          aria-hidden="true"
                        />
                      ) : (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0"
                          style={{ color: 'var(--musgo)' }}
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
                          {item.message}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Cartão discreto para futuro recurso opcional */}
              <div
                className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed px-3.5 py-2.5"
                style={{
                  borderColor: 'var(--borda-forte)',
                  color: 'var(--texto-suave)',
                }}
              >
                <Sparkles className="h-4 w-4 shrink-0" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
                <p className="text-[11px] font-medium">
                  Em breve: dicas extras inteligentes (opcional).
                </p>
              </div>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
