/**
 * Server-only Spotify OAuth 2.0 (Authorization Code + PKCE) helper.
 *
 * Security invariants:
 * - Client ID and optional Client Secret are read strictly from server env vars.
 * - Access & refresh tokens are stored exclusively in `HttpOnly; SameSite=Lax` cookies,
 *   never returned to client JavaScript or stored in localStorage.
 * - Uses PKCE (`S256`) + cryptographic `state` parameter for CSRF protection.
 */
import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';

export const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
export const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
export const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

/** Minimal scopes required for profile, playlists, saved tracks, live playback state, and playback control. */
export const SPOTIFY_OAUTH_SCOPES = [
  'user-read-private',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
] as const;

export const COOKIE_NAMES = {
  accessToken: 'oc_sp_at',
  refreshToken: 'oc_sp_rt',
  expiresAt: 'oc_sp_exp',
  pkceState: 'oc_sp_pkce',
} as const;

export function getSpotifyClientId(): string {
  return (process.env.SPOTIFY_CLIENT_ID ?? '').trim();
}

export function getSpotifyClientSecret(): string {
  return (process.env.SPOTIFY_CLIENT_SECRET ?? '').trim();
}

export function isSpotifyConfigured(): boolean {
  return getSpotifyClientId().length > 0;
}

export function resolveSpotifyRedirectUri(req: NextRequest): {
  redirectUri: string;
  loopbackWarning: boolean;
} {
  const configured = (process.env.SPOTIFY_REDIRECT_URI ?? '').trim();
  const host = req.headers.get('host') || '127.0.0.1:3000';
  const proto = req.headers.get('x-forwarded-proto') || (host.startsWith('127.0.0.1') || host.startsWith('localhost') ? 'http' : 'https');

  const computed = configured || `${proto}://${host}/api/spotify/callback`;
  const isLocalhostHost = host.toLowerCase().startsWith('localhost');
  const redirectUsesLocalhost = computed.toLowerCase().includes('://localhost');

  return {
    redirectUri: computed,
    loopbackWarning: isLocalhostHost || redirectUsesLocalhost,
  };
}

export function generateRandomBase64Url(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

export function computePkceChallenge(codeVerifier: string): string {
  return crypto.createHash('sha256').update(codeVerifier).digest('base64url');
}

function cookieBaseOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

export function setSpotifyTokenCookies(
  res: NextResponse,
  tokens: { accessToken: string; refreshToken?: string; expiresInSec: number },
): void {
  const base = cookieBaseOptions();
  const expiresAtMs = Date.now() + Math.max(60, tokens.expiresInSec - 30) * 1000;

  res.cookies.set(COOKIE_NAMES.accessToken, tokens.accessToken, {
    ...base,
    maxAge: Math.max(60, tokens.expiresInSec),
  });
  res.cookies.set(COOKIE_NAMES.expiresAt, String(expiresAtMs), {
    ...base,
    maxAge: Math.max(60, tokens.expiresInSec),
  });
  if (tokens.refreshToken) {
    res.cookies.set(COOKIE_NAMES.refreshToken, tokens.refreshToken, {
      ...base,
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });
  }
}

export function clearSpotifyCookies(res: NextResponse): void {
  const base = cookieBaseOptions();
  for (const name of Object.values(COOKIE_NAMES)) {
    res.cookies.set(name, '', { ...base, maxAge: 0 });
  }
}

export interface TokenRefreshResult {
  accessToken: string;
  refreshed?: {
    accessToken: string;
    refreshToken?: string;
    expiresInSec: number;
  };
}

/**
 * Returns a valid Spotify access token from HttpOnly cookies, transparently refreshing
 * via `refresh_token` if expired. Never exposes tokens to client JS.
 */
export async function resolveValidSpotifyToken(
  req: NextRequest,
): Promise<TokenRefreshResult | null> {
  const accessToken = req.cookies.get(COOKIE_NAMES.accessToken)?.value ?? '';
  const refreshToken = req.cookies.get(COOKIE_NAMES.refreshToken)?.value ?? '';
  const expiresAtRaw = req.cookies.get(COOKIE_NAMES.expiresAt)?.value ?? '';
  const expiresAt = Number.parseInt(expiresAtRaw, 10);

  if (accessToken && Number.isFinite(expiresAt) && Date.now() < expiresAt) {
    return { accessToken };
  }

  if (!refreshToken || !isSpotifyConfigured()) {
    return null;
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: getSpotifyClientId(),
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
      return null;
    }

    const payload = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!payload.access_token) return null;

    return {
      accessToken: payload.access_token,
      refreshed: {
        accessToken: payload.access_token,
        refreshToken: payload.refresh_token || refreshToken,
        expiresInSec: payload.expires_in ?? 3600,
      },
    };
  } catch {
    return null;
  }
}
