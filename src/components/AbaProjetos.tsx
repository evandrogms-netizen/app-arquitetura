import { useEffect } from 'react';
import { ArrowRight, FolderOpen, LayoutGrid, Plus, Trash2 } from 'lucide-react';
import { PLANTAS_MODELO } from '../data/conteudo';
import { useAppStore } from '../store/useAppStore';
import { useFloorplanStore } from '../store/useFloorplanStore';

function formatarMetros(valor: number): string {
  return valor.toFixed(1).replace('.', ',');
}

export function AbaProjetos() {
  const projetos = useAppStore((s) => s.projetos);
  const carregandoProjetos = useAppStore((s) => s.carregandoProjetos);
  const carregarProjetos = useAppStore((s) => s.carregarProjetos);
  const excluirProjeto = useAppStore((s) => s.excluirProjeto);
  const setAbaAtiva = useAppStore((s) => s.setAbaAtiva);

  const openProject = useFloorplanStore((s) => s.openProject);
  const createFromTemplate = useFloorplanStore((s) => s.createFromTemplate);
  const createNewProject = useFloorplanStore((s) => s.createNewProject);

  useEffect(() => {
    void carregarProjetos();
  }, [carregarProjetos]);

  const abrirNovo = () => {
    createNewProject('Nova prancheta');
    setAbaAtiva('criar');
  };

  return (
    <div className="flex flex-col gap-5 pb-4">
      <section aria-labelledby="titulo-salvos">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 id="titulo-salvos" className="text-base font-bold">
              Seus rascunhos
            </h2>
            <span
              className="numero-medida rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--bg-superficie-suave)', color: 'var(--texto-suave)' }}
            >
              {projetos.length}
            </span>
          </div>

          <button
            type="button"
            id="botao-novo-projeto-lista"
            onClick={abrirNovo}
            className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition active:scale-[0.97]"
            style={{
              backgroundColor: 'var(--primaria)',
              color: 'var(--primaria-texto)',
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Novo</span>
          </button>
        </div>

        {carregandoProjetos ? (
          <div className="card-papel rounded-2xl p-4 text-sm" style={{ color: 'var(--texto-suave)' }}>
            Carregando seus rascunhos...
          </div>
        ) : projetos.length === 0 ? (
          <div className="card-papel flex flex-col items-start gap-2 rounded-2xl p-4">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--primaria-suave)', color: 'var(--primaria)' }}
                aria-hidden="true"
              >
                <FolderOpen className="h-4 w-4" />
              </span>
              <p className="text-sm font-bold">Nenhum rascunho guardado ainda</p>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
              Tudo o que você desenhar na aba Criar é salvo automaticamente aqui neste celular.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {projetos.map((proj) => {
              const area = proj.areaTotalM2 > 0 ? proj.areaTotalM2 : proj.larguraM * proj.comprimentoM;
              const detalhe =
                proj.walls.length > 0
                  ? `${proj.walls.length} paredes · ${proj.rooms.length} ${proj.rooms.length === 1 ? 'cômodo' : 'cômodos'} · ${formatarMetros(area)} m²`
                  : `${formatarMetros(proj.larguraM)} × ${formatarMetros(proj.comprimentoM)} m · ${formatarMetros(area)} m²`;

              return (
                <li
                  key={proj.id}
                  className="card-papel flex items-center justify-between gap-2 rounded-2xl p-3.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      openProject(proj);
                      setAbaAtiva('criar');
                    }}
                    aria-label={`Abrir ${proj.nome}`}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-bold">{proj.nome}</p>
                    <p className="numero-medida mt-0.5 text-xs" style={{ color: 'var(--texto-suave)' }}>
                      {detalhe}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => void excluirProjeto(proj.id)}
                    aria-label={`Apagar projeto ${proj.nome}`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition active:scale-95"
                    style={{ color: 'var(--terracota)' }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-modelos">
        <div className="mb-2.5 flex items-center gap-2">
          <LayoutGrid className="h-4 w-4" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
          <h2 id="titulo-modelos" className="text-base font-bold">
            4 plantas modelo
          </h2>
        </div>
        <p className="mb-3 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
          Escolha um ponto de partida para já abrir o contorno na prancheta.
        </p>

        <div className="flex flex-col gap-3">
          {PLANTAS_MODELO.map((modelo) => {
            const area = modelo.larguraM * modelo.comprimentoM;
            return (
              <article key={modelo.id} className="card-papel rounded-2xl p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold">{modelo.nome}</h3>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
                      {modelo.resumo}
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor:
                        modelo.dificuldade === 'Fácil'
                          ? 'var(--musgo-suave)'
                          : 'var(--terracota-suave)',
                      color:
                        modelo.dificuldade === 'Fácil'
                          ? 'var(--musgo)'
                          : 'var(--terracota)',
                    }}
                  >
                    {modelo.dificuldade}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {modelo.comodos.map((comodo) => (
                    <span
                      key={comodo}
                      className="rounded-lg px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--bg-app)',
                        color: 'var(--texto-suave)',
                        border: '1px solid var(--borda)',
                      }}
                    >
                      {comodo}
                    </span>
                  ))}
                </div>

                <div
                  className="mt-3.5 flex items-center justify-between gap-2 border-t pt-3"
                  style={{ borderColor: 'var(--borda)' }}
                >
                  <p className="numero-medida text-xs font-semibold" style={{ color: 'var(--primaria)' }}>
                    {formatarMetros(modelo.larguraM)} × {formatarMetros(modelo.comprimentoM)} m · {formatarMetros(area)} m²
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      createFromTemplate(modelo.nome, modelo.larguraM, modelo.comprimentoM, 'modelo');
                      setAbaAtiva('criar');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition active:scale-[0.97]"
                    style={{
                      backgroundColor: 'var(--primaria-suave)',
                      color: 'var(--primaria)',
                    }}
                  >
                    <span>Abrir</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
