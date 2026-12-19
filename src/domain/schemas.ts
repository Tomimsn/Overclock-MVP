/**
 * Zod validation schemas for persisted data and JSON backup import/export.
 */
import { z } from 'zod';
import {
  DEFAULT_DUMP_RETENTION_DAYS,
  DUMP_CUSTOM_RETENTION_LIMITS,
  normalizeDumpRetentionDays,
} from './brain-dump';
import {
  BACKGROUNDS,
  DAILY_GOAL_LIMITS,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_DAILY_GOAL_MINUTES,
  DEFAULT_MAX_CYCLES,
  DEFAULT_SETTINGS,
  DEFAULT_SUBJECT_ICON,
  DEFAULT_TIMER_DESIGN,
  resolveTheme,
  SUBJECT_COLORS,
} from './constants';
import type {
  AppData,
  CustomBackgroundMeta,
  CustomThemeConfig,
  DumpNote,
  Exam,
  ExamNote,
  Session,
  Settings,
  Subject,
  TodoTask,
} from './types';

export const BACKUP_VERSION = '1.0.0';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_BG_IDS = new Set(BACKGROUNDS.map((b) => b.id));
const CUSTOM_BG_ID_RE = /^custom_bg_[a-zA-Z0-9_-]{4,64}$/;
const CUSTOM_THEME_ID_RE = /^custom_theme_[a-zA-Z0-9_-]{4,64}$/;

export const customThemeSchema = z.object({
  id: z.string().regex(CUSTOM_THEME_ID_RE),
  name: z.string().trim().min(1).max(48),
  bg: z.string().regex(HEX_COLOR_RE),
  bg2: z.string().regex(HEX_COLOR_RE),
  bg3: z.string().regex(HEX_COLOR_RE),
  accent: z.string().regex(HEX_COLOR_RE),
  accent2: z.string().regex(HEX_COLOR_RE),
  text: z.string().regex(HEX_COLOR_RE),
  text2: z.string().regex(HEX_COLOR_RE),
  border: z.string().regex(HEX_COLOR_RE),
  glowIntensity: z.number().finite().min(0).max(100).catch(45),
  panelOpacity: z.number().finite().min(65).max(100).catch(94),
  gradient: z.string().max(240).optional(),
  createdAt: z.string().catch(() => new Date().toISOString()),
  updatedAt: z.string().catch(() => new Date().toISOString()),
});

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const startSoundIdSchema = z
  .enum(['pulse-chime', 'telemetry-ping', 'pit-release', 'glass-tap', 'cyber-lock'])
  .catch(DEFAULT_AUDIO_SETTINGS.startSoundId);

export const completionSoundIdSchema = z
  .enum(['apex-horn', 'sector-beacon', 'checkered-fanfare', 'radar-klaxon', 'chrono-bell'])
  .catch(DEFAULT_AUDIO_SETTINGS.completionSoundId);

export const customBackgroundSchema = z
  .object({
    id: z.string().regex(CUSTOM_BG_ID_RE),
    label: z.string().trim().min(1).max(80),
    source: z.enum(['upload', 'url']),
    url: z.string().max(2048).optional(),
    mimeType: z.string().max(64).optional(),
    createdAt: z.string().catch(() => new Date().toISOString()),
  })
  .refine((bg) => (bg.source === 'url' ? Boolean(bg.url && isSafeHttpUrl(bg.url)) : true), {
    message: 'Invalid URL background',
  });

export const sessionSchema = z.object({
  id: z.union([z.number(), z.string()]),
  date: z.string().min(1),
  minutes: z.number().finite().positive().max(1440),
  subject: z.string().optional().default(''),
  timestamp: z.string().optional().default(''),
});

export const subjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  color: z
    .string()
    .refine((c) => HEX_COLOR_RE.test(c), { message: 'Invalid hex color' })
    .catch(SUBJECT_COLORS[0]),
  icon: z.string().min(1).max(16).catch(DEFAULT_SUBJECT_ICON),
  totalMinutes: z.number().finite().nonnegative().optional(),
  sessions: z.number().finite().nonnegative().optional(),
  createdAt: z.string().optional(),
});

export const dumpNoteSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(2000),
  // Missing or invalid timestamps safely normalize to 0 (sentinel: never treated as expired)
  timestamp: z.number().finite().catch(0),
  updatedAt: z.number().finite().optional().catch(undefined),
  pinned: z.boolean().catch(false),
  explore: z.boolean().catch(false),
  completed: z.boolean().catch(false),
  deletedAt: z.number().finite().optional().catch(undefined),
  deletedReason: z.enum(['auto-cleanup', 'manual']).optional().catch(undefined),
});

