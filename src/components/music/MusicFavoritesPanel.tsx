'use client';

import React from 'react';
import { ExternalLink, Play, Trash2 } from 'lucide-react';
import { Panel, Tag } from '@/components/ui/Primitives';
import { useMusic } from '@/state/MusicContext';

export function MusicFavoritesPanel({
  onActivated,
}: {
  onActivated?: (provider: 'spotify' | 'youtube') => void;
}) {
  const { prefs, activateFavoriteItem, removeFavoriteItem } = useMusic();

  return (
    <Panel
      title="PLAYLISTS Y ENLACES FAVORITOS"
      action={
        <span className="font-mono-oc text-[10px] text-[var(--text3)]">
          {prefs.favorites.length} {prefs.favorites.length === 1 ? 'guardado' : 'guardados'}
        </span>
      }
    >
      {prefs.favorites.length === 0 ? (
        <div className="rounded-[4px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-9 px-4 text-center">
          <p className="font-mono-oc text-[12px] text-[var(--text2)]">
            Aún no guardaste playlists ni enlaces favoritos.
          </p>
          <p className="font-mono-oc text-[10px] text-[var(--text3)] mt-1">
            Carga un enlace en las pestañas de Spotify o YouTube Music y pulsa{' '}
            <strong>GUARDAR FAVORITO</strong>.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)]">
          {prefs.favorites.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 px-1 hover:bg-[var(--surface)] transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                  <Tag variant={item.provider === 'spotify' ? 'green' : 'red'}>
                    {item.provider === 'spotify' ? 'SPOTIFY' : 'YOUTUBE MUSIC'}
                  </Tag>
                  <Tag variant="default">{item.embeddable ? item.kind : 'EXTERNO'}</Tag>
                </div>
                <div className="font-hud text-[14px] font-bold text-[var(--text)] truncate">
                  {item.title}
                </div>
                <div className="font-mono-oc text-[10px] text-[var(--text3)] truncate">
                  {item.originalUrl}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    activateFavoriteItem(item);
                    onActivated?.(item.provider);
                  }}
                  className="oc-btn oc-btn-outline !py-1 !px-2.5 !min-h-[30px] !text-[10px]"
                >
                  <Play size={11} fill="currentColor" />
                  CARGAR
                </button>
                <a
                  href={item.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir ${item.title} en pestaña nueva`}
                  className="oc-btn oc-btn-ghost !py-1 !px-2 !min-h-[30px] !text-[10px]"
                >
                  <ExternalLink size={12} />
                </a>
                <button
                  type="button"
                  onClick={() => removeFavoriteItem(item.id)}
                  aria-label={`Eliminar favorito ${item.title}`}
                  className="oc-btn oc-btn-danger !py-1 !px-2 !min-h-[30px] !text-[10px]"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
