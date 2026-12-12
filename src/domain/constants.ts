/**
 * Static catalogues migrated from the legacy app and extended for
 * reliable backgrounds and the procedural Web Audio system.
 */
import type { CompletionSoundId, PresetId, Settings, StartSoundId } from './types';

export const PRESETS: Record<Exclude<PresetId, 'custom'>, { focus: number; brk: number; longBrk: number }> = {
  popular: { focus: 20, brk: 5, longBrk: 15 },
  medium: { focus: 40, brk: 8, longBrk: 20 },
  extended: { focus: 60, brk: 10, longBrk: 25 },
};

export const PRESET_LABELS: Record<PresetId, string> = {
  popular: 'POPULAR',
  medium: 'MEDIO',
  extended: 'EXTENDIDO',
  custom: 'PERSONALIZADO',
};

export const CUSTOM_LIMITS = {
  focus: { min: 5, max: 120, step: 5 },
  brk: { min: 2, max: 30, step: 1 },
  longBrk: { min: 5, max: 45, step: 5 },
  cycles: { min: 1, max: 10, step: 1 },
} as const;

export const DEFAULT_MAX_CYCLES = 4;

export const XP_LEVELS = [0, 500, 1200, 2500, 4500, 7000, 10500, 15000, 21000, 30000, 50000] as const;

export const XP_PER_MINUTE = 2;

export const RANKS = [
  { name: 'NOVATO', min: 0 },
  { name: 'CONSTANTE', min: 5 },
  { name: 'ÉLITE', min: 15 },
  { name: 'SOBRECARGADO', min: 30 },
  { name: 'ARMA ACADÉMICA', min: 50 },
] as const;

export const SUBJECT_COLORS = [
  '#00e5ff', '#ef1a2d', '#ff8000', '#b052ff', '#00d2be',
  '#008f7a', '#ff0055', '#00a3cc', '#a8101e', '#e67300',
] as const;

export const SUBJECT_ICONS = ['📐', '🔬', '📊', '⚙️', '💻', '🧮', '🔭', '📡', '🧪', '📚', '🎯', '⚡', '🔧', '🧠', '📈'] as const;

export const DEFAULT_SUBJECT_ICON = '📚';
export const NEUTRAL_COLOR = '#64748b';
export const DELETED_SUBJECT_COLOR = '#475569';

export interface ThemeDef {
  key: string;
  name: string;
  team: string;
  accent: string;
  accent2: string;
  livery: string;
  rgb: [number, number, number];
}

