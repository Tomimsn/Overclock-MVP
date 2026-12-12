'use client';

import React, { useState } from 'react';
import { AlertTriangle, BookmarkPlus, ExternalLink, Info, Link2, Trash2 } from 'lucide-react';
import { Panel, Tag } from '@/components/ui/Primitives';
import { resolveTheme } from '@/domain/constants';
import { useMusic } from '@/state/MusicContext';
import { useOverclockData } from '@/state/OverclockContext';

/**
 * Official Spotify Embed Integration.
 * Uses only official `https://open.spotify.com/embed/{track|album|playlist}/{id}` iframes.
 */
export function SpotifyEmbedPanel() {
  const { data } = useOverclockData();
  const { prefs, loadSpotifyUrl, saveFavoriteItem, clearExternalActive } = useMusic();

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const themeScheme = resolveTheme(data.settings.theme).scheme;
  const active = prefs.activeSpotify;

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

  const embedSrc = active?.embedUrl
    ? `${active.embedUrl}&theme=${themeScheme === 'light' ? '1' : '0'}`
    : null;
  const iframeHeight = active?.kind === 'track' ? 152 : 352;

  return (
    <div className="space-y-4">
      <Panel
        title="SPOTIFY — REPRODUCTOR EMBEBIDO OFICIAL"
        action={<Tag variant="green">OFFICIAL EMBED</Tag>}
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

        {/* Active Official Spotify Embed */}
        <div className="mt-4">
          {active && embedSrc ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-hud text-[15px] font-bold text-[var(--text)] truncate">
                    {active.title}
                  </div>
                  <div className="font-mono-oc text-[10px] text-[var(--text3)] uppercase">
                    Spotify · {active.kind}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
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

              <div className="w-full rounded-[6px] overflow-hidden border border-[var(--border2)] bg-[var(--bg3)]">
                <iframe
                  title={`Spotify Embed: ${active.title}`}
                  src={embedSrc}
                  width="100%"
                  height={iframeHeight}
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  data-testid="spotify-embed-iframe"
                  className="block w-full border-0"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-[4px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-10 px-4 text-center">
              <p className="font-hud text-[15px] font-bold text-[var(--text)]">
                Ningún enlace de Spotify cargado
              </p>
              <p className="font-mono-oc text-[11px] text-[var(--text3)] mt-1 max-w-[440px] mx-auto">
                Pega una URL oficial de canción, álbum o playlist de Spotify (o un URI{' '}
                <code>spotify:playlist:...</code>) para cargar el reproductor integrado.
              </p>
            </div>
          )}
        </div>

        {/* Transparent capability notice */}
        <div className="mt-4 rounded-[3px] border border-[var(--border)] bg-[var(--bg3)] p-3 flex items-start gap-2 font-mono-oc text-[10px] text-[var(--text3)] leading-relaxed">
          <Info size={14} className="text-[var(--accent)] shrink-0 mt-0.5" />
          <span>
            Spotify Embed reproduce pistas completas si tienes sesión iniciada en Spotify en este
            navegador (o vistas previas de 30s sin sesión). Por aislamiento de iframe, el control de
            volumen y play/pausa se gestiona dentro del propio reproductor de Spotify.
          </span>
        </div>
      </Panel>
    </div>
  );
}