export const todoPrioritySchema = z.enum(['low', 'normal', 'high']).catch('normal');
export const todoStatusSchema = z.enum(['pending', 'completed']).catch('pending');

export const todoTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).catch(''),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .catch(''),
  priority: todoPrioritySchema,
  status: todoStatusSchema,
  subjectId: z.string().catch(''),
  createdAt: z
    .string()
    .min(1)
    .catch(() => new Date().toISOString()),
  updatedAt: z
    .string()
    .min(1)
    .catch(() => new Date().toISOString()),
  completedAt: z.union([z.string(), z.null()]).catch(null),
  sourceDumpNoteId: z.string().min(1).optional().catch(undefined),
});

export const examStatusSchema = z
  .enum(['pending', 'prepared', 'completed', 'approved', 'failed'])
  .catch('pending');

export const examSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  subjectId: z.string().catch(''),
  desc: z.string().max(1000).catch(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().max(10).catch(''),
  type: z.string().trim().min(1).max(80).catch('Parcial'),
  status: examStatusSchema,
  grade: z.union([z.string(), z.number(), z.null()]).catch(null),
  createdAt: z.string().optional(),
});

export const examNoteSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(5000),
  createdAt: z.string().catch(() => new Date().toISOString()),
});

export const presetSchema = z.enum(['popular', 'medium', 'extended', 'custom']).catch('popular');

export const timerDesignSchema = z
  .enum([
    'racing-gauge',
    'telemetry-ring',
    'pit-wall',
    'digital-racing',
    'performance-arc',
    'hybrid-cockpit',
  ])
  .catch(DEFAULT_TIMER_DESIGN);

export const settingsSchema = z
  .object({
    mode: z.string().optional(),
    theme: z.string().optional(),
    autostart: z.boolean().optional(),
    animations: z.boolean().optional(),
    glow: z.boolean().optional(),
    selectedBg: z.string().optional(),
    focusMin: z.number().finite().min(1).max(180).optional(),
    breakMin: z.number().finite().min(1).max(60).optional(),
    longBreakMin: z.number().finite().min(1).max(90).optional(),
    preset: presetSchema.optional(),
    soundEnabled: z.boolean().optional(),
    startSoundEnabled: z.boolean().optional(),
    completionSoundEnabled: z.boolean().optional(),
    startSoundId: startSoundIdSchema.optional(),
    completionSoundId: completionSoundIdSchema.optional(),
    alarmRepeat: z.boolean().optional(),
    volume: z.number().finite().min(0).max(1).optional(),
    showQuotes: z.boolean().optional(),
    customQuotes: z.array(z.string().max(500)).optional(),
    customBackgrounds: z.array(z.unknown()).optional(),
    customThemes: z.array(z.unknown()).optional(),
    lastSubject: z.string().optional(),
    examTimezone: z.string().optional(),
    maxCycles: z.number().int().min(1).max(10).optional(),
    dailyGoalMinutes: z
      .number()
      .finite()
      .min(DAILY_GOAL_LIMITS.min)
      .max(DAILY_GOAL_LIMITS.max)
      .optional(),
    timerDesign: timerDesignSchema.optional(),
    dumpRetentionDays: z
      .union([
        z
          .number()
          .finite()
          .min(DUMP_CUSTOM_RETENTION_LIMITS.min)
          .max(DUMP_CUSTOM_RETENTION_LIMITS.max),
        z.null(),
      ])
      .optional()
      .catch(undefined),
  })
  .passthrough();

