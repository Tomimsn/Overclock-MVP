'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Bell, BellOff, Play, Square, Volume2, X } from 'lucide-react';
import { Toggle } from '@/components/ui/Primitives';
import {
  COMPLETION_SOUNDS,
  DEFAULT_AUDIO_SETTINGS,
  START_SOUNDS,
} from '@/domain/constants';
import type { CompletionSoundId, StartSoundId } from '@/domain/types';
import { useAlarmPlaying, useOverclockData } from '@/state/OverclockContext';

/**
 * Quick-access sound settings popover launched from the Bell icon inside the timer.
 * Stays synchronized with Settings persistence without leaving /session.
 */
export function TimerAudioPopover({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    data,
    stopAlarm,
    updateSettings,
    previewStartSound,
    previewCompletionSound,
  } = useOverclockData();
  const alarmPlaying = useAlarmPlaying();

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onMouseDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const startEnabled = data.settings.startSoundEnabled ?? data.settings.soundEnabled;
  const completionEnabled = data.settings.completionSoundEnabled ?? data.settings.soundEnabled;
  const startId = data.settings.startSoundId ?? DEFAULT_AUDIO_SETTINGS.startSoundId;
  const completionId =
    data.settings.completionSoundId ?? DEFAULT_AUDIO_SETTINGS.completionSoundId;
  const volPercent = Math.round((data.settings.volume ?? DEFAULT_AUDIO_SETTINGS.volume) * 100);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Ajustes rápidos de sonido del temporizador"
      className="w-[300px] sm:w-[320px] rounded-[12px] border border-[var(--border2)] bg-[var(--bg2)] p-4 shadow-2xl z-50 text-left backdrop-blur-md"
      style={{
        boxShadow: '0 18px 48px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
      }}
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] pb-2 mb-3">
        <div className="flex items-center gap-2 font-hud text-[11px] font-extrabold tracking-[2px] uppercase text-[var(--text)]">
          {startEnabled || completionEnabled ? (
            <Bell size={13} className="text-[var(--accent)]" />
          ) : (
            <BellOff size={13} className="text-[var(--text3)]" />
          )}
          AUDIO DEL TEMPORIZADOR
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar ajustes rápidos de sonido"
          className="p-1 text-[var(--text3)] hover:text-[var(--text)] cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      <div className="space-y-3">
        {/* Start sound quick control */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="oc-label text-[var(--text2)]">SONIDO DE INICIO</span>
            <Toggle
              checked={startEnabled}
              onChange={(checked) => updateSettings({ startSoundEnabled: checked })}
              ariaLabel="Activar sonido de inicio"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Seleccionar sonido de inicio"
              className="oc-select !py-1.5 !text-[11px]"
              value={startId}
              disabled={!startEnabled}
              onChange={(e) =>
                updateSettings({ startSoundId: e.target.value as StartSoundId })
              }
            >
              {START_SOUNDS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => previewStartSound(startId)}
              title="Probar sonido de inicio"
              aria-label="Probar sonido de inicio"
              className="oc-btn oc-btn-outline !px-2.5 !py-1.5 shrink-0"
            >
              <Play size={11} fill="currentColor" />
            </button>
          </div>
        </div>

        {/* Completion alarm quick control */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
          <div className="flex items-center justify-between">
            <span className="oc-label text-[var(--text2)]">ALARMA DE FINALIZACIÓN</span>
            <Toggle
              checked={completionEnabled}
              onChange={(checked) => updateSettings({ completionSoundEnabled: checked })}
              ariaLabel="Activar alarma de finalización"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Seleccionar alarma de finalización"
              className="oc-select !py-1.5 !text-[11px]"
              value={completionId}
              disabled={!completionEnabled}
              onChange={(e) =>
                updateSettings({ completionSoundId: e.target.value as CompletionSoundId })
              }
            >
              {COMPLETION_SOUNDS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {alarmPlaying ? (
              <button
                type="button"
                onClick={stopAlarm}
                title="Detener alarma"
                aria-label="Detener alarma"
                className="oc-btn oc-btn-danger !px-2.5 !py-1.5 shrink-0"
              >
                <Square size={11} fill="currentColor" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => previewCompletionSound(completionId)}
                title="Probar alarma de finalización"
                aria-label="Probar alarma de finalización"
                className="oc-btn oc-btn-outline !px-2.5 !py-1.5 shrink-0"
              >
                <Play size={11} fill="currentColor" />
              </button>
            )}
          </div>
        </div>

        {/* Volume */}
        <div className="pt-2 border-t border-[var(--border)]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="oc-label text-[var(--text2)] flex items-center gap-1.5">
              <Volume2 size={11} />
              VOLUMEN
            </span>
            <span className="font-mono-oc text-[10px] text-[var(--text)]">{volPercent}%</span>
          </div>
          <input
            type="range"
            aria-label="Volumen rápido del temporizador"
            className="oc-range"
            min={0}
            max={100}
            value={volPercent}
            onChange={(e) => updateSettings({ volume: Number(e.target.value) / 100 })}
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
          <span className="oc-label">REPETIR ALARMA</span>
          <Toggle
            checked={Boolean(data.settings.alarmRepeat)}
            onChange={(checked) => updateSettings({ alarmRepeat: checked })}
            ariaLabel="Repetir alarma hasta detener"
          />
        </div>

        <div className="pt-1 text-right">
          <Link
            href="/settings#audio"
            onClick={onClose}
            className="font-mono-oc text-[10px] text-[var(--accent)] hover:underline"
          >
            Abrir ajustes completos de audio →
          </Link>
        </div>
      </div>
    </div>
  );
}
