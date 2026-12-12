import { describe, expect, it } from 'vitest';
import {
  applyThemeTokensToDocument,
  DEFAULT_THEME,
  resolveTheme,
  THEMES,
} from '@/domain/themes';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

describe('Centralized Theme System', () => {
  it('provides all 10 F1 themes plus new motorsport and non-F1 studio themes with unique keys', () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(16);

    const keys = THEMES.map((t) => t.key);
    expect(new Set(keys).size).toBe(THEMES.length);

    const f1Keys = [
      'mercedes',
      'ferrari',
      'redbull',
      'mclaren',
      'astonmartin',
      'alpine',
      'williams',
      'haas',
      'sauber',
      'rb',
    ];
    for (const k of f1Keys) {
      expect(keys).toContain(k);
    }

    // New non-F1 and motorsport themes
    expect(keys).toContain('porsche');
    expect(keys).toContain('gulf');
    expect(keys).toContain('minimal-dark');
    expect(keys).toContain('midnight-blue');
    expect(keys).toContain('cyberpunk');
    expect(keys).toContain('clean-light');
  });

  it('removes the red full-screen tint from Ferrari — uses neutral carbon surfaces and neutral crisp text', () => {
    const ferrari = resolveTheme('ferrari');
    expect(ferrari.key).toBe('ferrari');
    expect(ferrari.accent).toBe('#e10600');
    expect(ferrari.tokens.accentContrast).toBe('#ffffff');

    // Verify backgrounds & text are genuinely neutral (channel spread <= 16), NOT red-tinted (#1a0404 / #b26262)
    for (const hex of [ferrari.tokens.bg, ferrari.tokens.bg2, ferrari.tokens.bg3, ferrari.tokens.text]) {
      const [r, g, b] = hexToRgb(hex);
      const spread = Math.max(r, g, b) - Math.min(r, g, b);
      expect(spread).toBeLessThanOrEqual(16);
    }
  });

  it('preserves legacy theme aliases and falls back safely on unknown theme keys', () => {
    expect(resolveTheme('deepfocus').key).toBe('mercedes');
    expect(resolveTheme('deep-focus').key).toBe('mercedes');
    expect(resolveTheme('survival').key).toBe('ferrari');
    expect(resolveTheme('standard').key).toBe('mclaren');
    expect(resolveTheme('nonexistent-theme').key).toBe(DEFAULT_THEME);
  });

  it('applies dark and light theme design tokens cleanly onto document root without tint filters', () => {
    const ferrari = resolveTheme('ferrari');
    applyThemeTokensToDocument(ferrari);
    expect(document.documentElement.style.getPropertyValue('--bg')).toBe(ferrari.tokens.bg);
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe(ferrari.accent);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.body.dataset.theme).toBe('ferrari');
    expect(document.body.classList.contains('theme-ferrari')).toBe(true);

    const light = resolveTheme('clean-light');
    applyThemeTokensToDocument(light);
    expect(document.documentElement.style.getPropertyValue('--bg')).toBe(light.tokens.bg);
    expect(document.documentElement.style.getPropertyValue('--text')).toBe(light.tokens.text);
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.body.dataset.theme).toBe('clean-light');
    expect(document.body.dataset.themeScheme).toBe('light');
    expect(document.body.classList.contains('theme-ferrari')).toBe(false);
    expect(document.body.classList.contains('theme-clean-light')).toBe(true);
  });
});
