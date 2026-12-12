'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  ExternalLink,
  Info,
  Link2,
  Pause,
  Play,
  Trash2,
} from 'lucide-react';
import { Panel, Tag } from '@/components/ui/Primitives';
import { resolveSpotifyUri } from '@/domain/music-providers';
import { spotifyAdapter } from '@/services/spotify-adapter';
import { useMusic } from '@/state/MusicContext';

/**
 * Official Spotify Embed Control Panel.
 * Docks the application-level persistent Spotify iframe into this panel's measured
 * placeholder without ever recreating or reloading the iframe on navigation.
 */
export function SpotifyEmbedPanel() {
  const {
    prefs,
    spotifyState,
    registerEmbedDock,
    loadSpotifyUrl,
    saveFavoriteItem,
    clearExternalActive,
  } = useMusic();

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const active = prefs.activeSpotify;
  const hasUri = Boolean(active && resolveSpotifyUri(active));
  const embedHeight = active?.kind === 'track' ? 152 : 352;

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
              className="rounded-[3px] border border-[rgba(239,68,68,0.35)] bg-[var(--red-glow)] px-3 py-2 font-mono-oc text-[11px] text-[var(--red)] flex items-center gap-2"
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
                  className="rounded-[3px] border border-[rgba(239,68,68,0.35)] bg-[var(--red-glow)] px-3 py-2 font-mono-oc text-[11px] text-[var(--red)] flex items-center gap-2"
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
                className="w-full rounded-[6px] border border-[var(--border2)] bg-[var(--bg3)] flex items-center justify-center font-mono-oc text-[11px] text-[var(--text3)]"
              >
                {!spotifyState.isReady && !spotifyState.error && 'Conectando con Spotify Embed...'}
              </div>
            </div>
          ) : (
            <div className="rounded-[4px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-10 px-4 text-center">
              <p className="font-hud text-[15px] font-bold text-[var(--text)]">
                Ningún enlace de Spotify cargado
              </p>
              <p className="font-mono-oc text-[11px] text-[var(--text3)] mt-1 max-w-[440px] mx-auto">
                Pega una URL oficial de canción, álbum o playlist de Spotify (o un URI{' '}
                <code>spotify:playlist:...</code>). Seguirá sonando al navegar por toda la app.
              </p>
            </div>
          )}
        </div>

        {/* Transparent capability notice */}
        <div className="mt-4 rounded-[3px] border border-[var(--border)] bg-[var(--bg3)] p-3 flex items-start gap-2 font-mono-oc text-[10px] text-[var(--text3)] leading-relaxed">
          <Info size={14} className="text-[var(--accent)] shrink-0 mt-0.5" />
          <span>
            La API oficial de Spotify Embed permite reproducir, pausar y seguir la reproducción
            entre páginas. No expone botones externos de pista anterior/siguiente ni control externo
            de volumen; esos controles están dentro del reproductor de Spotify.
          </span>
        </div>
      </Panel>
    </div>
  );
}
