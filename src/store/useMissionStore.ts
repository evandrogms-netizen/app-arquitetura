import { create } from 'zustand';
import { triggerLightImpact } from '../services/nativeFeedback';

const CHAVE_COMPLETADAS = 'tracolab-missoes-concluidas';
const CHAVE_ATIVA = 'tracolab-missao-ativa';

export interface ArchitectRank {
  title: string;
  minMedals: number;
  nextAt: number | null;
}

const RANKS: ArchitectRank[] = [
  { title: 'Aprendiz de Traço', minMedals: 0, nextAt: 1 },
  { title: 'Desenhista', minMedals: 1, nextAt: 3 },
  { title: 'Projetista', minMedals: 3, nextAt: 5 },
  { title: 'Arquiteto Júnior', minMedals: 5, nextAt: 8 },
  { title: 'Mestre das Plantas', minMedals: 8, nextAt: null },
];

export function getArchitectRank(completedCount: number): ArchitectRank {
  let current = RANKS[0];
  for (const r of RANKS) {
    if (completedCount >= r.minMedals) {
      current = r;
    }
  }
  return current;
}

function loadCompleted(): string[] {
  try {
    const raw = localStorage.getItem(CHAVE_COMPLETADAS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveCompleted(ids: string[]) {
  try {
    localStorage.setItem(CHAVE_COMPLETADAS, JSON.stringify(ids));
  } catch {
    // Ignora falha em modo privado.
  }
}

function loadActive(): string | null {
  try {
    return localStorage.getItem(CHAVE_ATIVA) || null;
  } catch {
    return null;
  }
}

function saveActive(id: string | null) {
  try {
    if (id) {
      localStorage.setItem(CHAVE_ATIVA, id);
    } else {
      localStorage.removeItem(CHAVE_ATIVA);
    }
  } catch {
    // Ignora falha em modo privado.
  }
}

interface MissionState {
  activeMissionId: string | null;
  completedMissionIds: string[];
  justCompletedId: string | null;

  startMission: (id: string) => void;
  abandonMission: () => void;
  markCompleted: (id: string) => void;
  dismissCelebration: () => void;
}

export const useMissionStore = create<MissionState>((set, get) => ({
  activeMissionId: loadActive(),
  completedMissionIds: loadCompleted(),
  justCompletedId: null,

  startMission: (id) => {
    saveActive(id);
    set({ activeMissionId: id, justCompletedId: null });
  },

  abandonMission: () => {
    saveActive(null);
    set({ activeMissionId: null, justCompletedId: null });
  },

  markCompleted: (id) => {
    const current = get().completedMissionIds;
    if (current.includes(id)) return;
    const next = [...current, id];
    saveCompleted(next);
    void triggerLightImpact();
    set({ completedMissionIds: next, justCompletedId: id });
  },

  dismissCelebration: () => set({ justCompletedId: null }),
}));
