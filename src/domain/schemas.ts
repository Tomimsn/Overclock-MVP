/**
 * Zod validation schemas for persisted data and JSON backup import/export.
 *
 * Security & compatibility goals:
 * - Strict type validation for user-controlled imports (prevents malformed payloads,
 *   prototype pollution keys, invalid hex colors, negative durations).
 * - Full backward compatibility with:
 *   1. Versioned v1.0.0 backup envelope (`{ version, appName, exportedAt, data }`)
 *   2. Legacy pre-v1 flat backup (`{ sessions, subjects, notes, stats, settings, achievements }`)
 *   3. Real user backup `overclock_backup_2026-12-11.json` (including legacy `theme: "deep-focus"`).
 */
import { z } from 'zod';
import {
  BACKGROUNDS,
  DEFAULT_MAX_CYCLES,
  DEFAULT_SETTINGS,
  DEFAULT_SUBJECT_ICON,
  resolveTheme,
  SUBJECT_COLORS,
} from './constants';
import type { AppData, DumpNote, Exam, ExamNote, Session, Settings, Subject } from './types';

export const BACKUP_VERSION = '1.0.0';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_BG_IDS = new Set(BACKGROUNDS.map((b) => b.id));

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
  timestamp: z.number().finite().catch(() => Date.now()),
  pinned: z.boolean().catch(false),
  explore: z.boolean().catch(false),
  completed: z.boolean().catch(false),
});

export const examStatusSchema = z.enum(['pending', 'approved', 'failed']).catch('pending');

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
    volume: z.number().finite().min(0).max(1).optional(),
    showQuotes: z.boolean().optional(),
    customQuotes: z.array(z.string().max(500)).optional(),
    lastSubject: z.string().optional(),
    examTimezone: z.string().optional(),
    maxCycles: z.number().int().min(1).max(10).optional(),
  })
  .passthrough();

export function normalizeSettings(raw: unknown): Settings {
  const parsed = settingsSchema.safeParse(raw);
  const input = parsed.success ? parsed.data : {};

  const resolvedTheme = resolveTheme(input.theme ?? input.mode);
  const selectedBg =
    input.selectedBg && VALID_BG_IDS.has(input.selectedBg)
      ? input.selectedBg
      : DEFAULT_SETTINGS.selectedBg;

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
    soundEnabled: input.soundEnabled ?? DEFAULT_SETTINGS.soundEnabled,
    volume: input.volume ?? DEFAULT_SETTINGS.volume,
    showQuotes: input.showQuotes ?? DEFAULT_SETTINGS.showQuotes,
    customQuotes: input.customQuotes ?? [...DEFAULT_SETTINGS.customQuotes],
    lastSubject: input.lastSubject ?? DEFAULT_SETTINGS.lastSubject,
    examTimezone: input.examTimezone ?? DEFAULT_SETTINGS.examTimezone,
    maxCycles: input.maxCycles ?? DEFAULT_MAX_CYCLES,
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

/**
 * Parses and validates an imported JSON string against both v1.0.0 versioned
 * envelopes and legacy flat backups.
 */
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
    examsRes.dropped +
    examNotesRes.dropped;

  return {
    ok: true,
    backup: {
      data: {
        sessions: sessionsRes.items as Session[],
        subjects: subjectsRes.items as Subject[],
        notes: notesRes.items as DumpNote[],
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

/**
 * Merges incoming backup data with current data without overwriting existing records.
 * Deduplicates by item ID (and session timestamp fallback).
 */
export function mergeAppData(current: AppData, incoming: AppData): AppData {
  return {
    sessions: dedupeByKey(current.sessions, incoming.sessions, (s) => `${s.id}::${s.timestamp}`),
    subjects: dedupeByKey(current.subjects, incoming.subjects, (s) => s.id),
    notes: dedupeByKey(current.notes, incoming.notes, (n) => n.id),
    exams: dedupeByKey(current.exams, incoming.exams, (e) => e.id),
    examNotes: dedupeByKey(current.examNotes, incoming.examNotes, (n) => n.id),
    achievements: Array.from(new Set([...current.achievements, ...incoming.achievements])),
    settings: {
      ...current.settings,
      customQuotes: Array.from(
        new Set([...current.settings.customQuotes, ...incoming.settings.customQuotes]),
      ),
    },
  };
}
