import { NextRequest, NextResponse } from 'next/server';
import {
  computePkceChallenge,
  COOKIE_NAMES,
  generateRandomBase64Url,
  getSpotifyClientId,
  isSpotifyConfigured,
  resolveSpotifyRedirectUri,
  SPOTIFY_AUTH_URL,
  SPOTIFY_OAUTH_SCOPES,
} from '@/lib/spotify-oauth';

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;

  if (!isSpotifyConfigured()) {
    return NextResponse.redirect(`${origin}/music?spotify_error=not_configured`);
  }

  const state = generateRandomBase64Url(24);
  const codeVerifier = generateRandomBase64Url(48);
  const codeChallenge = computePkceChallenge(codeVerifier);
  const { redirectUri } = resolveSpotifyRedirectUri(req);

  const authParams = new URLSearchParams({
    response_type: 'code',
    client_id: getSpotifyClientId(),
    scope: SPOTIFY_OAUTH_SCOPES.join(' '),
    redirect_uri: redirectUri,
    state,
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    show_dialog: 'true',
  });

  const res = NextResponse.redirect(`${SPOTIFY_AUTH_URL}?${authParams.toString()}`);
  res.cookies.set(
    COOKIE_NAMES.pkceState,
    JSON.stringify({ state, codeVerifier, redirectUri }),
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 600, // 10 minutes
    },
  );

  return res;
}
