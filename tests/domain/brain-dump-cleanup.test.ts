import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DUMP_RETENTION_DAYS,
  DUMP_TRASH_RECOVERY_DAYS,
  editDumpNoteText,
  getActiveDumpNotes,
  getTrashedDumpNotes,
  isDumpNoteExpired,
  MS_PER_DAY,
  normalizeDumpRetentionDays,
  runBrainDumpCleanup,
} from '@/domain/brain-dump';
import type { DumpNote } from '@/domain/types';

const NOW = Date.UTC(2026, 11, 18, 12, 0, 0); // 2026-12-18T12:00:00Z

function makeNote(overrides: Partial<DumpNote> = {}): DumpNote {
  return {
    id: overrides.id ?? 'n1',
    text: overrides.text ?? 'Revisar apuntes',
    timestamp: overrides.timestamp ?? NOW - 2 * MS_PER_DAY,
    pinned: overrides.pinned ?? false,
    explore: overrides.explore ?? false,
    completed: overrides.completed ?? false,
    ...overrides,
  };
}

describe('Brain Dump automatic cleanup & lifecycle rules', () => {
  it('defaults to 7-day retention: cleans unpinned > 7d, keeps unpinned < 7d, and ALWAYS protects pinned notes', () => {
    expect(DEFAULT_DUMP_RETENTION_DAYS).toBe(7);

    const oldUnpinned = makeNote({ id: 'old-unpinned', timestamp: NOW - 8 * MS_PER_DAY, pinned: false });
    const freshUnpinned = makeNote({ id: 'fresh-unpinned', timestamp: NOW - 3 * MS_PER_DAY, pinned: false });
    const oldPinned = makeNote({ id: 'old-pinned', timestamp: NOW - 120 * MS_PER_DAY, pinned: true });

    const res = runBrainDumpCleanup([oldUnpinned, freshUnpinned, oldPinned], 7, NOW);

    expect(res.changed).toBe(true);
    expect(res.softDeletedCount).toBe(1);
    expect(res.purgedCount).toBe(0);

    const activeIds = getActiveDumpNotes(res.notes).map((n) => n.id);
    const trashedIds = getTrashedDumpNotes(res.notes).map((n) => n.id);

    expect(activeIds).toEqual(['fresh-unpinned', 'old-pinned']);
    expect(trashedIds).toEqual(['old-unpinned']);
    expect(getTrashedDumpNotes(res.notes)[0].deletedReason).toBe('auto-cleanup');
  });

  it('protects pinned notes under EVERY retention setting (including 1 day)', () => {
    const ancientPinned = makeNote({ id: 'p', timestamp: NOW - 365 * MS_PER_DAY, pinned: true });
    for (const days of [1, 3, 7, 14, 30, null]) {
      expect(isDumpNoteExpired(ancientPinned, days, NOW)).toBe(false);
      const res = runBrainDumpCleanup([ancientPinned], days, NOW);
      expect(res.changed).toBe(false);
      expect(getActiveDumpNotes(res.notes)).toHaveLength(1);
    }
  });

  it('applies changed retention periods (7->3d cleans 5d-old notes; 7->14d preserves 10d-old notes; null disables expiration)', () => {
    const fiveDaysOld = makeNote({ id: 'd5', timestamp: NOW - 5 * MS_PER_DAY });
    const tenDaysOld = makeNote({ id: 'd10', timestamp: NOW - 10 * MS_PER_DAY });

    // Under 7d: d10 expires, d5 stays
    const res7 = runBrainDumpCleanup([fiveDaysOld, tenDaysOld], 7, NOW);
    expect(getActiveDumpNotes(res7.notes).map((n) => n.id)).toEqual(['d5']);

    // Changed to 3d: both d5 and d10 expire on next cleanup run
    const res3 = runBrainDumpCleanup([fiveDaysOld, tenDaysOld], 3, NOW);
    expect(getActiveDumpNotes(res3.notes)).toHaveLength(0);
    expect(res3.softDeletedCount).toBe(2);

    // Changed to 14d: both d5 and d10 remain active
    const res14 = runBrainDumpCleanup([fiveDaysOld, tenDaysOld], 14, NOW);
    expect(res14.changed).toBe(false);
    expect(getActiveDumpNotes(res14.notes).map((n) => n.id)).toEqual(['d5', 'd10']);

    // Changed to Never (null): disables expiration completely
    const resNever = runBrainDumpCleanup([fiveDaysOld, tenDaysOld], null, NOW);
    expect(resNever.changed).toBe(false);
    expect(getActiveDumpNotes(resNever.notes).map((n) => n.id)).toEqual(['d5', 'd10']);
  });

  it('never deletes notes with missing, zero, negative, NaN, or invalid pre-2000 timestamps', () => {
    const badNotes: DumpNote[] = [
      makeNote({ id: 'zero', timestamp: 0 }),
      makeNote({ id: 'neg', timestamp: -5000 }),
      makeNote({ id: 'nan', timestamp: Number.NaN }),
      makeNote({ id: 'inf', timestamp: Number.POSITIVE_INFINITY }),
      makeNote({ id: 'pre2000', timestamp: 12345 }),
    ];

    const res = runBrainDumpCleanup(badNotes, 1, NOW);
    expect(res.changed).toBe(false);
    expect(res.softDeletedCount).toBe(0);
    expect(getActiveDumpNotes(res.notes)).toHaveLength(badNotes.length);
  });

  it('preserves original creation timestamp when editing and calculates expiration strictly from creation time', () => {
    const originalCreatedAt = NOW - 8 * MS_PER_DAY;
    const note = makeNote({ id: 'edited', text: 'Borrador', timestamp: originalCreatedAt });

    // Edit note right now — updatedAt becomes NOW, but original creation timestamp stays 8 days ago
    const edited = editDumpNoteText(note, 'Borrador editado', NOW);
    expect(edited.text).toBe('Borrador editado');
    expect(edited.timestamp).toBe(originalCreatedAt);
    expect(edited.updatedAt).toBe(NOW);

    // Expiration must still evaluate original creation timestamp (8d > 7d) -> expired
    expect(isDumpNoteExpired(edited, 7, NOW)).toBe(true);
  });

  it('is strictly idempotent and purges soft-deleted trash after recovery window', () => {
    const oldNote = makeNote({ id: 'exp', timestamp: NOW - 10 * MS_PER_DAY });
    const first = runBrainDumpCleanup([oldNote], 7, NOW);
    expect(first.changed).toBe(true);
    expect(first.softDeletedCount).toBe(1);

    // Running again immediately causes ZERO changes and returns the exact same array reference
    const second = runBrainDumpCleanup(first.notes, 7, NOW + 60_000);
    expect(second.changed).toBe(false);
    expect(second.softDeletedCount).toBe(0);
    expect(second.purgedCount).toBe(0);
    expect(second.notes).toBe(first.notes);

    // After trash recovery window (> 7 days in trash), note is permanently purged
    const afterRecovery = runBrainDumpCleanup(
      first.notes,
      7,
      NOW + (DUMP_TRASH_RECOVERY_DAYS + 1) * MS_PER_DAY,
    );
    expect(afterRecovery.changed).toBe(true);
    expect(afterRecovery.purgedCount).toBe(1);
    expect(afterRecovery.notes).toHaveLength(0);
  });

  it('normalizes retention settings safely and handles 1000 notes efficiently', () => {
    expect(normalizeDumpRetentionDays(null)).toBeNull();
    expect(normalizeDumpRetentionDays(14)).toBe(14);
    expect(normalizeDumpRetentionDays(0)).toBe(7);
    expect(normalizeDumpRetentionDays(-5)).toBe(7);
    expect(normalizeDumpRetentionDays(9999)).toBe(7);
    expect(normalizeDumpRetentionDays('bad')).toBe(7);

    const bulk: DumpNote[] = Array.from({ length: 1000 }, (_, i) =>
      makeNote({
        id: `n_${i}`,
        timestamp: NOW - (i % 20) * MS_PER_DAY,
        pinned: i % 10 === 0,
      }),
    );

    const t0 = performance.now();
    const res = runBrainDumpCleanup(bulk, 7, NOW);
    const elapsedMs = performance.now() - t0;

    expect(res.changed).toBe(true);
    expect(elapsedMs).toBeLessThan(100);
  });
});
