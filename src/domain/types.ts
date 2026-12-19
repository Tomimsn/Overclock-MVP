/**
 * Domain model for OVERCLOCK.
 *
 * Every persisted shape below mirrors the legacy `overclock_exams.html`
 * localStorage format (keys `oc_*`). New fields are strictly optional and
 * additive so existing backups and localStorage payloads stay 100% compatible.
 */

/** A completed focus block. Legacy key: `oc_sessions` (array). */
export interface Session {
  /** Legacy: `Date.now()` at completion (number). */
  id: number | string;
  /** Calendar day key `YYYY-MM-DD`. */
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
  id: string;
  name: string;
  /** Hex colour `#rrggbb`. */
  color: string;
  /** Emoji icon. */
  icon: string;
  /** Cached counters kept for legacy compatibility only. */
  totalMinutes?: number;
  sessions?: number;
  createdAt?: string;
}

/** Brain-dump note. Legacy key: `oc_notes` (array). */
export interface DumpNote {
  id: string;
  text: string;
  /** Original creation epoch ms — NEVER reset when editing; `0` denotes missing/invalid timestamp. */
  timestamp: number;
  /** Last modification epoch ms (optional, display only — NEVER used for expiration). */
  updatedAt?: number;
  pinned: boolean;
  explore: boolean;
  completed: boolean;
  /** Soft-deletion epoch ms when moved to lightweight recovery trash. Undefined when active. */
  deletedAt?: number;
  /** Origin of soft-deletion ('auto-cleanup' | 'manual'). */
  deletedReason?: 'auto-cleanup' | 'manual';
}

export type TodoPriority = 'low' | 'normal' | 'high';
export type TodoStatus = 'pending' | 'completed';
export type TodoViewFilter = 'all' | 'today' | 'upcoming' | 'completed';

/** Personal actionable To-Do task. Storage key: `oc_todos` (array). */
export interface TodoTask {
  id: string;
  title: string;
  description: string;
  /** Optional local calendar due date `YYYY-MM-DD`, or `''` when unset. */
  dueDate: string;
  priority: TodoPriority;
  status: TodoStatus;
  /** Optional associated subject id (`''` when unassociated). */
  subjectId: string;
  /** Original creation ISO-8601 timestamp. */
  createdAt: string;
  /** Last update ISO-8601 timestamp. */
  updatedAt: string;
  /** Completion ISO-8601 timestamp, or `null` while pending. */
  completedAt: string | null;
  /** Source Brain Dump note id when converted (prevents unintended duplicate conversion). */
  sourceDumpNoteId?: string;
}

export type ExamStatus = 'pending' | 'prepared' | 'completed' | 'approved' | 'failed';

/** Legacy key: `oc_exams` (array). */
export interface Exam {
  id: string;
  title: string;
  subjectId: string;
  desc: string;
  date: string;
  time: string;
  type: string;
  status: ExamStatus;
  grade: string | number | null;
  createdAt?: string;
}

/** Legacy key: `oc_exam_notes` (array). */
export interface ExamNote {
  id: string;
  text: string;
  createdAt: string;
}

export type PresetId = 'popular' | 'medium' | 'extended' | 'custom';

export type TimerDesignId =
  | 'racing-gauge'
  | 'telemetry-ring'
  | 'pit-wall'
  | 'digital-racing'
  | 'performance-arc'
  | 'hybrid-cockpit';

export type StartSoundId =
  | 'pulse-chime'
  | 'telemetry-ping'
  | 'pit-release'
  | 'glass-tap'
  | 'cyber-lock';

export type CompletionSoundId =
  | 'apex-horn'
  | 'sector-beacon'
  | 'checkered-fanfare'
  | 'radar-klaxon'
  | 'chrono-bell';

export interface CustomThemeConfig {
  /** Stable identifier (`custom_theme_<timestamp>_<rand>`). */
  id: string;
  name: string;
  bg: string;
  bg2: string;
  bg3: string;
  accent: string;
  accent2: string;
  text: string;
  text2: string;
  border: string;
  /** 0..100 accent glow intensity (maps to alpha 0..0.32). */
  glowIntensity: number;
  /** 65..100 panel opacity percentage. */
  panelOpacity: number;
  /** Optional custom CSS gradient for the top livery stripe. */
  gradient?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomBackgroundMeta {
  /** Unique id (`custom_bg_<timestamp>_<rand>`). */
  id: string;
  /** User-facing name shown in the gallery. */
  label: string;
  /** `'upload'` stores binary image Blob in IndexedDB; `'url'` references an external http(s) image. */
  source: 'upload' | 'url';
  /** Present when `source === 'url'`. */
  url?: string;
  /** MIME type for uploaded images (`image/png`, `image/jpeg`, `image/webp`, etc.). */
  mimeType?: string;
  createdAt: string;
}

/** Legacy key: `oc_settings` (object). */
export interface Settings {
  /** Legacy duplicate of `theme`. Kept in sync for compatibility. */
  mode: string;
  /** Theme key (see THEMES). Unknown values fall back to 'mercedes'. */
  theme: string;
  autostart: boolean;
  animations: boolean;
  glow: boolean;
  /** Built-in background ID or custom background ID (`custom_bg_*`). */
  selectedBg: string;
  focusMin: number;
  breakMin: number;
  longBreakMin: number;
  preset: PresetId;
  /** Master/legacy sound flag kept synced with granular start/completion flags. */
  soundEnabled: boolean;
  /** Procedural audio: enable Pomodoro start sound. */
  startSoundEnabled?: boolean;
  /** Procedural audio: enable Pomodoro completion alarm. */
  completionSoundEnabled?: boolean;
  /** Procedural audio: selected start sound variation. */
  startSoundId?: StartSoundId;
  /** Procedural audio: selected completion alarm variation. */
  completionSoundId?: CompletionSoundId;
  /** Procedural audio: repeat completion alarm until stopped by user. */
  alarmRepeat?: boolean;
  /** 0..1 */
  volume: number;
  showQuotes: boolean;
  customQuotes: string[];
  /** Custom background gallery metadata (uploaded blobs live in IndexedDB). */
  customBackgrounds?: CustomBackgroundMeta[];
  /** User-created custom themes persisted locally (strictly separate from built-in themes). */
  customThemes?: CustomThemeConfig[];
  lastSubject?: string;
  /** IANA zone or 'auto'. */
  examTimezone?: string;
  /** Focus blocks per long-break cycle (1..10). */
  maxCycles?: number;
  /** Configured daily study goal in minutes (15..720). Defaults to 120 (2h). */
  dailyGoalMinutes?: number;
  /** Selected visual timer design in /session. Defaults to 'telemetry-ring'. */
  timerDesign?: TimerDesignId;
  /**
   * Automatic cleanup retention for unpinned Brain Dump notes (in days).
   * Defaults to 7. `null` disables automatic expiration ("Never").
   */
  dumpRetentionDays?: number | null;
}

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

export interface AppData {
  sessions: Session[];
  subjects: Subject[];
  notes: DumpNote[];
  todos: TodoTask[];
  settings: Settings;
  achievements: string[];
  exams: Exam[];
  examNotes: ExamNote[];
}

export type TimerPhase = 'focus' | 'break' | 'longbreak';
