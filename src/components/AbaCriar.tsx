import { useState } from 'react';
import { Check, FolderOpen, Minus, Plus, Ruler, Save, Sparkles } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

function formatarMetros(valor: number): string {
  return valor.toFixed(1).replace('.', ',');
}

export function AbaCriar() {
  const apelido = useAppStore((s) => s.apelido);
  const rascunhoNome = useAppStore((s) => s.rascunhoNome);
  const larguraM = useAppStore((s) => s.rascunhoLarguraM);
  const comprimentoM = useAppStore((s) => s.rascunhoComprimentoM);
  const definirRascunho = useAppStore((s) => s.definirRascunho);
  const salvarRascunhoAtual = useAppStore((s) => s.salvarRascunhoAtual);
  const setAbaAtiva = useAppStore((s) => s.setAbaAtiva);

  const [salvoAgora, setSalvoAgora] = useState(false);

  const areaM2 = larguraM * comprimentoM;
  const hoje = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const ajustarLargura = (delta: number) => {
    const novo = Math.min(20, Math.max(2, Number((larguraM + delta).toFixed(1))));
    definirRascunho(rascunhoNome, novo, comprimentoM);
  };

  const ajustarComprimento = (delta: number) => {
    const novo = Math.min(20, Math.max(2, Number((comprimentoM + delta).toFixed(1))));
    definirRascunho(rascunhoNome, larguraM, novo);
  };

  const handleSalvar = async () => {
    const salvo = await salvarRascunhoAtual('livre');
    if (salvo) {
      setSalvoAgora(true);
      window.setTimeout(() => setSalvoAgora(false), 2000);
    }
  };

  const proporcao = larguraM / Math.max(larguraM, comprimentoM);
  const proporcaoAltura = comprimentoM / Math.max(larguraM, comprimentoM);

  return (
    <div className="flex flex-col gap-3.5 pb-4">
      {/* Cabeçalho compacto do rascunho atual */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <label htmlFor="nome-rascunho" className="sr-only">
            Nome do projeto atual
          </label>
          <input
            id="nome-rascunho"
            type="text"
            value={rascunhoNome}
            onChange={(e) => definirRascunho(e.target.value, larguraM, comprimentoM)}
            maxLength={36}
            className="w-full rounded-xl bg-transparent px-1 py-1 text-lg font-bold outline-none focus:ring-2"
            style={{
              color: 'var(--texto)',
            }}
          />
        </div>

        <button
          id="botao-salvar-rascunho"
          type="button"
          onClick={handleSalvar}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition active:scale-[0.97]"
          style={{
            backgroundColor: salvoAgora ? 'var(--musgo)' : 'var(--primaria)',
            color: 'var(--primaria-texto)',
          }}
        >
          {salvoAgora ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Guardado</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Guardar</span>
            </>
          )}
        </button>
      </div>

      {/* Área principal da Prancheta Viva */}
      <section
        aria-label="Área da prancheta de desenho"
        className="superficie-prancheta relative flex min-h-[370px] flex-col justify-between rounded-3xl border p-4"
        style={{
          borderColor: 'var(--borda-forte)',
          boxShadow: 'var(--sombra-card)',
        }}
      >
        {/* Linha superior com escala e área total */}
        <div className="flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--bg-superficie)',
              borderColor: 'var(--borda)',
              color: 'var(--texto-suave)',
            }}
          >
            <Ruler className="h-3.5 w-3.5" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
            Escala <span className="numero-medida font-semibold" style={{ color: 'var(--texto)' }}>1:50</span>
          </span>

          <span
            className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--bg-superficie)',
              borderColor: 'var(--borda)',
              color: 'var(--texto-suave)',
            }}
          >
            Área:{' '}
            <span className="numero-medida font-semibold" style={{ color: 'var(--musgo)' }}>
              {formatarMetros(areaM2)} m²
            </span>
          </span>
        </div>

        {/* Retângulo proporcional representando o terreno/espaço */}
        <div className="my-6 flex flex-1 flex-col items-center justify-center px-3">
          <div className="mb-1.5 flex items-center gap-1.5">
            <span
              className="numero-medida rounded-md px-2 py-0.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-superficie)',
                color: 'var(--primaria)',
                border: '1px solid var(--borda)',
              }}
            >
              {formatarMetros(larguraM)} m
            </span>
          </div>

          <div className="relative flex w-full items-center justify-center">
            <div
              className="relative flex items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200"
              style={{
                width: `${Math.round(Math.max(46, proporcao * 70))}%`,
                height: `${Math.round(Math.max(108, proporcaoAltura * 168))}px`,
                borderColor: 'var(--primaria)',
                backgroundColor: 'var(--primaria-suave)',
              }}
            >
              <div className="px-3 text-center">
                <p
                  className="text-xs font-bold"
                  style={{ color: 'var(--primaria)' }}
                >
                  Espaço livre
                </p>
                <p
                  className="mt-0.5 text-[11px]"
                  style={{ color: 'var(--texto-suave)' }}
                >
                  Pronto para paredes e portas
                </p>
              </div>

              <span
                className="numero-medida absolute top-1/2 -right-2 translate-x-full -translate-y-1/2 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--bg-superficie)',
                  color: 'var(--primaria)',
                  border: '1px solid var(--borda)',
                }}
              >
                {formatarMetros(comprimentoM)} m
              </span>
            </div>
          </div>
        </div>

        {/* Rodapé da prancheta: nota honesta + carimbo do autor */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <p
            className="max-w-[56%] text-[11px] leading-snug"
            style={{ color: 'var(--texto-suave)' }}
          >
            As ferramentas de desenhar paredes, portas e móveis entram na próxima etapa.
          </p>

          {/* Carimbo arquitetônico */}
          <div
            className="rounded-xl border px-3 py-2 text-right"
            style={{
              backgroundColor: 'var(--bg-superficie)',
              borderColor: 'var(--borda-forte)',
            }}
          >
            <p
              className="text-[10px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--terracota)' }}
            >
              TraçoLab
            </p>
            <p className="text-xs font-bold leading-tight">
              {apelido || 'Autor livre'}
            </p>
            <p
              className="numero-medida mt-0.5 text-[10px]"
              style={{ color: 'var(--texto-suave)' }}
            >
              {hoje}
            </p>
          </div>
        </div>
      </section>

      {/* Controles simples de tamanho da folha/espaço */}
      <section className="card-papel rounded-2xl p-3.5" aria-label="Ajuste rápido de medidas">
        <p className="mb-2.5 text-xs font-bold" style={{ color: 'var(--texto-suave)' }}>
          Tamanho do espaço inicial
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="flex items-center justify-between rounded-xl border p-1"
            style={{ borderColor: 'var(--borda)', backgroundColor: 'var(--bg-app)' }}
          >
            <button
              type="button"
              onClick={() => ajustarLargura(-0.5)}
              aria-label="Diminuir largura"
              className="flex h-11 w-11 items-center justify-center rounded-lg transition active:scale-95"
              style={{ color: 'var(--texto)' }}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="text-center">
              <p className="text-[10px] font-semibold" style={{ color: 'var(--texto-suave)' }}>
                Largura
              </p>
              <p className="numero-medida text-sm font-bold">{formatarMetros(larguraM)} m</p>
            </div>
            <button
              type="button"
              onClick={() => ajustarLargura(0.5)}
              aria-label="Aumentar largura"
              className="flex h-11 w-11 items-center justify-center rounded-lg transition active:scale-95"
              style={{ color: 'var(--texto)' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            className="flex items-center justify-between rounded-xl border p-1"
            style={{ borderColor: 'var(--borda)', backgroundColor: 'var(--bg-app)' }}
          >
            <button
              type="button"
              onClick={() => ajustarComprimento(-0.5)}
              aria-label="Diminuir comprimento"
              className="flex h-11 w-11 items-center justify-center rounded-lg transition active:scale-95"
              style={{ color: 'var(--texto)' }}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="text-center">
              <p className="text-[10px] font-semibold" style={{ color: 'var(--texto-suave)' }}>
                Comprimento
              </p>
              <p className="numero-medida text-sm font-bold">{formatarMetros(comprimentoM)} m</p>
            </div>
            <button
              type="button"
              onClick={() => ajustarComprimento(0.5)}
              aria-label="Aumentar comprimento"
              className="flex h-11 w-11 items-center justify-center rounded-lg transition active:scale-95"
              style={{ color: 'var(--texto)' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Atalhos opcionais — nunca travam a criação */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setAbaAtiva('projetos')}
          className="card-papel flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-left transition active:scale-[0.98]"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--primaria-suave)', color: 'var(--primaria)' }}
            aria-hidden="true"
          >
            <FolderOpen className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold">Plantas modelo</span>
            <span className="block text-[11px]" style={{ color: 'var(--texto-suave)' }}>
              4 pontos de partida
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setAbaAtiva('missoes')}
          className="card-papel flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-left transition active:scale-[0.98]"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--terracota-suave)', color: 'var(--terracota)' }}
            aria-hidden="true"
          >
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold">Ideias opcionais</span>
            <span className="block text-[11px]" style={{ color: 'var(--texto-suave)' }}>
              Pedidos divertidos
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
