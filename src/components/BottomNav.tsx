import { m } from 'motion/react';
import { BookOpen, Compass, FolderOpen, PenTool } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { AbaId } from '../types/app';

interface ItemNavegacao {
  id: AbaId;
  rotulo: string;
  icone: typeof PenTool;
}

const ITENS: ItemNavegacao[] = [
  { id: 'criar', rotulo: 'Criar', icone: PenTool },
  { id: 'projetos', rotulo: 'Projetos', icone: FolderOpen },
  { id: 'missoes', rotulo: 'Missões', icone: Compass },
  { id: 'guia', rotulo: 'Guia', icone: BookOpen },
];

export function BottomNav() {
  const abaAtiva = useAppStore((s) => s.abaAtiva);
  const setAbaAtiva = useAppStore((s) => s.setAbaAtiva);

  return (
    <nav
      aria-label="Navegação principal"
      className="barra-inferior fixed right-0 bottom-0 left-0 z-30"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 gap-1 pt-1.5">
        {ITENS.map(({ id, rotulo, icone: Icone }) => {
          const ativa = abaAtiva === id;
          return (
            <button
              key={id}
              id={`aba-${id}`}
              type="button"
              onClick={() => setAbaAtiva(id)}
              aria-current={ativa ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[11px] font-semibold transition active:scale-[0.96]"
              style={{
                color: ativa ? 'var(--primaria)' : 'var(--texto-suave)',
              }}
            >
              {ativa && (
                <m.span
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-2xl"
                  style={{ backgroundColor: 'var(--primaria-suave)' }}
                  aria-hidden="true"
                />
              )}
              <Icone
                className="relative z-10 h-5 w-5"
                strokeWidth={ativa ? 2.4 : 1.9}
                aria-hidden="true"
              />
              <span className="relative z-10 leading-none">{rotulo}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
