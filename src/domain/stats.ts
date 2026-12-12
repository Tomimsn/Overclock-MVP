/**
 * Pure domain calculations for OVERCLOCK statistics, telemetry, and progression.
 *
 * Single source of truth: `sessions[]`.
 * All metrics (total focus, weekly focus, heatmap, streaks, XP, level, rank,
 * subject distribution) are derived deterministically from sessions.
 */
import {
  DEFAULT_DAILY_GOAL_MINUTES,
  DEFAULT_MAX_CYCLES,
  DELETED_SUBJECT_COLOR,
  NEUTRAL_COLOR,
  RANKS,
  XP_LEVELS,
  XP_PER_MINUTE,
} from './constants';
import {
  addDaysToKey,
  dayDiff,
  getCalendarWeekRange,
  parseDateKey,
  sessionDayKey,
  toDateKey,
} from './dates';
import type { LegacyStats, Session, Subject } from './types';

export interface WeeklyBreakdown {
  /** Minutes per day `[Mon, Tue, Wed, Thu, Fri, Sat, Sun]` */
  days: number[];
  /** Corresponding `YYYY-MM-DD` keys `[Mon..Sun]` */
  dayKeys: string[];
  /** Start of week (Monday `YYYY-MM-DD`) */
  startKey: string;
  /** End of week (Sunday `YYYY-MM-DD`) */
  endKey: string;
  /** Total focus minutes in the current calendar week */
  totalMinutes: number;
  /** Session count in the current calendar week */
  sessionCount: number;
}

/**
 * Derives focus minutes for the calendar week (Monday → Sunday) containing `referenceDate`.
 * Fixes legacy BUG-01 where `stats.weekData` accumulated across all weeks forever.
 */
export function deriveWeeklyBreakdown(
  sessions: Session[],
  referenceDate: Date = new Date(),
  timeZone?: string,
): WeeklyBreakdown {
  const range = getCalendarWeekRange(referenceDate, timeZone);
  const indexByKey = new Map<string, number>();
  range.dayKeys.forEach((k, i) => indexByKey.set(k, i));

  const days = [0, 0, 0, 0, 0, 0, 0];
  let totalMinutes = 0;
  let sessionCount = 0;

  for (const s of sessions) {
    if (!Number.isFinite(s.minutes) || s.minutes <= 0) continue;
    const key = sessionDayKey(s, timeZone);
    const idx = indexByKey.get(key);
    if (idx !== undefined) {
      days[idx] += s.minutes;
      totalMinutes += s.minutes;
      sessionCount += 1;
    }
  }

  return {
    days,
    dayKeys: range.dayKeys,
    startKey: range.startKey,
    endKey: range.endKey,
    totalMinutes,
    sessionCount,
  };
}

export interface SubjectStats {
  totalMinutes: number;
  sessions: number;
  avgMinutes: number;
}

/** Derives per-subject minutes/sessions directly from `sessions[]`. */
export function deriveSubjectStatsMap(sessions: Session[]): Record<string, SubjectStats> {
  const map: Record<string, { totalMinutes: number; sessions: number }> = {};

  for (const s of sessions) {
    if (!Number.isFinite(s.minutes) || s.minutes <= 0) continue;
    const key = s.subject || '';
    if (!map[key]) {
      map[key] = { totalMinutes: 0, sessions: 0 };
    }
    map[key].totalMinutes += s.minutes;
    map[key].sessions += 1;
  }

  const result: Record<string, SubjectStats> = {};
  for (const [k, v] of Object.entries(map)) {
    result[k] = {
      totalMinutes: v.totalMinutes,
      sessions: v.sessions,
      avgMinutes: v.sessions > 0 ? Math.round(v.totalMinutes / v.sessions) : 0,
    };
  }
  return result;
}

export interface SubjectDistributionSlice {
  id: string;
  name: string;
  color: string;
  icon: string;
  minutes: number;
  sessions: number;
  /** Exact percentage 0..100 */
  percentage: number;
  isUnassigned: boolean;
  isOrphaned: boolean;
}

/**
 * Derives the subject distribution strictly from `sessions[]`.
 *
 * - Associates sessions with live `subjects` by ID.
 * - Groups sessions with `subject === ''` under `"Sin materia"`.
 * - Groups sessions referencing deleted subjects under `"Materia eliminada"`.
 * - Omits zero-minute slices so charts never display fabricated fake data.
 * - Sorted descending by minutes.
 */
