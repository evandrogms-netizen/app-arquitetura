import { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Medal,
  Sparkles,
} from 'lucide-react';
import { CLIENT_MISSIONS } from '../data/clientMissions';
import { useAppStore } from '../store/useAppStore';
import { getArchitectRank, useMissionStore } from '../store/useMissionStore';

export function AbaMissoes() {
  const setAbaAtiva = useAppStore((s) => s.setAbaAtiva);
  const completedMissionIds = useMissionStore((s) => s.completedMissionIds);
  const activeMissionId = useMissionStore((s) => s.activeMissionId);
  const startMission = useMissionStore((s) => s.startMission);

  const [abertaId, setAbertaId] = useState<string | null>(CLIENT_MISSIONS[0].id);

  const rank = getArchitectRank(completedMissionIds.length);
  const progressPct = Math.round(
    (completedMissionIds.length / CLIENT_MISSIONS.length) * 100,
  );

  return (
    <div className="flex flex-col gap-3.5 pb-4">
      {/* Cartão da Patente de Arquiteto */}
      <section className="card-papel rounded-2xl p-4" aria-label="Sua patente">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
              style={{ backgroundColor: 'var(--musgo-suave)', color: 'var(--musgo)' }}
              aria-hidden="true"
            >
              <Award className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--texto-suave)' }}>
                Patente de arquiteto
              </p>
              <h2 className="text-base font-bold leading-tight">{rank.title}</h2>
            </div>
          </div>

          <span
            className="numero-medida rounded-full px-2.5 py-1 text-xs font-bold"
            style={{ backgroundColor: 'var(--primaria-suave)', color: 'var(--primaria)' }}
          >
            {completedMissionIds.length}/{CLIENT_MISSIONS.length}
          </span>
        </div>

        <div
          className="mt-3 h-2 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-app)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progressPct}%`,
              backgroundColor: 'var(--musgo)',
            }}
          />
        </div>
        <p className="mt-1.5 text-[11px]" style={{ color: 'var(--texto-suave)' }}>
          {rank.nextAt
            ? `${rank.nextAt - completedMissionIds.length === 1 ? 'Falta' : 'Faltam'} ${rank.nextAt - completedMissionIds.length} ${rank.nextAt - completedMissionIds.length === 1 ? 'medalha' : 'medalhas'} para subir de patente.`
            : 'Você conquistou todas as medalhas! Continue criando livremente.'}
        </p>
      </section>

      <div
        className="rounded-2xl border p-3"
        style={{
          backgroundColor: 'var(--terracota-suave)',
          borderColor: 'color-mix(in srgb, var(--terracota) 28%, transparent)',
        }}
      >
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--terracota)' }} aria-hidden="true" />
          <p className="text-xs leading-relaxed">
            <strong>Missões são 100% opcionais.</strong> Nunca travam sua criação e podem ser abandonadas quando quiser.
          </p>
        </div>
      </div>

      {/* Lista das 8 missões */}
      <div className="flex flex-col gap-3">
        {CLIENT_MISSIONS.map((missao) => {
          const aberta = abertaId === missao.id;
          const concluida = completedMissionIds.includes(missao.id);
          const emAndamento = activeMissionId === missao.id;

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
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--terracota)' }}
                    >
                      {missao.cliente}
                    </p>
                    {concluida && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{ backgroundColor: 'var(--musgo-suave)', color: 'var(--musgo)' }}
                      >
                        <Medal className="h-3 w-3" aria-hidden="true" />
                        Medalha
                      </span>
                    )}
                    {!concluida && emAndamento && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{ backgroundColor: 'var(--primaria-suave)', color: 'var(--primaria)' }}
                      >
                        Ativa
                      </span>
                    )}
                  </div>
                  <h3 className="mt-0.5 text-sm font-bold leading-snug">{missao.titulo}</h3>
                  <p
                    className="numero-medida mt-1 text-[11px] font-medium"
                    style={{ color: 'var(--texto-suave)' }}
                  >
                    {missao.criteria.length} itens no checklist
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
                    O que vamos conferir ao vivo
                  </p>
                  <ul className="mt-1.5 flex flex-col gap-1.5">
                    {missao.criteria.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-start gap-2 text-xs"
                        style={{ color: 'var(--texto)' }}
                      >
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          style={{ color: concluida ? 'var(--musgo)' : 'var(--texto-suave)' }}
                          aria-hidden="true"
                        />
                        <span>{c.label}</span>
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
                    id={`aceitar-${missao.id}`}
                    type="button"
                    onClick={() => {
                      startMission(missao.id);
                      setAbaAtiva('criar');
                    }}
                    className="mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition active:scale-[0.98]"
                    style={{
                      backgroundColor: emAndamento ? 'var(--musgo)' : 'var(--primaria)',
                      color: '#FFFFFF',
                    }}
                  >
                    <span>{emAndamento ? 'Continuar desafio' : 'Aceitar desafio'}</span>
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
