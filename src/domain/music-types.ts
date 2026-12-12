/**
 * Domain models, built-in royalty-free collection catalog, and Zod schemas
 * for OVERCLOCK MUSIC.
 */
import { z } from 'zod';

export type MusicSource = 'ambient' | 'spotify' | 'youtube';

export type RepeatMode = 'off' | 'all' | 'one';

export interface ProviderCapabilities {
  canPlayPause: boolean;
  canPrevNext: boolean;
  canSeek: boolean;
  canVolume: boolean;
  canShuffle: boolean;
  canRepeat: boolean;
  prevNextReason?: string;
  volumeReason?: string;
}

export interface UnifiedPlaybackState {
  isPlaying: boolean;
  isBuffering: boolean;
  isReady: boolean;
  statusLabel: 'playing' | 'paused' | 'buffering' | 'idle' | 'error';
  currentTimeSec: number;
  durationSec: number;
  trackTitle: string;
  trackArtist: string;
  trackSubtitle: string;
  artworkUrl: string | null;
  activeDeviceName?: string;
  playlistLength: number;
  playlistIndex: number;
  error: string | null;
  capabilities: ProviderCapabilities;
}

export interface SpotifyUserProfile {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  product: string;
  isPremium: boolean;
  profileUrl: string | null;
}

export interface SpotifyAccountSession {
  loading: boolean;
  configured: boolean;
  connected: boolean;
  redirectUri: string;
  loopbackWarning: boolean;
  user: SpotifyUserProfile | null;
  error: string | null;
}

export interface SpotifyPlaylistSummary {
  id: string;
  name: string;
  uri: string;
  imageUrl: string | null;
  trackCount: number;
  ownerName: string;
  externalUrl: string;
}

export interface SpotifySavedTrack {
  id: string;
  name: string;
  artist: string;
  albumName: string;
  uri: string;
  durationSec: number;
  artworkUrl: string | null;
  externalUrl: string;
}

export interface SpotifyConnectDevice {
  id: string;
  name: string;
  type: string;
  volumePercent: number | null;
  supportsVolume: boolean;
}

export interface SpotifyConnectState {
  active: boolean;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  trackTitle: string;
  trackArtist: string;
  albumName: string;
  artworkUrl: string | null;
  trackUri: string | null;
  device: SpotifyConnectDevice | null;
  error: string | null;
}

export type AmbientCollectionId = 'all' | 'focus' | 'lofi' | 'night' | 'uploads';

export type AmbientSynthProfile =
  | 'midnight-drift'
  | 'lofi-rain'
  | 'orbital-pad'
  | 'velvet-rhodes'
  | 'telemetry-pulse'
  | 'nordic-mist';

export interface AmbientTrack {
  id: string;
  title: string;
  artist: string;
  collection: Exclude<AmbientCollectionId, 'all'>;
  source: 'builtin' | 'upload';
  /** Duration in seconds (estimated/measured). */
  durationSec: number;
  /** CSS gradient / artwork palette for cover tile. */
  artworkGradient: string;
  artworkAccent: string;
  /** Present on built-in procedural royalty-free ambient tracks. */
  synthProfile?: AmbientSynthProfile;
  /** Present on user-uploaded tracks persisted in IndexedDB. */
  mimeType?: string;
  sizeBytes?: number;
  createdAt?: string;
}

export interface UploadedTrackMeta {
  id: string;
  title: string;
  artist: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  createdAt: string;
}

export type ExternalProvider = 'spotify' | 'youtube';

export type SpotifyItemKind = 'track' | 'album' | 'playlist';

export interface SavedExternalItem {
  id: string;
  provider: ExternalProvider;
  title: string;
  originalUrl: string;
  embedUrl: string | null;
  embeddable: boolean;
  kind: string;
  /** Official Spotify URI (e.g. `spotify:playlist:37i9dQZF1DX8Uebhn9wzrS`). */
  spotifyUri?: string;
  /** Official YouTube 11-char video ID when present. */
  youtubeVideoId?: string;
  /** Official YouTube embeddable playlist ID (`PL...`, `OLAK5uy_...`) when present. */
  youtubeListId?: string;
  fallbackReason?: string;
  createdAt: string;
}