export function deriveSubjectDistribution(
  sessions: Session[],
  subjects: Subject[],
): SubjectDistributionSlice[] {
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  interface Bucket {
    id: string;
    name: string;
    color: string;
    icon: string;
    minutes: number;
    sessions: number;
    isUnassigned: boolean;
    isOrphaned: boolean;
  }

  const buckets = new Map<string, Bucket>();
  let totalMinutes = 0;

  for (const s of sessions) {
    if (!Number.isFinite(s.minutes) || s.minutes <= 0) continue;
    totalMinutes += s.minutes;

    const rawId = (s.subject || '').trim();
    if (!rawId) {
      const existing = buckets.get('__unassigned__');
      if (existing) {
        existing.minutes += s.minutes;
        existing.sessions += 1;
      } else {
        buckets.set('__unassigned__', {
          id: '__unassigned__',
          name: 'Sin materia',
          color: NEUTRAL_COLOR,
          icon: '📌',
          minutes: s.minutes,
          sessions: 1,
          isUnassigned: true,
          isOrphaned: false,
        });
      }
      continue;
    }

    const subj = subjectById.get(rawId);
    if (subj) {
      const existing = buckets.get(subj.id);
      if (existing) {
        existing.minutes += s.minutes;
        existing.sessions += 1;
      } else {
        buckets.set(subj.id, {
          id: subj.id,
          name: subj.name,
          color: subj.color,
          icon: subj.icon,
          minutes: s.minutes,
          sessions: 1,
          isUnassigned: false,
          isOrphaned: false,
        });
      }
    } else {
      const existing = buckets.get('__deleted__');
      if (existing) {
        existing.minutes += s.minutes;
        existing.sessions += 1;
      } else {
        buckets.set('__deleted__', {
          id: '__deleted__',
          name: 'Materia eliminada',
          color: DELETED_SUBJECT_COLOR,
          icon: '🗂️',
          minutes: s.minutes,
          sessions: 1,
          isUnassigned: false,
          isOrphaned: true,
        });
      }
    }
  }

  if (totalMinutes <= 0) return [];

  return Array.from(buckets.values())
    .sort((a, b) => b.minutes - a.minutes)
    .map((b) => ({
      ...b,
      percentage: (b.minutes / totalMinutes) * 100,
    }));
}

/** Builds a `{ 'YYYY-MM-DD': totalMinutes }` heatmap map from sessions. */
export function deriveHeatmap(sessions: Session[], timeZone?: string): Record<string, number> {
  const heatmap: Record<string, number> = {};
  for (const s of sessions) {
    if (!Number.isFinite(s.minutes) || s.minutes <= 0) continue;
    const key = sessionDayKey(s, timeZone);
    heatmap[key] = (heatmap[key] || 0) + s.minutes;
  }
  return heatmap;
}

export interface DailyPoint {
  dateKey: string;
  dayNumber: number;
  minutes: number;
}

/** Returns the last `count` calendar days ending on `referenceDate` (inclusive). */
export function deriveRecentDays(
  heatmap: Record<string, number>,
  count: number,
  referenceDate: Date = new Date(),
  timeZone?: string,
): DailyPoint[] {
  const todayKey = toDateKey(referenceDate, timeZone);
  const points: DailyPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const dateKey = addDaysToKey(todayKey, -i);
    const parts = parseDateKey(dateKey);
    points.push({
      dateKey,
      dayNumber: parts?.day ?? 1,
      minutes: Math.round(heatmap[dateKey] || 0),
    });
  }
  return points;
}

export interface StreakInfo {
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string;
}

/**
 * Derives current and longest daily study streaks from sessions.
 *
 * A streak is active if the user studied today or yesterday (relative to `referenceDate`).
 * If the latest study day is older than yesterday, `currentStreak` is `0` while
 * `longestStreak` still preserves their all-time record.
 */
export function deriveStreaks(
  sessions: Session[],
  referenceDate: Date = new Date(),
  timeZone?: string,
): StreakInfo {
  const uniqueDays = Array.from(
    new Set(
      sessions
        .filter((s) => Number.isFinite(s.minutes) && s.minutes > 0)
        .map((s) => sessionDayKey(s, timeZone)),
    ),
  ).sort();

  if (uniqueDays.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastStudyDate: '' };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    const diff = dayDiff(uniqueDays[i - 1], uniqueDays[i]);
    if (diff === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else if (diff > 1) {
      run = 1;
    }
  }

  const lastStudyDate = uniqueDays[uniqueDays.length - 1];
  const todayKey = toDateKey(referenceDate, timeZone);
  const gapFromToday = dayDiff(lastStudyDate, todayKey);

  // Active streak if last study was today (0) or yesterday (1) (or future clock skew < 0)
  const currentStreak = gapFromToday <= 1 ? run : 0;

  return {
    currentStreak,
    longestStreak: longest,
    lastStudyDate,
  };
}

export interface ProgressionInfo {
  xp: number;
  level: number;
  currentThreshold: number;
  nextThreshold: number;
  progressPercent: number;
  rank: {
    name: string;
    initial: string;
    min: number;
  };
  momentum: number; // 0..10
  focusScore: number; // 0..100
}