export const THEMES: ThemeDef[] = [
  { key: 'mercedes', name: 'Mercedes AMG', team: 'AMG PETRONAS', accent: '#00d2be', accent2: '#c0c0c0', livery: 'linear-gradient(90deg,#00d2be,#00a89a,#c0c0c0)', rgb: [0, 210, 190] },
  { key: 'ferrari', name: 'Scuderia Ferrari', team: 'SCUDERIA FERRARI', accent: '#e8002d', accent2: '#ffcc00', livery: 'linear-gradient(90deg,#e8002d,#c0001a,#ffcc00)', rgb: [232, 0, 45] },
  { key: 'redbull', name: 'Red Bull Racing', team: 'ORACLE RED BULL', accent: '#3671c6', accent2: '#ffd700', livery: 'linear-gradient(90deg,#3671c6,#1a3a8a,#ffd700)', rgb: [54, 113, 198] },
  { key: 'mclaren', name: 'McLaren F1', team: 'MCLAREN F1 TEAM', accent: '#ff8000', accent2: '#00a0dc', livery: 'linear-gradient(90deg,#ff8000,#cc5500,#00a0dc)', rgb: [255, 128, 0] },
  { key: 'astonmartin', name: 'Aston Martin', team: 'ASTON MARTIN ARAMCO', accent: '#00594f', accent2: '#cedc00', livery: 'linear-gradient(90deg,#00594f,#003d36,#cedc00)', rgb: [0, 89, 79] },
  { key: 'alpine', name: 'Alpine F1', team: 'BWT ALPINE F1', accent: '#0093d0', accent2: '#ff87bc', livery: 'linear-gradient(90deg,#0093d0,#0060a0,#ff87bc)', rgb: [0, 147, 208] },
  { key: 'williams', name: 'Williams Racing', team: 'WILLIAMS RACING', accent: '#37bedd', accent2: '#ffffff', livery: 'linear-gradient(90deg,#37bedd,#1a90bb,#e0e0e0)', rgb: [55, 190, 221] },
  { key: 'haas', name: 'Haas F1 Team', team: 'MONEYGRAM HAAS', accent: '#e8172c', accent2: '#b0b0b0', livery: 'linear-gradient(90deg,#e8172c,#a00010,#b0b0b0)', rgb: [232, 23, 44] },
  { key: 'sauber', name: 'Kick Sauber', team: 'STAKE F1 KICK SAUBER', accent: '#52e252', accent2: '#b8ff00', livery: 'linear-gradient(90deg,#52e252,#28b828,#b8ff00)', rgb: [82, 226, 82] },
  { key: 'rb', name: 'Visa Cash App RB', team: 'VISA CASH APP RB', accent: '#6692ff', accent2: '#ffb800', livery: 'linear-gradient(90deg,#6692ff,#3355cc,#ffb800)', rgb: [102, 146, 255] },
];

export const DEFAULT_THEME = 'mercedes';

const LEGACY_MODE_TO_THEME: Record<string, string> = {
  deepfocus: 'mercedes',
  survival: 'ferrari',
  recovery: 'mercedes',
  standard: 'mclaren',
};

export function resolveTheme(key: string | undefined | null): ThemeDef {
  const direct = THEMES.find((t) => t.key === key);
  if (direct) return direct;
  const mapped = key ? LEGACY_MODE_TO_THEME[key] : undefined;
  return THEMES.find((t) => t.key === mapped) ?? THEMES[0];
}

export interface BackgroundDef {
  id: string;
  label: string;
  cat: string;
  url: string;
  /** Atmospheric visual fallback rendered while loading or if remote URL is unavailable. */
  fallbackGradient: string;
}

export const DEFAULT_BACKGROUND_ID = 'cyber';
export const DEFAULT_CUSTOM_FALLBACK_GRADIENT =
  'radial-gradient(ellipse 80% 60% at 25% 25%, rgba(0,210,190,0.22), transparent 65%), linear-gradient(155deg, #050a12 0%, #0a1420 50%, #03060c 100%)';

/**
 * Built-in backgrounds. Every URL verified HTTP 200 image/jpeg (fixed broken 404
 * legacy `rain` URL) and paired with an atmospheric CSS gradient fallback.
 */
