/**
 * Audio file validation, IndexedDB binary storage (`overclock_music_db`),
 * and isolated localStorage persistence for OVERCLOCK MUSIC (`oc_music`).
 *
 * - Large user-uploaded audio files (MP3, OGG, WAV, M4A, AAC, WEBM, FLAC up to 50MB)
 *   are persisted as Blobs in IndexedDB instead of localStorage.
 * - Falls back safely to an in-memory map if IndexedDB is unavailable.
 */
import {
  DEFAULT_MUSIC_PREFERENCES,
  type MusicPreferences,
  normalizeMusicPreferences,
} from '@/domain/music-types';
import { STORAGE_KEYS } from './keys';

const DB_NAME = 'overclock_music_db';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

export const MAX_AUDIO_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/webm',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/flac',
  'audio/x-flac',
]);

const ALLOWED_AUDIO_EXTENSIONS = /\.(mp3|ogg|oga|wav|webm|m4a|aac|flac)$/i;

export type AudioValidationResult = { ok: true } | { ok: false; error: string };

/** Validates user-uploaded local audio files before persisting to IndexedDB. */
export function validateAudioFile(
  file: Pick<File, 'name' | 'type' | 'size'>,
): AudioValidationResult {
  if (!file) {
    return { ok: false, error: 'No se seleccionó ningún archivo de audio.' };
  }
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').trim();

  if (type.startsWith('video/') || /\.(mp4|mov|avi|mkv|ogv)$/i.test(name)) {
    return {
      ok: false,
      error: 'Solo se admiten archivos de audio (MP3, OGG, WAV, M4A, AAC, FLAC).',
    };
  }

  const mimeValid = type ? ALLOWED_AUDIO_MIME_TYPES.has(type) : false;
  const extValid = ALLOWED_AUDIO_EXTENSIONS.test(name);

  if (!mimeValid && !extValid) {
    return {
      ok: false,
      error: 'Formato no soportado. Usa MP3, OGG, WAV, M4A, AAC, WEBM o FLAC.',
    };
  }

  if (file.size <= 0) {
    return { ok: false, error: 'El archivo de audio está vacío.' };
  }

  if (file.size > MAX_AUDIO_FILE_BYTES) {
    return {
      ok: false,
      error: 'El archivo supera el límite máximo de 50 MB.',
    };
  }

  return { ok: true };
}

export function generateCustomAudioId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `custom_audio_${Date.now()}_${rand}`;
}

// --- IndexedDB Blob Store with safe in-memory fallback ---

const memoryFallback = new Map<string, Blob>();

function hasIndexedDB(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

export async function saveAudioTrackBlob(id: string, blob: Blob): Promise<void> {
  if (!hasIndexedDB()) {
    memoryFallback.set(id, blob);
    return;
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB audio write failed'));
    });
    db.close();
    memoryFallback.set(id, blob);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new Error(
        'Espacio de almacenamiento del navegador agotado. Elimina pistas antiguas para liberar espacio.',
      );
    }
    // Keep memory fallback if IndexedDB is blocked in private mode
    memoryFallback.set(id, blob);
  }
}

/**
 * Probes an audio file's duration in seconds using a temporary Object URL
 * and revokes it immediately afterward (zero memory leak).
 */
export function probeAudioDuration(file: Blob, timeoutMs = 4000): Promise<number> {
  if (
    typeof window === 'undefined' ||
    typeof Audio === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return Promise.resolve(0);
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = new Audio();
    let settled = false;

    const cleanup = (dur: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      el.onloadedmetadata = null;
      el.onerror = null;
      try {
        el.src = '';
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
      resolve(Number.isFinite(dur) && dur > 0 ? Math.round(dur) : 0);
    };

    const timer = setTimeout(() => cleanup(0), timeoutMs);
    el.preload = 'metadata';
    el.onloadedmetadata = () => cleanup(el.duration);
    el.onerror = () => cleanup(0);
    el.src = url;
  });
}

export async function loadAudioTrackBlob(id: string): Promise<Blob | null> {
  if (hasIndexedDB()) {
    try {
      const db = await openDb();
      const blob = await new Promise<Blob | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB audio read failed'));
      });
      db.close();
      if (blob) {
        return blob;
      }
    } catch {
      // Fall through to memory fallback
    }
  }
  return memoryFallback.get(id) ?? null;
}

export async function deleteAudioTrackBlob(id: string): Promise<void> {
  memoryFallback.delete(id);
  if (!hasIndexedDB()) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB audio delete failed'));
    });
    db.close();
  } catch {
    // Ignore storage cleanup errors
  }
}

export function clearAudioMemoryFallback(): void {
  memoryFallback.clear();
}

// --- Isolated localStorage persistence for music preferences & metadata ---

export function loadMusicPreferences(): MusicPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_MUSIC_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.music);
    if (!raw) return { ...DEFAULT_MUSIC_PREFERENCES };
    return normalizeMusicPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_MUSIC_PREFERENCES };
  }
}

export function saveMusicPreferences(prefs: MusicPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.music, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private mode failures
  }
}