export function normalizeSettings(raw: unknown): Settings {
  const parsed = settingsSchema.safeParse(raw);
  const input = parsed.success ? parsed.data : {};

  const customThemes: CustomThemeConfig[] = [];
  if (Array.isArray(input.customThemes)) {
    const seen = new Set<string>();
    for (const item of input.customThemes) {
      const res = customThemeSchema.safeParse(item);
      if (res.success && !seen.has(res.data.id)) {
        seen.add(res.data.id);
        customThemes.push(res.data);
      }
    }
  }

  const resolvedTheme = resolveTheme(input.theme ?? input.mode, customThemes);

  const customBackgrounds: CustomBackgroundMeta[] = [];
  if (Array.isArray(input.customBackgrounds)) {
    const seen = new Set<string>();
    for (const item of input.customBackgrounds) {
      const res = customBackgroundSchema.safeParse(item);
      if (res.success && !seen.has(res.data.id)) {
        seen.add(res.data.id);
        customBackgrounds.push(res.data);
      }
    }
  }

  const validCustomIds = new Set(customBackgrounds.map((bg) => bg.id));
  const rawBg = input.selectedBg;
  const selectedBg =
    rawBg && (VALID_BG_IDS.has(rawBg) || validCustomIds.has(rawBg))
      ? rawBg
      : DEFAULT_SETTINGS.selectedBg;

  const legacySound = input.soundEnabled ?? DEFAULT_AUDIO_SETTINGS.soundEnabled;
  const startSoundEnabled = input.startSoundEnabled ?? legacySound;
  const completionSoundEnabled = input.completionSoundEnabled ?? legacySound;
  const soundEnabled = startSoundEnabled || completionSoundEnabled;

  return {
    mode: resolvedTheme.key,
    theme: resolvedTheme.key,
    autostart: input.autostart ?? DEFAULT_SETTINGS.autostart,
    animations: input.animations ?? DEFAULT_SETTINGS.animations,
    glow: input.glow ?? DEFAULT_SETTINGS.glow,
    selectedBg,
    focusMin: input.focusMin ?? DEFAULT_SETTINGS.focusMin,
    breakMin: input.breakMin ?? DEFAULT_SETTINGS.breakMin,
    longBreakMin: input.longBreakMin ?? DEFAULT_SETTINGS.longBreakMin,
    preset: input.preset ?? DEFAULT_SETTINGS.preset,
    soundEnabled,
    startSoundEnabled,
    completionSoundEnabled,
    startSoundId: input.startSoundId ?? DEFAULT_AUDIO_SETTINGS.startSoundId,
    completionSoundId: input.completionSoundId ?? DEFAULT_AUDIO_SETTINGS.completionSoundId,
    alarmRepeat: input.alarmRepeat ?? DEFAULT_AUDIO_SETTINGS.alarmRepeat,
    volume: input.volume ?? DEFAULT_AUDIO_SETTINGS.volume,
    showQuotes: input.showQuotes ?? DEFAULT_SETTINGS.showQuotes,
    customQuotes: input.customQuotes ?? [...DEFAULT_SETTINGS.customQuotes],
    customBackgrounds,
    customThemes,
    lastSubject: input.lastSubject ?? DEFAULT_SETTINGS.lastSubject,
    examTimezone: input.examTimezone ?? DEFAULT_SETTINGS.examTimezone,
    maxCycles: input.maxCycles ?? DEFAULT_MAX_CYCLES,
    dailyGoalMinutes:
      input.dailyGoalMinutes !== undefined
        ? Math.round(input.dailyGoalMinutes)
        : DEFAULT_DAILY_GOAL_MINUTES,
    timerDesign: input.timerDesign ?? DEFAULT_TIMER_DESIGN,
    dumpRetentionDays:
      input.dumpRetentionDays === undefined
        ? DEFAULT_DUMP_RETENTION_DAYS
        : normalizeDumpRetentionDays(input.dumpRetentionDays),
  };
}

function parseArraySafe<T>(raw: unknown, schema: z.ZodType<T>): { items: T[]; dropped: number } {
  if (!Array.isArray(raw)) return { items: [], dropped: 0 };
  const items: T[] = [];
  let dropped = 0;
  for (const entry of raw) {
    const res = schema.safeParse(entry);
    if (res.success) {
      items.push(res.data);
    } else {
      dropped += 1;
    }
  }
  return { items, dropped };
}

export interface ParsedBackup {
  data: AppData;
  version: string;
  exportedAt: string;
  versionMismatch: boolean;
  versionNote: string;
  droppedItems: number;
}

export type BackupParseResult =
  | { ok: true; backup: ParsedBackup }
  | { ok: false; error: string };

