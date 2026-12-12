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
import { useMusic } from '@/state/MusicContext';

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

/**
 * Unified Floating Mini-Player accessible across all OVERCLOCK routes.
 *
 * - Reflects actual provider state (`playback` from MusicContext)
 * - Dispatches Play/Pause, Previous/Next, Seek, and Volume according to
 *   genuine provider capabilities (disables unsupported controls with clear tooltips)
 * - Collapses into a tiny pill so it never blocks app controls
 */
export const MiniMusicPlayer = React.memo(function MiniMusicPlayer() {
  const {
    hydrated,
    prefs,
    currentTrack,
    playback,
    isDucked,
    autoplayBlocked,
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
  const sourceLabel =
    prefs.activeSource === 'ambient'
      ? 'AMBIENT'
      : prefs.activeSource === 'spotify'
        ? 'SPOTIFY'
        : 'YT MUSIC';

  const { capabilities } = playback;
  const progressPct =
    playback.durationSec > 0
      ? Math.min(100, Math.max(0, (playback.currentTimeSec / playback.durationSec) * 100))
      : 0;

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
            {playback.isPlaying && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[var(--green)]" />
            )}
          </span>
          <span className="font-hud text-[10px] font-bold tracking-[1.5px] uppercase text-[var(--text)] max-w-[120px] truncate">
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
      className="fixed bottom-[66px] md:bottom-4 left-2.5 right-2.5 md:left-auto md:right-5 md:w-[396px] z-[90] rounded-[12px] border border-[var(--border2)] bg-[var(--bg2)]/95 backdrop-blur-xl shadow-2xl overflow-hidden"
    >
      {/* Interactive or read-only Progress Bar */}
      <div className="h-[3px] w-full bg-[var(--bg4)] relative">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${progressPct}%`,
            background: isAmbient ? currentTrack.artworkAccent : 'var(--accent)',
          }}
        />
      </div>

      <div className="px-2.5 py-2 flex items-center gap-2.5">
        {/* Artwork Tile -> links to /music */}
        <Link
          href="/music"
          aria-label="Abrir sección de Música"
          className="relative w-10 h-10 rounded-[8px] shrink-0 border border-[var(--border2)] flex items-center justify-center overflow-hidden"
          style={{
            background: isAmbient
              ? currentTrack.artworkGradient
              : 'linear-gradient(135deg, var(--bg3), var(--bg4))',
          }}
        >
          <Disc3
            size={17}
            className={`text-[var(--accent)] ${playback.isPlaying ? 'animate-spin' : ''}`}
            style={{ animationDuration: '6s' }}
          />
        </Link>

        {/* Source + Track Info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className="font-mono-oc text-[8px] font-bold tracking-[1.5px] uppercase px-1.5 py-0.5 rounded-full bg-[var(--bg4)] text-[var(--accent)]"
              data-testid="mini-player-provider"
            >
              {sourceLabel}
            </span>
            {isDucked && (
              <span className="font-mono-oc text-[8px] uppercase text-[var(--amber)]">
                DUCK
              </span>
            )}
            {playback.durationSec > 0 && (
              <span className="font-mono-oc text-[8px] text-[var(--text3)] tabular-nums ml-auto">
                {formatSec(playback.currentTimeSec)} / {formatSec(playback.durationSec)}
              </span>
            )}
          </div>
          <div
            className="font-hud text-[13px] font-bold tracking-wide text-[var(--text)] truncate leading-tight mt-0.5"
            data-testid="mini-player-title"
          >
            {playback.trackTitle}
          </div>
          <div className="font-mono-oc text-[9px] text-[var(--text3)] truncate leading-tight">
            {autoplayBlocked ? 'Pulsa Play para reanudar' : playback.trackSubtitle}
          </div>
        </div>

        {/* Unified Transport Controls (strictly capability-gated) */}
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
            className={`hidden sm:flex w-7 h-7 rounded-full items-center justify-center transition-colors ${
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
                : 'Carga un enlace compatible en Música'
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
            className={`hidden sm:flex w-7 h-7 rounded-full items-center justify-center transition-colors ${
              capabilities.canPrevNext
                ? 'text-[var(--text2)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer'
                : 'text-[var(--text3)] opacity-30 cursor-not-allowed'
            }`}
          >
            <SkipForward size={13} />
          </button>

          <Link
            href="/music"
            aria-label="Abrir sección de Música"
            title="Abrir OVERCLOCK Music"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text2)] hover:text-[var(--accent)] hover:bg-[var(--surface2)] transition-colors"
          >
            <Music size={14} />
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Minimizar reproductor"
            title="Minimizar"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
          >
            <ChevronDown size={14} />
          </button>
        </div>
      </div>

      {/* Bottom Bar: Seek + Independent Volume (only enabled when provider supports it) */}
      <div className="hidden md:flex items-center gap-2.5 px-3 pb-2 pt-1 border-t border-[var(--border)] bg-[var(--bg3)]/50">
        {capabilities.canSeek && playback.durationSec > 0 && (
          <input
            type="range"
            aria-label="Progreso de reproducción"
            min={0}
            max={Math.floor(playback.durationSec)}
            step={1}
            value={Math.min(Math.floor(playback.durationSec), Math.floor(playback.currentTimeSec))}
            onChange={(e) => unifiedSeek(Number(e.target.value))}
            className="oc-range flex-1"
          />
        )}

        {capabilities.canVolume ? (
          <div className="flex items-center gap-1.5 flex-1">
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
              aria-label="Volumen de música"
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
        ) : (
          <span className="font-mono-oc text-[9px] text-[var(--text3)] truncate">
            {capabilities.volumeReason ?? 'Control de volumen en el reproductor externo'}
          </span>
        )}
      </div>
    </aside>
  );
});
