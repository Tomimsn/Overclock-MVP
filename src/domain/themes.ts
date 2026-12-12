/**
 * Centralized Design-Token Theme System for OVERCLOCK.
 *
 * Design principles:
 * - Zero full-screen translucent color overlays or tinted screen filters.
 * - Clean neutral dark/light foundations paired with intentional, high-contrast
 *   accent, border, highlight, and chart tokens.
 * - Backward compatible with all 10 original F1 constructor theme keys and legacy
 *   mode aliases (`deepfocus`, `survival`, `recovery`, `standard`).
 */

import type { CustomThemeConfig } from './types';

export type ThemeCategory = 'f1' | 'motorsport' | 'studio' | 'custom';

export interface ThemeTokens {
  bg: string;
  bg2: string;
  bg3: string;
  bg4: string;
  surface: string;
  surface2: string;
  border: string;
  border2: string;
  text: string;
  text2: string;
  text3: string;
  accent: string;
  accent2: string;
  /** High-contrast foreground text placed over `accent` backgrounds (primary buttons). */
  accentContrast: string;
  accentGlow: string;
  green: string;
  greenGlow: string;
  amber: string;
  amberGlow: string;
  red: string;
  redGlow: string;
  cyan: string;
  cyanGlow: string;
  purple: string;
  purpleGlow: string;
  /** Subtle neutral telemetry grid stroke color (never tints the screen). */
  gridLine: string;
  /** Readability scrim behind content when a wallpaper is active. */
  bgScrim: string;
  /** Neutral card elevation shadows. */
  shadowCard: string;
  shadowHover: string;
  /** Chart.js adaptive tokens. */
  chartGrid: string;
  chartTick: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipTitle: string;
  tooltipBody: string;
}

export interface ThemeDef {
  key: string;
  name: string;
  team: string;
  category: ThemeCategory;
  scheme: 'dark' | 'light';
  accent: string;
  accent2: string;
  livery: string;
  rgb: [number, number, number];
  tokens: ThemeTokens;
}

const DARK_BASE: Omit<
  ThemeTokens,
  'accent' | 'accent2' | 'accentContrast' | 'accentGlow' | 'bg' | 'bg2' | 'bg3' | 'bg4' | 'border' | 'border2'
> = {
  surface: 'rgba(255, 255, 255, 0.025)',
  surface2: 'rgba(255, 255, 255, 0.05)',
  text: '#edf2f7',
  text2: '#9aa5b4',
  text3: '#64748b',
  green: '#10b981',
  greenGlow: 'rgba(16, 185, 129, 0.14)',
  amber: '#f59e0b',
  amberGlow: 'rgba(245, 158, 11, 0.14)',
  red: '#ef4444',
  redGlow: 'rgba(239, 68, 68, 0.14)',
  cyan: '#22d3ee',
  cyanGlow: 'rgba(34, 211, 238, 0.14)',
  purple: '#a855f7',
  purpleGlow: 'rgba(168, 85, 247, 0.14)',
  gridLine: 'rgba(255, 255, 255, 0.035)',
  bgScrim: 'radial-gradient(ellipse 95% 95% at 50% 45%, rgba(8, 10, 14, 0.56) 0%, rgba(8, 10, 14, 0.84) 100%)',
  shadowCard: '0 6px 24px rgba(0, 0, 0, 0.42), 0 1px 4px rgba(0, 0, 0, 0.28)',
  shadowHover: '0 12px 32px rgba(0, 0, 0, 0.55), 0 2px 8px rgba(0, 0, 0, 0.36)',
  chartGrid: 'rgba(255, 255, 255, 0.06)',
  chartTick: '#8b98a9',
  tooltipBg: 'rgba(13, 16, 22, 0.96)',
  tooltipBorder: 'rgba(255, 255, 255, 0.14)',
  tooltipTitle: '#f1f5f9',
  tooltipBody: '#cbd5e1',
};

