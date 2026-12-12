import { NextRequest, NextResponse } from 'next/server';
import {
  clearSpotifyCookies,
  isSpotifyConfigured,
  resolveSpotifyRedirectUri,
  resolveValidSpotifyToken,
  setSpotifyTokenCookies,
  SPOTIFY_API_BASE,
} from '@/lib/spotify-oauth';

export async function GET(req: NextRequest) {
  const configured = isSpotifyConfigured();
  const { redirectUri, loopbackWarning } = resolveSpotifyRedirectUri(req);

  if (!configured) {
    return NextResponse.json({
      configured: false,
      connected: false,
      redirectUri,
      loopbackWarning,
      user: null,
    });
  }

  const tokenResult = await resolveValidSpotifyToken(req);
  if (!tokenResult) {
    return NextResponse.json({
      configured: true,
      connected: false,
      redirectUri,
      loopbackWarning,
      user: null,
    });
  }

  try {
    const profileRes = await fetch(`${SPOTIFY_API_BASE}/me`, {
      headers: { Authorization: `Bearer ${tokenResult.accessToken}` },
      cache: 'no-store',
    });

    if (profileRes.status === 401) {
      const res = NextResponse.json({
        configured: true,
        connected: false,
        redirectUri,
        loopbackWarning,
        user: null,
      });
      clearSpotifyCookies(res);
      return res;
    }

    if (!profileRes.ok) {
      const detail =
        profileRes.status === 403
          ? 'Acceso restringido por Spotify Development Mode (verifica allowlist de 5 usuarios y cuenta Premium del dueño de la app).'
          : `Error Spotify (${profileRes.status})`;
      return NextResponse.json(
        {
          configured: true,
          connected: false,
          redirectUri,
          loopbackWarning,
          user: null,
          error: detail,
        },
        { status: 200 },
      );
    }

    const me = (await profileRes.json()) as {
      id?: string;
      display_name?: string;
      images?: { url?: string }[];
      product?: string;
      external_urls?: { spotify?: string };
    };

    const res = NextResponse.json({
      configured: true,
      connected: true,
      redirectUri,
      loopbackWarning,
      user: {
        id: me.id ?? '',
        displayName: me.display_name || me.id || 'Usuario Spotify',
        avatarUrl: me.images?.[0]?.url ?? null,
        product: me.product ?? 'free',
        isPremium: me.product === 'premium',
        profileUrl: me.external_urls?.spotify ?? null,
      },
    });

    if (tokenResult.refreshed) {
      setSpotifyTokenCookies(res, tokenResult.refreshed);
    }
    return res;
  } catch {
    return NextResponse.json({
      configured: true,
      connected: false,
      redirectUri,
      loopbackWarning,
      user: null,
      error: 'No se pudo consultar el perfil de Spotify.',
    });
  }
}
