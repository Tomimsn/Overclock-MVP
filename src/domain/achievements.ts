/**
 * Achievement catalogue & pure evaluator.
 * Fixes legacy BUG-12 where only 4 of 8 achievements were evaluated on session completion.
 */

export interface AchievementContext {
  totalSessions: number;
  totalMinutes: number;
  streak: number;
  longestStreak: number;
  subjectsCount: number;
  notesCount: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  check: (ctx: AchievementContext) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_session',
    name: 'PRIMER DESPEGUE',
    desc: 'Completa tu primera sesión',
    icon: '🚀',
    check: (ctx) => ctx.totalSessions >= 1,
  },
  {
    id: 'ten_sessions',
    name: 'ÓRBITA ESTABLE',
    desc: 'Completa 10 sesiones',
    icon: '⚡',
    check: (ctx) => ctx.totalSessions >= 10,
  },
  {
    id: 'fifty_sessions',
    name: 'PILOTO ÉLITE',
    desc: 'Completa 50 sesiones',
    icon: '🎯',
    check: (ctx) => ctx.totalSessions >= 50,
  },
  {
    id: 'streak_3',
    name: 'IMPULSO BLOQUEADO',
    desc: 'Racha de 3 días',
    icon: '🔥',
    check: (ctx) => Math.max(ctx.streak, ctx.longestStreak) >= 3,
  },
  {
    id: 'streak_7',
    name: 'GUERRERO SEMANAL',
    desc: 'Racha de 7 días',
    icon: '💥',
    check: (ctx) => Math.max(ctx.streak, ctx.longestStreak) >= 7,
  },
  {
    id: 'hour_10',
    name: 'DIEZ HORAS ADENTRO',
    desc: 'Estudia 10 horas en total',
    icon: '⏱',
    check: (ctx) => ctx.totalMinutes >= 600,
  },
  {
    id: 'subjects_3',
    name: 'MULTIDOMINIO',
    desc: 'Agrega 3 o más materias',
    icon: '📡',
    check: (ctx) => ctx.subjectsCount >= 3,
  },
  {
    id: 'dump_10',
    name: 'FRANCOTIRADOR MENTAL',
    desc: 'Captura 10 notas mentales',
    icon: '🧠',
    check: (ctx) => ctx.notesCount >= 10,
  },
];

export interface AchievementEvaluation {
  unlockedIds: string[];
  newlyUnlocked: AchievementDef[];
}

/**
 * Evaluates all achievements against current context and merges with already persisted IDs
 * (achievements stay unlocked once earned unless explicitly reset).
 */
export function evaluateAchievements(
  ctx: AchievementContext,
  existingUnlockedIds: string[],
): AchievementEvaluation {
  const existingSet = new Set(existingUnlockedIds);
  const newlyUnlocked: AchievementDef[] = [];

  for (const def of ACHIEVEMENTS) {
    if (def.check(ctx) && !existingSet.has(def.id)) {
      existingSet.add(def.id);
      newlyUnlocked.push(def);
    }
  }

  return {
    unlockedIds: Array.from(existingSet),
    newlyUnlocked,
  };
}
