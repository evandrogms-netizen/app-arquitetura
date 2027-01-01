import { useMemo, useState } from 'react';
import { BookOpen, Lightbulb, Ruler, Search } from 'lucide-react';
import {
  GLOSSARY_ENTRIES,
  GOLDEN_MEASURES,
  MICRO_TIPS,
  normalizeSearchText,
  type GlossaryGlyph,
} from '../data/glossary';

type SecaoGuia = 'glossario' | 'medidas' | 'dicas';

const SECOES = [
  { id: 'glossario' as const, rotulo: 'Glossário', icone: BookOpen },
  { id: 'medidas' as const, rotulo: 'Medidas', icone: Ruler },
  { id: 'dicas' as const, rotulo: 'Dicas', icone: Lightbulb },
];

function GlyphSvg({ glyph }: { glyph: GlossaryGlyph }) {
  const stroke = 'var(--primaria)';
  const accent = 'var(--terracota)';
  const green = 'var(--musgo)';

  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="9" fill="var(--bg-app)" stroke="var(--borda)" strokeWidth="1.5" />
      {glyph === 'plan' && (
        <>
          <rect x="9" y="9" width="22" height="22" fill="none" stroke={stroke} strokeWidth="2.2" />
          <line x1="20" y1="9" x2="20" y2="23" stroke={stroke} strokeWidth="2" />
          <line x1="9" y1="23" x2="20" y2="23" stroke={stroke} strokeWidth="2" />
        </>
      )}
      {glyph === 'dimension' && (
        <>
          <line x1="8" y1="20" x2="32" y2="20" stroke={accent} strokeWidth="2.2" />
          <line x1="8" y1="14" x2="8" y2="26" stroke={stroke} strokeWidth="2" />
          <line x1="32" y1="14" x2="32" y2="26" stroke={stroke} strokeWidth="2" />
        </>
      )}
      {glyph === 'scale' && (
        <>
          <rect x="8" y="16" width="24" height="8" fill="none" stroke={stroke} strokeWidth="2" />
          <rect x="8" y="16" width="8" height="8" fill={stroke} />
          <rect x="24" y="16" width="8" height="8" fill={stroke} />
        </>
      )}
      {glyph === 'height' && (
        <>
          <line x1="10" y1="9" x2="30" y2="9" stroke={stroke} strokeWidth="2.4" />
          <line x1="10" y1="31" x2="30" y2="31" stroke={stroke} strokeWidth="2.4" />
          <line x1="20" y1="12" x2="20" y2="28" stroke={accent} strokeWidth="2" />
        </>
      )}
      {glyph === 'cobogo' && (
        <>
          <rect x="9" y="9" width="10" height="10" rx="2" fill="none" stroke={accent} strokeWidth="2" />
          <rect x="21" y="9" width="10" height="10" rx="2" fill="none" stroke={accent} strokeWidth="2" />
          <rect x="9" y="21" width="10" height="10" rx="2" fill="none" stroke={accent} strokeWidth="2" />
          <rect x="21" y="21" width="10" height="10" rx="2" fill="none" stroke={accent} strokeWidth="2" />
        </>
      )}
      {glyph === 'wind' && (
        <>
          <path d="M9 16 C15 11, 23 21, 31 14" fill="none" stroke={green} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M9 24 C15 19, 23 29, 31 22" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {glyph === 'sun' && (
        <>
          <circle cx="20" cy="20" r="6" fill={accent} />
          <line x1="20" y1="8" x2="20" y2="11" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <line x1="20" y1="29" x2="20" y2="32" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <line x1="8" y1="20" x2="11" y2="20" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <line x1="29" y1="20" x2="32" y2="20" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {!['plan', 'dimension', 'scale', 'height', 'cobogo', 'wind', 'sun'].includes(glyph) && (
        <>
          <path d="M10 29V18L20 10L30 18V29H10Z" fill="none" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
          <rect x="17" y="22" width="6" height="7" fill={green} opacity="0.7" />
        </>
      )}
    </svg>
  );
}

export function AbaGuia() {
  const [secao, setSecao] = useState<SecaoGuia>('glossario');
  const [busca, setBusca] = useState('');

  const termosFiltrados = useMemo(() => {
    const q = normalizeSearchText(busca.trim());
    if (!q) return GLOSSARY_ENTRIES;
    return GLOSSARY_ENTRIES.filter(
      (item) =>
        normalizeSearchText(item.termo).includes(q) ||
        normalizeSearchText(item.explicacao).includes(q),
    );
  }, [busca]);

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div
        role="tablist"
        aria-label="Partes do guia"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border p-1"
        style={{
          backgroundColor: 'var(--bg-superficie)',
          borderColor: 'var(--borda)',
        }}
      >
        {SECOES.map(({ id, rotulo, icone: Icone }) => {
          const ativa = secao === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => setSecao(id)}
              className="flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition active:scale-[0.97]"
              style={{
                backgroundColor: ativa ? 'var(--primaria)' : 'transparent',
                color: ativa ? 'var(--primaria-texto)' : 'var(--texto-suave)',
              }}
            >
              <Icone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{rotulo}</span>
            </button>
          );
        })}
      </div>

      {secao === 'glossario' && (
        <div className="flex flex-col gap-3">
          {/* Busca rápida sem acento chato */}
          <div
            className="flex items-center gap-2 rounded-2xl border px-3"
            style={{
              backgroundColor: 'var(--bg-superficie)',
              borderColor: 'var(--borda-forte)',
            }}
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--texto-suave)' }} aria-hidden="true" />
            <label htmlFor="busca-glossario" className="sr-only">
              Pesquisar palavra no glossário
            </label>
            <input
              id="busca-glossario"
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar termo (ex.: cobogó, pé-direito)..."
              className="w-full bg-transparent py-2.5 text-sm outline-none"
              style={{ color: 'var(--texto)' }}
            />
          </div>

          <p className="text-[11px] font-semibold" style={{ color: 'var(--texto-suave)' }}>
            Mostrando <span className="numero-medida">{termosFiltrados.length}</span> de{' '}
            <span className="numero-medida">{GLOSSARY_ENTRIES.length}</span> termos explicados de um jeito simples.
          </p>

          {termosFiltrados.length === 0 ? (
            <div className="card-papel rounded-2xl p-5 text-center text-xs" style={{ color: 'var(--texto-suave)' }}>
              Nenhum termo encontrado para essa busca.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {termosFiltrados.map((item) => (
                <article key={item.id} className="card-papel flex items-start gap-3 rounded-2xl p-3.5">
                  <GlyphSvg glyph={item.glyph} />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-bold" style={{ color: 'var(--primaria)' }}>
                      {item.termo}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed">{item.explicacao}</p>
                    <p
                      className="mt-2 rounded-xl px-2.5 py-1.5 text-[11px] leading-relaxed"
                      style={{
                        backgroundColor: 'var(--bg-app)',
                        color: 'var(--texto-suave)',
                      }}
                    >
                      {item.exemplo}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {secao === 'medidas' && (
        <div className="flex flex-col gap-2.5">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
            Cola rápida com medidas reais usadas no dia a dia. Dica: toque no botão <strong>?</strong> lá na prancheta para abrir isso sem sair do desenho!
          </p>
          <div className="card-papel divide-y overflow-hidden rounded-2xl" style={{ borderColor: 'var(--borda)' }}>
            {GOLDEN_MEASURES.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3.5"
                style={{ borderColor: 'var(--borda)' }}
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--terracota)' }}>
                    {item.categoria}
                  </p>
                  <p className="text-xs font-bold">{item.nome}</p>
                  <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--texto-suave)' }}>
                    {item.detalhe}
                  </p>
                </div>
                <span
                  className="numero-medida shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--primaria-suave)',
                    color: 'var(--primaria)',
                  }}
                >
                  {item.valor}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {secao === 'dicas' && (
        <div className="flex flex-col gap-3.5">
          {MICRO_TIPS.map((grupo) => {
            const accent =
              grupo.cor === 'musgo'
                ? 'var(--musgo)'
                : grupo.cor === 'terracota'
                  ? 'var(--terracota)'
                  : 'var(--primaria)';
            const bgSoft =
              grupo.cor === 'musgo'
                ? 'var(--musgo-suave)'
                : grupo.cor === 'terracota'
                  ? 'var(--terracota-suave)'
                  : 'var(--primaria-suave)';

            return (
              <section key={grupo.id} className="card-papel rounded-2xl p-4">
                <h2 className="mb-2.5 text-sm font-bold" style={{ color: accent }}>
                  {grupo.titulo}
                </h2>
                <div className="grid grid-cols-1 gap-2">
                  {grupo.cards.map((card) => (
                    <div
                      key={card.titulo}
                      className="rounded-xl p-3"
                      style={{ backgroundColor: bgSoft }}
                    >
                      <p className="text-xs font-bold">{card.titulo}</p>
                      <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--texto)' }}>
                        {card.texto}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
