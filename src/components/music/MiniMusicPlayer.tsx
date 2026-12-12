'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  Disc3,
  ExternalLink,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useMusic } from '@/state/MusicContext';

/**
 * Compact Persistent Music Player (Opera GX-inspired floating telemetry deck).
 *
 * - Mounted globally inside AppShell so playback & controls stay accessible on every route
 * - Reflects actual MusicContext state (no independent visual playback state)
 * - Adapts cleanly across mobile (compact single-row bar above bottom nav) and desktop
 * - Collapsible so it never obstructs primary controls
 */
export const MiniMusicPlayer = React.memo(function MiniMusicPlayer() {
  const {
    hydrated,
    prefs,
    currentTrack,
    isPlaying,
    isDucked,
    autoplayBlocked,
    toggleAmbientPlay,
    playAmbient,
    nextTrack,
    prevTrack,
    setMusicVolume,
    toggleMusicMute,
  } = useMusic();

  const [collapsed, setCollapsed] = useState(false);

  if (!hydrated || !prefs.showMiniPlayer) return null;

  const isAmbient = prefs.activeSource === 'ambient';
  const sourceLabel =
    prefs.activeSource === 'ambient'
      ? 'AMBIENT'
      : prefs.activeSource === 'spotify'
        ? 'SPOTIFY'
        : 'YT MUSIC';

  const activeTitle = isAmbient
    ? currentTrack.title
    : prefs.activeSource === 'spotify'
      ? (prefs.activeSpotify?.title ?? 'Sin enlace Spotify')
      : (prefs.activeYouTube?.title ?? 'Sin enlace YouTube');

  const activeSubtitle = isAmbient
    ? isDucked
      ? 'Atenuado por alarma'
      : autoplayBlocked
        ? 'Pulsa Play para reanudar'
        : currentTrack.artist
    : prefs.activeSource === 'spotify'
      ? 'Reproductor oficial en Música'
      : prefs.activeYouTube?.embeddable === false
        ? 'Enlace externo en Música'
        : 'Integración oficial en Música';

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
          className="flex items-center gap-2 rounded-full border border-[var(--border2)] bg-[var(--bg2)] px-3 py-2 shadow-lg hover:border-[var(--accent)] cursor-pointer transition-colors"
        >
          <span className="relative flex items-center justify-center">
            <Music size={14} className="text-[var(--accent)]" />
            {isPlaying && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[var(--green)]" />
            )}
          </span>
          <span className="font-hud text-[10px] font-bold tracking-[1.5px] uppercase text-[var(--text)] max-w-[110px] truncate">
            {activeTitle}
          </span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Reproductor de música compacto"
      data-testid="mini-music-player"
      className="fixed bottom-[66px] md:bottom-4 left-2.5 right-2.5 md:left-auto md:right-5 md:w-[376px] z-[90] rounded-[4px] border border-[var(--border2)] bg-[var(--bg2)]/95 backdrop-blur-md shadow-2xl overflow-hidden"
    >
      {/* Subtle accent top line */}
      <div
        className="h-[2px] w-full"
        style={{
          background: isAmbient ? currentTrack.artworkAccent : 'var(--accent)',
          opacity: isPlaying || autoplayBlocked ? 0.9 : 0.45,
        }}
      />

      <div className="px-2.5 py-2 flex items-center gap-2.5">
        {/* Artwork Tile */}
        <Link
          href="/music"
          aria-label="Abrir sección de Música"
          className="relative w-9 h-9 rounded-[3px] shrink-0 border border-[var(--border2)] flex items-center justify-center overflow-hidden"
          style={{
            background: isAmbient
              ? currentTrack.artworkGradient
              : 'linear-gradient(135deg, var(--bg3), var(--bg4))',
          }}
        >
          <Disc3
            size={17}
            className={`text-[var(--accent)] ${isPlaying ? 'animate-spin' : ''}`}
            style={{ animationDuration: '6s' }}
          />
        </Link>

        {/* Source + Track Info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-mono-oc text-[8px] font-bold tracking-[1.5px] uppercase px-1 py-0.2 rounded-[2px] bg-[var(--bg4)] text-[var(--accent)]">
              {sourceLabel}
            </span>
            {isDucked && (
              <span className="font-mono-oc text-[8px] uppercase text-[var(--amber)]">
                DUCK
              </span>
            )}
          </div>
          <div
            className="font-hud text-[13px] font-bold tracking-wide text-[var(--text)] truncate leading-tight mt-0.5"
            data-testid="mini-player-title"
          >
            {activeTitle}
          </div>
          <div className="font-mono-oc text-[9px] text-[var(--text3)] truncate leading-tight">
            {activeSubtitle}
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {isAmbient ? (
            <>
              <button
                type="button"
                onClick={() => void prevTrack()}
                aria-label="Pista anterior"
                className="hidden sm:flex w-7 h-7 rounded-[3px] items-center justify-center text-[var(--text2)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
              >
                <SkipBack size={13} />
              </button>

              <button
                type="button"
                onClick={() =>
                  autoplayBlocked ? void playAmbient() : void toggleAmbientPlay()
                }
                aria-label={isPlaying ? 'Pausar música ambiental' : 'Reproducir música ambiental'}
                data-testid="mini-player-toggle"
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {isPlaying ? (
                  <Pause size={14} fill="currentColor" />
                ) : (
                  <Play size={14} fill="currentColor" className="ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => void nextTrack()}
                aria-label="Siguiente pista"
                className="hidden sm:flex w-7 h-7 rounded-[3px] items-center justify-center text-[var(--text2)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
              >
                <SkipForward size={13} />
              </button>
            </>
          ) : (
            <Link
              href="/music"
              className="oc-btn oc-btn-outline !py-1 !px-2 !min-h-[28px] !text-[9px]"
            >
              ABRIR
              <ExternalLink size={10} />
            </Link>
          )}

          {/* Open full Music section */}
          {isAmbient && (
            <Link
              href="/music"
              aria-label="Ir a la sección de Música"
              title="Abrir OVERCLOCK Music"
              className="w-7 h-7 rounded-[3px] flex items-center justify-center text-[var(--text2)] hover:text-[var(--accent)] hover:bg-[var(--surface2)] transition-colors"
            >
              <Music size={14} />
            </Link>
          )}

          {/* Minimize toggle */}
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Minimizar reproductor"
            title="Minimizar"
            className="w-7 h-7 rounded-[3px] flex items-center justify-center text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
          >
            <ChevronDown size={14} />
          </button>
        </div>
      </div>

      {/* Compact Desktop Volume Bar (Ambient only) */}
      {isAmbient && (
        <div className="hidden md:flex items-center gap-2 px-3 pb-2 pt-0.5 border-t border-[var(--border)] bg-[var(--bg3)]/50">
          <button
            type="button"
            onClick={toggleMusicMute}
            aria-label={prefs.muted ? 'Activar sonido de música' : 'Silenciar música'}
            className="text-[var(--text3)] hover:text-[var(--accent)] cursor-pointer"
          >
            {prefs.muted || prefs.volume <= 0.001 ? <VolumeX size={12} /> : <Volume2 size={12} />}
          </button>
          <input
            type="range"
            aria-label="Volumen de música ambiental"
            min={0}
            max={100}
            step={1}
            value={prefs.muted ? 0 : Math.round(prefs.volume * 100)}
            onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
            className="oc-range flex-1"
          />
          <span className="font-mono-oc text-[9px] text-[var(--text3)] w-7 text-right tabular-nums">
            {prefs.muted ? '0%' : `${Math.round(prefs.volume * 100)}%`}
          </span>
        </div>
      )}
    </aside>
  );
});
