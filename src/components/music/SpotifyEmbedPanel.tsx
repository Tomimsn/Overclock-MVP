'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ExternalLink,
  Heart,
  Info,
  Link2,
  ListMusic,
  Loader2,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  SkipBack,
  SkipForward,
  Speaker,
  Trash2,
} from 'lucide-react';
import { Panel, Tag } from '@/components/ui/Primitives';
import { resolveSpotifyUri } from '@/domain/music-providers';
import { spotifyAdapter } from '@/services/spotify-adapter';
import { useMusic } from '@/state/MusicContext';

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function mapOAuthError(code: string): string {
  switch (code) {
    case 'not_configured':
      return 'Falta configurar SPOTIFY_CLIENT_ID en .env.local para habilitar la sincronización OAuth con Spotify.';
    case 'access_denied':
      return 'Autorización cancelada por el usuario en Spotify.';
    case 'state_expired':
    case 'state_mismatch':
      return 'La sesión de autorización expiró o no coincide. Intenta conectar nuevamente.';
    case 'token_exchange_failed':
      return 'Spotify rechazó el intercambio PKCE. Verifica que tu Redirect URI coincida exactamente (usando 127.0.0.1, no localhost).';
    default:
      return `Error de autenticación con Spotify (${code}).`;
  }
}

/**
 * Unified Spotify Control Panel:
 * 1. Real Spotify Account Sync (OAuth 2.0 + PKCE via server-side HttpOnly cookies)
 *    with imported playlists, saved tracks, and live Spotify Connect control.
 * 2. Official Persistent Spotify Embed Player (zero reload across route navigation).
 */
