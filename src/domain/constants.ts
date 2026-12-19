/**
 * Static catalogues migrated from the legacy app and extended for
 * reliable backgrounds and the procedural Web Audio system.
 */
import { DEFAULT_DUMP_RETENTION_DAYS } from './brain-dump';
import type { CompletionSoundId, PresetId, Settings, StartSoundId, TimerDesignId } from './types';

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

export {
  applyThemeTokensToDocument,
  customThemeToThemeDef,
  DEFAULT_THEME,
  generateCustomThemeId,
  resolveTheme,
  THEMES,
  type ThemeCategory,
  type ThemeDef,
  type ThemeTokens,
} from './themes';

export const DEFAULT_DAILY_GOAL_MINUTES = 120;
export const DAILY_GOAL_LIMITS = { min: 15, max: 720, step: 15 } as const;
export const DAILY_GOAL_PRESETS = [60, 120, 180, 240] as const;

export const DEFAULT_TIMER_DESIGN: TimerDesignId = 'telemetry-ring';

export interface TimerDesignDef {
  id: TimerDesignId;
  number: number;
  name: string;
  subtitle: string;
  description: string;
}

/** Six selectable Pomodoro timer interface layouts (default: #2 Telemetry Ring). */
export const TIMER_DESIGNS: TimerDesignDef[] = [
  {
    id: 'racing-gauge',
    number: 1,
    name: 'RACING GAUGE',
    subtitle: 'Tacómetro de Competición',
    description: 'Tacómetro circular con escala numérica, zonas de telemetría y módulos laterales.',
  },
  {
    id: 'telemetry-ring',
    number: 2,
    name: 'TELEMETRY RING',
    subtitle: 'Anillo Minimalista',
    description: 'Anillo circular limpio con mayor presencia visual, foco central y barra de siguiente fase.',
  },
  {
    id: 'pit-wall',
    number: 3,
    name: 'PIT WALL',
    subtitle: 'Centro de Control',
    description: 'Panel modular de ingeniería con arco compacto, barra segmentada y métricas en vivo.',
  },
  {
    id: 'digital-racing',
    number: 4,
    name: 'DIGITAL RACING',
    subtitle: 'Display de Competición',
    description: 'Cronómetro digital de alto impacto con columnas LED laterales de progreso e intensidad.',
  },
  {
    id: 'performance-arc',
    number: 5,
    name: 'PERFORMANCE ARC',
    subtitle: 'Arco de Rendimiento',
    description: 'Arco semicircular de 180° con marcadores porcentuales y tarjetas de sesión.',
  },
  {
    id: 'hybrid-cockpit',
    number: 6,
    name: 'HYBRID COCKPIT',
    subtitle: 'Instrumento Híbrido',
    description: 'Instrumento circular rodeado de módulos de telemetría diaria y dock inferior de control.',
  },
];

export type BackgroundCategory =
  | 'motorsport'
  | 'space'
  | 'nature'
  | 'abstract'
  | 'urban'
  | 'basic';

export interface BackgroundDef {
  id: string;
  label: string;
  cat: BackgroundCategory;
  url: string;
  /** Atmospheric visual fallback rendered while loading or if remote URL is unavailable. */
  fallbackGradient: string;
}

export const BACKGROUND_CATEGORIES: { id: BackgroundCategory; label: string }[] = [
  { id: 'motorsport', label: 'F1 & MOTORSPORT' },
  { id: 'space', label: 'ESPACIO' },
  { id: 'nature', label: 'NATURALEZA' },
  { id: 'abstract', label: 'ABSTRACTO' },
  { id: 'urban', label: 'URBANO' },
  { id: 'basic', label: 'BÁSICO' },
];

export const DEFAULT_BACKGROUND_ID = 'cyber';
export const DEFAULT_CUSTOM_FALLBACK_GRADIENT =
  'radial-gradient(ellipse 80% 60% at 25% 25%, rgba(0,210,190,0.22), transparent 65%), linear-gradient(155deg, #050a12 0%, #0a1420 50%, #03060c 100%)';

/**
 * Curated built-in background library (33 options across 6 categories).
 * Every remote URL is verified HTTP 200 image/jpeg with auto-format optimization
 * and a bespoke atmospheric CSS gradient fallback. Legacy 'ACADEMIA OSCURA' ('dark')
 * has been removed cleanly (stored references fall back safely to DEFAULT_BACKGROUND_ID).
 */
