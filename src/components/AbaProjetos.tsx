import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ArrowRight, Award, Download, FolderOpen, LayoutGrid, Plus, Trash2, Upload } from 'lucide-react';
import { FLOORPLAN_TEMPLATES } from '../data/templates';
import { TemplatePreviewSvg } from './TemplatePreviewSvg';
import { DriveBackupCard } from './DriveBackupCard';
import { AppUpdateCard } from './AppUpdateCard';
import { formatAreaM2 } from '../features/canvas/geometry';
import { normalizeProject, salvarProjetoLocal } from '../db/localDb';
import { useAppStore } from '../store/useAppStore';
import { useFloorplanStore } from '../store/useFloorplanStore';
import { formatDecimalBr as formatarMetros, slugifyFileName } from '../utils/text';
import { saveOrShareBlob } from '../utils/shareFile';
import { getArchitectRank, useMissionStore } from '../store/useMissionStore';
import type { FloorplanProject } from '../types/floorplan';

export function AbaProjetos() {
  const tema = useAppStore((s) => s.tema);
  const projetos = useAppStore((s) => s.projetos);
  const carregandoProjetos = useAppStore((s) => s.carregandoProjetos);
  const carregarProjetos = useAppStore((s) => s.carregarProjetos);
  const excluirProjeto = useAppStore((s) => s.excluirProjeto);
  const setAbaAtiva = useAppStore((s) => s.setAbaAtiva);

  const openProject = useFloorplanStore((s) => s.openProject);
  const openTemplateCopy = useFloorplanStore((s) => s.openTemplateCopy);
  const createNewProject = useFloorplanStore((s) => s.createNewProject);
  const saveNow = useFloorplanStore((s) => s.saveNow);

  const completedMissionIds = useMissionStore((s) => s.completedMissionIds);
  const rank = getArchitectRank(completedMissionIds.length);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const transferTimerRef = useRef<number | null>(null);
  const [transferMsg, setTransferMsg] = useState('');

  const showTransferMsg = useCallback((msg: string) => {
    setTransferMsg(msg);
    if (transferTimerRef.current !== null) {
      window.clearTimeout(transferTimerRef.current);
    }
    transferTimerRef.current = window.setTimeout(() => {
      setTransferMsg('');
      transferTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    void carregarProjetos();
    return () => {
      if (transferTimerRef.current !== null) {
        window.clearTimeout(transferTimerRef.current);
      }
    };
  }, [carregarProjetos]);

  const abrirNovo = () => {
    createNewProject('Nova prancheta');
    setAbaAtiva('criar');
  };

  const handleExportActive = async () => {
    const saved = await saveNow();
    if (!saved) return;
    const slug = slugifyFileName(saved.nome);
    const fileName = `${slug}.tracolab.json`;
    const blob = new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' });
    try {
      const outcome = await saveOrShareBlob(
        blob,
        fileName,
        {
          title: `${saved.nome} — TraçoLab`,
          text: `Planta editável do TraçoLab: ${saved.nome}`,
          dialogTitle: 'Enviar arquivo da planta',
        },
        false,
      );
      showTransferMsg(
        outcome === 'shared'
          ? 'Arquivo pronto para enviar!'
          : 'Arquivo pronto! É só mandar para um amigo no WhatsApp.',
      );
    } catch {
      showTransferMsg('Não foi possível exportar esse arquivo agora.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        (!('walls' in parsed) && !('nome' in parsed))
      ) {
        throw new Error('invalid_project');
      }
      const rawProject = parsed as Partial<FloorplanProject>;
      const imported = normalizeProject({
        ...rawProject,
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        atualizadoEm: new Date().toISOString(),
        driveFileId: undefined,
        lastSyncedAt: undefined,
      } as FloorplanProject);
      await salvarProjetoLocal(imported);
      await carregarProjetos();
      openProject(imported);
      showTransferMsg(`Planta "${imported.nome}" importada!`);
    } catch {
      showTransferMsg('Não foi possível abrir esse arquivo. Confira se é um .tracolab.json.');
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-4">
      {/* Selo discreto da Patente */}
      <div
        className="card-papel flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5"
      >
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--musgo-suave)', color: 'var(--musgo)' }}
            aria-hidden="true"
          >
            <Award className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--texto-suave)' }}>
              Sua patente
            </p>
            <p className="text-sm font-bold">{rank.title}</p>
          </div>
        </div>
        <span
          className="numero-medida rounded-full px-2.5 py-1 text-[11px] font-bold"
          style={{ backgroundColor: 'var(--primaria-suave)', color: 'var(--primaria)' }}
        >
          {completedMissionIds.length}/8 missões
        </span>
      </div>

      {/* Cópia opcional no Google Drive */}
      <DriveBackupCard />

      {/* Trocar plantas editáveis com amigos */}
      <div className="card-papel flex flex-col gap-2 rounded-2xl p-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            id="botao-exportar-arquivo"
            onClick={() => void handleExportActive()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold active:scale-95"
            style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--borda)', color: 'var(--primaria)' }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar arquivo</span>
          </button>
          <button
            type="button"
            id="botao-importar-arquivo"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold active:scale-95"
            style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--borda)', color: 'var(--musgo)' }}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Importar arquivo</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
        </div>
        {transferMsg && (
          <p className="text-center text-[11px] font-semibold" style={{ color: 'var(--primaria)' }}>
            {transferMsg}
          </p>
        )}
      </div>

      {/* Projetos salvos localmente */}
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
                  className="card-papel flex items-center justify-between gap-2 rounded-2xl p-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      openProject(proj);
                      setAbaAtiva('criar');
                    }}
                    aria-label={`Abrir ${proj.nome}`}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div
                      className="h-12 w-14 shrink-0 overflow-hidden rounded-xl border p-1"
                      style={{ backgroundColor: 'var(--bg-prancheta)', borderColor: 'var(--borda)' }}
                    >
                      <TemplatePreviewSvg project={proj} tema={tema} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{proj.nome}</p>
                      <p className="numero-medida mt-0.5 text-[11px]" style={{ color: 'var(--texto-suave)' }}>
                        {detalhe}
                      </p>
                    </div>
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

      {/* 4 Plantas Modelo Completas */}
      <section aria-labelledby="titulo-modelos">
        <div className="mb-2.5 flex items-center gap-2">
          <LayoutGrid className="h-4 w-4" style={{ color: 'var(--primaria)' }} aria-hidden="true" />
          <h2 id="titulo-modelos" className="text-base font-bold">
            4 plantas modelo completas
          </h2>
        </div>
        <p className="mb-3 text-xs leading-relaxed" style={{ color: 'var(--texto-suave)' }}>
          Casas e quartos reais com paredes, portas, janelas e móveis prontos para você mexer à vontade.
        </p>

        <div className="flex flex-col gap-3.5">
          {FLOORPLAN_TEMPLATES.map((modelo) => (
            <article key={modelo.id} className="card-papel overflow-hidden rounded-2xl">
              <div
                className="flex h-36 w-full items-center justify-center border-b p-2"
                style={{ backgroundColor: 'var(--bg-prancheta)', borderColor: 'var(--borda)' }}
              >
                <TemplatePreviewSvg project={modelo.project} tema={tema} />
              </div>

              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold leading-snug">{modelo.nome}</h3>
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

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {modelo.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--bg-app)',
                        color: 'var(--texto-suave)',
                        border: '1px solid var(--borda)',
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div
                  className="mt-3.5 flex items-center justify-between gap-2 border-t pt-3"
                  style={{ borderColor: 'var(--borda)' }}
                >
                  <p className="numero-medida text-xs font-bold" style={{ color: 'var(--primaria)' }}>
                    {formatAreaM2(modelo.project.areaTotalM2)} · {modelo.project.furniture.length} móveis
                  </p>

                  <button
                    id={`abrir-${modelo.id}`}
                    type="button"
                    onClick={() => {
                      openTemplateCopy(modelo.project);
                      setAbaAtiva('criar');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold transition active:scale-[0.97]"
                    style={{
                      backgroundColor: 'var(--primaria)',
                      color: 'var(--primaria-texto)',
                    }}
                  >
                    <span>Abrir e modificar</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Versão e atualização do aplicativo */}
      <AppUpdateCard />

      {!Capacitor.isNativePlatform() && (
        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={async () => {
              await saveNow();
              if (window.location.search) {
                const url = new URL(window.location.href);
                url.searchParams.delete('app');
                url.hash = '';
                window.history.replaceState(null, '', url.toString());
                window.dispatchEvent(new HashChangeEvent('hashchange'));
              } else {
                window.location.hash = '';
              }
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95"
            style={{ color: 'var(--primaria)' }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Baixar aplicativo no celular</span>
          </button>
        </div>
      )}
    </div>
  );
}