export function parseBackupJson(rawText: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Archivo inválido: el contenido no es JSON válido.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Estructura inválida: se esperaba un objeto JSON.' };
  }

  const obj = parsed as Record<string, unknown>;
  let rawData: Record<string, unknown>;
  let version = '?';
  let exportedAt = '(desconocido)';
  let versionMismatch = false;
  let versionNote = '';

  if (
    typeof obj.version === 'string' &&
    obj.data &&
    typeof obj.data === 'object' &&
    !Array.isArray(obj.data)
  ) {
    version = obj.version;
    exportedAt = typeof obj.exportedAt === 'string' ? obj.exportedAt : '(desconocido)';
    rawData = obj.data as Record<string, unknown>;

    const incomingMajor = Number.parseInt(version.split('.')[0] || '1', 10);
    const currentMajor = Number.parseInt(BACKUP_VERSION.split('.')[0], 10);
    if (incomingMajor !== currentMajor) {
      versionMismatch = true;
      versionNote = `Versión del backup: ${version} — Versión actual: ${BACKUP_VERSION}. Los campos faltantes usarán valores predeterminados.`;
    }
  } else if (obj.sessions !== undefined || obj.subjects !== undefined) {
    version = 'legacy';
    exportedAt = typeof obj.exported === 'string' ? obj.exported : '(desconocido)';
    rawData = obj;
    versionMismatch = true;
    versionNote =
      'Formato legado detectado (sin versión). Los datos serán importados con compatibilidad hacia atrás.';
  } else {
    return {
      ok: false,
      error: 'Estructura inválida: el archivo no parece un backup de OVERCLOCK.',
    };
  }

  const requiredKeys = ['sessions', 'subjects', 'settings'] as const;
  const missing = requiredKeys.filter((k) => rawData[k] === undefined);
  if (missing.length > 0) {
    return {
      ok: false,
      error: `Backup incompleto: faltan campos requeridos (${missing.join(', ')}).`,
    };
  }

  const sessionsRes = parseArraySafe(rawData.sessions, sessionSchema);
  const subjectsRes = parseArraySafe(rawData.subjects, subjectSchema);
  const notesRes = parseArraySafe(rawData.notes, dumpNoteSchema);
  const todosRes = parseArraySafe(rawData.todos, todoTaskSchema);
  const examsRes = parseArraySafe(rawData.exams, examSchema);
  const examNotesRes = parseArraySafe(rawData.examNotes, examNoteSchema);

  const achievements = Array.isArray(rawData.achievements)
    ? rawData.achievements.filter((a): a is string => typeof a === 'string' && a.length > 0)
    : [];

  const settings = normalizeSettings(rawData.settings);

  const droppedItems =
    sessionsRes.dropped +
    subjectsRes.dropped +
    notesRes.dropped +
    todosRes.dropped +
    examsRes.dropped +
    examNotesRes.dropped;

  return {
    ok: true,
    backup: {
      data: {
        sessions: sessionsRes.items as Session[],
        subjects: subjectsRes.items as Subject[],
        notes: notesRes.items as DumpNote[],
        todos: todosRes.items as TodoTask[],
        settings,
        achievements: Array.from(new Set(achievements)),
        exams: examsRes.items as Exam[],
        examNotes: examNotesRes.items as ExamNote[],
      },
      version,
      exportedAt,
      versionMismatch,
      versionNote,
      droppedItems,
    },
  };
}

function dedupeByKey<T>(base: T[], incoming: T[], keyOf: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of base) map.set(keyOf(item), item);
  for (const item of incoming) {
    const key = keyOf(item);
    if (!map.has(key)) map.set(key, item);
  }
  return Array.from(map.values());
}

export function mergeAppData(current: AppData, incoming: AppData): AppData {
  const mergedCustomBgs = dedupeByKey(
    current.settings.customBackgrounds ?? [],
    incoming.settings.customBackgrounds ?? [],
    (b) => b.id,
  );
  const mergedCustomThemes = dedupeByKey(
    current.settings.customThemes ?? [],
    incoming.settings.customThemes ?? [],
    (t) => t.id,
  );
  return {
    sessions: dedupeByKey(current.sessions, incoming.sessions, (s) => `${s.id}::${s.timestamp}`),
    subjects: dedupeByKey(current.subjects, incoming.subjects, (s) => s.id),
    notes: dedupeByKey(current.notes, incoming.notes, (n) => n.id),
    todos: dedupeByKey(current.todos, incoming.todos, (t) => t.id),
    exams: dedupeByKey(current.exams, incoming.exams, (e) => e.id),
    examNotes: dedupeByKey(current.examNotes, incoming.examNotes, (n) => n.id),
    achievements: Array.from(new Set([...current.achievements, ...incoming.achievements])),
    settings: {
      ...current.settings,
      customBackgrounds: mergedCustomBgs,
      customThemes: mergedCustomThemes,
      customQuotes: Array.from(
        new Set([...current.settings.customQuotes, ...incoming.settings.customQuotes]),
      ),
    },
  };
}