/** Derives XP, level, rank, momentum, and focus score using legacy formulas. */
export function deriveProgression(totalMinutes: number, totalSessions: number): ProgressionInfo {
  const safeMins = Math.max(0, Math.round(totalMinutes));
  const safeSessions = Math.max(0, Math.round(totalSessions));
  const xp = safeMins * XP_PER_MINUTE;

  let level = 1;
  for (let i = XP_LEVELS.length - 1; i >= 0; i--) {
    if (xp >= XP_LEVELS[i]) {
      level = i + 1;
      break;
    }
  }

  const curIdx = Math.min(level - 1, XP_LEVELS.length - 1);
  const nextIdx = Math.min(level, XP_LEVELS.length - 1);
  const currentThreshold = XP_LEVELS[curIdx];
  const nextThreshold = XP_LEVELS[nextIdx];
  const span = nextThreshold - currentThreshold;
  const progressPercent =
    span <= 0 ? 100 : Math.min(100, Math.max(0, Math.round(((xp - currentThreshold) / span) * 100)));

  let rank: (typeof RANKS)[number] = RANKS[0];
  for (const r of RANKS) {
    if (safeSessions >= r.min) rank = r;
  }

  const momentum = Math.min(10, Math.floor(safeSessions / 2));
  const focusScore =
    safeSessions === 0
      ? 0
      : Math.min(100, Math.round((safeMins / 60) * 10 + safeSessions * 2));

  return {
    xp,
    level,
    currentThreshold,
    nextThreshold,
    progressPercent,
    rank: {
      name: rank.name,
      initial: rank.name[0],
      min: rank.min,
    },
    momentum,
    focusScore,
  };
}

export interface DerivedTelemetry {
  totalMinutes: number;
  totalSessions: number;
  avgSessionMinutes: number;
  completedCycles: number;
  activeDaysTotal: number;
  weekly: WeeklyBreakdown;
  heatmap: Record<string, number>;
  streaks: StreakInfo;
  progression: ProgressionInfo;
  subjectStats: Record<string, SubjectStats>;
  subjectDistribution: SubjectDistributionSlice[];
}

/** Full telemetry snapshot derived cleanly from sessions & subjects. */
export function deriveAllStats(
  sessions: Session[],
  subjects: Subject[],
  referenceDate: Date = new Date(),
  timeZone?: string,
): DerivedTelemetry {
  let totalMinutes = 0;
  let totalSessions = 0;

  for (const s of sessions) {
    if (!Number.isFinite(s.minutes) || s.minutes <= 0) continue;
    totalMinutes += s.minutes;
    totalSessions += 1;
  }

  const avgSessionMinutes = totalSessions > 0 ? Math.round(totalMinutes / totalSessions) : 0;
  const completedCycles = Math.floor(totalSessions / 4);
  const heatmap = deriveHeatmap(sessions, timeZone);
  const activeDaysTotal = Object.values(heatmap).filter((v) => v > 0).length;
  const weekly = deriveWeeklyBreakdown(sessions, referenceDate, timeZone);
  const streaks = deriveStreaks(sessions, referenceDate, timeZone);
  const progression = deriveProgression(totalMinutes, totalSessions);
  const subjectStats = deriveSubjectStatsMap(sessions);
  const subjectDistribution = deriveSubjectDistribution(sessions, subjects);

  return {
    totalMinutes,
    totalSessions,
    avgSessionMinutes,
    completedCycles,
    activeDaysTotal,
    weekly,
    heatmap,
    streaks,
    progression,
    subjectStats,
    subjectDistribution,
  };
}

/** Builds a legacy-compatible `oc_stats` snapshot for backward-compatible storage & export. */
export function toLegacyStats(derived: DerivedTelemetry): LegacyStats {
  return {
    totalMinutes: derived.totalMinutes,
    totalSessions: derived.totalSessions,
    streak: derived.streaks.currentStreak,
    longestStreak: derived.streaks.longestStreak,
    lastStudyDate: derived.streaks.lastStudyDate,
    xp: derived.progression.xp,
    level: derived.progression.level,
    focusScore: derived.progression.focusScore,
    weekData: [...derived.weekly.days],
    heatmap: { ...derived.heatmap },
    sessionHistory: [],
  };
}