export interface MusicPreferences {
  /** Whether music was actively enabled by the user (used for startup restore). */
  enabled: boolean;
  /** Currently selected source ('ambient' | 'spotify' | 'youtube'). */
  activeSource: MusicSource;
  /** Currently selected ambient/personal track ID. */
  selectedAmbientTrackId: string;
  /** Selected ambient collection filter. */
  selectedCollection: AmbientCollectionId;
  /** Independent music volume (0..1). Never affects Pomodoro alarms. */
  volume: number;
  /** Whether music is muted. */
  muted: boolean;
  /** Shuffle playback order for local/ambient tracks. */
  shuffle: boolean;
  /** Repeat mode for local/ambient tracks ('off' | 'all' | 'one'). */
  repeatMode: RepeatMode;
  /** Ordered playback queue of track IDs (personal library & ambient tracks). */
  queue: string[];
  /** Automatically reduce music volume during Pomodoro completion alarms. */
  duckOnAlarm: boolean;
  /** Target ducking volume multiplier (0.1..0.5, default 0.2 = 20% of music volume). */
  duckRatio: number;
  /** Show compact persistent mini-player across all pages. */
  showMiniPlayer: boolean;
  /** Active Spotify item loaded in the embed pane. */
  activeSpotify: SavedExternalItem | null;
  /** Active YouTube Music item loaded in the embed/fallback pane. */
  activeYouTube: SavedExternalItem | null;
  /** Saved favorite external links/playlists (Spotify + YouTube Music). */
  favorites: SavedExternalItem[];
  /** Metadata for user-uploaded audio files (binaries stored in IndexedDB). */
  uploadedTracks: UploadedTrackMeta[];
}

export const BUILTIN_AMBIENT_TRACKS: AmbientTrack[] = [
  {
    id: 'builtin_midnight_drift',
    title: 'Midnight Telemetry',
    artist: 'OVERCLOCK Studio · Original CC0',
    collection: 'night',
    source: 'builtin',
    durationSec: 24,
    artworkGradient: 'linear-gradient(135deg, #0b1628 0%, #153450 55%, #07101c 100%)',
    artworkAccent: '#38bdf8',
    synthProfile: 'midnight-drift',
  },
  {
    id: 'builtin_lofi_rain',
    title: 'Rain on Carbon',
    artist: 'OVERCLOCK Studio · Original CC0',
    collection: 'lofi',
    source: 'builtin',
    durationSec: 24,
    artworkGradient: 'linear-gradient(135deg, #101923 0%, #1c3140 55%, #091016 100%)',
    artworkAccent: '#00d2be',
    synthProfile: 'lofi-rain',
  },
  {
    id: 'builtin_orbital_pad',
    title: 'Deep Focus Horizon',
    artist: 'OVERCLOCK Studio · Original CC0',
    collection: 'focus',
    source: 'builtin',
    durationSec: 24,
    artworkGradient: 'linear-gradient(135deg, #121024 0%, #261f4d 55%, #090814 100%)',
    artworkAccent: '#a855f7',
    synthProfile: 'orbital-pad',
  },
  {
    id: 'builtin_velvet_rhodes',
    title: 'Velvet Lo-Fi Keys',
    artist: 'OVERCLOCK Studio · Original CC0',
    collection: 'lofi',
    source: 'builtin',
    durationSec: 24,
    artworkGradient: 'linear-gradient(135deg, #1d1410 0%, #3d271a 55%, #100b08 100%)',
    artworkAccent: '#f59e0b',
    synthProfile: 'velvet-rhodes',
  },
  {
    id: 'builtin_telemetry_pulse',
    title: 'Sector Flow State',
    artist: 'OVERCLOCK Studio · Original CC0',
    collection: 'focus',
    source: 'builtin',
    durationSec: 24,
    artworkGradient: 'linear-gradient(135deg, #0b1918 0%, #133b35 55%, #06100f 100%)',
    artworkAccent: '#10b981',
    synthProfile: 'telemetry-pulse',
  },
  {
    id: 'builtin_nordic_mist',
    title: 'Nordic Night Study',
    artist: 'OVERCLOCK Studio · Original CC0',
    collection: 'night',
    source: 'builtin',
    durationSec: 24,
    artworkGradient: 'linear-gradient(135deg, #0f1722 0%, #213448 55%, #090e16 100%)',
    artworkAccent: '#7dd3fc',
    synthProfile: 'nordic-mist',
  },
];

