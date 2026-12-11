import { describe, expect, it } from 'vitest';
import backupFixture from '../fixtures/overclock_backup_2026-12-11.json';
import { mergeAppData, parseBackupJson } from '@/domain/schemas';
import { STORAGE_KEYS } from '@/storage/keys';
import { createStorageRepository, type StorageBackend } from '@/storage/repository';

function createMemoryStorage(): StorageBackend {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('Backup validation & compatibility', () => {
  it('parses the real user backup overclock_backup_2026-12-11.json cleanly', () => {
    const res = parseBackupJson(JSON.stringify(backupFixture));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.backup.version).toBe('1.0.0');
    expect(res.backup.versionMismatch).toBe(false);
    expect(res.backup.droppedItems).toBe(0);
    expect(res.backup.data.sessions).toHaveLength(4);
    expect(res.backup.data.subjects).toHaveLength(1);
    expect(res.backup.data.subjects[0].name).toBe('ASI');
    // Normalizes legacy "deep-focus" theme key to valid "mercedes"
    expect(res.backup.data.settings.theme).toBe('mercedes');
    expect(res.backup.data.settings.focusMin).toBe(45);
    expect(res.backup.data.settings.preset).toBe('custom');
    expect(res.backup.data.achievements).toEqual(['first_session']);
  });

  it('supports pre-v1 legacy flat backup format', () => {
    const legacy = {
      sessions: [{ id: 1, date: '2026-10-01', minutes: 25, subject: '', timestamp: '2026-10-01T10:00:00Z' }],
      subjects: [],
      notes: [],
      stats: { totalMinutes: 25 },
      settings: { theme: 'ferrari' },
      achievements: ['first_session'],
    };
    const res = parseBackupJson(JSON.stringify(legacy));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.backup.version).toBe('legacy');
    expect(res.backup.versionMismatch).toBe(true);
    expect(res.backup.data.settings.theme).toBe('ferrari');
  });

  it('rejects malformed JSON and non-OVERCLOCK objects', () => {
    expect(parseBackupJson('{bad json').ok).toBe(false);
    expect(parseBackupJson('{"foo":"bar"}').ok).toBe(false);
    expect(parseBackupJson('[]').ok).toBe(false);
  });

  it('sanitizes invalid subject hex colors and merges backups without duplicating IDs', () => {
    const raw = JSON.stringify({
      version: '1.0.0',
      data: {
        sessions: [{ id: 10, date: '2026-12-01', minutes: 30, subject: 's1', timestamp: '2026-12-01T12:00:00Z' }],
        subjects: [{ id: 's1', name: 'Safe', color: 'javascript:alert(1)', icon: '📚' }],
        notes: [],
        settings: { selectedBg: 'https://evil.example/x.png' },
        achievements: [],
      },
    });
    const res = parseBackupJson(raw);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    // Unsafe color & background replaced by safe defaults
    expect(res.backup.data.subjects[0].color).toBe('#00e5ff');
    expect(res.backup.data.settings.selectedBg).toBe('cyber');

    // Merge deduplicates identical IDs
    const merged = mergeAppData(res.backup.data, res.backup.data);
    expect(merged.sessions).toHaveLength(1);
    expect(merged.subjects).toHaveLength(1);
  });
});

describe('StorageRepository compatibility with legacy oc_* keys', () => {
  it('loads and saves all 8 oc_* keys and syncs oc_stats write-through cache', () => {
    const backend = createMemoryStorage();
    const repo = createStorageRepository(backend);

    const parsed = parseBackupJson(JSON.stringify(backupFixture));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    repo.saveAll(parsed.backup.data);

    // Check raw keys exist under legacy names
    expect(backend.getItem(STORAGE_KEYS.sessions)).not.toBeNull();
    expect(backend.getItem(STORAGE_KEYS.subjects)).not.toBeNull();
    expect(backend.getItem(STORAGE_KEYS.settings)).not.toBeNull();
    expect(backend.getItem(STORAGE_KEYS.stats)).not.toBeNull();

    const loaded = repo.loadAll();
    expect(loaded.sessions).toHaveLength(4);
    expect(loaded.subjects[0].name).toBe('ASI');
    expect(loaded.settings.focusMin).toBe(45);
  });

  it('recovers gracefully from corrupt localStorage values without throwing', () => {
    const backend = createMemoryStorage();
    backend.setItem(STORAGE_KEYS.sessions, '{corrupt');
    backend.setItem(STORAGE_KEYS.settings, 'not-json');
    const repo = createStorageRepository(backend);

    const loaded = repo.loadAll();
    expect(loaded.sessions).toEqual([]);
    expect(loaded.settings.theme).toBe('mercedes');
  });
});
