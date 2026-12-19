/**
 * Pure Brain Dump lifecycle & automatic cleanup engine.
 *
 * Design rules:
 * - Zero background intervals or polling: runs strictly on app init / Brain Dump open / user trigger.
 * - Default retention: 7 days for UNPINNED notes (`null` = Never auto-delete).
 * - PINNED notes are NEVER automatically deleted, regardless of age or retention setting.
 * - Expiration is calculated strictly from the original creation `timestamp` (never `updatedAt`).
 * - Missing, NaN, zero, or pre-2000 timestamps are treated as invalid and NEVER auto-deleted.
 * - Lightweight soft-deletion (`deletedAt`) provides a 7-day recovery trash in the existing
 *   `oc_notes` array with zero extra storage duplication, purging expired trash items lazily.
 * - Strictly idempotent: running cleanup repeatedly returns the exact same array reference
 *   when nothing qualifies, preventing redundant React state updates and localStorage writes.
 */
import type { DumpNote } from './types';

export const MS_PER_DAY = 86_400_000;

/** Minimum valid epoch ms (2000-01-01T00:00:00Z). Prevents 0/negative/corrupt timestamps from acting as ancient dates. */
export const MIN_VALID_TIMESTAMP_MS = Date.UTC(2000, 0, 1);

export const DEFAULT_DUMP_RETENTION_DAYS = 7;

/** Days soft-deleted Brain Dump notes remain recoverable in Trash before permanent purge. */
export const DUMP_TRASH_RECOVERY_DAYS = 7;

export const DUMP_CUSTOM_RETENTION_LIMITS = {
  min: 1,
  max: 365,
} as const;

export interface DumpRetentionOption {
  value: number | null;
  label: string;
  shortLabel: string;
}

export const DUMP_RETENTION_OPTIONS: readonly DumpRetentionOption[] = [
  { value: 1, label: '1 día', shortLabel: '1D' },
  { value: 3, label: '3 días', shortLabel: '3D' },
  { value: 7, label: '7 días (predeterminado)', shortLabel: '7D' },
  { value: 14, label: '14 días', shortLabel: '14D' },
  { value: 30, label: '30 días', shortLabel: '30D' },
  { value: null, label: 'Nunca eliminar automáticamente', shortLabel: 'NUNCA' },
] as const;

/** Checks whether a timestamp is a valid, safe creation epoch ms. */
export function isValidDumpTimestamp(ts: unknown): ts is number {
  return typeof ts === 'number' && Number.isFinite(ts) && ts >= MIN_VALID_TIMESTAMP_MS;
}

/** Normalizes any retention value into a safe integer (1..365) or `null` ("Never"). */
export function normalizeDumpRetentionDays(raw: unknown): number | null {
  if (raw === null) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const rounded = Math.round(raw);
    if (rounded >= DUMP_CUSTOM_RETENTION_LIMITS.min && rounded <= DUMP_CUSTOM_RETENTION_LIMITS.max) {
      return rounded;
    }
  }
  return DEFAULT_DUMP_RETENTION_DAYS;
}

/** Human-readable retention label for compact badges and summaries. */
export function formatRetentionLabel(days: number | null): string {
  if (days === null) return 'NUNCA';
  return days === 1 ? '1 DÍA' : `${days} DÍAS`;
}

/**
 * Determines whether an active Brain Dump note is eligible for automatic cleanup.
 * - Pinned notes are ALWAYS protected.
 * - Already soft-deleted notes return false (idempotent).
 * - `retentionDays === null` disables automatic expiration.
 * - Invalid/missing timestamps are NEVER auto-deleted.
 */
export function isDumpNoteExpired(
  note: DumpNote,
  retentionDays: number | null,
  nowMs: number,
): boolean {
  if (note.pinned) return false;
  if (note.deletedAt !== undefined) return false;
  if (retentionDays === null) return false;
  if (!Number.isFinite(retentionDays) || retentionDays < DUMP_CUSTOM_RETENTION_LIMITS.min) {
    return false;
  }
  if (!isValidDumpTimestamp(note.timestamp)) return false;
  if (!Number.isFinite(nowMs)) return false;

  const ageMs = nowMs - note.timestamp;
  return ageMs > retentionDays * MS_PER_DAY;
}

export interface BrainDumpCleanupResult {
  notes: DumpNote[];
  softDeletedCount: number;
  purgedCount: number;
  changed: boolean;
}

/**
 * Pure, single-pass, idempotent cleanup of Brain Dump notes.
 *
 * 1. Active unpinned notes older than `retentionDays` are soft-deleted (`deletedAt = nowMs`)
 *    so users can recover them from Trash before permanent removal.
 * 2. Previously trashed notes older than `trashRecoveryDays` are permanently purged.
 * 3. Returns the exact original `notes` reference when nothing changes.
 */
export function runBrainDumpCleanup(
  notes: DumpNote[],
  retentionDays: number | null,
  nowMs: number = Date.now(),
  trashRecoveryDays: number = DUMP_TRASH_RECOVERY_DAYS,
): BrainDumpCleanupResult {
  if (notes.length === 0 || !Number.isFinite(nowMs)) {
    return { notes, softDeletedCount: 0, purgedCount: 0, changed: false };
  }

  let softDeletedCount = 0;
  let purgedCount = 0;
  let changed = false;
  const next: DumpNote[] = [];

  const trashMaxAgeMs = Math.max(1, trashRecoveryDays) * MS_PER_DAY;

  for (const note of notes) {
    if (note.deletedAt !== undefined) {
      if (isValidDumpTimestamp(note.deletedAt) && nowMs - note.deletedAt > trashMaxAgeMs) {
        purgedCount += 1;
        changed = true;
        continue;
      }
      next.push(note);
      continue;
    }

    if (isDumpNoteExpired(note, retentionDays, nowMs)) {
      softDeletedCount += 1;
      changed = true;
      next.push({
        ...note,
        deletedAt: nowMs,
        deletedReason: 'auto-cleanup',
      });
      continue;
    }

    next.push(note);
  }

  if (!changed) {
    return { notes, softDeletedCount: 0, purgedCount: 0, changed: false };
  }

  return { notes: next, softDeletedCount, purgedCount, changed: true };
}

/** Updates a Brain Dump note's text while strictly preserving its original creation `timestamp`. */
export function editDumpNoteText(note: DumpNote, newText: string, nowMs: number = Date.now()): DumpNote {
  const trimmed = newText.trim();
  if (!trimmed || trimmed === note.text) return note;
  return {
    ...note,
    text: trimmed,
    updatedAt: nowMs,
  };
}

/** Returns remaining whole days before an active unpinned note expires, or `null` when protected/disabled. */
export function getRemainingRetentionDays(
  note: DumpNote,
  retentionDays: number | null,
  nowMs: number,
): number | null {
  if (note.pinned || note.deletedAt !== undefined || retentionDays === null) return null;
  if (!isValidDumpTimestamp(note.timestamp)) return null;
  const expiresAt = note.timestamp + retentionDays * MS_PER_DAY;
  const remainingMs = expiresAt - nowMs;
  return Math.max(0, Math.ceil(remainingMs / MS_PER_DAY));
}

export function getActiveDumpNotes(notes: DumpNote[]): DumpNote[] {
  return notes.filter((n) => n.deletedAt === undefined);
}

export function getTrashedDumpNotes(notes: DumpNote[]): DumpNote[] {
  return notes.filter((n) => n.deletedAt !== undefined);
}
