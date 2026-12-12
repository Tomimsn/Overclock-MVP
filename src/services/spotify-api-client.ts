/**
 * Client-side API wrapper for OVERCLOCK's server-side Spotify OAuth + Web API routes.
 * Never touches OAuth tokens or secrets — relies strictly on HttpOnly session cookies.
 */
import type {
  SpotifyAccountSession,
  SpotifyConnectState,
  SpotifyPlaylistSummary,
  SpotifySavedTrack,
} from '@/domain/music-types';

export interface SpotifyLibraryPayload {
  playlists: SpotifyPlaylistSummary[];
  savedTracks: SpotifySavedTrack[];
  warnings: string[];
  error?: string;
}

export interface SpotifyCommandResult {
  ok: boolean;
  code?: string;
  error?: string;
}

export const EMPTY_SPOTIFY_SESSION: SpotifyAccountSession = {
  loading: false,
  configured: false,
  connected: false,
  redirectUri: 'http://127.0.0.1:3000/api/spotify/callback',
  loopbackWarning: false,
  user: null,
  error: null,
};

export const EMPTY_SPOTIFY_CONNECT: SpotifyConnectState = {
  active: false,
  isPlaying: false,
  currentTimeSec: 0,
  durationSec: 0,
  trackTitle: '',
  trackArtist: '',
  albumName: '',
  artworkUrl: null,
  trackUri: null,
  device: null,
  error: null,
};

function canCallApi(): boolean {
  return typeof window !== 'undefined' && typeof fetch === 'function';
}

export async function fetchSpotifySession(): Promise<SpotifyAccountSession> {
  if (!canCallApi()) return EMPTY_SPOTIFY_SESSION;
  try {
    const res = await fetch('/api/spotify/session', { cache: 'no-store' });
    if (!res.ok) return EMPTY_SPOTIFY_SESSION;
    const data = (await res.json()) as Partial<SpotifyAccountSession>;
    return {
      loading: false,
      configured: Boolean(data.configured),
      connected: Boolean(data.connected),
      redirectUri: data.redirectUri || EMPTY_SPOTIFY_SESSION.redirectUri,
      loopbackWarning: Boolean(data.loopbackWarning),
      user: data.user ?? null,
      error: data.error ?? null,
    };
  } catch {
    return EMPTY_SPOTIFY_SESSION;
  }
}

export async function disconnectSpotifyAccount(): Promise<boolean> {
  if (!canCallApi()) return false;
  try {
    const res = await fetch('/api/spotify/logout', { method: 'POST' });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchSpotifyLibrary(): Promise<SpotifyLibraryPayload> {
  if (!canCallApi()) return { playlists: [], savedTracks: [], warnings: [] };
  try {
    const res = await fetch('/api/spotify/library', { cache: 'no-store' });
    const data = (await res.json()) as Partial<SpotifyLibraryPayload>;
    if (!res.ok) {
      return {
        playlists: [],
        savedTracks: [],
        warnings: [],
        error: data.error || 'No se pudo cargar tu biblioteca de Spotify.',
      };
    }
    return {
      playlists: Array.isArray(data.playlists) ? data.playlists : [],
      savedTracks: Array.isArray(data.savedTracks) ? data.savedTracks : [],
      warnings: Array.isArray(data.warnings) ? data.warnings : [],
    };
  } catch {
    return {
      playlists: [],
      savedTracks: [],
      warnings: [],
      error: 'Error de red cargando la biblioteca de Spotify.',
    };
  }
}

export async function fetchSpotifyConnectState(): Promise<SpotifyConnectState> {
  if (!canCallApi()) return EMPTY_SPOTIFY_CONNECT;
  try {
    const res = await fetch('/api/spotify/player', { cache: 'no-store' });
    if (!res.ok) return EMPTY_SPOTIFY_CONNECT;
    const data = (await res.json()) as Partial<SpotifyConnectState>;
    return {
      active: Boolean(data.active),
      isPlaying: Boolean(data.isPlaying),
      currentTimeSec: Number(data.currentTimeSec) || 0,
      durationSec: Number(data.durationSec) || 0,
      trackTitle: data.trackTitle ?? '',
      trackArtist: data.trackArtist ?? '',
      albumName: data.albumName ?? '',
      artworkUrl: data.artworkUrl ?? null,
      trackUri: data.trackUri ?? null,
      device: data.device ?? null,
      error: data.error ?? null,
    };
  } catch {
    return EMPTY_SPOTIFY_CONNECT;
  }
}

export type SpotifyPlayerCommand =
  | { action: 'play'; contextUri?: string; uris?: string[] }
  | { action: 'pause' }
  | { action: 'next' }
  | { action: 'previous' }
  | { action: 'seek'; positionMs: number }
  | { action: 'volume'; volumePercent: number };

export async function sendSpotifyPlayerCommand(
  cmd: SpotifyPlayerCommand,
): Promise<SpotifyCommandResult> {
  if (!canCallApi()) return { ok: false, error: 'Entorno sin navegador.' };
  try {
    const res = await fetch('/api/spotify/player', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    const data = (await res.json()) as SpotifyCommandResult;
    return {
      ok: Boolean(data.ok),
      code: data.code,
      error: data.error,
    };
  } catch {
    return { ok: false, error: 'Error de red enviando comando a Spotify.' };
  }
}
