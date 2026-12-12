import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_YT_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

/**
 * Official YouTube oEmbed proxy (`https://www.youtube.com/oembed?format=json`).
 * Strictly validates that the requested URL belongs to YouTube / YouTube Music.
 * Uses only YouTube's public official oEmbed endpoint (zero scraping, zero API keys).
 */
export async function GET(req: NextRequest) {
  const rawUrl = (req.nextUrl.searchParams.get('url') ?? '').trim();
  if (!rawUrl) {
    return NextResponse.json({ ok: false, error: 'URL requerida.' }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ ok: false, error: 'URL inválida.' }, { status: 400 });
  }

  if (
    (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
    !ALLOWED_YT_HOSTS.has(parsed.hostname.toLowerCase())
  ) {
    return NextResponse.json({ ok: false, error: 'Dominio no permitido.' }, { status: 400 });
  }

  // Normalize music.youtube.com -> www.youtube.com for official oEmbed compatibility
  const normalizedUrl =
    parsed.hostname.toLowerCase() === 'music.youtube.com'
      ? `https://www.youtube.com${parsed.pathname}${parsed.search}`
      : parsed.toString();

  try {
    const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(normalizedUrl)}&format=json`;
    const res = await fetch(endpoint, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      return NextResponse.json({ ok: false, status: res.status }, { status: 200 });
    }

    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    return NextResponse.json({
      ok: true,
      title: data.title ?? '',
      author: data.author_name ?? '',
      thumbnailUrl: data.thumbnail_url ?? null,
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