function makeDarkTheme(
  meta: Omit<ThemeDef, 'scheme' | 'tokens'> & {
    bg?: string;
    bg2?: string;
    bg3?: string;
    bg4?: string;
    border?: string;
    border2?: string;
    accentContrast?: string;
    text?: string;
    text2?: string;
    text3?: string;
    overrides?: Partial<ThemeTokens>;
  },
): ThemeDef {
  const [r, g, b] = meta.rgb;
  return {
    key: meta.key,
    name: meta.name,
    team: meta.team,
    category: meta.category,
    scheme: 'dark',
    accent: meta.accent,
    accent2: meta.accent2,
    livery: meta.livery,
    rgb: meta.rgb,
    tokens: {
      ...DARK_BASE,
      bg: meta.bg ?? '#090b0f',
      bg2: meta.bg2 ?? '#101319',
      bg3: meta.bg3 ?? '#161a22',
      bg4: meta.bg4 ?? '#1e2430',
      border: meta.border ?? 'rgba(255, 255, 255, 0.07)',
      border2: meta.border2 ?? 'rgba(255, 255, 255, 0.14)',
      text: meta.text ?? DARK_BASE.text,
      text2: meta.text2 ?? DARK_BASE.text2,
      text3: meta.text3 ?? DARK_BASE.text3,
      accent: meta.accent,
      accent2: meta.accent2,
      accentContrast: meta.accentContrast ?? '#090b0f',
      accentGlow: `rgba(${r}, ${g}, ${b}, 0.14)`,
      ...(meta.overrides ?? {}),
    },
  };
}