export const BACKGROUNDS: BackgroundDef[] = [
  {
    id: 'none',
    label: 'NINGUNO',
    cat: 'básico',
    url: '',
    fallbackGradient: 'linear-gradient(160deg, var(--bg) 0%, var(--bg2) 100%)',
  },
  {
    id: 'cyber',
    label: 'LLUVIA CYBER',
    cat: 'cyberpunk',
    url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 20% 20%, rgba(0,229,255,0.22), transparent 60%), linear-gradient(160deg, #050918 0%, #0c1733 55%, #04070f 100%)',
  },
  {
    id: 'city',
    label: 'CIUDAD NEÓN',
    cat: 'cyberpunk',
    url: 'https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 70% 25%, rgba(176,82,255,0.22), transparent 60%), linear-gradient(155deg, #090616 0%, #150e2b 55%, #05040c 100%)',
  },
  {
    id: 'space',
    label: 'ESPACIO PROFUNDO',
    cat: 'sci-fi',
    url: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(54,113,198,0.24), transparent 65%), linear-gradient(180deg, #02040d 0%, #091229 60%, #010208 100%)',
  },
  {
    id: 'dark',
    label: 'ACADEMIA OSCURA',
    cat: 'academia',
    url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 30% 30%, rgba(180,120,60,0.2), transparent 65%), linear-gradient(160deg, #0c0906 0%, #1a120a 55%, #070503 100%)',
  },
  {
    id: 'forest',
    label: 'BOSQUE NOCTURNO',
    cat: 'naturaleza',
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 40% 20%, rgba(0,145,105,0.24), transparent 62%), linear-gradient(165deg, #030b07 0%, #081c12 55%, #020705 100%)',
  },
  {
    id: 'mountain',
    label: 'MONTAÑA',
    cat: 'naturaleza',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 65% 25%, rgba(90,140,180,0.24), transparent 62%), linear-gradient(160deg, #050a10 0%, #0e1c2a 55%, #04070b 100%)',
  },
  {
    id: 'rain',
    label: 'LLUVIA URBANA',
    cat: 'ambiente',
    url: 'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 35% 30%, rgba(0,180,216,0.22), transparent 65%), linear-gradient(165deg, #040a12 0%, #0c1d2b 55%, #03070d 100%)',
  },
  {
    id: 'desk',
    label: 'ESCRITORIO LOFI',
    cat: 'lofi',
    url: 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 25% 35%, rgba(255,128,0,0.18), transparent 60%), linear-gradient(160deg, #0d0805 0%, #1c120c 55%, #080503 100%)',
  },
  {
    id: 'cockpit',
    label: 'CABINA TÁCTICA',
    cat: 'sci-fi',
    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 40%, rgba(232,0,45,0.2), transparent 62%), linear-gradient(160deg, #0b0406 0%, #1a090d 55%, #060203 100%)',
  },
  {
    id: 'library',
    label: 'BIBLIOTECA',
    cat: 'academia',
    url: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 25%, rgba(210,160,80,0.2), transparent 65%), linear-gradient(160deg, #0d0905 0%, #1e150c 55%, #080503 100%)',
  },
  {
    id: 'neon',
    label: 'CALLE NEÓN',
    cat: 'cyberpunk',
    url: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 75% 25%, rgba(255,0,100,0.22), transparent 58%), radial-gradient(ellipse at 20% 70%, rgba(0,229,255,0.2), transparent 58%), linear-gradient(155deg, #080412 0%, #140a24 100%)',
  },
];

export interface SoundOptionDef<T extends string> {
  id: T;
  name: string;
  description: string;
}

/** 5 procedural start sounds — short, gentle, minimalist, technological. */
export const START_SOUNDS: SoundOptionDef<StartSoundId>[] = [
  {
    id: 'pulse-chime',
    name: 'Pulso Armónico',
    description: 'Seno cálido con destello de octava suave y decaimiento limpio',
  },
  {
    id: 'telemetry-ping',
    name: 'Ping de Telemetría',
    description: 'Quinta ascendente minimalista con oscilador dual triangular',
  },
  {
    id: 'pit-release',
    name: 'Luz Verde',
    description: 'Arpegio suave de 3 notas filtrado tipo cabina de salida',
  },
  {
    id: 'glass-tap',
    name: 'Cristal F1',
    description: 'Toque vítreo por síntesis FM con armónico breve y cristalino',
  },
  {
    id: 'cyber-lock',
    name: 'Enganche Neural',
    description: 'Acorde sutil filtrado con confirmación aguda de inicio',
  },
];

