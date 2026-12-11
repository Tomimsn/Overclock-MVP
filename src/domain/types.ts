/**
 * Domain model for OVERCLOCK.
 *
 * Every persisted shape below mirrors the legacy `overclock_exams.html`
 * localStorage format (keys `oc_*`). Fields are only added when strictly
 * necessary and are always optional, so the legacy app can keep reading
 * the data (it simply ignores unknown fields).
 *
 * See docs/DATA_MODEL.md for the evidence behind each field.
 */

/** A completed focus block. Legacy key: `oc_sessions` (array). */
export interface Session {
  /** Legacy: `Date.now()` at completion (number). */
  id: number | string;
  /**
   * Calendar day key `YYYY-MM-DD`.
   * LEGACY CAVEAT: the original app wrote the **UTC** date
   * (`toISOString().split('T')[0]`). New sessions write the local date.
   * Readers must use `sessionDayKey()` which prefers `timestamp`.
   */
  date: string;
  /** Focus minutes credited (the configured focus duration). */
  minutes: number;
  /** Subject id, or '' for "Sin materia". May reference a deleted subject. */
  subject: string;
  /** ISO-8601 instant of completion. */
  timestamp: string;
}

/** Legacy key: `oc_subjects` (array). */
export interface Subject {
  /** Legacy: `Date.now().toString()`; demo subjects use `demo1..3`. */
  id: string;
  name: string;
  /** Hex colour `#rrggbb`. */
  color: string;
  /** Emoji icon. */
  icon: string;
  /**
   * Cached counters kept for legacy compatibility only. The new app
   * derives these from sessions (see `domain/stats.ts`) and re-syncs the
   * cache whenever sessions change.
   */
  totalMinutes?: number;
  sessions?: number;
  createdAt?: string;
}

/** Brain-dump note. Legacy key: `oc_notes` (array). */
export interface DumpNote {
  id: string;
  text: string;
  /** Epoch milliseconds (number) in legacy data. */
  timestamp: number;
  pinned: boolean;
  explore: boolean;
  completed: boolean;
}

export type ExamStatus = 'pending' | 'approved' | 'failed';

/** Legacy key: `oc_exams` (array). */
export interface Exam {
  /** `ex_<epoch>` */
  id: string;
  title: string;
  /** '' when no subject selected. */
  subjectId: string;
  desc: string;
  /** `YYYY-MM-DD` wall-clock date in the selected exam timezone. */
  date: string;
  /** `HH:MM` wall-clock time, or '' (treated as 23:59). */
  time: string;
  /** One of EXAM_TYPES or a custom label. */
  type: string;
  status: ExamStatus;
  /** Legacy stores the raw <input type=number> string, or null. */
  grade: string | number | null;
  createdAt?: string;
}

/** Legacy key: `oc_exam_notes` (array). */
export interface ExamNote {
  /** `en_<epoch>` */
  id: string;
  text: string;
  createdAt: string;
}

export type PresetId = 'popular' | 'medium' | 'extended' | 'custom';

/** Legacy key: `oc_settings` (object). */
export interface Settings {
  /** Legacy duplicate of `theme`. Kept in sync for compatibility. */
  mode: string;
  /** Theme key (see THEMES). Unknown values fall back to 'mercedes'. */
  theme: string;
  autostart: boolean;
  animations: boolean;
  glow: boolean;
  selectedBg: string;
  focusMin: number;
  breakMin: number;
  longBreakMin: number;
  preset: PresetId;
  soundEnabled: boolean;
  /** 0..1 */
  volume: number;
  showQuotes: boolean;
  customQuotes: string[];
  lastSubject?: string;
  /** IANA zone or 'auto'. */
  examTimezone?: string;
  /**
   * NEW (additive, optional): focus blocks per long-break cycle.
   * The legacy app kept this in memory only (reset to 4 on reload).
   */
  maxCycles?: number;
}

/**
 * Legacy key: `oc_stats`. A denormalised cache that the legacy app
 * mutated incrementally. The new app treats sessions as the single source
 * of truth and only writes this object back (re-derived) so that the
 * legacy HTML still shows consistent values if it is reopened.
 */
export interface LegacyStats {
  totalMinutes: number;
  totalSessions: number;
  streak: number;
  longestStreak?: number;
  lastStudyDate: string;
  xp: number;
  level: number;
  focusScore: number;
  weekData: number[];
  heatmap: Record<string, number>;
  sessionHistory: unknown[];
}

/** Everything the app persists, minus the derived `oc_stats` cache. */
export interface AppData {
  sessions: Session[];
  subjects: Subject[];
  notes: DumpNote[];
  settings: Settings;
  /** Unlocked achievement ids. Legacy key: `oc_achievements`. */
  achievements: string[];
  exams: Exam[];
  examNotes: ExamNote[];
}

export type TimerPhase = 'focus' | 'break' | 'longbreak';