export const AMBIENT_COLLECTIONS: { id: AmbientCollectionId; label: string }[] = [
  { id: 'all', label: 'TODAS' },
  { id: 'focus', label: 'DEEP FOCUS' },
  { id: 'lofi', label: 'CHILL & LO-FI' },
  { id: 'night', label: 'NIGHT TELEMETRY' },
  { id: 'uploads', label: 'MIS PISTAS' },
];

export const DEFAULT_MUSIC_PREFERENCES: MusicPreferences = {
  enabled: false,
  activeSource: 'ambient',
  selectedAmbientTrackId: BUILTIN_AMBIENT_TRACKS[0].id,
  selectedCollection: 'all',
  volume: 0.45,
  muted: false,
  shuffle: false,
  repeatMode: 'all',
  queue: [],
  duckOnAlarm: true,
  duckRatio: 0.2,
  showMiniPlayer: true,
  activeSpotify: null,
  activeYouTube: null,
  favorites: [],
  uploadedTracks: [],
};

export function uploadedMetaToAmbientTrack(meta: UploadedTrackMeta): AmbientTrack {
  return {
    id: meta.id,
    title: meta.title,
    artist: meta.artist || 'Archivo local',
    collection: 'uploads',
    source: 'upload',
    durationSec: meta.durationSec,
    artworkGradient: 'linear-gradient(135deg, #161822 0%, #262b3d 55%, #0e1017 100%)',
    artworkAccent: 'var(--accent)',
    mimeType: meta.mimeType,
    sizeBytes: meta.sizeBytes,
    createdAt: meta.createdAt,
  };
}

// --- Zod Validation Schemas ---

const safeExternalUrlSchema = z
  .string()
  .min(1)
  .max(1024)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  });

export const savedExternalItemSchema = z.object({
  id: z.string().min(1).max(120),
  provider: z.enum(['spotify', 'youtube']),
  title: z.string().trim().min(1).max(160),
  originalUrl: safeExternalUrlSchema,
  embedUrl: safeExternalUrlSchema.nullable(),
  embeddable: z.boolean(),
  kind: z.string().max(40).catch('link'),
  spotifyUri: z.string().max(120).optional(),
  youtubeVideoId: z.string().max(32).optional(),
  youtubeListId: z.string().max(120).optional(),
  fallbackReason: z.string().max(300).optional(),
  createdAt: z.string().catch(() => new Date().toISOString()),
});

export const uploadedTrackMetaSchema = z.object({
  id: z.string().regex(/^custom_audio_[a-zA-Z0-9_-]{4,64}$/),
  title: z.string().trim().min(1).max(140),
  artist: z.string().trim().max(100).catch('Archivo local'),
  mimeType: z.string().min(1).max(80),
  sizeBytes: z.number().int().positive(),
  durationSec: z.number().finite().min(0).catch(0),
  createdAt: z.string().catch(() => new Date().toISOString()),
});

