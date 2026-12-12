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
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { Panel, Tag } from '@/components/ui/Primitives';
import { resolveYouTubeIds } from '@/domain/music-providers';
import { youtubeAdapter } from '@/services/youtube-adapter';
import { useMusic } from '@/state/MusicContext';

/**
 * Official YouTube Music Control Panel.
 * Docks the application-level persistent YouTube IFrame Player API instance
 * so playback continues uninterrupted when navigating away from `/music`.
 */
export function YouTubeMusicPanel() {
  const {
    prefs,
    youtubeState,
    registerEmbedDock,
    loadYouTubeUrl,
    saveFavoriteItem,
    clearExternalActive,
  } = useMusic();

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const active = prefs.activeYouTube;
  const ids = active?.embeddable ? resolveYouTubeIds(active) : {};
  const isEmbed = Boolean(active?.embeddable && (ids.videoId || ids.listId));

  useEffect(() => {
    if (!isEmbed) {
      registerEmbedDock('youtube', null);
      return;
    }
    registerEmbedDock('youtube', dockRef.current);
    return () => {
      registerEmbedDock('youtube', null);
    };
  }, [isEmbed, registerEmbedDock]);

  const handleLoad = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loadYouTubeUrl(urlInput, titleInput);
    if (!res.ok) {
      setError(res.error ?? 'Enlace de YouTube Music inválido.');
      return;
    }
    setUrlInput('');
    setTitleInput('');
  };

  return (
    <div className="space-y-4">
      <Panel
        title="YOUTUBE MUSIC — INTEGRACIÓN OFICIAL"
        action={<Tag variant="red">PERSISTENT YOUTUBE API</Tag>}
      >
        <form onSubmit={handleLoad} className="space-y-2.5">
          <div className="oc-label flex items-center gap-1.5">
            <Link2 size={11} />
            PEGA UN ENLACE DE YOUTUBE MUSIC O YOUTUBE
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-2">
            <input
              type="text"
              aria-label="URL de YouTube Music"
              className="oc-input"
              placeholder="https://music.youtube.com/watch?v=... o playlist?list=PL..."
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
            <input
              type="text"
              aria-label="Nombre personalizado de YouTube Music"
              className="oc-input"
              placeholder="Nombre (opcional)"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
            />
            <button type="submit" className="oc-btn oc-btn-primary whitespace-nowrap">
              CARGAR ENLACE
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

        {/* Active YouTube Embed Dock OR Honest External Fallback */}
        <div className="mt-4">
          {active ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-hud text-[15px] font-bold text-[var(--text)] truncate">
                    {youtubeState.videoTitle || active.title}
                  </div>
                  <div className="font-mono-oc text-[10px] text-[var(--text3)] uppercase">
                    {youtubeState.videoAuthor ? `${youtubeState.videoAuthor} · ` : 'YouTube Music · '}
                    {active.embeddable
                      ? youtubeState.isPlaylist
                        ? 'Playlist embebida'
                        : active.kind
                      : 'solo apertura externa'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {isEmbed && (
                    <>
                      {youtubeState.isPlaylist && (
                        <button
                          type="button"
                          disabled={!youtubeState.isReady}
                          onClick={() => youtubeAdapter.previous()}
                          aria-label="Video anterior de la playlist"
                          className="oc-btn oc-btn-ghost !py-1 !px-2 !min-h-[30px] !text-[10px] disabled:opacity-40"
                        >
                          <SkipBack size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!youtubeState.isReady}
                        onClick={() => youtubeAdapter.togglePlay()}
                        className="oc-btn oc-btn-primary !py-1 !px-2.5 !min-h-[30px] !text-[10px] disabled:opacity-40"
                      >
                        {youtubeState.isPlaying ? <Pause size={12} /> : <Play size={12} />}
                        {youtubeState.isPlaying ? 'PAUSAR' : 'REPRODUCIR'}
                      </button>
                      {youtubeState.isPlaylist && (
                        <button
                          type="button"
                          disabled={!youtubeState.isReady}
                          onClick={() => youtubeAdapter.next()}
                          aria-label="Siguiente video de la playlist"
                          className="oc-btn oc-btn-ghost !py-1 !px-2 !min-h-[30px] !text-[10px] disabled:opacity-40"
                        >
                          <SkipForward size={12} />
                        </button>
                      )}
                    </>
                  )}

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
                    ABRIR EN YT MUSIC
                  </a>
                  <button
                    type="button"
                    onClick={() => clearExternalActive('youtube')}
                    aria-label="Quitar reproductor de YouTube Music"
                    className="oc-btn oc-btn-danger !py-1 !px-2 !min-h-[30px] !text-[10px]"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {active.fallbackReason && isEmbed && (
                <div className="rounded-[8px] border border-[rgba(245,158,11,0.35)] bg-[var(--amber-glow)] px-3 py-2 font-mono-oc text-[10px] text-[var(--amber)] flex items-center gap-2">
                  <Info size={13} className="shrink-0" />
                  <span>{active.fallbackReason}</span>
                </div>
              )}

              {youtubeState.error && (
                <div
                  role="alert"
                  className="rounded-[8px] border border-[rgba(239,68,68,0.35)] bg-[var(--red-glow)] px-3 py-2.5 font-mono-oc text-[11px] text-[var(--red)] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>{youtubeState.error}</span>
                  </div>
                  <a
                    href={active.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="oc-btn oc-btn-outline !py-1 !px-2.5 !min-h-[26px] !text-[10px] shrink-0"
                  >
                    <ExternalLink size={11} />
                    ABRIR EN YT MUSIC
                  </a>
                </div>
              )}

              {isEmbed ? (
                <div
                  ref={dockRef}
                  data-testid="youtube-embed-dock"
                  className="w-full aspect-video max-h-[380px] rounded-[6px] border border-[var(--border2)] bg-black flex items-center justify-center font-mono-oc text-[11px] text-[var(--text3)]"
                >
                  {!youtubeState.isReady && !youtubeState.error && 'Conectando con YouTube Player API...'}
                </div>
              ) : (
                <div
                  data-testid="youtube-external-fallback"
                  className="rounded-[4px] border border-[rgba(245,158,11,0.35)] bg-[var(--amber-glow)] p-5 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle size={18} className="text-[var(--amber)] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-hud text-[14px] font-extrabold tracking-wider text-[var(--text)] uppercase">
                        Este enlace requiere apertura externa en YouTube Music
                      </div>
                      <p className="font-mono-oc text-[11px] text-[var(--text2)] leading-relaxed">
                        {active.fallbackReason ??
                          'Este enlace de YouTube Music no puede embeberse de forma oficial.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={active.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="oc-btn oc-btn-primary !text-[11px]"
                    >
                      <ExternalLink size={13} />
                      ABRIR EN YOUTUBE MUSIC
                    </a>
                    <button
                      type="button"
                      onClick={() => saveFavoriteItem(active)}
                      className="oc-btn oc-btn-outline !text-[11px]"
                    >
                      <BookmarkPlus size={13} />
                      GUARDAR EN FAVORITOS
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-[4px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-10 px-4 text-center">
              <p className="font-hud text-[15px] font-bold text-[var(--text)]">
                Ningún enlace de YouTube Music cargado
              </p>
              <p className="font-mono-oc text-[11px] text-[var(--text3)] mt-1 max-w-[460px] mx-auto">
                Compatible con pistas (<code>watch?v=...</code>, <code>youtu.be/...</code>) y
                playlists públicas (<code>list=PL...</code>). Seguirá sonando al navegar por la app.
              </p>
            </div>
          )}
        </div>

        {/* Transparent capability notice */}
        <div className="mt-4 rounded-[3px] border border-[var(--border)] bg-[var(--bg3)] p-3 flex items-start gap-2 font-mono-oc text-[10px] text-[var(--text3)] leading-relaxed">
          <Info size={14} className="text-[var(--accent)] shrink-0 mt-0.5" />
          <span>
            Algunos sellos discográficos desactivan la inserción de canciones individuales en
            reproductores externos. Si aparece un error de inserción, usa{' '}
            <strong>ABRIR EN YT MUSIC</strong>. Los botones Anterior/Siguiente se habilitan
            únicamente en playlists públicas compatibles.
          </span>
        </div>
      </Panel>
    </div>
  );
}
