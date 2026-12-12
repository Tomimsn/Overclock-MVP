'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  Disc3,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MusicSource } from '@/domain/music-types';
import { useMusic } from '@/state/MusicContext';

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

const MINI_SOURCES: { id: MusicSource; label: string }[] = [
  { id: 'ambient', label: 'LOCAL' },
  { id: 'spotify', label: 'SPOTIFY' },
  { id: 'youtube', label: 'YOUTUBE' },
];

/**
 * Unified Floating Mini-Player accessible across all OVERCLOCK routes.
 *
 * - Reflects actual shared state (`playback` from MusicContext)
 * - Displays real track title, real artist, real album artwork (when provided by API),
 *   status indicator, source switcher, Play/Pause, Prev/Next, Seek, and real Volume
 * - Strictly capability-gated: never enables decorative controls that do nothing
 */
export const MiniMusicPlayer = React.memo(function MiniMusicPlayer() {
  const {
    hydrated,
    prefs,
    currentTrack,
    playback,
    spotifyConnect,
    isDucked,
    autoplayBlocked,
    setActiveSource,
    unifiedTogglePlay,
    unifiedNext,
    unifiedPrevious,
    unifiedSeek,
    setMusicVolume,
    toggleMusicMute,
  } = useMusic();

  const [collapsed, setCollapsed] = useState(false);

  if (!hydrated || !prefs.showMiniPlayer) return null;

  const isAmbient = prefs.activeSource === 'ambient';
  const isSpotifyConnect = prefs.activeSource === 'spotify' && spotifyConnect.active;

  const sourceLabel =
    prefs.activeSource === 'ambient'
      ? 'AMBIENT'
      : prefs.activeSource === 'spotify'
        ? isSpotifyConnect
          ? 'SPOTIFY LIVE'
          : 'SPOTIFY'
        : 'YT MUSIC';

  const { capabilities } = playback;
  const progressPct =
    playback.durationSec > 0
      ? Math.min(100, Math.max(0, (playback.currentTimeSec / playback.durationSec) * 100))
      : 0;

  // Displayed volume reflects actual Spotify device volume when connected via Web API, else persisted music volume
  const effectiveVolumePct =
    isSpotifyConnect && typeof spotifyConnect.device?.volumePercent === 'number'
      ? spotifyConnect.device.volumePercent
      : prefs.muted
        ? 0
        : Math.round(prefs.volume * 100);

  const statusDotColor =
    playback.statusLabel === 'playing'
      ? 'var(--green)'
      : playback.statusLabel === 'buffering'
        ? 'var(--amber)'
        : playback.statusLabel === 'error'
          ? 'var(--red)'
          : 'var(--text3)';

  if (collapsed) {
    return (
      <div
        className="fixed bottom-[66px] md:bottom-4 right-3 md:right-5 z-[90]"
        data-testid="mini-music-player-collapsed"
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Expandir reproductor de música"
          className="flex items-center gap-2 rounded-full border border-[var(--border2)] bg-[var(--bg2)]/95 backdrop-blur-xl px-3.5 py-2 shadow-lg hover:border-[var(--accent)] cursor-pointer transition-colors"
        >
          <span className="relative flex items-center justify-center">
            <Music size={14} className="text-[var(--accent)]" />
            {playback.isPlaying && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[var(--green)]" />
            )}
          </span>
          <span className="font-hud text-[11px] font-bold tracking-[1.2px] uppercase text-[var(--text)] max-w-[130px] truncate">
            {playback.trackTitle}
          </span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Reproductor de música compacto"
      data-testid="mini-music-player"
      className="fixed bottom-[66px] md:bottom-4 left-2.5 right-2.5 md:left-auto md:right-5 md:w-[410px] z-[90] rounded-[12px] border border-[var(--border2)] bg-[var(--bg2)]/95 backdrop-blur-xl shadow-2xl overflow-hidden"
    >
      {/* Top Progress Accent Line */}
      <div className="h-[3px] w-full bg-[var(--bg4)] relative">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${progressPct}%`,
            background: isAmbient ? currentTrack.artworkAccent : 'var(--accent)',
          }}
        />
      </div>

      {/* Source Switcher Strip */}
      <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-1 border-b border-[var(--border)] bg-[var(--bg3)]/40">
        <div className="flex items-center gap-1" role="group" aria-label="Seleccionar fuente de música">
          {MINI_SOURCES.map((src) => {
            const active = prefs.activeSource === src.id;
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => setActiveSource(src.id)}
                aria-pressed={active}
                data-testid={`mini-source-${src.id}`}
                className={`px-2 py-0.5 rounded-full font-mono-oc text-[9px] font-bold tracking-[1px] uppercase cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--surface2)]'
                }`}
              >
                {src.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: statusDotColor }}
            title={`Estado: ${playback.statusLabel}`}
          />
          <span
            className="font-mono-oc text-[8px] font-bold tracking-[1.2px] uppercase text-[var(--text3)]"
            data-testid="mini-player-provider"
          >
            {sourceLabel}
          </span>
          {isDucked && (
            <span className="font-mono-oc text-[8px] font-bold uppercase text-[var(--amber)]">
              DUCK
            </span>
          )}
          <Link
            href="/music"
            aria-label="Abrir sección de Música"
            title="Abrir reproductor completo"
            className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--text2)] hover:text-[var(--accent)] hover:bg-[var(--surface2)] transition-colors"
          >
            <Music size={12} />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Minimizar reproductor"
            title="Minimizar"
            className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
          >
            <ChevronDown size={13} />
          </button>
        </div>
      </div>

      {/* Main Track Info + Transport Row */}
      <div className="px-3 py-2 flex items-center gap-2.5">
        {/* Real Artwork Tile (falls back cleanly to gradient + spinning disc) */}
        <Link
          href="/music"
          aria-label="Abrir reproductor completo de Música"
          className="relative w-10 h-10 rounded-[8px] shrink-0 border border-[var(--border2)] flex items-center justify-center overflow-hidden"
          style={{
            background: isAmbient
              ? currentTrack.artworkGradient
              : 'linear-gradient(135deg, var(--bg3), var(--bg4))',
          }}
        >
          {playback.artworkUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={playback.artworkUrl}
              alt={playback.trackTitle}
              data-testid="mini-player-artwork"
              className="w-full h-full object-cover"
            />
          ) : (
            <Disc3
              size={18}
              className={`text-[var(--accent)] ${playback.isPlaying ? 'animate-spin' : ''}`}
              style={{ animationDuration: '6s' }}
            />
          )}
        </Link>

        {/* Real Title + Real Artist */}
        <div className="min-w-0 flex-1">
          <div
            className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)] truncate leading-tight"
            data-testid="mini-player-title"
          >
            {playback.trackTitle}
          </div>
          <div
            className="font-mono-oc text-[10px] text-[var(--text3)] truncate leading-tight mt-0.5"
            data-testid="mini-player-artist"
          >
            {autoplayBlocked
              ? 'Pulsa Play para reanudar'
              : playback.error
                ? playback.error
                : playback.trackArtist}
          </div>
        </div>

        {/* Capability-Gated Transport Controls (accessible on both mobile and desktop) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!capabilities.canPrevNext}
            onClick={() => void unifiedPrevious()}
            aria-label="Pista anterior"
            title={
              capabilities.canPrevNext
                ? 'Pista anterior'
                : (capabilities.prevNextReason ?? 'No disponible en este proveedor')
            }
            data-testid="mini-player-prev"
            className={`flex w-7 h-7 rounded-full items-center justify-center transition-colors ${
              capabilities.canPrevNext
                ? 'text-[var(--text2)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer'
                : 'text-[var(--text3)] opacity-30 cursor-not-allowed'
            }`}
          >
            <SkipBack size={13} />
          </button>

          <button
            type="button"
            disabled={!capabilities.canPlayPause}
            onClick={() => void unifiedTogglePlay()}
            aria-label={playback.isPlaying ? 'Pausar reproducción' : 'Iniciar reproducción'}
            title={
              capabilities.canPlayPause
                ? playback.isPlaying
                  ? 'Pausar'
                  : 'Reproducir'
                : 'Carga un enlace o conecta Spotify en Música'
            }
            data-testid="mini-player-toggle"
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform ${
              capabilities.canPlayPause
                ? 'cursor-pointer hover:scale-105'
                : 'opacity-40 cursor-not-allowed'
            }`}
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            {playback.isPlaying ? (
              <Pause size={14} fill="currentColor" />
            ) : (
              <Play size={14} fill="currentColor" className="ml-0.5" />
            )}
          </button>

          <button
            type="button"
            disabled={!capabilities.canPrevNext}
            onClick={() => void unifiedNext()}
            aria-label="Siguiente pista"
            title={
              capabilities.canPrevNext
                ? 'Siguiente pista'
                : (capabilities.prevNextReason ?? 'No disponible en este proveedor')
            }
            data-testid="mini-player-next"
            className={`flex w-7 h-7 rounded-full items-center justify-center transition-colors ${
              capabilities.canPrevNext
                ? 'text-[var(--text2)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer'
                : 'text-[var(--text3)] opacity-30 cursor-not-allowed'
            }`}
          >
            <SkipForward size={13} />
          </button>
        </div>
      </div>

      {/* Interactive Seek Bar + Real Volume Control */}
      <div className="px-3 pb-2 pt-1.5 border-t border-[var(--border)] bg-[var(--bg3)]/50 space-y-1.5">
        {capabilities.canSeek && playback.durationSec > 0 && (
          <div className="flex items-center gap-2">
            <span className="font-mono-oc text-[9px] text-[var(--text3)] tabular-nums w-8 text-right">
              {formatSec(playback.currentTimeSec)}
            </span>
            <input
              type="range"
              aria-label="Progreso de reproducción"
              data-testid="mini-player-seek"
              min={0}
              max={Math.floor(playback.durationSec)}
              step={1}
              value={Math.min(
                Math.floor(playback.durationSec),
                Math.floor(playback.currentTimeSec),
              )}
              onChange={(e) => unifiedSeek(Number(e.target.value))}
              className="oc-range flex-1"
            />
            <span className="font-mono-oc text-[9px] text-[var(--text3)] tabular-nums w-8">
              {formatSec(playback.durationSec)}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          {capabilities.canVolume ? (
            <div className="flex items-center gap-1.5 flex-1">
              <button
                type="button"
                onClick={toggleMusicMute}
                aria-label={prefs.muted ? 'Activar sonido de música' : 'Silenciar música'}
                className="text-[var(--text3)] hover:text-[var(--accent)] cursor-pointer"
              >
                {effectiveVolumePct <= 0 ? <VolumeX size={12} /> : <Volume2 size={12} />}
              </button>
              <input
                type="range"
                aria-label="Volumen de música"
                data-testid="mini-player-volume"
                min={0}
                max={100}
                step={1}
                value={effectiveVolumePct}
                onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                className="oc-range flex-1"
              />
              <span className="font-mono-oc text-[9px] text-[var(--text3)] w-7 text-right tabular-nums">
                {effectiveVolumePct}%
              </span>
            </div>
          ) : (
            <span
              className="font-mono-oc text-[9px] text-[var(--text3)] truncate"
              data-testid="mini-player-volume-limitation"
            >
              {capabilities.volumeReason ?? 'Control de volumen en el reproductor externo'}
            </span>
          )}
        </div>
      </div>
    </aside>
  );
});