const musicPrefsRawSchema = z
  .object({
    enabled: z.boolean().optional(),
    activeSource: z.enum(['ambient', 'spotify', 'youtube']).optional(),
    selectedAmbientTrackId: z.string().optional(),
    selectedCollection: z.enum(['all', 'focus', 'lofi', 'night', 'uploads']).optional(),
    volume: z.number().finite().min(0).max(1).optional(),
    muted: z.boolean().optional(),
    shuffle: z.boolean().optional(),
    repeatMode: z.enum(['off', 'all', 'one']).optional(),
    queue: z.array(z.string()).optional(),
    duckOnAlarm: z.boolean().optional(),
    duckRatio: z.number().finite().min(0.05).max(0.6).optional(),
    showMiniPlayer: z.boolean().optional(),
    activeSpotify: z.unknown().optional(),
    activeYouTube: z.unknown().optional(),
    favorites: z.array(z.unknown()).optional(),
    uploadedTracks: z.array(z.unknown()).optional(),
  })
  .passthrough();

export function normalizeMusicPreferences(raw: unknown): MusicPreferences {
  const parsed = musicPrefsRawSchema.safeParse(raw);
  const input = parsed.success ? parsed.data : {};

  const uploadedTracks: UploadedTrackMeta[] = [];
  if (Array.isArray(input.uploadedTracks)) {
    const seen = new Set<string>();
    for (const item of input.uploadedTracks) {
      const r = uploadedTrackMetaSchema.safeParse(item);
      if (r.success && !seen.has(r.data.id)) {
        seen.add(r.data.id);
        uploadedTracks.push(r.data);
      }
    }
  }

  const favorites: SavedExternalItem[] = [];
  if (Array.isArray(input.favorites)) {
    const seen = new Set<string>();
    for (const item of input.favorites) {
      const r = savedExternalItemSchema.safeParse(item);
      if (r.success && !seen.has(r.data.id)) {
        seen.add(r.data.id);
        favorites.push(r.data);
      }
    }
  }

  const validTrackIds = new Set<string>([
    ...BUILTIN_AMBIENT_TRACKS.map((t) => t.id),
    ...uploadedTracks.map((t) => t.id),
  ]);

  const selectedAmbientTrackId =
    input.selectedAmbientTrackId && validTrackIds.has(input.selectedAmbientTrackId)
      ? input.selectedAmbientTrackId
      : DEFAULT_MUSIC_PREFERENCES.selectedAmbientTrackId;

  const parsedSpotify = savedExternalItemSchema.safeParse(input.activeSpotify);
  const parsedYouTube = savedExternalItemSchema.safeParse(input.activeYouTube);

  const queue = Array.isArray(input.queue)
    ? input.queue.filter((id): id is string => typeof id === 'string' && validTrackIds.has(id))
    : [];

  return {
    enabled: input.enabled ?? DEFAULT_MUSIC_PREFERENCES.enabled,
    activeSource: input.activeSource ?? DEFAULT_MUSIC_PREFERENCES.activeSource,
    selectedAmbientTrackId,
    selectedCollection: input.selectedCollection ?? DEFAULT_MUSIC_PREFERENCES.selectedCollection,
    volume: input.volume ?? DEFAULT_MUSIC_PREFERENCES.volume,
    muted: input.muted ?? DEFAULT_MUSIC_PREFERENCES.muted,
    shuffle: input.shuffle ?? DEFAULT_MUSIC_PREFERENCES.shuffle,
    repeatMode: input.repeatMode ?? DEFAULT_MUSIC_PREFERENCES.repeatMode,
    queue,
    duckOnAlarm: input.duckOnAlarm ?? DEFAULT_MUSIC_PREFERENCES.duckOnAlarm,
    duckRatio: input.duckRatio ?? DEFAULT_MUSIC_PREFERENCES.duckRatio,
    showMiniPlayer: input.showMiniPlayer ?? DEFAULT_MUSIC_PREFERENCES.showMiniPlayer,
    activeSpotify:
      parsedSpotify.success && parsedSpotify.data.provider === 'spotify'
        ? parsedSpotify.data
        : null,
    activeYouTube:
      parsedYouTube.success && parsedYouTube.data.provider === 'youtube'
        ? parsedYouTube.data
        : null,
    favorites,
    uploadedTracks,
  };
}