export const BACKGROUNDS: BackgroundDef[] = [
  // ── BÁSICO ──
  {
    id: 'none',
    label: 'NINGUNO',
    cat: 'basic',
    url: '',
    fallbackGradient: 'linear-gradient(160deg, var(--bg) 0%, var(--bg2) 100%)',
  },

  // ── FÓRMULA 1 & MOTORSPORT ──
  {
    id: 'f1-night',
    label: 'CIRCUITO NOCTURNO',
    cat: 'motorsport',
    url: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 25% 25%, rgba(225,6,0,0.24), transparent 62%), linear-gradient(155deg, #07080c 0%, #151722 55%, #040507 100%)',
  },
  {
    id: 'f1-track',
    label: 'APEX EN PISTA',
    cat: 'motorsport',
    url: 'https://images.unsplash.com/photo-1541443131876-44b03de101c5?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 65% 30%, rgba(255,128,0,0.22), transparent 60%), linear-gradient(160deg, #08090d 0%, #171922 55%, #040508 100%)',
  },
  {
    id: 'f1-speed',
    label: 'VELOCIDAD CARBONO',
    cat: 'motorsport',
    url: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 30% 35%, rgba(0,210,190,0.22), transparent 62%), linear-gradient(160deg, #06090c 0%, #121820 55%, #040608 100%)',
  },
  {
    id: 'f1-garage',
    label: 'BOXES Y GARAGE',
    cat: 'motorsport',
    url: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 70% 25%, rgba(56,189,248,0.2), transparent 62%), linear-gradient(160deg, #07080d 0%, #131621 55%, #040508 100%)',
  },
  {
    id: 'f1-dash',
    label: 'TELEMETRÍA GT',
    cat: 'motorsport',
    url: 'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 40% 30%, rgba(239,68,68,0.2), transparent 60%), linear-gradient(160deg, #09080c 0%, #18141e 55%, #050408 100%)',
  },
  {
    id: 'f1-blur',
    label: 'TURBO MOTION',
    cat: 'motorsport',
    url: 'https://images.unsplash.com/photo-1544636331-e26879cd4d9b?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 60% 35%, rgba(245,158,11,0.22), transparent 60%), linear-gradient(160deg, #08090c 0%, #161820 55%, #040507 100%)',
  },
  {
    id: 'cockpit',
    label: 'CABINA TÁCTICA',
    cat: 'motorsport',
    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 40%, rgba(232,0,45,0.2), transparent 62%), linear-gradient(160deg, #0b0406 0%, #1a090d 55%, #060203 100%)',
  },

  // ── ESPACIO & GALAXIAS ──
  {
    id: 'space',
    label: 'ESPACIO PROFUNDO',
    cat: 'space',
    url: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(54,113,198,0.24), transparent 65%), linear-gradient(180deg, #02040d 0%, #091229 60%, #010208 100%)',
  },
  {
    id: 'nebula',
    label: 'NEBULOSA ORIÓN',
    cat: 'space',
    url: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 40% 35%, rgba(168,85,247,0.26), transparent 62%), linear-gradient(165deg, #050310 0%, #120a26 55%, #03020a 100%)',
  },
  {
    id: 'galaxy',
    label: 'GALAXIA ESPIRAL',
    cat: 'space',
    url: 'https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 55% 40%, rgba(56,189,248,0.24), transparent 60%), linear-gradient(170deg, #030612 0%, #0a1530 55%, #02040a 100%)',
  },
  {
    id: 'cosmos',
    label: 'ÓRBITA TERRESTRE',
    cat: 'space',
    url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(0,229,255,0.24), transparent 64%), linear-gradient(170deg, #020814 0%, #071b33 55%, #01050c 100%)',
  },
  {
    id: 'stars',
    label: 'CONSTELACIONES',
    cat: 'space',
    url: 'https://images.unsplash.com/photo-1444703686981-a3abbc4d4fe3?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 30% 25%, rgba(99,102,241,0.24), transparent 62%), linear-gradient(175deg, #03040e 0%, #0b1026 55%, #020308 100%)',
  },
  {
    id: 'planet',
    label: 'HORIZONTE PLANETARIO',
    cat: 'space',
    url: 'https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 60% 35%, rgba(14,165,233,0.24), transparent 62%), linear-gradient(165deg, #030711 0%, #0a182d 55%, #02040a 100%)',
  },

  // ── NATURALEZA & PAISAJES ──
  {
    id: 'cyber',
    label: 'NOCHE ESTRELLADA',
    cat: 'nature',
    url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 20% 20%, rgba(0,229,255,0.22), transparent 60%), linear-gradient(160deg, #050918 0%, #0c1733 55%, #04070f 100%)',
  },
  {
    id: 'mountain',
    label: 'MONTAÑA',
    cat: 'nature',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 65% 25%, rgba(90,140,180,0.24), transparent 62%), linear-gradient(160deg, #050a10 0%, #0e1c2a 55%, #04070b 100%)',
  },
  {
    id: 'forest',
    label: 'BOSQUE NOCTURNO',
    cat: 'nature',
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 40% 20%, rgba(0,145,105,0.24), transparent 62%), linear-gradient(165deg, #030b07 0%, #081c12 55%, #020705 100%)',
  },
  {
    id: 'rain',
    label: 'LLUVIA URBANA',
    cat: 'nature',
    url: 'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 35% 30%, rgba(0,180,216,0.22), transparent 65%), linear-gradient(165deg, #040a12 0%, #0c1d2b 55%, #03070d 100%)',
  },
  {
    id: 'aurora',
    label: 'AURORA BOREAL',
    cat: 'nature',
    url: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 45% 25%, rgba(16,185,129,0.26), transparent 62%), linear-gradient(165deg, #030d0b 0%, #08201d 55%, #020807 100%)',
  },
  {
    id: 'ocean',
    label: 'OCÉANO NOCTURNO',
    cat: 'nature',
    url: 'https://images.unsplash.com/photo-1505118380757-91f5f5632de0?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 35%, rgba(6,182,212,0.22), transparent 62%), linear-gradient(170deg, #030911 0%, #081929 55%, #02060b 100%)',
  },
  {
    id: 'alpine-lake',
    label: 'LAGO ALPINO',
    cat: 'nature',
    url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(56,189,248,0.2), transparent 62%), linear-gradient(165deg, #050a10 0%, #0e1c28 55%, #03070b 100%)',
  },

  // ── ABSTRACTO & MINIMALISTA ──
  {
    id: 'abs-carbon',
    label: 'GRADIENTE PROFUNDO',
    cat: 'abstract',
    url: 'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 30% 30%, rgba(37,99,235,0.24), transparent 62%), linear-gradient(160deg, #060914 0%, #0e1730 55%, #04060d 100%)',
  },
  {
    id: 'abs-geo',
    label: 'GEOMETRÍA NEÓN',
    cat: 'abstract',
    url: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 70% 30%, rgba(244,63,142,0.22), transparent 62%), linear-gradient(160deg, #0a0612 0%, #190e2b 55%, #05030a 100%)',
  },
  {
    id: 'abs-wave',
    label: 'ONDAS LÍQUIDAS',
    cat: 'abstract',
    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 40% 40%, rgba(99,102,241,0.24), transparent 62%), linear-gradient(160deg, #070814 0%, #131630 55%, #04050c 100%)',
  },
  {
    id: 'abs-dark',
    label: 'FLUJO GRAFITO',
    cat: 'abstract',
    url: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 35%, rgba(148,163,184,0.18), transparent 62%), linear-gradient(160deg, #08090c 0%, #14171f 55%, #050608 100%)',
  },
  {
    id: 'abs-mesh',
    label: 'AURORA ABSTRACTO',
    cat: 'abstract',
    url: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 35% 30%, rgba(168,85,247,0.22), transparent 62%), linear-gradient(160deg, #080614 0%, #15102c 55%, #05040c 100%)',
  },

  // ── ARQUITECTURA & URBANO ──
  {
    id: 'city',
    label: 'CIUDAD NEÓN',
    cat: 'urban',
    url: 'https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 70% 25%, rgba(176,82,255,0.22), transparent 60%), linear-gradient(155deg, #090616 0%, #150e2b 55%, #05040c 100%)',
  },
  {
    id: 'neon',
    label: 'CALLE NEÓN',
    cat: 'urban',
    url: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 75% 25%, rgba(255,0,100,0.22), transparent 58%), radial-gradient(ellipse at 20% 70%, rgba(0,229,255,0.2), transparent 58%), linear-gradient(155deg, #080412 0%, #140a24 100%)',
  },
  {
    id: 'urban-night',
    label: 'METRÓPOLIS NOCTURNA',
    cat: 'urban',
    url: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(56,189,248,0.2), transparent 62%), linear-gradient(160deg, #060912 0%, #10192b 55%, #04060b 100%)',
  },
  {
    id: 'arch-dark',
    label: 'ARQUITECTURA MODERNA',
    cat: 'urban',
    url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 40% 25%, rgba(148,163,184,0.2), transparent 62%), linear-gradient(160deg, #070a0f 0%, #121924 55%, #040609 100%)',
  },
  {
    id: 'tokyo-night',
    label: 'TOKIO DE NOCHE',
    cat: 'urban',
    url: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 60% 30%, rgba(239,68,68,0.22), transparent 62%), linear-gradient(160deg, #090612 0%, #170f28 55%, #05030a 100%)',
  },
  {
    id: 'desk',
    label: 'ESCRITORIO LOFI',
    cat: 'urban',
    url: 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 25% 35%, rgba(255,128,0,0.18), transparent 60%), linear-gradient(160deg, #0d0805 0%, #1c120c 55%, #080503 100%)',
  },
  {
    id: 'library',
    label: 'BIBLIOTECA',
    cat: 'urban',
    url: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1920&q=80',
    fallbackGradient: 'radial-gradient(ellipse at 50% 25%, rgba(210,160,80,0.2), transparent 65%), linear-gradient(160deg, #0d0905 0%, #1e150c 55%, #080503 100%)',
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
  customThemes: [],
  lastSubject: '',
  examTimezone: 'auto',
  maxCycles: DEFAULT_MAX_CYCLES,
  dailyGoalMinutes: DEFAULT_DAILY_GOAL_MINUTES,
  timerDesign: DEFAULT_TIMER_DESIGN,
  dumpRetentionDays: DEFAULT_DUMP_RETENTION_DAYS,
};

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const;
export const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'] as const;
export const WEEKDAY_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
export const WEEKDAY_LETTER = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
