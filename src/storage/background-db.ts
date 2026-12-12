/**
 * Custom static-image background validation and IndexedDB binary store.
 *
 * Stores uploaded static image Blobs in IndexedDB (`overclock_media_db`)
 * instead of localStorage so large wallpapers never hit the ~5MB quota.
 * Gracefully falls back to an in-memory map if IndexedDB is unavailable.
 */
import { isSafeHttpUrl } from '@/domain/schemas';

const DB_NAME = 'overclock_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'backgrounds';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/bmp',
]);

export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export type ValidationResult = { ok: true } | { ok: false; error: string };

/** Strictly validates static raster image files (rejects videos, SVGs, huge files). */
export function validateStaticImageFile(file: Pick<File, 'name' | 'type' | 'size'>): ValidationResult {
  if (!file) {
    return { ok: false, error: 'No se seleccionó ningún archivo.' };
  }
  const type = (file.type || '').toLowerCase();
  if (type.startsWith('video/')) {
    return { ok: false, error: 'Solo se admiten imágenes estáticas. Los videos no están permitidos.' };
  }
  if (type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    return { ok: false, error: 'Por seguridad, usa imágenes raster (JPG, PNG, WEBP, AVIF).' };
  }
  if (type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')) {
    return { ok: false, error: 'Solo se admiten imágenes estáticas (JPG, PNG, WEBP, AVIF).' };
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(type)) {
    return {
      ok: false,
      error: 'Formato no soportado. Usa JPG, PNG, WEBP o AVIF.',
    };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'El archivo de imagen está vacío.' };
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return {
      ok: false,
      error: 'La imagen supera el límite de 10 MB.',
    };
  }
  return { ok: true };
}

/** Validates an external image URL before attempting preload verification. */
export function validateImageUrlInput(rawUrl: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Ingresa una URL de imagen.' };
  }
  if (!isSafeHttpUrl(trimmed)) {
    return { ok: false, error: 'La URL debe comenzar con https:// o http://.' };
  }
  const lowerPath = new URL(trimmed).pathname.toLowerCase();
  if (/\.(mp4|webm|mov|avi|mkv|ogv|svg|gif)$/i.test(lowerPath)) {
    return {
      ok: false,
      error: 'Solo se admiten imágenes estáticas (JPG, PNG, WEBP, AVIF).',
    };
  }
  return { ok: true, url: trimmed };
}

/** Preloads an image URL in the browser to confirm it loads as a valid static image. */
export function probeImageUrl(url: string, timeoutMs = 10_000): Promise<ValidationResult> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve({ ok: true });
  }
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;

    const finish = (res: ValidationResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(res);
    };

    const timer = setTimeout(() => {
      finish({ ok: false, error: 'Tiempo de espera agotado al cargar la imagen.' });
    }, timeoutMs);

    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        finish({ ok: true });
      } else {
        finish({ ok: false, error: 'La URL no devolvió una imagen válida.' });
      }
    };

    img.onerror = () => {
      finish({ ok: false, error: 'No se pudo cargar la imagen. Verifica que la URL sea pública y válida.' });
    };

    img.referrerPolicy = 'no-referrer';
    img.src = url;
  });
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

export async function saveBackgroundBlob(id: string, blob: Blob): Promise<void> {
  memoryFallback.set(id, blob);
  if (!hasIndexedDB()) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    });
    db.close();
  } catch {
    // Keep memory fallback if IndexedDB is blocked in private mode
  }
}

export async function loadBackgroundBlob(id: string): Promise<Blob | null> {
  if (hasIndexedDB()) {
    try {
      const db = await openDb();
      const blob = await new Promise<Blob | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
      });
      db.close();
      if (blob) {
        memoryFallback.set(id, blob);
        return blob;
      }
    } catch {
      // Fall through to memory fallback
    }
  }
  return memoryFallback.get(id) ?? null;
}

export async function deleteBackgroundBlob(id: string): Promise<void> {
  memoryFallback.delete(id);
  if (!hasIndexedDB()) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB delete failed'));
    });
    db.close();
  } catch {
    // Ignore storage cleanup errors
  }
}

export function generateCustomBackgroundId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `custom_bg_${Date.now()}_${rand}`;
}
