import { NextRequest, NextResponse } from 'next/server';
import {
  resolveValidSpotifyToken,
  setSpotifyTokenCookies,
  SPOTIFY_API_BASE,
} from '@/lib/spotify-oauth';

export async function GET(req: NextRequest) {
  const tokenResult = await resolveValidSpotifyToken(req);
  if (!tokenResult) {
    return NextResponse.json({ error: 'No autenticado con Spotify.' }, { status: 401 });
  }

  try {
    const playerRes = await fetch(`${SPOTIFY_API_BASE}/me/player`, {
      headers: { Authorization: `Bearer ${tokenResult.accessToken}` },
      cache: 'no-store',
    });

    if (playerRes.status === 204) {
      const res = NextResponse.json({ active: false });
      if (tokenResult.refreshed) setSpotifyTokenCookies(res, tokenResult.refreshed);
      return res;
    }

    if (playerRes.status === 401) {
      return NextResponse.json({ error: 'Sesión expirada.' }, { status: 401 });
    }

    if (playerRes.status === 403) {
      return NextResponse.json(
        {
          active: false,
          code: 'PREMIUM_REQUIRED',
          error: 'Spotify restringe el control/estado de reproducción en esta cuenta o app.',
        },
        { status: 200 },
      );
    }

    if (!playerRes.ok) {
      return NextResponse.json({ active: false, error: `Spotify API (${playerRes.status})` });
    }

    const p = (await playerRes.json()) as {
      is_playing?: boolean;
      progress_ms?: number;
      device?: {
        id?: string;
        name?: string;
        type?: string;
        volume_percent?: number | null;
        supports_volume?: boolean;
      };
      item?: {
        id?: string;
        name?: string;
        uri?: string;
        duration_ms?: number;
        artists?: { name?: string }[];
        album?: { name?: string; images?: { url?: string }[] };
      };
    };

    const res = NextResponse.json({
      active: Boolean(p.device?.id || p.item?.name),
      isPlaying: Boolean(p.is_playing),
      currentTimeSec: Math.max(0, Math.floor((p.progress_ms ?? 0) / 1000)),
      durationSec: Math.max(0, Math.floor((p.item?.duration_ms ?? 0) / 1000)),
      trackTitle: p.item?.name ?? '',
      trackArtist: (p.item?.artists ?? []).map((a) => a.name).filter(Boolean).join(', '),
      albumName: p.item?.album?.name ?? '',
      artworkUrl: p.item?.album?.images?.[0]?.url ?? null,
      trackUri: p.item?.uri ?? null,
      device: p.device
        ? {
            id: p.device.id ?? '',
            name: p.device.name ?? 'Dispositivo Spotify',
            type: p.device.type ?? 'Computer',
            volumePercent: typeof p.device.volume_percent === 'number' ? p.device.volume_percent : null,
            supportsVolume: p.device.supports_volume !== false && typeof p.device.volume_percent === 'number',
          }
        : null,
    });

    if (tokenResult.refreshed) setSpotifyTokenCookies(res, tokenResult.refreshed);
    return res;
  } catch {
    return NextResponse.json({ active: false, error: 'Error de red consultando Spotify.' });
  }
}

type PlayerActionBody =
  | { action: 'play'; contextUri?: string; uris?: string[] }
  | { action: 'pause' }
  | { action: 'next' }
  | { action: 'previous' }
  | { action: 'seek'; positionMs: number }
  | { action: 'volume'; volumePercent: number };

export async function POST(req: NextRequest) {
  const tokenResult = await resolveValidSpotifyToken(req);
  if (!tokenResult) {
    return NextResponse.json(
      { ok: false, code: 'UNAUTHORIZED', error: 'Conecta tu cuenta de Spotify primero.' },
      { status: 401 },
    );
  }

  let body: PlayerActionBody;
  try {
    body = (await req.json()) as PlayerActionBody;
  } catch {
    return NextResponse.json({ ok: false, error: 'Solicitud inválida.' }, { status: 400 });
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${tokenResult.accessToken}`,
  };

  let endpoint = '';
  let method: 'PUT' | 'POST' = 'PUT';
  let jsonBody: string | undefined;

  switch (body.action) {
    case 'play':
      endpoint = `${SPOTIFY_API_BASE}/me/player/play`;
      method = 'PUT';
      if (body.contextUri) {
        headers['Content-Type'] = 'application/json';
        jsonBody = JSON.stringify({ context_uri: body.contextUri });
      } else if (Array.isArray(body.uris) && body.uris.length > 0) {
        headers['Content-Type'] = 'application/json';
        jsonBody = JSON.stringify({ uris: body.uris });
      }
      break;
    case 'pause':
      endpoint = `${SPOTIFY_API_BASE}/me/player/pause`;
      method = 'PUT';
      break;
    case 'next':
      endpoint = `${SPOTIFY_API_BASE}/me/player/next`;
      method = 'POST';
      break;
    case 'previous':
      endpoint = `${SPOTIFY_API_BASE}/me/player/previous`;
      method = 'POST';
      break;
    case 'seek': {
      const pos = Math.max(0, Math.floor(Number(body.positionMs) || 0));
      endpoint = `${SPOTIFY_API_BASE}/me/player/seek?position_ms=${pos}`;
      method = 'PUT';
      break;
    }
    case 'volume': {
      const pct = Math.max(0, Math.min(100, Math.round(Number(body.volumePercent) || 0)));
      endpoint = `${SPOTIFY_API_BASE}/me/player/volume?volume_percent=${pct}`;
      method = 'PUT';
      break;
    }
    default:
      return NextResponse.json({ ok: false, error: 'Acción no soportada.' }, { status: 400 });
  }

  try {
    const spRes = await fetch(endpoint, {
      method,
      headers,
      body: jsonBody,
      cache: 'no-store',
    });

    if (spRes.ok || spRes.status === 204) {
      const res = NextResponse.json({ ok: true });
      if (tokenResult.refreshed) setSpotifyTokenCookies(res, tokenResult.refreshed);
      return res;
    }

    if (spRes.status === 404) {
      return NextResponse.json(
        {
          ok: false,
          code: 'NO_ACTIVE_DEVICE',
          error:
            'No hay un dispositivo de Spotify activo. Abre Spotify en tu PC, móvil o web y reproduce una canción para activarlo.',
        },
        { status: 200 },
      );
    }

    if (spRes.status === 403) {
      return NextResponse.json(
        {
          ok: false,
          code: 'PREMIUM_REQUIRED',
          error:
            'Spotify requiere una cuenta Spotify Premium activa para controlar la reproducción desde la Web API.',
        },
        { status: 200 },
      );
    }

    if (spRes.status === 429) {
      return NextResponse.json(
        { ok: false, code: 'RATE_LIMITED', error: 'Límite temporal de Spotify API alcanzado. Intenta en unos segundos.' },
        { status: 200 },
      );
    }

    return NextResponse.json(
      { ok: false, error: `Spotify rechazó el comando (${spRes.status}).` },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Error de red enviando comando a Spotify.' },
      { status: 502 },
    );
  }
}