/** 5 procedural completion alarms — loud, multi-layered, distinctive, distortion-free. */
export const COMPLETION_SOUNDS: SoundOptionDef<CompletionSoundId>[] = [
  {
    id: 'apex-horn',
    name: 'Sirena Apex',
    description: 'Acorde de 3 capas (diente de sierra, triángulo y sub) en 3 ráfagas firmes',
  },
  {
    id: 'sector-beacon',
    name: 'Baliza de Sector',
    description: 'Baliza bitonal de pit-wall con modulación FM en 4 pulsos de alta claridad',
  },
  {
    id: 'checkered-fanfare',
    name: 'Bandera a Cuadros',
    description: 'Fanfarria armónica de 4 notas con bajo de octava y filtro resonante',
  },
  {
    id: 'radar-klaxon',
    name: 'Alerta de Radar',
    description: 'Barrido dual sincronizado con modulación de amplitud en 3 ciclos',
  },
  {
    id: 'chrono-bell',
    name: 'Campana Crono',
    description: 'Campana metálica por síntesis aditiva con 4 parciales resonantes',
  },
];

export const DEFAULT_AUDIO_SETTINGS = {
  soundEnabled: true,
  startSoundEnabled: true,
  completionSoundEnabled: true,
  startSoundId: 'pulse-chime' as StartSoundId,
  completionSoundId: 'apex-horn' as CompletionSoundId,
  alarmRepeat: false,
  volume: 0.75,
};

export const DEFAULT_QUOTES = [
  'La disciplina es elegir lo que quieres más por encima de lo que quieres ahora.',
  'No el momento perfecto. Solo el siguiente paso.',
  'Un sistema supera a la motivación.',
  'El esfuerzo no se negocia.',
  'Cada sesión es una inversión que no caduca.',
  'El conocimiento compuesto: la única ventaja real.',
  'No interrumpas a tu enemigo cuando está cometiendo un error. — Napoleón',
  'Trabaja en silencio. Deja que tu rendimiento hable.',
  'El cerebro que no se entrena, oxida.',
  'No hay atajos hacia un lugar que valga la pena ir.',
  'La constancia construye lo que la inspiración promete.',
  'La presión forja diamantes. Tú eres el carbono.',
  'Hoy es el pasado de tu futuro yo.',
  'Conocimiento profundo, ventaja asimétrica.',
  'El precio de la excelencia es la atención.',
  'Misión iniciada. Compromiso total.',
  'Los sistemas ganan. La motivación oscila.',
  'Construye el cerebro que merece el resultado.',
] as const;

export const EXAM_TYPES = ['Parcial', 'Recuperatorio', 'Final', 'TP', 'Entrega', 'Oral', 'Quiz', 'Otro'] as const;

export const COMMON_TIMEZONES = [
  'America/Argentina/Buenos_Aires', 'America/Bogota', 'America/Lima', 'America/Santiago',
  'America/Mexico_City', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'Europe/Madrid', 'Europe/London', 'Europe/Berlin', 'Europe/Paris',
  'Europe/Rome', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Kolkata', 'Australia/Sydney',
  'Pacific/Auckland', 'UTC',
] as const;

export const DEFAULT_SETTINGS: Settings = {
  mode: 'mercedes',
  theme: 'mercedes',
  autostart: false,
  animations: true,
  glow: true,
  selectedBg: DEFAULT_BACKGROUND_ID,
  focusMin: 25,
  breakMin: 5,
  longBreakMin: 15,
  preset: 'popular',
  soundEnabled: DEFAULT_AUDIO_SETTINGS.soundEnabled,
  startSoundEnabled: DEFAULT_AUDIO_SETTINGS.startSoundEnabled,
  completionSoundEnabled: DEFAULT_AUDIO_SETTINGS.completionSoundEnabled,
  startSoundId: DEFAULT_AUDIO_SETTINGS.startSoundId,
  completionSoundId: DEFAULT_AUDIO_SETTINGS.completionSoundId,
  alarmRepeat: DEFAULT_AUDIO_SETTINGS.alarmRepeat,
  volume: DEFAULT_AUDIO_SETTINGS.volume,
  showQuotes: true,
  customQuotes: [],
  customBackgrounds: [],
  lastSubject: '',
  examTimezone: 'auto',
};

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const;
export const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'] as const;
export const WEEKDAY_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
export const WEEKDAY_LETTER = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