export interface DailyOverviewStats {
  /** Local calendar date key (`YYYY-MM-DD`). */
  dateKey: string;
  /** Total completed focus minutes today. */
  totalMinutes: number;
  /** Number of completed study/focus sessions today. */
  completedSessions: number;
  /** Number of completed full Pomodoro cycles today (`Math.floor(completedSessions / cyclesPerPomodoro)`). */
  completedCycles: number;
  /** Progress into the current incomplete Pomodoro cycle (`0 .. cyclesPerPomodoro - 1`). */
  sessionsInCurrentCycle: number;
  /** Configured focus blocks per full Pomodoro cycle (matches `settings.maxCycles`). */
  cyclesPerPomodoro: number;
  /** Average focus session duration today, or `null` when no sessions exist. */
  avgSessionMinutes: number | null;
  /** Configured daily study goal in minutes. */
  dailyGoalMinutes: number;
  /** Goal completion percentage (`0..100`, capped at 100 for progress bar). */
  goalProgressPercent: number;
  /** Uncapped percentage (can exceed 100 when user surpasses daily goal). */
  goalRawPercent: number;
  /** Remaining minutes to reach daily goal (`0` when reached). */
  goalRemainingMinutes: number;
  /** Surplus minutes beyond daily goal (`0` when not yet reached). */
  goalSurplusMinutes: number;
  /** Whether the configured daily goal has been met or exceeded. */
  goalReached: boolean;
  /** XP earned today (`totalMinutes * XP_PER_MINUTE`). */
  xpToday: number;
  /** Per-subject study breakdown strictly for today's completed sessions. */
  subjectDistribution: SubjectDistributionSlice[];
  /** Today's completed sessions sorted newest-first. */
  todaySessions: Session[];
}

export interface DailyOverviewOptions {
  referenceDate?: Date;
  dailyGoalMinutes?: number;
  cyclesPerPomodoro?: number;
  timeZone?: string;
}

/**
 * Derives a complete, single-source-of-truth daily summary for the user's
 * current local calendar day from `sessions[]`.
 *
 * Consistency guarantees:
 * - Uses the exact same `sessionDayKey(session, timeZone)` local-date attribution
 *   as Telemetry (`deriveWeeklyBreakdown`, `deriveHeatmap`) and Calendar.
 * - Counts only completed sessions with finite `minutes > 0`.
 * - Never fabricates averages or breaks when unavailable.
 * - Handles sessions crossing midnight cleanly via completion timestamp day key.
 */
export function deriveDailyOverview(
  sessions: Session[],
  subjects: Subject[],
  options: DailyOverviewOptions = {},
): DailyOverviewStats {
  const referenceDate = options.referenceDate ?? new Date();
  const timeZone = options.timeZone;
  const dateKey = toDateKey(referenceDate, timeZone);
  const cyclesPerPomodoro = Math.max(
    1,
    Math.round(options.cyclesPerPomodoro ?? DEFAULT_MAX_CYCLES),
  );
  const dailyGoalMinutes = Math.max(
    15,
    Math.round(options.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES),
  );

  const todaySessions: Session[] = [];
  let totalMinutes = 0;

  for (const s of sessions) {
    if (!Number.isFinite(s.minutes) || s.minutes <= 0) continue;
    if (sessionDayKey(s, timeZone) === dateKey) {
      todaySessions.push(s);
      totalMinutes += s.minutes;
    }
  }

  // Sort newest-first by timestamp (fallback to array order)
  const orderedToday = [...todaySessions].sort((a, b) => {
    const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) {
      return tb - ta;
    }
    return 0;
  });

  const completedSessions = orderedToday.length;
  const completedCycles = Math.floor(completedSessions / cyclesPerPomodoro);
  const sessionsInCurrentCycle = completedSessions % cyclesPerPomodoro;
  const avgSessionMinutes =
    completedSessions > 0 ? Math.round(totalMinutes / completedSessions) : null;
  const goalRawPercent = Math.round((totalMinutes / dailyGoalMinutes) * 100);
  const goalProgressPercent = Math.min(100, Math.max(0, goalRawPercent));
  const goalRemainingMinutes = Math.max(0, dailyGoalMinutes - totalMinutes);
  const goalSurplusMinutes = Math.max(0, totalMinutes - dailyGoalMinutes);
  const goalReached = totalMinutes >= dailyGoalMinutes;
  const xpToday = Math.round(totalMinutes) * XP_PER_MINUTE;
  const subjectDistribution = deriveSubjectDistribution(orderedToday, subjects);

  return {
    dateKey,
    totalMinutes,
    completedSessions,
    completedCycles,
    sessionsInCurrentCycle,
    cyclesPerPomodoro,
    avgSessionMinutes,
    dailyGoalMinutes,
    goalProgressPercent,
    goalRawPercent,
    goalRemainingMinutes,
    goalSurplusMinutes,
    goalReached,
    xpToday,
    subjectDistribution,
    todaySessions: orderedToday,
  };
}

/** Filters sessions belonging to a specific `(year, monthIndex0)` using local/target date keys. */
export function filterSessionsByMonth(
  sessions: Session[],
  year: number,
  monthIndex0: number,
  timeZone?: string,
): Session[] {
  const targetMonth = monthIndex0 + 1;
  return sessions.filter((s) => {
    const parts = parseDateKey(sessionDayKey(s, timeZone));
    return parts !== null && parts.year === year && parts.month === targetMonth;
  });
}