export function SpotifyEmbedPanel() {
  const {
    prefs,
    spotifyState,
    spotifyAccount,
    spotifyConnect,
    spotifyPlaylists,
    spotifySavedTracks,
    spotifyLibraryLoading,
    spotifyLibraryWarnings,
    registerEmbedDock,
    loadSpotifyUrl,
    saveFavoriteItem,
    clearExternalActive,
    refreshSpotifySession,
    refreshSpotifyLibrary,
    refreshSpotifyConnect,
    disconnectSpotify,
    playSpotifySyncedItem,
    unifiedTogglePlay,
    unifiedNext,
    unifiedPrevious,
  } = useMusic();

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [oauthNotice, setOauthNotice] = useState<string | null>(null);
  const [libraryTab, setLibraryTab] = useState<'playlists' | 'saved'>('playlists');
  const dockRef = useRef<HTMLDivElement | null>(null);

  const active = prefs.activeSpotify;
  const hasUri = Boolean(active && resolveSpotifyUri(active));
  const embedHeight = active?.kind === 'track' ? 152 : 352;

  // Read OAuth callback query parameters cleanly on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const spError = params.get('spotify_error');
    const spConnected = params.get('spotify_connected');
    if (spError) {
      queueMicrotask(() => setOauthNotice(mapOAuthError(spError)));
    } else if (spConnected === '1') {
      queueMicrotask(() => {
        setOauthNotice(null);
        void refreshSpotifySession();
      });
    }
    if (spError || spConnected) {
      params.delete('spotify_error');
      params.delete('spotify_connected');
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [refreshSpotifySession]);

  useEffect(() => {
    if (!hasUri) {
      registerEmbedDock('spotify', null);
      return;
    }
    registerEmbedDock('spotify', dockRef.current);
    return () => {
      registerEmbedDock('spotify', null);
    };
  }, [hasUri, registerEmbedDock]);

  const handleLoad = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loadSpotifyUrl(urlInput, titleInput);
    if (!res.ok) {
      setError(res.error ?? 'Enlace de Spotify inválido.');
      return;
    }
    setUrlInput('');
    setTitleInput('');
  };

  return (
    <div className="space-y-4">
      {/* 1. REAL SPOTIFY ACCOUNT OAUTH SYNC */}
      <Panel
        title="CUENTA PERSONAL DE SPOTIFY (OAUTH 2.0 PKCE)"
        action={
          spotifyAccount.connected ? (
            <Tag variant="green">
              <CheckCircle2 size={11} />
              CONECTADO
            </Tag>
          ) : (
            <Tag variant="default">NO CONECTADO</Tag>
          )
        }
      >
        <div className="space-y-3.5">
          {!spotifyAccount.connected ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg3)] p-4">
              <div className="min-w-0 space-y-1">
                <div className="font-hud text-[16px] font-extrabold text-[var(--text)]">
                  Sincroniza tu cuenta personal de Spotify
                </div>
                <p className="font-mono-oc text-[11px] text-[var(--text2)] leading-relaxed">
                  Importa tus playlists y canciones guardadas, lee la pista actual con carátula real
                  y controla reproducción y volumen en tu dispositivo Spotify activo (requiere
                  Spotify Premium para comandos remotos).
                </p>
              </div>

              <div className="shrink-0">
                {spotifyAccount.configured ? (
                  <a
                    href="/api/spotify/login"
                    data-testid="sync-spotify-btn"
                    className="oc-btn oc-btn-primary !rounded-full !px-5 whitespace-nowrap"
                  >
                    SYNC WITH SPOTIFY
                  </a>
                ) : (
                  <button
                    type="button"
                    data-testid="sync-spotify-btn"
                    onClick={() =>
                      setOauthNotice(
                        'Para activar SYNC WITH SPOTIFY, define SPOTIFY_CLIENT_ID en tu archivo .env.local (consulta .env.example) y agrega http://127.0.0.1:3000/api/spotify/callback en Spotify Developer Dashboard.',
                      )
                    }
                    className="oc-btn oc-btn-primary !rounded-full !px-5 whitespace-nowrap"
                  >
                    SYNC WITH SPOTIFY
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Connected User Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg3)] p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  {spotifyAccount.user?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={spotifyAccount.user.avatarUrl}
                      alt={spotifyAccount.user.displayName}
                      className="w-10 h-10 rounded-full object-cover border border-[var(--border2)] shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[var(--accent-glow)] border border-[var(--accent)] flex items-center justify-center font-hud text-[14px] font-bold text-[var(--accent)] shrink-0">
                      {spotifyAccount.user?.displayName.slice(0, 2).toUpperCase() || 'SP'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="font-hud text-[16px] font-extrabold text-[var(--text)] truncate"
                        data-testid="spotify-connected-user"
                      >
                        {spotifyAccount.user?.displayName}
                      </span>
                      <Tag variant={spotifyAccount.user?.isPremium ? 'green' : 'amber'}>
                        {spotifyAccount.user?.isPremium ? 'SPOTIFY PREMIUM' : 'CUENTA FREE'}
                      </Tag>
                    </div>
                    <div className="font-mono-oc text-[10px] text-[var(--text3)] flex items-center gap-1.5 mt-0.5">
                      <Speaker size={11} className="text-[var(--accent)]" />
                      {spotifyConnect.active && spotifyConnect.device
                        ? `Dispositivo activo: ${spotifyConnect.device.name}`
                        : 'Sin dispositivo Spotify activo (abre Spotify en PC/móvil o usa el reproductor embebido abajo)'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      void refreshSpotifyLibrary();
                      void refreshSpotifyConnect();
                    }}
                    disabled={spotifyLibraryLoading}
                    className="oc-btn oc-btn-outline !py-1 !px-2.5 !min-h-[30px] !text-[10px]"
                  >
                    {spotifyLibraryLoading ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <RefreshCw size={12} />
                    )}
                    ACTUALIZAR
                  </button>
                  <button
                    type="button"
                    onClick={() => void disconnectSpotify()}
                    data-testid="disconnect-spotify-btn"
                    className="oc-btn oc-btn-danger !py-1 !px-2.5 !min-h-[30px] !text-[10px]"
                  >
                    <LogOut size={12} />
                    DESCONECTAR
                  </button>
                </div>
              </div>

              {/* Live Spotify Connect Now Playing Card */}
              {spotifyConnect.active && spotifyConnect.trackTitle && (
                <div
                  data-testid="spotify-connect-now-playing"
                  className="rounded-[10px] border border-[var(--border2)] bg-[var(--bg3)] p-3.5 flex flex-col sm:flex-row items-center gap-3.5"
                >
                  {spotifyConnect.artworkUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={spotifyConnect.artworkUrl}
                      alt={spotifyConnect.trackTitle}
                      className="w-16 h-16 rounded-[8px] object-cover border border-[var(--border)] shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div className="oc-label text-[var(--green)]">
                      REPRODUCIENDO EN {spotifyConnect.device?.name?.toUpperCase() || 'SPOTIFY'}
                    </div>
                    <div className="font-hud text-[17px] font-extrabold text-[var(--text)] truncate">
                      {spotifyConnect.trackTitle}
                    </div>
                    <div className="font-mono-oc text-[11px] text-[var(--text2)] truncate">
                      {spotifyConnect.trackArtist}
                      {spotifyConnect.durationSec > 0
                        ? ` · ${formatSec(spotifyConnect.currentTimeSec)} / ${formatSec(spotifyConnect.durationSec)}`
                        : ''}
                    </div>
                  </div>
                  {spotifyAccount.user?.isPremium && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void unifiedPrevious()}
                        aria-label="Canción anterior de Spotify"
                        className="w-9 h-9 rounded-full border border-[var(--border2)] bg-[var(--bg2)] text-[var(--text)] hover:border-[var(--accent)] flex items-center justify-center cursor-pointer"
                      >
                        <SkipBack size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void unifiedTogglePlay()}
                        aria-label={
                          spotifyConnect.isPlaying ? 'Pausar Spotify' : 'Reanudar Spotify'
                        }
                        className="w-10 h-10 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center cursor-pointer"
                      >
                        {spotifyConnect.isPlaying ? (
                          <Pause size={16} fill="currentColor" />
                        ) : (
                          <Play size={16} fill="currentColor" className="ml-0.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void unifiedNext()}
                        aria-label="Siguiente canción de Spotify"
                        className="w-9 h-9 rounded-full border border-[var(--border2)] bg-[var(--bg2)] text-[var(--text)] hover:border-[var(--accent)] flex items-center justify-center cursor-pointer"
                      >
                        <SkipForward size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Synced Library Tabs: Playlists & Saved Tracks */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLibraryTab('playlists')}
                    className={`oc-btn !py-1 !px-3 !min-h-[30px] !text-[10px] ${
                      libraryTab === 'playlists' ? 'oc-btn-primary' : 'oc-btn-ghost'
                    }`}
                  >
                    <ListMusic size={12} />
                    PLAYLISTS ({spotifyPlaylists.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLibraryTab('saved')}
                    className={`oc-btn !py-1 !px-3 !min-h-[30px] !text-[10px] ${
                      libraryTab === 'saved' ? 'oc-btn-primary' : 'oc-btn-ghost'
                    }`}
                  >
                    <Heart size={12} />
                    GUARDADAS ({spotifySavedTracks.length})
                  </button>
                </div>

                {spotifyLibraryWarnings.map((w, idx) => (
                  <div
                    key={idx}
                    className="rounded-[8px] border border-[rgba(255,128,0,0.35)] bg-[var(--amber-glow)] px-3 py-2 font-mono-oc text-[10px] text-[var(--amber)]"
                  >
                    ⚠ {w}
                  </div>
                ))}

                {libraryTab === 'playlists' ? (
                  spotifyPlaylists.length === 0 ? (
                    <div className="rounded-[8px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-5 text-center font-mono-oc text-[11px] text-[var(--text3)]">
                      {spotifyLibraryLoading
                        ? 'Sincronizando playlists...'
                        : 'No se encontraron playlists en tu cuenta.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
                      {spotifyPlaylists.map((pl) => (
                        <div
                          key={pl.id}
                          className="flex items-center gap-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg3)] p-2 hover:border-[var(--border2)] transition-colors"
                        >
                          {pl.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={pl.imageUrl}
                              alt={pl.name}
                              className="w-10 h-10 rounded-[6px] object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-[6px] bg-[var(--bg4)] flex items-center justify-center shrink-0">
                              <ListMusic size={15} className="text-[var(--accent)]" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="font-hud text-[13px] font-bold text-[var(--text)] truncate">
                              {pl.name}
                            </div>
                            <div className="font-mono-oc text-[9px] text-[var(--text3)] truncate">
                              {pl.trackCount} pistas · {pl.ownerName}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void playSpotifySyncedItem({
                                uri: pl.uri,
                                kind: 'playlist',
                                title: pl.name,
                                externalUrl: pl.externalUrl,
                              })
                            }
                            aria-label={`Reproducir playlist ${pl.name}`}
                            className="w-8 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110"
                          >
                            <Play size={13} fill="currentColor" className="ml-0.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )
                ) : spotifySavedTracks.length === 0 ? (
                  <div className="rounded-[8px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-5 text-center font-mono-oc text-[11px] text-[var(--text3)]">
                    {spotifyLibraryLoading
                      ? 'Sincronizando canciones guardadas...'
                      : 'No se encontraron canciones guardadas.'}
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)] max-h-[260px] overflow-y-auto pr-1">
                    {spotifySavedTracks.map((tr) => (
                      <div
                        key={tr.id}
                        className="flex items-center gap-2.5 py-2 px-1.5 hover:bg-[var(--surface)] rounded-[6px]"
                      >
                        {tr.artworkUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={tr.artworkUrl}
                            alt={tr.name}
                            className="w-9 h-9 rounded-[6px] object-cover shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-hud text-[13px] font-bold text-[var(--text)] truncate">
                            {tr.name}
                          </div>
                          <div className="font-mono-oc text-[9px] text-[var(--text3)] truncate">
                            {tr.artist}
                            {tr.durationSec > 0 ? ` · ${formatSec(tr.durationSec)}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void playSpotifySyncedItem({
                              uri: tr.uri,
                              kind: 'track',
                              title: `${tr.name} — ${tr.artist}`,
                              externalUrl: tr.externalUrl,
                            })
                          }
                          aria-label={`Reproducir ${tr.name}`}
                          className="w-8 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110"
                        >
                          <Play size={13} fill="currentColor" className="ml-0.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* OAuth Error / Setup Feedback */}
          {(oauthNotice || spotifyAccount.error) && (
            <div
              role="alert"
              data-testid="spotify-oauth-alert"
              className="rounded-[8px] border border-[rgba(255,128,0,0.4)] bg-[var(--amber-glow)] px-3.5 py-2.5 font-mono-oc text-[11px] text-[var(--amber)] flex items-start gap-2"
            >
              <AlertTriangle size={14} className="shrink-0 mt-0.5" />
              <span>{oauthNotice || spotifyAccount.error}</span>
            </div>
          )}

          {/* Loopback 127.0.0.1 Policy Notice */}
          {spotifyAccount.loopbackWarning && !spotifyAccount.connected && (
            <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg3)] px-3 py-2 font-mono-oc text-[10px] text-[var(--text3)] flex items-start gap-2">
              <Info size={13} className="text-[var(--accent)] shrink-0 mt-0.5" />
              <span>
                Política actual de Spotify OAuth: no se permite <code>localhost</code> como Redirect
                URI. Abre OVERCLOCK en <code>http://127.0.0.1:3000/music</code> y registra{' '}
                <code>http://127.0.0.1:3000/api/spotify/callback</code> en Spotify Developer
                Dashboard.
              </span>
            </div>
          )}
        </div>
      </Panel>

      {/* 2. OFFICIAL PERSISTENT SPOTIFY EMBED PLAYER */}
      <Panel
        title="SPOTIFY — REPRODUCTOR EMBEBIDO OFICIAL"
        action={<Tag variant="green">PERSISTENT IFRAME API</Tag>}
      >
        <form onSubmit={handleLoad} className="space-y-2.5">
          <div className="oc-label flex items-center gap-1.5">
            <Link2 size={11} />
            PEGA UNA URL DE TRACK, ÁLBUM O PLAYLIST DE SPOTIFY
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-2">
            <input
              type="text"
              aria-label="URL de Spotify"
              className="oc-input"
              placeholder="https://open.spotify.com/playlist/..."
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
            <input
              type="text"
              aria-label="Nombre personalizado de Spotify"
              className="oc-input"
              placeholder="Nombre (opcional)"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
            />
            <button type="submit" className="oc-btn oc-btn-primary whitespace-nowrap">
              CARGAR SPOTIFY
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[8px] border border-[rgba(239,68,68,0.35)] bg-[var(--red-glow)] px-3 py-2 font-mono-oc text-[11px] text-[var(--red)] flex items-center gap-2"
            >
              <AlertTriangle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </form>

        {/* Active Persistent Spotify Embed Dock */}
        <div className="mt-4">
          {active && hasUri ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-hud text-[15px] font-bold text-[var(--text)] truncate">
                    {active.title}
                  </div>
                  <div className="font-mono-oc text-[10px] text-[var(--text3)] uppercase">
                    Spotify · {active.kind} ·{' '}
                    {spotifyState.isPlaying
                      ? 'Reproduciendo en segundo plano'
                      : spotifyState.isReady
                        ? 'Listo'
                        : 'Cargando API...'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!spotifyState.isReady}
                    onClick={() => spotifyAdapter.togglePlay()}
                    className="oc-btn oc-btn-primary !py-1 !px-2.5 !min-h-[30px] !text-[10px] disabled:opacity-40"
                  >
                    {spotifyState.isPlaying ? <Pause size={12} /> : <Play size={12} />}
                    {spotifyState.isPlaying ? 'PAUSAR' : 'REPRODUCIR'}
                  </button>
                  <button
                    type="button"
                    onClick={() => saveFavoriteItem(active)}
                    className="oc-btn oc-btn-outline !py-1 !px-2.5 !min-h-[30px] !text-[10px]"
                  >
                    <BookmarkPlus size={12} />
                    GUARDAR FAVORITO
                  </button>
                  <a
                    href={active.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="oc-btn oc-btn-ghost !py-1 !px-2.5 !min-h-[30px] !text-[10px]"
                  >
                    <ExternalLink size={12} />
                    ABRIR
                  </a>
                  <button
                    type="button"
                    onClick={() => clearExternalActive('spotify')}
                    aria-label="Quitar reproductor de Spotify"
                    className="oc-btn oc-btn-danger !py-1 !px-2 !min-h-[30px] !text-[10px]"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {spotifyState.error && (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[rgba(239,68,68,0.35)] bg-[var(--red-glow)] px-3 py-2 font-mono-oc text-[11px] text-[var(--red)] flex items-center gap-2"
                >
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{spotifyState.error}</span>
                </div>
              )}

              {/* Dock placeholder aligned cleanly with PersistentEmbedHost */}
              <div
                ref={dockRef}
                data-testid="spotify-embed-dock"
                style={{ height: embedHeight }}
                className="w-full rounded-[10px] border border-[var(--border2)] bg-[var(--bg3)] flex items-center justify-center font-mono-oc text-[11px] text-[var(--text3)]"
              >
                {!spotifyState.isReady && !spotifyState.error && 'Conectando con Spotify Embed...'}
              </div>
            </div>
          ) : (
            <div className="rounded-[10px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-9 px-4 text-center">
              <p className="font-hud text-[15px] font-bold text-[var(--text)]">
                Ningún enlace de Spotify cargado en el reproductor embebido
              </p>
              <p className="font-mono-oc text-[11px] text-[var(--text3)] mt-1 max-w-[460px] mx-auto">
                Pega una URL oficial de canción, álbum o playlist de Spotify (o un URI{' '}
                <code>spotify:playlist:...</code>), o usa <strong>SYNC WITH SPOTIFY</strong> arriba.
              </p>
            </div>
          )}
        </div>

        {/* Transparent capability notice */}
        <div className="mt-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg3)] p-3 flex items-start gap-2 font-mono-oc text-[10px] text-[var(--text3)] leading-relaxed">
          <Info size={14} className="text-[var(--accent)] shrink-0 mt-0.5" />
          <span>
            Spotify Embed permite reproducir, pausar y adelantar/retroceder sin recargar al navegar,
            pero no expone Anterior/Siguiente ni volumen por API. Con{' '}
            <strong>SYNC WITH SPOTIFY</strong> (cuenta Spotify Premium + dispositivo activo),
            OVERCLOCK habilita metadatos reales, carátula, Anterior/Siguiente y volumen remoto vía
            Spotify Web API.
          </span>
        </div>
      </Panel>
    </div>
  );
}
