import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Lightbulb, Sparkles } from 'lucide-react';
import { MISSOES_CRIATIVAS } from '../data/conteudo';
import { useAppStore } from '../store/useAppStore';
import { useFloorplanStore } from '../store/useFloorplanStore';

export function AbaMissoes() {
  const setAbaAtiva = useAppStore((s) => s.setAbaAtiva);
  const createFromTemplate = useFloorplanStore((s) => s.createFromTemplate);
  const [abertaId, setAbertaId] = useState<string | null>(MISSOES_CRIATIVAS[0].id);

  return (
    <div className="flex flex-col gap-3.5 pb-4">
      <div
        className="rounded-2xl border p-3.5"
        style={{
          backgroundColor: 'var(--terracota-suave)',
          borderColor: 'color-mix(in srgb, var(--terracota) 28%, transparent)',
        }}
      >
        <div className="flex items-start gap-2.5">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
          <p className="text-xs leading-relaxed">
            <strong>Missões são 100% opcionais.</strong> Se bater dúvida do que desenhar, escolha um pedido abaixo para se divertir.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {MISSOES_CRIATIVAS.map((missao) => {
          const aberta = abertaId === missao.id;
          return (
            <article key={missao.id} className="card-papel overflow-hidden rounded-2xl">
              <button
                type="button"
                onClick={() => setAbertaId(aberta ? null : missao.id)}
                aria-expanded={aberta}
                aria-label={`${missao.titulo}, pedido de ${missao.cliente}`}
                className="flex w-full items-start justify-between gap-3 p-4 text-left"
              >
                <div className="min-w-0">
                  <p
                    className="text-[11px] font-semibold"
                    style={{ color: 'var(--terracota)' }}
                  >
                    {missao.cliente}
                  </p>
                  <h2 className="mt-0.5 text-sm font-bold">{missao.titulo}</h2>
                  <p
                    className="numero-medida mt-1 text-[11px] font-medium"
                    style={{ color: 'var(--texto-suave)' }}
                  >
                    Sugestão: {missao.areaSugerida}
                  </p>
                </div>

                <span
                  className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--bg-app)', color: 'var(--texto-suave)' }}
                  aria-hidden="true"
                >
                  {aberta ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </span>
              </button>

              {aberta && (
                <div
                  className="border-t px-4 pt-3 pb-4"
                  style={{ borderColor: 'var(--borda)' }}
                >
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--texto)' }}>
                    “{missao.pedido}”
                  </p>

                  <p className="mt-3 text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--texto-suave)' }}>
                    O que seria legal incluir
                  </p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {missao.itensDesejados.map((item) => (
                      <li
                        key={item}
                        className="rounded-lg px-2.5 py-1 text-[11px] font-medium"
                        style={{
                          backgroundColor: 'var(--bg-app)',
                          border: '1px solid var(--borda)',
                          color: 'var(--texto)',
                        }}
                      >
                        {item}
                      </li>
                    ))}
                  </ul>

                  <div
                    className="mt-3 flex items-start gap-2 rounded-xl p-2.5 text-xs leading-relaxed"
                    style={{
                      backgroundColor: 'var(--musgo-suave)',
                      color: 'var(--texto)',
                    }}
                  >
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--musgo)' }} aria-hidden="true" />
                    <span>{missao.dicaOpcional}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      createFromTemplate(
                        missao.titulo,
                        missao.larguraM,
                        missao.comprimentoM,
                        'missao',
                      );
                      setAbaAtiva('criar');
                    }}
                    className="mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                    style={{
                      backgroundColor: 'var(--primaria)',
                      color: 'var(--primaria-texto)',
                    }}
                  >
                    <span>Testar na prancheta</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
