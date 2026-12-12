/**
 * Isolated External Music Provider Parsers (Spotify Embed & YouTube Music).
 *
 * Strictly uses official embed URLs only — zero scraping, zero unauthorized APIs,
 * and honest external fallbacks for non-embeddable YouTube Music URLs (such as
 * personalized radio mixes or private library playlists).
 */
import type { SavedExternalItem, SpotifyItemKind } from './music-types';

const SPOTIFY_ID_RE = /^[a-zA-Z0-9]{22}$/;
const SPOTIFY_URI_RE = /^spotify:(track|album|playlist):([a-zA-Z0-9]{22})$/i;
const YT_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YT_EMBEDDABLE_PLAYLIST_RE = /^(PL[a-zA-Z0-9_-]{10,}|OLAK5uy_[a-zA-Z0-9_-]{10,}|UU[a-zA-Z0-9_-]{10,})$/;

export type SpotifyParseResult =
  | {
      ok: true;
      kind: SpotifyItemKind;
      contentId: string;
      spotifyUri: string;
      originalUrl: string;
      embedUrl: string;
      defaultTitle: string;
    }
  | { ok: false; error: string };

/**
 * Validates and parses an official Spotify track, album, or playlist URL/URI
 * into a safe Spotify Embed URL.
 */
export function parseSpotifyUrl(rawInput: string): SpotifyParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Pega un enlace de Spotify (track, álbum o playlist).' };
  }

  // Support spotify:track:<id> / spotify:album:<id> / spotify:playlist:<id>
  const uriMatch = SPOTIFY_URI_RE.exec(trimmed);
  if (uriMatch) {
    const kind = uriMatch[1].toLowerCase() as SpotifyItemKind;
    const contentId = uriMatch[2];
    return {
      ok: true,
      kind,
      contentId,
      spotifyUri: `spotify:${kind}:${contentId}`,
      originalUrl: `https://open.spotify.com/${kind}/${contentId}`,
      embedUrl: `https://open.spotify.com/embed/${kind}/${contentId}?utm_source=generator`,
      defaultTitle: defaultSpotifyTitle(kind, contentId),
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'URL inválida. Ejemplo: https://open.spotify.com/playlist/...',
    };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Usa un enlace seguro https:// de open.spotify.com.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'open.spotify.com' && host !== 'play.spotify.com') {
    return {
      ok: false,
      error: 'El enlace debe pertenecer a open.spotify.com.',
    };
  }

  // Strip optional /intl-xx/ or /embed/ path segments
  const segments = parsed.pathname.split('/').filter(Boolean);
  let idx = 0;
  if (segments[idx] && /^intl-[a-z]{2}(-[a-z]{2})?$/i.test(segments[idx])) {
    idx += 1;
  }
  if (segments[idx] === 'embed') {
    idx += 1;
  }

  const rawKind = segments[idx]?.toLowerCase();
  const contentId = segments[idx + 1];

  if (rawKind !== 'track' && rawKind !== 'album' && rawKind !== 'playlist') {
    return {
      ok: false,
      error: 'Solo se admiten enlaces de track, álbum o playlist de Spotify.',
    };
  }

  if (!contentId || !SPOTIFY_ID_RE.test(contentId)) {
    return {
      ok: false,
      error: 'No se pudo identificar un ID válido de Spotify en la URL.',
    };
  }

  return {
    ok: true,
    kind: rawKind,
    contentId,
    spotifyUri: `spotify:${rawKind}:${contentId}`,
    originalUrl: `https://open.spotify.com/${rawKind}/${contentId}`,
    embedUrl: `https://open.spotify.com/embed/${rawKind}/${contentId}?utm_source=generator`,
    defaultTitle: defaultSpotifyTitle(rawKind, contentId),
  };
}

function defaultSpotifyTitle(kind: SpotifyItemKind, id: string): string {
  const label = kind === 'playlist' ? 'Playlist' : kind === 'album' ? 'Álbum' : 'Track';
  return `Spotify ${label} · ${id.slice(0, 6)}`;
}

export type YouTubeParseResult =
  | {
      ok: true;
      embeddable: boolean;
      kind: 'track' | 'playlist' | 'external';
      originalUrl: string;
      embedUrl: string | null;
      youtubeVideoId?: string;
      youtubeListId?: string;
      defaultTitle: string;
      fallbackReason?: string;
    }
  | { ok: false; error: string };

/**
 * Validates and parses a YouTube Music or YouTube URL using ONLY official
 * YouTube embed rules (`youtube-nocookie.com`).
 *
 * Explicitly detects personalized mixes (`RD*`), Liked Music (`LM`), private
 * watch lists (`WL`/`LL`), and browse/channel pages that cannot be reliably
 * embedded, returning an honest external-open fallback instead of a broken player.
 */
