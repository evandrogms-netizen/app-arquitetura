import { useState } from 'react';
import { BookOpen, Lightbulb, Ruler } from 'lucide-react';
import {
  DICAS_RAPIDAS,
  GLOSSARIO_ARQUITETURA,
  MEDIDAS_UTEIS,
} from '../data/conteudo';

type SecaoGuia = 'glossario' | 'medidas' | 'dicas';

const SECOES = [
  { id: 'glossario' as const, rotulo: 'Glossário', icone: BookOpen },
  { id: 'medidas' as const, rotulo: 'Medidas', icone: Ruler },
  { id: 'dicas' as const, rotulo: 'Dicas', icone: Lightbulb },
];

export function AbaGuia() {
  const [secao, setSecao] = useState<SecaoGuia>('glossario');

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
        <div className="flex flex-col gap-2.5">
          {GLOSSARIO_ARQUITETURA.map((item) => (
            <article key={item.id} className="card-papel rounded-2xl p-4">
              <h2 className="text-sm font-bold" style={{ color: 'var(--primaria)' }}>
                {item.termo}
              </h2>
              <p className="mt-1 text-xs leading-relaxed">{item.explicacao}</p>
              {item.exemplo && (
                <p
                  className="mt-2 rounded-xl px-3 py-2 text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    color: 'var(--texto-suave)',
                  }}
                >
                  {item.exemplo}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {secao === 'medidas' && (
        <div className="card-papel divide-y overflow-hidden rounded-2xl" style={{ borderColor: 'var(--borda)' }}>
          {MEDIDAS_UTEIS.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 p-3.5"
              style={{ borderColor: 'var(--borda)' }}
            >
              <div className="min-w-0">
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
      )}

      {secao === 'dicas' && (
        <div className="flex flex-col gap-2.5">
          {DICAS_RAPIDAS.map((dica, indice) => (
            <article key={dica.id} className="card-papel flex items-start gap-3 rounded-2xl p-4">
              <span
                className="numero-medida flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                style={{
                  backgroundColor: 'var(--musgo-suave)',
                  color: 'var(--musgo)',
                }}
                aria-hidden="true"
              >
                {indice + 1}
              </span>
              <div>
                <h2 className="text-sm font-bold">{dica.titulo}</h2>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
                  {dica.texto}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
