/**
 * Isolated persistence layer for OVERCLOCK.
 *
 * Rules:
 * - React components NEVER access `localStorage` directly.
 * - Preserves all 8 `oc_*` keys from the original HTML application.
 * - Normalizes & validates loaded data via Zod schemas so corrupt entries
 *   never crash the app.
 * - Syncs derived `oc_stats` and `subject.totalMinutes/sessions` on write
 *   so the legacy HTML remains compatible if reopened.
 */
import { z } from 'zod';
import { DEFAULT_SETTINGS } from '@/domain/constants';
import {
  dumpNoteSchema,
  examNoteSchema,
  examSchema,
  normalizeSettings,
  sessionSchema,
  subjectSchema,
  todoTaskSchema,
} from '@/domain/schemas';
import { deriveAllStats, type DerivedTelemetry, toLegacyStats } from '@/domain/stats';
import type {
  AppData,
  DumpNote,
  Exam,
  ExamNote,
  Session,
  Settings,
  Subject,
  TodoTask,
} from '@/domain/types';
import { STORAGE_KEYS } from './keys';

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StorageRepository {
  loadAll(): AppData;
  saveSessions(sessions: Session[], subjects: Subject[], precomputed?: DerivedTelemetry): void;
  saveSubjects(subjects: Subject[]): void;
  saveNotes(notes: DumpNote[]): void;
  saveTodos(todos: TodoTask[]): void;
  saveSettings(settings: Settings): void;
  saveAchievements(achievements: string[]): void;
  saveExams(exams: Exam[]): void;
  saveExamNotes(examNotes: ExamNote[]): void;
  saveAll(data: AppData): void;
}

function safeReadJson(backend: StorageBackend | null, key: string): unknown {
  if (!backend) return null;
  try {
    const raw = backend.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function safeWriteJson(backend: StorageBackend | null, key: string, value: unknown): void {
  if (!backend) return;
  backend.setItem(key, JSON.stringify(value));
}

function parseList<T>(raw: unknown, schema: z.ZodType<T>): T[] {
  if (!Array.isArray(raw)) return [];
  const items: T[] = [];
  for (const entry of raw) {
    const res = schema.safeParse(entry);
    if (res.success) items.push(res.data);
  }
  return items;
}

export function createEmptyAppData(): AppData {
  return {
    sessions: [],
    subjects: [],
    notes: [],
    todos: [],
    settings: { ...DEFAULT_SETTINGS, customQuotes: [] },
    achievements: [],
    exams: [],
    examNotes: [],
  };
}

export function createStorageRepository(backend: StorageBackend | null): StorageRepository {
  const syncDerivedLegacyFields = (
    sessions: Session[],
    subjects: Subject[],
    precomputed?: DerivedTelemetry,
  ) => {
    const derived = precomputed ?? deriveAllStats(sessions, subjects);
    const legacyStats = toLegacyStats(derived);
    safeWriteJson(backend, STORAGE_KEYS.stats, legacyStats);

    // Keep legacy cached counters on subjects consistent with sessions
    const syncedSubjects = subjects.map((subj) => {
      const st = derived.subjectStats[subj.id];
      return {
        ...subj,
        totalMinutes: st?.totalMinutes ?? 0,
        sessions: st?.sessions ?? 0,
      };
    });
    safeWriteJson(backend, STORAGE_KEYS.subjects, syncedSubjects);
  };

  return {
    loadAll(): AppData {
      if (!backend) return createEmptyAppData();

      const sessions = parseList(safeReadJson(backend, STORAGE_KEYS.sessions), sessionSchema) as Session[];
      const subjects = parseList(safeReadJson(backend, STORAGE_KEYS.subjects), subjectSchema) as Subject[];
      const notes = parseList(safeReadJson(backend, STORAGE_KEYS.notes), dumpNoteSchema) as DumpNote[];
      const todos = parseList(safeReadJson(backend, STORAGE_KEYS.todos), todoTaskSchema) as TodoTask[];
      const exams = parseList(safeReadJson(backend, STORAGE_KEYS.exams), examSchema) as Exam[];
      const examNotes = parseList(safeReadJson(backend, STORAGE_KEYS.examNotes), examNoteSchema) as ExamNote[];

      const rawAchievements = safeReadJson(backend, STORAGE_KEYS.achievements);
      const achievements = Array.isArray(rawAchievements)
        ? Array.from(
            new Set(rawAchievements.filter((a): a is string => typeof a === 'string' && a.length > 0)),
          )
        : [];

      const rawSettings = safeReadJson(backend, STORAGE_KEYS.settings);
      const settings = normalizeSettings(rawSettings);

      return {
        sessions,
        subjects,
        notes,
        todos,
        settings,
        achievements,
        exams,
        examNotes,
      };
    },

    saveSessions(sessions: Session[], subjects: Subject[], precomputed?: DerivedTelemetry): void {
      safeWriteJson(backend, STORAGE_KEYS.sessions, sessions);
      syncDerivedLegacyFields(sessions, subjects, precomputed);
    },

    saveSubjects(subjects: Subject[]): void {
      safeWriteJson(backend, STORAGE_KEYS.subjects, subjects);
    },

    saveNotes(notes: DumpNote[]): void {
      safeWriteJson(backend, STORAGE_KEYS.notes, notes);
    },

    saveTodos(todos: TodoTask[]): void {
      safeWriteJson(backend, STORAGE_KEYS.todos, todos);
    },

    saveSettings(settings: Settings): void {
      safeWriteJson(backend, STORAGE_KEYS.settings, settings);
    },

    saveAchievements(achievements: string[]): void {
      safeWriteJson(backend, STORAGE_KEYS.achievements, achievements);
    },

    saveExams(exams: Exam[]): void {
      safeWriteJson(backend, STORAGE_KEYS.exams, exams);
    },

    saveExamNotes(examNotes: ExamNote[]): void {
      safeWriteJson(backend, STORAGE_KEYS.examNotes, examNotes);
    },

    saveAll(data: AppData): void {
      safeWriteJson(backend, STORAGE_KEYS.sessions, data.sessions);
      safeWriteJson(backend, STORAGE_KEYS.notes, data.notes);
      safeWriteJson(backend, STORAGE_KEYS.todos, data.todos);
      safeWriteJson(backend, STORAGE_KEYS.settings, data.settings);
      safeWriteJson(backend, STORAGE_KEYS.achievements, data.achievements);
      safeWriteJson(backend, STORAGE_KEYS.exams, data.exams);
      safeWriteJson(backend, STORAGE_KEYS.examNotes, data.examNotes);
      syncDerivedLegacyFields(data.sessions, data.subjects);
    },
  };
}

let browserRepo: StorageRepository | null = null;

export function getBrowserRepository(): StorageRepository {
  if (typeof window === 'undefined') {
    return createStorageRepository(null);
  }
  if (!browserRepo) {
    browserRepo = createStorageRepository(window.localStorage);
  }
  return browserRepo;
}
