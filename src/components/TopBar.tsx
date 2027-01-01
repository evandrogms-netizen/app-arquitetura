import { Compass, Moon, Sun, Stamp } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

const TITULOS_ABA = {
  criar: 'Prancheta livre',
  projetos: 'Projetos',
  missoes: 'Missões',
  guia: 'Guia rápido',
} as const;

export function TopBar() {
  const abaAtiva = useAppStore((s) => s.abaAtiva);
  const tema = useAppStore((s) => s.tema);
  const apelido = useAppStore((s) => s.apelido);
  const alternarTema = useAppStore((s) => s.alternarTema);
  const abrirEdicaoApelido = useAppStore((s) => s.abrirEdicaoApelido);

  const estaEscuro = tema === 'escuro';

  return (
    <header
      className="topo-fixo sticky top-0 z-20 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-app) 90%, transparent)',
        borderColor: 'var(--borda)',
      }}
    >
      <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 pb-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-superficie)',
              borderColor: 'var(--borda)',
              color: 'var(--primaria)',
            }}
            aria-hidden="true"
          >
            <Compass className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <p
              className="text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--terracota)' }}
            >
              TraçoLab
            </p>
            <h1 className="text-[15px] leading-tight font-bold">
              {TITULOS_ABA[abaAtiva]}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            id="botao-editar-carimbo"
            onClick={abrirEdicaoApelido}
            aria-label={apelido ? `Editar nome no carimbo: ${apelido}` : 'Colocar nome no carimbo'}
            className="inline-flex h-11 max-w-[116px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--bg-superficie)',
              borderColor: 'var(--borda)',
              color: 'var(--texto)',
            }}
          >
            <Stamp className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
            <span className="truncate">{apelido || 'Carimbo'}</span>
          </button>

          <button
            type="button"
            id="botao-alternar-tema"
            onClick={alternarTema}
            aria-label={estaEscuro ? 'Mudar para modo papel claro' : 'Mudar para modo planta azul escuro'}
            title={estaEscuro ? 'Modo papel claro' : 'Modo planta azul escuro'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border transition active:scale-[0.96]"
            style={{
              backgroundColor: 'var(--bg-superficie)',
              borderColor: 'var(--borda)',
              color: estaEscuro ? 'var(--terracota)' : 'var(--primaria)',
            }}
          >
            {estaEscuro ? (
              <Sun className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