export function parseYouTubeMusicUrl(rawInput: string): YouTubeParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Pega un enlace de YouTube Music o YouTube.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'URL inválida. Ejemplo: https://music.youtube.com/watch?v=...',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Usa una URL válida que comience con https://.' };
  }

  const host = parsed.hostname.toLowerCase();
  const isYouTubeHost =
    host === 'music.youtube.com' ||
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be';

  if (!isYouTubeHost) {
    return {
      ok: false,
      error: 'El enlace debe pertenecer a music.youtube.com, youtube.com o youtu.be.',
    };
  }

  const originalUrl = parsed.toString();
  let videoId: string | null = null;
  const listId = parsed.searchParams.get('list')?.trim() || null;

  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    if (seg && YT_VIDEO_ID_RE.test(seg)) {
      videoId = seg;
    }
  } else {
    const path = parsed.pathname;
    if (path === '/watch' || path.startsWith('/watch/')) {
      const v = parsed.searchParams.get('v')?.trim();
      if (v && YT_VIDEO_ID_RE.test(v)) videoId = v;
    } else if (path.startsWith('/embed/')) {
      const seg = path.split('/')[2];
      if (seg && YT_VIDEO_ID_RE.test(seg)) videoId = seg;
    } else if (path.startsWith('/shorts/')) {
      const seg = path.split('/')[2];
      if (seg && YT_VIDEO_ID_RE.test(seg)) videoId = seg;
    } else if (path.startsWith('/live/')) {
      const seg = path.split('/')[2];
      if (seg && YT_VIDEO_ID_RE.test(seg)) videoId = seg;
    }
  }

  // Case 1: Valid individual video/song ID (reliably embeddable via official iframe)
  if (videoId) {
    const hasEmbeddableList = Boolean(listId && YT_EMBEDDABLE_PLAYLIST_RE.test(listId));
    const embedUrl = hasEmbeddableList
      ? `https://www.youtube-nocookie.com/embed/${videoId}?list=${encodeURIComponent(listId!)}&rel=0&modestbranding=1`
      : `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;

    const isRadioParam = Boolean(listId && /^RD/i.test(listId));
    return {
      ok: true,
      embeddable: true,
      kind: hasEmbeddableList ? 'playlist' : 'track',
      originalUrl,
      embedUrl,
      youtubeVideoId: videoId,
      youtubeListId: hasEmbeddableList && listId ? listId : undefined,
      defaultTitle: `YouTube Music · ${videoId}`,
      fallbackReason: isRadioParam
        ? 'Se cargó la canción principal; las radios automáticas (RD*) de YouTube Music no son embebibles como playlist.'
        : undefined,
    };
  }

  // Case 2: Public embeddable playlist / album playlist (`PL...`, `OLAK5uy_...`, `UU...`)
  if (listId && YT_EMBEDDABLE_PLAYLIST_RE.test(listId)) {
    return {
      ok: true,
      embeddable: true,
      kind: 'playlist',
      originalUrl,
      embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}&rel=0&modestbranding=1`,
      youtubeListId: listId,
      defaultTitle: `YouTube Playlist · ${listId.slice(0, 10)}`,
    };
  }

  // Case 3: Known non-embeddable YouTube Music URLs -> honest external fallback
  if (listId) {
    const reason = /^RD/i.test(listId)
      ? 'Las mezclas automáticas / radios (RD*) de YouTube Music no son compatibles con el reproductor embebido oficial.'
      : /^(LM|LL|WL)$/i.test(listId)
        ? 'Las listas personales/privadas (Tus Me Gusta, Ver más tarde) no pueden reproducirse embebidas por restricciones de YouTube.'
        : 'Este tipo de playlist de YouTube Music no puede resolverse de forma confiable en un iframe embebido.';

    return {
      ok: true,
      embeddable: false,
      kind: 'external',
      originalUrl,
      embedUrl: null,
      defaultTitle: `YouTube Music · ${listId.slice(0, 10)}`,
      fallbackReason: reason,
    };
  }

  // Browse / channel / artist / library pages on YouTube Music
  return {
    ok: true,
    embeddable: false,
    kind: 'external',
    originalUrl,
    embedUrl: null,
    defaultTitle: 'Enlace de YouTube Music',
    fallbackReason:
      'Las páginas de exploración, artista o biblioteca de YouTube Music no soportan reproducción embebida. Ábrelo directamente en YouTube Music.',
  };
}

export function buildSavedExternalItem(
  provider: 'spotify' | 'youtube',
  parsed:
    | Extract<SpotifyParseResult, { ok: true }>
    | Extract<YouTubeParseResult, { ok: true }>,
  customTitle?: string,
): SavedExternalItem {
  const title = customTitle?.trim() || parsed.defaultTitle;
  const embeddable = 'embeddable' in parsed ? parsed.embeddable : true;
  const fallbackReason = 'fallbackReason' in parsed ? parsed.fallbackReason : undefined;

  return {
    id: `${provider}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    provider,
    title: title.slice(0, 160),
    originalUrl: parsed.originalUrl,
    embedUrl: parsed.embedUrl,
    embeddable,
    kind: parsed.kind,
    spotifyUri: 'spotifyUri' in parsed ? parsed.spotifyUri : undefined,
    youtubeVideoId: 'youtubeVideoId' in parsed ? parsed.youtubeVideoId : undefined,
    youtubeListId: 'youtubeListId' in parsed ? parsed.youtubeListId : undefined,
    fallbackReason,
    createdAt: new Date().toISOString(),
  };
}

/** Backfills Spotify URI for items saved before v2.4.0. */
export function resolveSpotifyUri(item: SavedExternalItem): string | null {
  if (item.spotifyUri) return item.spotifyUri;
  const parsed = parseSpotifyUrl(item.originalUrl);
  return parsed.ok ? parsed.spotifyUri : null;
}

/** Backfills YouTube video/playlist IDs for items saved before v2.4.0. */
export function resolveYouTubeIds(item: SavedExternalItem): {
  videoId?: string;
  listId?: string;
} {
  if (item.youtubeVideoId || item.youtubeListId) {
    return { videoId: item.youtubeVideoId, listId: item.youtubeListId };
  }
  const parsed = parseYouTubeMusicUrl(item.originalUrl);
  if (!parsed.ok) return {};
  return { videoId: parsed.youtubeVideoId, listId: parsed.youtubeListId };
}
