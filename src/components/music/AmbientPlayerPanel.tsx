'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Disc3,
  Loader2,
  Pause,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Panel, Tag } from '@/components/ui/Primitives';
import { AMBIENT_COLLECTIONS } from '@/domain/music-types';
import { useMusic } from '@/state/MusicContext';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AmbientPlayerPanel() {
  const {
    prefs,
    filteredTracks,
    currentTrack,
    isPlaying,
    isBuffering,
    isDucked,
    autoplayBlocked,
    playbackError,
    missingBlobTrackIds,
    playAmbient,
    toggleAmbientPlay,
    selectAmbientTrack,
    nextTrack,
    prevTrack,
    setCollection,
    setMusicVolume,
    toggleMusicMute,
    toggleShuffle,
    uploadAudioTrack,
    deleteUploadedTrack,
  } = useMusic();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const res = await uploadAudioTrack(file);
      if (!res.ok && res.error) {
        setUploadError(res.error);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {/* Opera GX-Inspired Hero Ambient Deck */}
      <div className="oc-panel !p-0 overflow-hidden">
        <div
          className="relative p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5 border-b border-[var(--border)]"
          style={{
            background: 'linear-gradient(135deg, var(--bg2) 0%, var(--bg3) 100%)',
          }}
        >
          {/* Cover Artwork Card */}
          <div
            className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-[4px] border border-[var(--border2)] shrink-0 flex flex-col items-center justify-center overflow-hidden shadow-lg"
            style={{ background: currentTrack.artworkGradient }}
          >
            <div
              className="absolute inset-0 opacity-25"
              style={{
                background: `radial-gradient(circle at 30% 25%, ${currentTrack.artworkAccent}, transparent 68%)`,
              }}
            />
            <Disc3
              size={40}
              className={`relative z-10 ${isPlaying ? 'animate-spin' : ''}`}
              style={{ color: currentTrack.artworkAccent, animationDuration: '8s' }}
            />
            <span className="relative z-10 mt-2 font-mono-oc text-[8px] tracking-[2px] uppercase text-white/80">
              {currentTrack.source === 'upload' ? 'LOCAL' : 'STUDIO CC0'}
            </span>
          </div>

          {/* Track Meta + Primary Transport Controls */}
          <div className="flex-1 min-w-0 text-center sm:text-left w-full">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 mb-2">
              <Tag variant={isPlaying ? 'green' : 'default'}>
                {isPlaying ? 'REPRODUCIENDO' : isBuffering ? 'CARGANDO' : 'EN ESPERA'}
              </Tag>
              {currentTrack.source === 'upload' ? (
                <Tag variant="purple">ARCHIVO LOCAL</Tag>
              ) : (
                <Tag variant="cyan">ROYALTY-FREE</Tag>
              )}
              {isDucked && <Tag variant="amber">ATENUADO POR ALARMA</Tag>}
            </div>

            <h2
              className="font-hud text-[22px] sm:text-[26px] font-black tracking-wide text-[var(--text)] leading-tight truncate"
              data-testid="ambient-now-playing-title"
            >
              {currentTrack.title}
            </h2>
            <p className="font-mono-oc text-[11px] text-[var(--text2)] mt-0.5 truncate">
              {currentTrack.artist}
            </p>

            {/* Transport Row */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-4">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-pressed={prefs.shuffle}
                aria-label="Alternar reproducción aleatoria"
                title="Aleatorio"
                className={`w-9 h-9 rounded-[3px] border flex items-center justify-center cursor-pointer transition-colors ${
                  prefs.shuffle
                    ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
                }`}
              >
                <Shuffle size={15} />
              </button>

              <button
                type="button"
                onClick={() => void prevTrack()}
                aria-label="Pista anterior"
                className="w-9 h-9 rounded-[3px] border border-[var(--border2)] bg-[var(--bg3)] text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors"
              >
                <SkipBack size={16} />
              </button>

              <button
                type="button"
                onClick={() =>
                  autoplayBlocked ? void playAmbient() : void toggleAmbientPlay()
                }
                aria-label={isPlaying ? 'Pausar música ambiental' : 'Reproducir música ambiental'}
                data-testid="ambient-play-btn"
                className="h-11 px-5 rounded-[3px] font-hud text-[13px] font-extrabold tracking-[2px] uppercase flex items-center gap-2 cursor-pointer transition-transform hover:scale-[1.02]"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {isPlaying ? (
                  <>
                    <Pause size={16} fill="currentColor" />
                    PAUSAR
                  </>
                ) : (
                  <>
                    <Play size={16} fill="currentColor" />
                    {autoplayBlocked ? 'REANUDAR' : 'REPRODUCIR'}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void nextTrack()}
                aria-label="Siguiente pista"
                className="w-9 h-9 rounded-[3px] border border-[var(--border2)] bg-[var(--bg3)] text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors"
              >
                <SkipForward size={16} />
              </button>
            </div>
          </div>

          {/* Independent Ambient Volume Column */}
          <div className="w-full sm:w-[190px] shrink-0 p-3 rounded-[3px] border border-[var(--border)] bg-[var(--bg3)]">
            <div className="flex items-center justify-between mb-2">
              <span className="oc-label">VOLUMEN MÚSICA</span>
              <span className="font-mono-oc text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                {prefs.muted ? '0%' : `${Math.round(prefs.volume * 100)}%`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMusicMute}
                aria-label={prefs.muted ? 'Activar música' : 'Silenciar música'}
                className="text-[var(--text2)] hover:text-[var(--accent)] cursor-pointer"
              >
                {prefs.muted || prefs.volume <= 0.001 ? (
                  <VolumeX size={15} />
                ) : (
                  <Volume2 size={15} />
                )}
              </button>
              <input
                type="range"
                aria-label="Control de volumen de música"
                min={0}
                max={100}
                step={1}
                value={prefs.muted ? 0 : Math.round(prefs.volume * 100)}
                onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                className="oc-range flex-1"
              />
            </div>
            <p className="font-mono-oc text-[9px] text-[var(--text3)] mt-2 leading-snug">
              Independiente del volumen de alarmas Pomodoro.
            </p>
          </div>
        </div>

        {/* Autoplay Blocked Notice */}
        {autoplayBlocked && (
          <div
            role="status"
            data-testid="autoplay-blocked-banner"
            className="px-4 py-2.5 bg-[var(--amber-glow)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2"
          >
            <span className="font-mono-oc text-[11px] text-[var(--amber)]">
              Tu navegador bloqueó la reproducción automática al iniciar. Pulsa Reanudar para
              continuar tu sesión musical.
            </span>
            <button
              type="button"
              onClick={() => void playAmbient()}
              className="oc-btn oc-btn-primary !py-1 !px-3 !min-h-[28px] !text-[10px]"
            >
              <Play size={11} fill="currentColor" />
              REANUDAR MÚSICA
            </button>
          </div>
        )}

        {/* Playback Error Notice */}
        {playbackError && (
          <div
            role="alert"
            className="px-4 py-2.5 bg-[var(--red-glow)] border-b border-[var(--border)] flex items-center gap-2 font-mono-oc text-[11px] text-[var(--red)]"
          >
            <AlertTriangle size={14} className="shrink-0" />
            <span>{playbackError}</span>
          </div>
        )}
      </div>

      {/* Collection Selector + Upload Local Audio */}
      <Panel
        title="COLECCIONES Y BIBLIOTECA AMBIENT"
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="oc-btn oc-btn-outline !py-1 !px-2.5 !min-h-[30px] !text-[10px]"
            >
              {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
              SUBIR AUDIO (MP3/OGG/WAV)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/mpeg,audio/ogg,audio/wav,audio/webm,audio/mp4,audio/aac,audio/flac,.mp3,.ogg,.wav,.m4a,.aac,.flac"
              aria-label="Subir archivo de audio local"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
        }
      >
        {uploadError && (
          <div
            role="alert"
            className="mb-3 rounded-[3px] border border-[rgba(239,68,68,0.35)] bg-[var(--red-glow)] px-3 py-2 font-mono-oc text-[11px] text-[var(--red)] flex items-center gap-2"
          >
            <AlertTriangle size={14} className="shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Collection Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {AMBIENT_COLLECTIONS.map((col) => {
            const active = prefs.selectedCollection === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setCollection(col.id)}
                className={`px-2.5 py-1.5 rounded-[3px] border font-hud text-[10px] font-bold tracking-[1.5px] uppercase cursor-pointer transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
                }`}
              >
                {col.label}
              </button>
            );
          })}
        </div>

        {/* Track List */}
        {filteredTracks.length === 0 ? (
          <div className="rounded-[3px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-8 px-4 text-center">
            <p className="font-mono-oc text-[12px] text-[var(--text2)]">
              No hay pistas en esta colección aún.
            </p>
            <p className="font-mono-oc text-[10px] text-[var(--text3)] mt-1">
              Sube archivos MP3, OGG, WAV, M4A o FLAC para guardarlos localmente en IndexedDB.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {filteredTracks.map((track) => {
              const isSelected = track.id === currentTrack.id && prefs.activeSource === 'ambient';
              const isTrackPlaying = isSelected && isPlaying;
              const isMissing = Boolean(missingBlobTrackIds[track.id]);

              return (
                <div
                  key={track.id}
                  className={`flex items-center gap-3 py-2.5 px-2 rounded-[3px] transition-colors ${
                    isSelected ? 'bg-[var(--surface2)]' : 'hover:bg-[var(--surface)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        void toggleAmbientPlay();
                      } else {
                        void selectAmbientTrack(track.id, true);
                      }
                    }}
                    aria-label={isTrackPlaying ? `Pausar ${track.title}` : `Reproducir ${track.title}`}
                    className="w-9 h-9 rounded-[3px] border border-[var(--border2)] shrink-0 flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                    style={{ background: track.artworkGradient }}
                  >
                    {isTrackPlaying ? (
                      <Pause size={14} style={{ color: track.artworkAccent }} />
                    ) : (
                      <Play size={14} className="ml-0.5" style={{ color: track.artworkAccent }} />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-hud text-[14px] font-bold tracking-wide truncate ${
                          isSelected ? 'text-[var(--accent)]' : 'text-[var(--text)]'
                        }`}
                      >
                        {track.title}
                      </span>
                      {track.source === 'upload' && (
                        <Tag variant="purple">LOCAL</Tag>
                      )}
                      {isMissing && (
                        <Tag variant="amber">ARCHIVO FALTANTE</Tag>
                      )}
                    </div>
                    <div className="font-mono-oc text-[10px] text-[var(--text3)] truncate">
                      {track.artist}
                      {track.source === 'upload' && track.sizeBytes
                        ? ` · ${formatBytes(track.sizeBytes)}`
                        : ' · Bucle continuo'}
                    </div>
                  </div>

                  {track.source === 'upload' && (
                    <button
                      type="button"
                      onClick={() => void deleteUploadedTrack(track.id)}
                      aria-label={`Eliminar pista ${track.title}`}
                      title="Eliminar pista local"
                      className="p-2 rounded-[3px] text-[var(--text3)] hover:text-[var(--red)] hover:bg-[var(--red-glow)] cursor-pointer transition-colors shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
