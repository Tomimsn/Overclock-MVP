import { NextRequest, NextResponse } from 'next/server';
import {
  COOKIE_NAMES,
  getSpotifyClientId,
  getSpotifyClientSecret,
  isSpotifyConfigured,
  setSpotifyTokenCookies,
  SPOTIFY_TOKEN_URL,
} from '@/lib/spotify-oauth';

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const error = req.nextUrl.searchParams.get('error');
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');

  const clearPkce = (res: NextResponse) => {
    res.cookies.set(COOKIE_NAMES.pkceState, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    });
    return res;
  };

  if (error) {
    return clearPkce(
      NextResponse.redirect(`${origin}/music?spotify_error=${encodeURIComponent(error)}`),
    );
  }

  if (!code || !state || !isSpotifyConfigured()) {
    return clearPkce(NextResponse.redirect(`${origin}/music?spotify_error=invalid_callback`));
  }

  const rawPkce = req.cookies.get(COOKIE_NAMES.pkceState)?.value;
  if (!rawPkce) {
    return clearPkce(NextResponse.redirect(`${origin}/music?spotify_error=state_expired`));
  }

  let saved: { state?: string; codeVerifier?: string; redirectUri?: string };
  try {
    saved = JSON.parse(rawPkce) as {
      state?: string;
      codeVerifier?: string;
      redirectUri?: string;
    };
  } catch {
    return clearPkce(NextResponse.redirect(`${origin}/music?spotify_error=state_corrupt`));
  }

  if (!saved.state || saved.state !== state || !saved.codeVerifier || !saved.redirectUri) {
    return clearPkce(NextResponse.redirect(`${origin}/music?spotify_error=state_mismatch`));
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: saved.redirectUri,
    client_id: getSpotifyClientId(),
    code_verifier: saved.codeVerifier,
  });

  const secret = getSpotifyClientSecret();
  if (secret) {
    body.set('client_secret', secret);
  }

  try {
    const tokenRes = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      cache: 'no-store',
    });

    if (!tokenRes.ok) {
      return clearPkce(
        NextResponse.redirect(`${origin}/music?spotify_error=token_exchange_failed`),
      );
    }

    const payload = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!payload.access_token) {
      return clearPkce(NextResponse.redirect(`${origin}/music?spotify_error=missing_token`));
    }

    const res = clearPkce(NextResponse.redirect(`${origin}/music?spotify_connected=1`));
    setSpotifyTokenCookies(res, {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
      expiresInSec: payload.expires_in ?? 3600,
    });
    return res;
  } catch {
    return clearPkce(NextResponse.redirect(`${origin}/music?spotify_error=network_error`));
  }
}
