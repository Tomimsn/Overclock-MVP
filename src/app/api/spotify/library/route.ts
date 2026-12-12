import { NextRequest, NextResponse } from 'next/server';
import {
  resolveValidSpotifyToken,
  setSpotifyTokenCookies,
  SPOTIFY_API_BASE,
} from '@/lib/spotify-oauth';

interface SpotifyPlaylistApiItem {
  id: string;
  name: string;
  uri: string;
  images?: { url?: string }[];
  tracks?: { total?: number };
  owner?: { display_name?: string };
  external_urls?: { spotify?: string };
}

interface SpotifySavedTrackApiItem {
  track?: {
    id?: string;
    name?: string;
    uri?: string;
    duration_ms?: number;
    artists?: { name?: string }[];
    album?: { name?: string; images?: { url?: string }[] };
    external_urls?: { spotify?: string };
  };
}

export async function GET(req: NextRequest) {
  const tokenResult = await resolveValidSpotifyToken(req);
  if (!tokenResult) {
    return NextResponse.json({ error: 'No autenticado con Spotify.' }, { status: 401 });
  }

  const headers = { Authorization: `Bearer ${tokenResult.accessToken}` };

  try {
    const [plRes, trRes] = await Promise.all([
      fetch(`${SPOTIFY_API_BASE}/me/playlists?limit=25`, { headers, cache: 'no-store' }),
      fetch(`${SPOTIFY_API_BASE}/me/tracks?limit=25`, { headers, cache: 'no-store' }),
    ]);

    if (plRes.status === 401 || trRes.status === 401) {
      return NextResponse.json({ error: 'Sesión de Spotify expirada.' }, { status: 401 });
    }

    const warnings: string[] = [];
    let playlists: {
      id: string;
      name: string;
      uri: string;
      imageUrl: string | null;
      trackCount: number;
      ownerName: string;
      externalUrl: string;
    }[] = [];

    if (plRes.ok) {
      const data = (await plRes.json()) as { items?: SpotifyPlaylistApiItem[] };
      playlists = (data.items ?? [])
        .filter((p) => Boolean(p?.id && p?.uri))
        .map((p) => ({
          id: p.id,
          name: p.name || 'Playlist sin título',
          uri: p.uri,
          imageUrl: p.images?.[0]?.url ?? null,
          trackCount: p.tracks?.total ?? 0,
          ownerName: p.owner?.display_name ?? 'Spotify',
          externalUrl: p.external_urls?.spotify ?? `https://open.spotify.com/playlist/${p.id}`,
        }));
    } else if (plRes.status === 403) {
      warnings.push('No se pudieron leer las playlists (permisos o modo desarrollo).');
    }

    let savedTracks: {
      id: string;
      name: string;
      artist: string;
      albumName: string;
      uri: string;
      durationSec: number;
      artworkUrl: string | null;
      externalUrl: string;
    }[] = [];

    if (trRes.ok) {
      const data = (await trRes.json()) as { items?: SpotifySavedTrackApiItem[] };
      savedTracks = (data.items ?? [])
        .map((item) => item.track)
        .filter((t): t is NonNullable<SpotifySavedTrackApiItem['track']> =>
          Boolean(t?.id && t?.uri && t?.name),
        )
        .map((t) => ({
          id: t.id!,
          name: t.name!,
          artist: (t.artists ?? []).map((a) => a.name).filter(Boolean).join(', ') || 'Artista',
          albumName: t.album?.name ?? '',
          uri: t.uri!,
          durationSec: Math.round((t.duration_ms ?? 0) / 1000),
          artworkUrl: t.album?.images?.[0]?.url ?? null,
          externalUrl: t.external_urls?.spotify ?? `https://open.spotify.com/track/${t.id}`,
        }));
    } else if (trRes.status === 403) {
      warnings.push('No se pudieron leer las canciones guardadas (verifica scope user-library-read).');
    }

    const res = NextResponse.json({ playlists, savedTracks, warnings });
    if (tokenResult.refreshed) {
      setSpotifyTokenCookies(res, tokenResult.refreshed);
    }
    return res;
  } catch {
    return NextResponse.json(
      { error: 'Error de red al sincronizar la biblioteca de Spotify.' },
      { status: 502 },
    );
  }
}
