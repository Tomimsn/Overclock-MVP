'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Disc3,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Panel, Tag } from '@/components/ui/Primitives';
import { AMBIENT_COLLECTIONS } from '@/domain/music-types';
import { useMusic } from '@/state/MusicContext';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function AmbientPlayerPanel() {
  const {
    prefs,
    filteredTracks,
    queueTracks,
    currentTrack,
    playback,
    isPlaying,
    isBuffering,
    isDucked,
    autoplayBlocked,
    playbackError,
    missingBlobTrackIds,
    totalUploadedBytes,
    playAmbient,
    toggleAmbientPlay,
    selectAmbientTrack,
    nextTrack,
    prevTrack,
    seekAmbient,
    setCollection,
    setMusicVolume,
    toggleMusicMute,
    toggleShuffle,
    cycleRepeatMode,
    addToQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    uploadMultipleAudioTracks,
    deleteUploadedTrack,
  } = useMusic();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    setUploading(true);
    try {
      const res = await uploadMultipleAudioTracks(Array.from(fileList));
      if (res.errors.length > 0) {
        setUploadError(res.errors[0]);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const repeatLabel =
    prefs.repeatMode === 'one'
      ? 'Repetir pista actual'
      : prefs.repeatMode === 'all'
        ? 'Repetir lista completa'
        : 'Sin repetición';

  return (
    <div className="space-y-4">
      {/* Studio Ambient & Personal Library Deck */}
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

          {/* Track Meta + Seek + Transport Controls */}
          <div className="flex-1 min-w-0 text-center sm:text-left w-full">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 mb-2">
              <Tag variant={isPlaying ? 'green' : 'default'}>
                {isPlaying ? 'REPRODUCIENDO' : isBuffering ? 'CARGANDO' : 'EN ESPERA'}
              </Tag>
              {currentTrack.source === 'upload' ? (
                <Tag variant="purple">BIBLIOTECA PERSONAL</Tag>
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

            {/* Progress & Seek Scrubber */}
            {playback.durationSec > 0 && (
              <div className="mt-3 flex items-center gap-2.5">
                <span className="font-mono-oc text-[10px] text-[var(--text3)] tabular-nums w-9 text-right">
                  {formatTime(playback.currentTimeSec)}
                </span>
                <input
                  type="range"
                  aria-label="Posición de reproducción"
                  min={0}
                  max={Math.floor(playback.durationSec)}
                  step={1}
                  value={Math.min(
                    Math.floor(playback.durationSec),
                    Math.floor(playback.currentTimeSec),
                  )}
                  onChange={(e) => seekAmbient(Number(e.target.value))}
                  className="oc-range flex-1"
                />
                <span className="font-mono-oc text-[10px] text-[var(--text3)] tabular-nums w-9">
                  {formatTime(playback.durationSec)}
                </span>
              </div>
            )}

            {/* Transport Row */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-3.5">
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

              <button
                type="button"
                onClick={cycleRepeatMode}
                aria-label={repeatLabel}
                title={repeatLabel}
                data-testid="repeat-mode-btn"
                className={`w-9 h-9 rounded-[3px] border flex items-center justify-center cursor-pointer transition-colors ${
                  prefs.repeatMode !== 'off'
                    ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
                }`}
              >
                {prefs.repeatMode === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
              </button>
            </div>
          </div>

          {/* Independent Music Volume Column */}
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

      {/* Playback Queue Panel (shown when queue has items) */}
      {queueTracks.length > 0 && (
        <Panel
          title={`COLA DE REPRODUCCIÓN (${queueTracks.length})`}
          action={
            <button
              type="button"
              onClick={clearQueue}
              className="oc-btn oc-btn-ghost !py-1 !px-2 !min-h-[26px] !text-[10px]"
            >
              LIMPIAR COLA
            </button>
          }
        >
          <div className="divide-y divide-[var(--border)]">
            {queueTracks.map((qt, idx) => (
              <div
                key={`${qt.id}-${idx}`}
                className="flex items-center justify-between gap-2 py-2 px-1"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ListMusic size={13} className="text-[var(--accent)] shrink-0" />
                  <span className="font-mono-oc text-[10px] text-[var(--text3)] w-4">
                    {idx + 1}.
                  </span>
                  <span className="font-hud text-[13px] font-bold text-[var(--text)] truncate">
                    {qt.title}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveQueueItem(idx, idx - 1)}
                    aria-label={`Subir ${qt.title} en cola`}
                    className="p-1 text-[var(--text3)] hover:text-[var(--text)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === queueTracks.length - 1}
                    onClick={() => moveQueueItem(idx, idx + 1)}
                    aria-label={`Bajar ${qt.title} en cola`}
                    className="p-1 text-[var(--text3)] hover:text-[var(--text)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromQueue(idx)}
                    aria-label={`Quitar ${qt.title} de cola`}
                    className="p-1 text-[var(--text3)] hover:text-[var(--red)] cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Collection Selector + Personal Music Library Upload */}
      <Panel
        title="BIBLIOTECA PERSONAL Y COLECCIONES"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {prefs.uploadedTracks.length > 0 && (
              <span className="font-mono-oc text-[10px] text-[var(--text3)]">
                {prefs.uploadedTracks.length} locales · {formatBytes(totalUploadedBytes)}
              </span>
            )}
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="oc-btn oc-btn-outline !py-1 !px-2.5 !min-h-[30px] !text-[10px]"
            >
              {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
              SUBIR AUDIO (MP3/OGG/WAV/M4A)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="audio/mpeg,audio/ogg,audio/wav,audio/webm,audio/mp4,audio/aac,audio/flac,.mp3,.ogg,.wav,.m4a,.aac,.flac"
              aria-label="Subir archivo de audio local"
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />
          </div>
        }
      >
        {/* Drag & Drop Upload Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void handleFiles(e.dataTransfer.files);
          }}
          className={`mb-4 rounded-[4px] border border-dashed px-4 py-3 text-center transition-colors ${
            dragOver
              ? 'border-[var(--accent)] bg-[var(--accent-glow)]'
              : 'border-[var(--border2)] bg-[var(--bg3)]/60'
          }`}
        >
          <p className="font-mono-oc text-[11px] text-[var(--text2)]">
            Arrastra uno o varios archivos de audio aquí o usa el botón{' '}
            <strong>SUBIR AUDIO</strong>. Guardado 100% local en IndexedDB.
          </p>
        </div>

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
              No hay pistas en tu biblioteca personal aún.
            </p>
            <p className="font-mono-oc text-[10px] text-[var(--text3)] mt-1">
              Sube archivos MP3, OGG, WAV, M4A o FLAC para guardarlos localmente en tu navegador.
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
                      {track.source === 'upload' && <Tag variant="purple">LOCAL</Tag>}
                      {isMissing && <Tag variant="amber">ARCHIVO FALTANTE</Tag>}
                    </div>
                    <div className="font-mono-oc text-[10px] text-[var(--text3)] truncate">
                      {track.artist}
                      {track.durationSec > 0 ? ` · ${formatTime(track.durationSec)}` : ''}
                      {track.source === 'upload' && track.sizeBytes
                        ? ` · ${formatBytes(track.sizeBytes)}`
                        : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => addToQueue(track.id)}
                      aria-label={`Agregar ${track.title} a la cola`}
                      title="Agregar a la cola"
                      className="p-2 rounded-[3px] text-[var(--text3)] hover:text-[var(--accent)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
                    >
                      <Plus size={14} />
                    </button>

                    {track.source === 'upload' && (
                      <button
                        type="button"
                        onClick={() => void deleteUploadedTrack(track.id)}
                        aria-label={`Eliminar pista ${track.title}`}
                        title="Eliminar pista local"
                        className="p-2 rounded-[3px] text-[var(--text3)] hover:text-[var(--red)] hover:bg-[var(--red-glow)] cursor-pointer transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
