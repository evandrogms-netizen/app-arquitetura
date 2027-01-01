import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  X,
} from 'lucide-react';
import { evaluateMission, findMissionById } from '../../data/clientMissions';
import { useMissionStore } from '../../store/useMissionStore';
import type { FloorplanProject } from '../../types/floorplan';

interface MissionPillProps {
  project: FloorplanProject;
}

export function MissionPill({ project }: MissionPillProps) {
  const activeMissionId = useMissionStore((s) => s.activeMissionId);
  const justCompletedId = useMissionStore((s) => s.justCompletedId);
  const abandonMission = useMissionStore((s) => s.abandonMission);
  const markCompleted = useMissionStore((s) => s.markCompleted);
  const dismissCelebration = useMissionStore((s) => s.dismissCelebration);

  const [expanded, setExpanded] = useState(false);

  const mission = activeMissionId ? findMissionById(activeMissionId) : undefined;
  const evaluation = useMemo(
    () => (mission ? evaluateMission(mission, project) : null),
    [mission, project],
  );

  useEffect(() => {
    if (mission && evaluation?.allDone) {
      markCompleted(mission.id);
    }
  }, [evaluation?.allDone, markCompleted, mission]);

  if (!mission || !evaluation) return null;

  const isCelebrating = justCompletedId === mission.id;

  return (
    <div className="pointer-events-auto relative flex flex-col items-start gap-1">
      <div className="flex items-center gap-1">
        <button
          id="pilula-missao-ativa"
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur-md transition active:scale-95"
          style={{
            backgroundColor: evaluation.allDone
              ? 'var(--musgo)'
              : 'color-mix(in srgb, var(--bg-superficie) 92%, transparent)',
            borderColor: evaluation.allDone ? 'var(--musgo)' : 'var(--terracota)',
            color: evaluation.allDone ? '#FFFFFF' : 'var(--texto)',
            minBlockSize: '34px',
          }}
        >
          <Award
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: evaluation.allDone ? '#FFFFFF' : 'var(--terracota)' }}
            aria-hidden="true"
          />
          <span className="max-w-[115px] truncate">{mission.titulo}</span>
          <span
            className="numero-medida rounded-full px-1.5 py-0.5 text-[10px] font-bold"
            style={{
              backgroundColor: evaluation.allDone
                ? 'rgba(255,255,255,0.22)'
                : 'var(--terracota-suave)',
              color: evaluation.allDone ? '#FFFFFF' : 'var(--terracota)',
            }}
          >
            {evaluation.completedCount}/{evaluation.totalCount}
          </span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={abandonMission}
          aria-label="Fechar desafio atual"
          title="Fechar desafio"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition active:scale-95"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-superficie) 90%, transparent)',
            borderColor: 'var(--borda)',
            color: 'var(--texto-suave)',
            minBlockSize: '34px',
            minInlineSize: '34px',
          }}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <AnimatePresence>
        {isCelebrating && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22 }}
            className="flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-bold shadow-md"
            style={{
              backgroundColor: 'var(--musgo)',
              borderColor: 'var(--musgo)',
              color: '#FFFFFF',
            }}
          >
            <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Medalha conquistada! Mandou bem demais!</span>
            <button
              type="button"
              onClick={dismissCelebration}
              aria-label="Fechar aviso de medalha"
              className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'rgba(255,255,255,0.2)', minBlockSize: '28px', minInlineSize: '28px' }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}

        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="card-papel w-full max-w-[320px] rounded-2xl p-3"
          >
            <p className="text-[11px] font-semibold" style={{ color: 'var(--terracota)' }}>
              {mission.cliente}
            </p>
            <p className="mt-0.5 text-xs font-bold">{mission.titulo}</p>

            <ul className="mt-2.5 flex flex-col gap-1.5">
              {evaluation.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2 text-[11px]"
                  style={{
                    color: item.done ? 'var(--musgo)' : 'var(--texto)',
                  }}
                >
                  {item.done ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-50" aria-hidden="true" />
                  )}
                  <span className={item.done ? 'line-through opacity-80' : ''}>
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={abandonMission}
              className="mt-3 w-full rounded-xl border py-1.5 text-[11px] font-semibold transition active:scale-95"
              style={{
                borderColor: 'var(--borda)',
                color: 'var(--texto-suave)',
                backgroundColor: 'var(--bg-app)',
                minBlockSize: '36px',
              }}
            >
              Sair deste desafio (sem perda)
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
