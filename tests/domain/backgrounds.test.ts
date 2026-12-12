import { describe, expect, it } from 'vitest';
import { BACKGROUNDS, DEFAULT_BACKGROUND_ID } from '@/domain/constants';
import { normalizeSettings } from '@/domain/schemas';
import {
  deleteBackgroundBlob,
  generateCustomBackgroundId,
  loadBackgroundBlob,
  saveBackgroundBlob,
  validateImageUrlInput,
  validateStaticImageFile,
} from '@/storage/background-db';

describe('Built-in background catalogue integrity', () => {
  it('defines valid fallback gradients and https URLs for all built-in backgrounds', () => {
    expect(BACKGROUNDS.length).toBeGreaterThanOrEqual(12);
    for (const bg of BACKGROUNDS) {
      expect(bg.id.length).toBeGreaterThan(0);
      expect(bg.fallbackGradient.length).toBeGreaterThan(0);
      if (bg.id !== 'none') {
        expect(bg.url.startsWith('https://')).toBe(true);
      }
    }
    // Verify broken legacy rain photo ID was replaced
    const rain = BACKGROUNDS.find((b) => b.id === 'rain');
    expect(rain?.url).not.toContain('photo-1428348048484');
  });
});

describe('Static image file & URL validation', () => {
  it('accepts supported static raster images (JPG, PNG, WEBP, AVIF)', () => {
    expect(validateStaticImageFile({ name: 'wall.jpg', type: 'image/jpeg', size: 2048 }).ok).toBe(true);
    expect(validateStaticImageFile({ name: 'wall.png', type: 'image/png', size: 4096 }).ok).toBe(true);
    expect(validateStaticImageFile({ name: 'wall.webp', type: 'image/webp', size: 1024 }).ok).toBe(true);
    expect(validateStaticImageFile({ name: 'wall.avif', type: 'image/avif', size: 1024 }).ok).toBe(true);
  });

  it('rejects videos, SVGs, animated GIFs, empty files, and oversized files', () => {
    expect(validateStaticImageFile({ name: 'clip.mp4', type: 'video/mp4', size: 5000 }).ok).toBe(false);
    expect(validateStaticImageFile({ name: 'clip.webm', type: 'video/webm', size: 5000 }).ok).toBe(false);
    expect(validateStaticImageFile({ name: 'xss.svg', type: 'image/svg+xml', size: 500 }).ok).toBe(false);
    expect(validateStaticImageFile({ name: 'anim.gif', type: 'image/gif', size: 500 }).ok).toBe(false);
    expect(validateStaticImageFile({ name: 'empty.png', type: 'image/png', size: 0 }).ok).toBe(false);
    expect(validateStaticImageFile({ name: 'huge.png', type: 'image/png', size: 15 * 1024 * 1024 }).ok).toBe(false);
  });

  it('validates external image URLs and rejects unsafe protocols or videos', () => {
    expect(validateImageUrlInput('https://images.example.com/cockpit.jpg').ok).toBe(true);
    expect(validateImageUrlInput('javascript:alert(1)').ok).toBe(false);
    expect(validateImageUrlInput('data:text/html,<script>alert(1)</script>').ok).toBe(false);
    expect(validateImageUrlInput('https://example.com/loop.mp4').ok).toBe(false);
    expect(validateImageUrlInput('https://example.com/vector.svg').ok).toBe(false);
    expect(validateImageUrlInput('').ok).toBe(false);
  });
});

describe('Custom background persistence & settings normalization', () => {
  it('preserves valid custom background IDs across reload and drops invalid URLs', () => {
    const customId = generateCustomBackgroundId();
    const normalized = normalizeSettings({
      selectedBg: customId,
      customBackgrounds: [
        { id: customId, label: 'MI CABINA', source: 'upload', mimeType: 'image/png', createdAt: '2026-12-11T00:00:00Z' },
        { id: 'custom_bg_badurl', label: 'BAD', source: 'url', url: 'javascript:alert(1)', createdAt: '2026-12-11T00:00:00Z' },
      ],
    });
    expect(normalized.selectedBg).toBe(customId);
    expect(normalized.customBackgrounds).toHaveLength(1);
    expect(normalized.customBackgrounds?.[0].id).toBe(customId);

    // If selectedBg points to a deleted custom background, safely falls back to default
    const missing = normalizeSettings({
      selectedBg: 'custom_bg_deleted_999',
      customBackgrounds: [],
    });
    expect(missing.selectedBg).toBe(DEFAULT_BACKGROUND_ID);
  });

  it('saves, loads, and deletes custom background blobs cleanly', async () => {
    const id = generateCustomBackgroundId();
    const blob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
    await saveBackgroundBlob(id, blob);

    const loaded = await loadBackgroundBlob(id);
    expect(loaded).not.toBeNull();
    expect(loaded?.type).toBe('image/png');

    await deleteBackgroundBlob(id);
    const afterDelete = await loadBackgroundBlob(id);
    expect(afterDelete).toBeNull();
  });
});