export const THEMES: ThemeDef[] = [
  // ── FORMULA 1 CONSTRUCTORS (10 refined themes — neutral carbon surfaces, zero screen tint) ──
  makeDarkTheme({
    key: 'mercedes',
    name: 'Mercedes AMG',
    team: 'AMG PETRONAS',
    category: 'f1',
    accent: '#00d2be',
    accent2: '#cbd5e1',
    livery: 'linear-gradient(90deg, #00d2be, #00a89a, #cbd5e1)',
    rgb: [0, 210, 190],
    bg: '#080b0d',
    bg2: '#0f1417',
    bg3: '#151c20',
    bg4: '#1d262c',
    accentContrast: '#061210',
  }),
  makeDarkTheme({
    key: 'ferrari',
    name: 'Scuderia Ferrari',
    team: 'SCUDERIA FERRARI',
    category: 'f1',
    accent: '#e10600',
    accent2: '#ffd100',
    livery: 'linear-gradient(90deg, #e10600, #b80500, #ffd100)',
    rgb: [225, 6, 0],
    // Clean neutral matte carbon — ZERO red screen overlay or pink text wash
    bg: '#0a0a0c',
    bg2: '#121317',
    bg3: '#191b20',
    bg4: '#23262d',
    border: 'rgba(255, 255, 255, 0.075)',
    border2: 'rgba(255, 255, 255, 0.15)',
    text: '#f3f4f6',
    text2: '#a1a8b5',
    text3: '#6b7280',
    accentContrast: '#ffffff',
  }),
  makeDarkTheme({
    key: 'redbull',
    name: 'Red Bull Racing',
    team: 'ORACLE RED BULL',
    category: 'f1',
    accent: '#3b82f6',
    accent2: '#facc15',
    livery: 'linear-gradient(90deg, #1d4ed8, #3b82f6, #facc15)',
    rgb: [59, 130, 246],
    bg: '#090b10',
    bg2: '#10141e',
    bg3: '#161c2a',
    bg4: '#1f273a',
    accentContrast: '#ffffff',
  }),
  makeDarkTheme({
    key: 'mclaren',
    name: 'McLaren F1',
    team: 'MCLAREN F1 TEAM',
    category: 'f1',
    accent: '#ff8000',
    accent2: '#38bdf8',
    livery: 'linear-gradient(90deg, #ff8000, #ea580c, #38bdf8)',
    rgb: [255, 128, 0],
    bg: '#0b0b0d',
    bg2: '#131418',
    bg3: '#1a1c22',
    bg4: '#24272f',
    accentContrast: '#0b0b0d',
  }),
  makeDarkTheme({
    key: 'astonmartin',
    name: 'Aston Martin',
    team: 'ASTON MARTIN ARAMCO',
    category: 'f1',
    accent: '#00a88f',
    accent2: '#d2e603',
    livery: 'linear-gradient(90deg, #006f5f, #00a88f, #d2e603)',
    rgb: [0, 168, 143],
    bg: '#090c0c',
    bg2: '#101616',
    bg3: '#161f1f',
    bg4: '#1f2b2b',
    accentContrast: '#061210',
  }),
  makeDarkTheme({
    key: 'alpine',
    name: 'Alpine F1',
    team: 'BWT ALPINE F1',
    category: 'f1',
    accent: '#0093d0',
    accent2: '#f472b6',
    livery: 'linear-gradient(90deg, #0093d0, #0284c7, #f472b6)',
    rgb: [0, 147, 208],
    bg: '#090b0f',
    bg2: '#10141b',
    bg3: '#161c26',
    bg4: '#1e2734',
    accentContrast: '#ffffff',
  }),
  makeDarkTheme({
    key: 'williams',
    name: 'Williams Racing',
    team: 'WILLIAMS RACING',
    category: 'f1',
    accent: '#38bdf8',
    accent2: '#f8fafc',
    livery: 'linear-gradient(90deg, #0284c7, #38bdf8, #f8fafc)',
    rgb: [56, 189, 248],
    bg: '#090b0f',
    bg2: '#10141c',
    bg3: '#171d28',
    bg4: '#1f2836',
    accentContrast: '#061018',
  }),
  makeDarkTheme({
    key: 'haas',
    name: 'Haas F1 Team',
    team: 'MONEYGRAM HAAS',
    category: 'f1',
    accent: '#ef233c',
    accent2: '#d4d4d8',
    livery: 'linear-gradient(90deg, #ef233c, #b91c1c, #d4d4d8)',
    rgb: [239, 35, 60],
    bg: '#0a0a0b',
    bg2: '#131316',
    bg3: '#1b1b1f',
    bg4: '#25252b',
    accentContrast: '#ffffff',
  }),
  makeDarkTheme({
    key: 'sauber',
    name: 'Kick Sauber',
    team: 'STAKE F1 KICK SAUBER',
    category: 'f1',
    accent: '#4ade80',
    accent2: '#bef264',
    livery: 'linear-gradient(90deg, #22c55e, #4ade80, #bef264)',
    rgb: [74, 222, 128],
    bg: '#090b0a',
    bg2: '#111413',
    bg3: '#181c1a',
    bg4: '#212724',
    accentContrast: '#07120a',
  }),
  makeDarkTheme({
    key: 'rb',
    name: 'Visa Cash App RB',
    team: 'VISA CASH APP RB',
    category: 'f1',
    accent: '#60a5fa',
    accent2: '#fbbf24',
    livery: 'linear-gradient(90deg, #2563eb, #60a5fa, #fbbf24)',
    rgb: [96, 165, 250],
    bg: '#090b10',
    bg2: '#111520',
    bg3: '#171d2c',
    bg4: '#20283c',
    accentContrast: '#08101e',
  }),

  // ── MOTORSPORT HERITAGE & TECHNICAL RACING (5 distinctive motorsport themes) ──
  makeDarkTheme({
    key: 'porsche',
    name: 'Porsche Motorsport',
    team: 'WEISSACH GT RACING',
    category: 'motorsport',
    accent: '#e11d48',
    accent2: '#f4f4f5',
    livery: 'linear-gradient(90deg, #f4f4f5, #a1a1aa, #e11d48)',
    rgb: [225, 29, 72],
    bg: '#0a0a0c',
    bg2: '#131317',
    bg3: '#1b1c21',
    bg4: '#26272e',
    border: 'rgba(244, 244, 245, 0.08)',
    border2: 'rgba(244, 244, 245, 0.17)',
    text: '#f8fafc',
    text2: '#a1a1aa',
    text3: '#71717a',
    accentContrast: '#ffffff',
  }),
  makeDarkTheme({
    key: 'gulf',
    name: 'Gulf Heritage',
    team: 'ENDURANCE LE MANS',
    category: 'motorsport',
    accent: '#5ec8f2',
    accent2: '#ff6b1a',
    livery: 'linear-gradient(90deg, #5ec8f2, #38bdf8, #ff6b1a)',
    rgb: [94, 200, 242],
    bg: '#0b0f14',
    bg2: '#121821',
    bg3: '#19212d',
    bg4: '#222d3d',
    accentContrast: '#071219',
  }),
  makeDarkTheme({
    key: 'carbon-racing',
    name: 'Carbon Racing',
    team: 'CARBON MONOCOQUE',
    category: 'motorsport',
    accent: '#38bdf8',
    accent2: '#f59e0b',
    livery: 'linear-gradient(90deg, #52525b, #38bdf8, #f59e0b)',
    rgb: [56, 189, 248],
    bg: '#07080a',
    bg2: '#0f1014',
    bg3: '#16181e',
    bg4: '#20232b',
    border: 'rgba(148, 163, 184, 0.1)',
    border2: 'rgba(148, 163, 184, 0.2)',
    text: '#f1f5f9',
    text2: '#94a3b8',
    text3: '#64748b',
    accentContrast: '#061018',
  }),
  makeDarkTheme({
    key: 'night-circuit',
    name: 'Night Circuit',
    team: 'MARINA BAY FLOODLIGHTS',
    category: 'motorsport',
    accent: '#00f5d4',
    accent2: '#ff2a6d',
    livery: 'linear-gradient(90deg, #00f5d4, #0ea5e9, #ff2a6d)',
    rgb: [0, 245, 212],
    bg: '#060812',
    bg2: '#0d1124',
    bg3: '#141a33',
    bg4: '#1d2547',
    border: 'rgba(0, 245, 212, 0.12)',
    border2: 'rgba(0, 245, 212, 0.24)',
    text: '#edf7ff',
    text2: '#94a9c9',
    text3: '#607394',
    accentContrast: '#041214',
  }),
  makeDarkTheme({
    key: 'pit-wall',
    name: 'Pit Wall',
    team: 'RACE CONTROL TELEMETRY',
    category: 'motorsport',
    accent: '#22c55e',
    accent2: '#f59e0b',
    livery: 'linear-gradient(90deg, #16a34a, #22c55e, #f59e0b)',
    rgb: [34, 197, 94],
    bg: '#070c0f',
    bg2: '#0e161c',
    bg3: '#142029',
    bg4: '#1d2d39',
    border: 'rgba(34, 197, 94, 0.12)',
    border2: 'rgba(148, 163, 184, 0.2)',
    text: '#e6f4ee',
    text2: '#8ca89c',
    text3: '#5a756b',
    accentContrast: '#04140a',
  }),

  // ── STUDIO & ATMOSPHERIC (6 non-F1 themes including Clean Light) ──
  makeDarkTheme({
    key: 'minimal-dark',
    name: 'Minimal Dark',
    team: 'MONOCHROME STUDIO',
    category: 'studio',
    accent: '#f4f4f5',
    accent2: '#a1a1aa',
    livery: 'linear-gradient(90deg, #ffffff, #a1a1aa, #52525b)',
    rgb: [244, 244, 245],
    bg: '#09090b',
    bg2: '#111114',
    bg3: '#18181b',
    bg4: '#232329',
    text: '#fafafa',
    text2: '#a1a1aa',
    text3: '#71717a',
    accentContrast: '#09090b',
  }),
  makeDarkTheme({
    key: 'midnight-blue',
    name: 'Midnight Blue',
    team: 'NOCTURNAL FOCUS',
    category: 'studio',
    accent: '#6366f1',
    accent2: '#38bdf8',
    livery: 'linear-gradient(90deg, #4f46e5, #6366f1, #38bdf8)',
    rgb: [99, 102, 241],
    bg: '#080d1a',
    bg2: '#0f172a',
    bg3: '#162038',
    bg4: '#1e2c4a',
    accentContrast: '#ffffff',
  }),
  makeDarkTheme({
    key: 'arctic-ice',
    name: 'Arctic Ice',
    team: 'GLACIAL CLARITY',
    category: 'studio',
    accent: '#7dd3fc',
    accent2: '#e0f2fe',
    livery: 'linear-gradient(90deg, #38bdf8, #7dd3fc, #e0f2fe)',
    rgb: [125, 211, 252],
    bg: '#0a1016',
    bg2: '#111a23',
    bg3: '#182430',
    bg4: '#213040',
    accentContrast: '#07131c',
  }),
  makeDarkTheme({
    key: 'cyberpunk',
    name: 'Cyberpunk',
    team: 'NEON TELEMETRY',
    category: 'studio',
    accent: '#f43f8e',
    accent2: '#22d3ee',
    livery: 'linear-gradient(90deg, #f43f8e, #a855f7, #22d3ee)',
    rgb: [244, 63, 142],
    bg: '#0b0a12',
    bg2: '#13111f',
    bg3: '#1b182c',
    bg4: '#25213b',
    accentContrast: '#ffffff',
  }),
  makeDarkTheme({
    key: 'warm-amber',
    name: 'Warm Amber',
    team: 'ANALOG STUDIO',
    category: 'studio',
    accent: '#f59e0b',
    accent2: '#fde68a',
    livery: 'linear-gradient(90deg, #d97706, #f59e0b, #fde68a)',
    rgb: [245, 158, 11],
    bg: '#0e0c0a',
    bg2: '#171411',
    bg3: '#211d18',
    bg4: '#2d2720',
    text: '#f5f0e8',
    text2: '#b0a596',
    text3: '#7a7064',
    accentContrast: '#120d06',
  }),
  {
    key: 'clean-light',
    name: 'Clean Light',
    team: 'DAYLIGHT TELEMETRY',
    category: 'studio',
    scheme: 'light',
    accent: '#2563eb',
    accent2: '#dc2626',
    livery: 'linear-gradient(90deg, #2563eb, #0284c7, #dc2626)',
    rgb: [37, 99, 235],
    tokens: {
      bg: '#f3f5f9',
      bg2: '#ffffff',
      bg3: '#f8fafc',
      bg4: '#e9eef5',
      surface: 'rgba(15, 23, 42, 0.03)',
      surface2: 'rgba(15, 23, 42, 0.06)',
      border: 'rgba(15, 23, 42, 0.1)',
      border2: 'rgba(15, 23, 42, 0.18)',
      text: '#0f172a',
      text2: '#475569',
      text3: '#64748b',
      accent: '#2563eb',
      accent2: '#dc2626',
      accentContrast: '#ffffff',
      accentGlow: 'rgba(37, 99, 235, 0.14)',
      green: '#059669',
      greenGlow: 'rgba(5, 150, 105, 0.12)',
      amber: '#d97706',
      amberGlow: 'rgba(217, 119, 6, 0.12)',
      red: '#dc2626',
      redGlow: 'rgba(220, 38, 38, 0.12)',
      cyan: '#0284c7',
      cyanGlow: 'rgba(2, 132, 199, 0.12)',
      purple: '#7c3aed',
      purpleGlow: 'rgba(124, 58, 237, 0.12)',
      gridLine: 'rgba(15, 23, 42, 0.045)',
      bgScrim: 'radial-gradient(ellipse 95% 95% at 50% 45%, rgba(243, 245, 249, 0.72) 0%, rgba(243, 245, 249, 0.9) 100%)',
      shadowCard: '0 4px 16px rgba(15, 23, 42, 0.06), 0 1px 3px rgba(15, 23, 42, 0.05)',
      shadowHover: '0 10px 26px rgba(15, 23, 42, 0.1), 0 2px 6px rgba(15, 23, 42, 0.06)',
      chartGrid: 'rgba(15, 23, 42, 0.08)',
      chartTick: '#475569',
      tooltipBg: 'rgba(255, 255, 255, 0.98)',
      tooltipBorder: 'rgba(15, 23, 42, 0.16)',
      tooltipTitle: '#0f172a',
      tooltipBody: '#334155',
    },
  },
];

export const DEFAULT_THEME = 'mercedes';

const LEGACY_MODE_TO_THEME: Record<string, string> = {
  deepfocus: 'mercedes',
  'deep-focus': 'mercedes',
  survival: 'ferrari',
  recovery: 'mercedes',
  standard: 'mclaren',
  // Explicitly map removed Academia Oscura aliases safely to DEFAULT_THEME
  academia: DEFAULT_THEME,
  'academia-oscura': DEFAULT_THEME,
  'dark-academia': DEFAULT_THEME,
};

function hexToRgbTuple(hex: string, fallback: [number, number, number] = [0, 210, 190]): [number, number, number] {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return fallback;
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function hexWithAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgbTuple(hex, [16, 19, 25]);
  const a = Math.max(0.05, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

function shiftHexBrightness(hex: string, delta: number): string {
  const [r, g, b] = hexToRgbTuple(hex, [22, 26, 34]);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const hexByte = (v: number) => clamp(v).toString(16).padStart(2, '0');
  return `#${hexByte(r + delta)}${hexByte(g + delta)}${hexByte(b + delta)}`;
}

/** Converts a user-created CustomThemeConfig into a complete ThemeDef with guaranteed contrast. */
export function customThemeToThemeDef(custom: CustomThemeConfig): ThemeDef {
  const bgRgb = hexToRgbTuple(custom.bg, [9, 11, 15]);
  const isLight = relativeLuminance(bgRgb) > 0.45;
  const accentRgb = hexToRgbTuple(custom.accent, [0, 210, 190]);
  const accentContrast = relativeLuminance(accentRgb) > 0.42 ? '#090b0f' : '#ffffff';
  const glowAlpha = Math.max(0, Math.min(100, custom.glowIntensity ?? 45)) * 0.0032;
  const panelAlpha = Math.max(65, Math.min(100, custom.panelOpacity ?? 94)) / 100;
  const borderRgb = hexToRgbTuple(custom.border, isLight ? [15, 23, 42] : [255, 255, 255]);
  const text2Rgb = hexToRgbTuple(custom.text2, [154, 165, 180]);

  const bg2Resolved = panelAlpha < 0.99 ? hexWithAlpha(custom.bg2, panelAlpha) : custom.bg2;
  const bg4 = shiftHexBrightness(custom.bg3, isLight ? -14 : 12);
  const livery =
    custom.gradient?.trim() ||
    `linear-gradient(90deg, ${custom.accent}, ${custom.accent2})`;

  return {
    key: custom.id,
    name: custom.name,
    team: 'TEMA PERSONALIZADO',
    category: 'custom',
    scheme: isLight ? 'light' : 'dark',
    accent: custom.accent,
    accent2: custom.accent2,
    livery,
    rgb: accentRgb,
    tokens: {
      ...(isLight
        ? {
            surface: 'rgba(15, 23, 42, 0.03)',
            surface2: 'rgba(15, 23, 42, 0.06)',
            green: '#059669',
            greenGlow: 'rgba(5, 150, 105, 0.12)',
            amber: '#d97706',
            amberGlow: 'rgba(217, 119, 6, 0.12)',
            red: '#dc2626',
            redGlow: 'rgba(220, 38, 38, 0.12)',
            cyan: '#0284c7',
            cyanGlow: 'rgba(2, 132, 199, 0.12)',
            purple: '#7c3aed',
            purpleGlow: 'rgba(124, 58, 237, 0.12)',
            gridLine: 'rgba(15, 23, 42, 0.045)',
            bgScrim:
              'radial-gradient(ellipse 95% 95% at 50% 45%, rgba(243, 245, 249, 0.72) 0%, rgba(243, 245, 249, 0.9) 100%)',
            shadowCard: '0 4px 16px rgba(15, 23, 42, 0.06), 0 1px 3px rgba(15, 23, 42, 0.05)',
            shadowHover: '0 10px 26px rgba(15, 23, 42, 0.1), 0 2px 6px rgba(15, 23, 42, 0.06)',
            chartGrid: 'rgba(15, 23, 42, 0.08)',
            chartTick: custom.text2,
            tooltipBg: 'rgba(255, 255, 255, 0.98)',
            tooltipBorder: `rgba(${borderRgb[0]}, ${borderRgb[1]}, ${borderRgb[2]}, 0.35)`,
            tooltipTitle: custom.text,
            tooltipBody: custom.text2,
          }
        : {
            ...DARK_BASE,
            chartTick: custom.text2,
            tooltipBg: hexWithAlpha(custom.bg2, 0.96),
            tooltipBorder: `rgba(${borderRgb[0]}, ${borderRgb[1]}, ${borderRgb[2]}, 0.45)`,
            tooltipTitle: custom.text,
            tooltipBody: custom.text2,
          }),
      bg: custom.bg,
      bg2: bg2Resolved,
      bg3: custom.bg3,
      bg4,
      border: `rgba(${borderRgb[0]}, ${borderRgb[1]}, ${borderRgb[2]}, 0.28)`,
      border2: `rgba(${borderRgb[0]}, ${borderRgb[1]}, ${borderRgb[2]}, 0.52)`,
      text: custom.text,
      text2: custom.text2,
      text3: `rgba(${text2Rgb[0]}, ${text2Rgb[1]}, ${text2Rgb[2]}, 0.72)`,
      accent: custom.accent,
      accent2: custom.accent2,
      accentContrast,
      accentGlow: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, ${glowAlpha.toFixed(3)})`,
    },
  };
}

export function generateCustomThemeId(): string {
  return `custom_theme_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function resolveTheme(
  key: string | undefined | null,
  customThemes?: CustomThemeConfig[],
): ThemeDef {
  // Built-in themes always resolve first (cannot be overwritten by custom themes)
  const direct = THEMES.find((t) => t.key === key);
  if (direct) return direct;

  if (key && Array.isArray(customThemes)) {
    const customMatch = customThemes.find((c) => c.id === key);
    if (customMatch) return customThemeToThemeDef(customMatch);
  }

  const mapped = key ? LEGACY_MODE_TO_THEME[key.toLowerCase()] : undefined;
  return THEMES.find((t) => t.key === mapped) ?? THEMES[0];
}

/**
 * Applies a theme's design tokens directly onto the document root CSS custom properties.
 * Clean, O(1), zero duplicate theme stylesheets, and zero full-screen tint filters.
 */
export function applyThemeTokensToDocument(theme: ThemeDef): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const t = theme.tokens;

  root.style.setProperty('--bg', t.bg);
  root.style.setProperty('--bg2', t.bg2);
  root.style.setProperty('--bg3', t.bg3);
  root.style.setProperty('--bg4', t.bg4);
  root.style.setProperty('--surface', t.surface);
  root.style.setProperty('--surface2', t.surface2);
  root.style.setProperty('--border', t.border);
  root.style.setProperty('--border2', t.border2);
  root.style.setProperty('--text', t.text);
  root.style.setProperty('--text2', t.text2);
  root.style.setProperty('--text3', t.text3);
  root.style.setProperty('--accent', t.accent);
  root.style.setProperty('--accent2', t.accent2);
  root.style.setProperty('--accent-contrast', t.accentContrast);
  root.style.setProperty('--accent-glow', t.accentGlow);
  root.style.setProperty('--green', t.green);
  root.style.setProperty('--green-glow', t.greenGlow);
  root.style.setProperty('--amber', t.amber);
  root.style.setProperty('--amber-glow', t.amberGlow);
  root.style.setProperty('--red', t.red);
  root.style.setProperty('--red-glow', t.redGlow);
  root.style.setProperty('--cyan', t.cyan);
  root.style.setProperty('--cyan-glow', t.cyanGlow);
  root.style.setProperty('--purple', t.purple);
  root.style.setProperty('--purple-glow', t.purpleGlow);
  root.style.setProperty('--grid-line', t.gridLine);
  root.style.setProperty('--bg-scrim', t.bgScrim);
  root.style.setProperty('--shadow-card', t.shadowCard);
  root.style.setProperty('--shadow-hover', t.shadowHover);
  root.style.setProperty('--team-stripe', theme.livery);
  root.style.setProperty('--atm-r', String(theme.rgb[0]));
  root.style.setProperty('--atm-g', String(theme.rgb[1]));
  root.style.setProperty('--atm-b', String(theme.rgb[2]));
  root.style.colorScheme = theme.scheme;

  document.body.dataset.theme = theme.key;
  document.body.dataset.themeScheme = theme.scheme;
  for (const cls of Array.from(document.body.classList)) {
    if (cls.startsWith('theme-')) {
      document.body.classList.remove(cls);
    }
  }
  document.body.classList.add(`theme-${theme.key}`);
}
