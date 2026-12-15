'use client';

import React from 'react';
import { Bell, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { Panel, Toggle } from '@/components/ui/Primitives';
import {
  COMPLETION_SOUNDS,
  DEFAULT_AUDIO_SETTINGS,
  START_SOUNDS,
} from '@/domain/constants';
import { useAlarmPlaying, useOverclockData } from '@/state/OverclockContext';

/**
 * Dedicated Procedural Audio System configuration panel in Settings.
 */
export function AudioSettingsPanel() {
  const {
    data,
    stopAlarm,
    updateSettings,
    previewStartSound,
    previewCompletionSound,
    restoreDefaultAudio,
  } = useOverclockData();
  const alarmPlaying = useAlarmPlaying();

  const startEnabled = data.settings.startSoundEnabled ?? data.settings.soundEnabled;
  const completionEnabled = data.settings.completionSoundEnabled ?? data.settings.soundEnabled;
  const startSoundId = data.settings.startSoundId ?? DEFAULT_AUDIO_SETTINGS.startSoundId;
  const completionSoundId =
    data.settings.completionSoundId ?? DEFAULT_AUDIO_SETTINGS.completionSoundId;
  const volPercent = Math.round((data.settings.volume ?? DEFAULT_AUDIO_SETTINGS.volume) * 100);

  return (
    <div id="audio">
      <Panel
        title="SISTEMA DE AUDIO (WEB AUDIO API)"
        action={
          <button
            type="button"
            onClick={restoreDefaultAudio}
            className="oc-btn oc-btn-ghost !text-[10px] !py-1 !px-2"
            title="Restaurar configuración de audio predeterminada"
          >
            <RotateCcw size={11} />
            RESTAURAR
          </button>
        }
      >
        <div className="space-y-4">
          {/* Volume & Alarm Repeat */}
          <div className="divide-y divide-[var(--border)]">
            <div className="flex items-center justify-between gap-4 pb-3">
              <div>
                <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)] flex items-center gap-1.5">
                  <Volume2 size={14} className="text-[var(--accent)]" />
                  Volumen General
                </div>
                <div className="font-mono-oc text-[10px] text-[var(--text3)]">{volPercent}%</div>
              </div>
              <input
                type="range"
                aria-label="Volumen del sistema"
                className="oc-range !w-[150px]"
                min={0}
                max={100}
                value={volPercent}
                onChange={(e) => updateSettings({ volume: Number(e.target.value) / 100 })}
              />
            </div>

            <div className="flex items-center justify-between py-3">
              <div>
                <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                  Repetir Alarma al Finalizar
                </div>
                <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                  Repite la alarma hasta detenerla manualmente
                </div>
              </div>
              <Toggle
                checked={Boolean(data.settings.alarmRepeat)}
                onChange={(checked) => updateSettings({ alarmRepeat: checked })}
                ariaLabel="Repetir alarma al finalizar"
              />
            </div>
          </div>

          {/* Start Sounds Section */}
          <div className="pt-2 border-t border-[var(--border)]">
            <div className="flex items-center justify-between mb-2.5">
              <div>
                <div className="font-hud text-[13px] font-bold tracking-[1.5px] uppercase text-[var(--text)]">
                  Sonidos de Inicio
                </div>
                <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                  Breves, suaves y tecnológicos al iniciar Pomodoro
                </div>
              </div>
              <Toggle
                checked={startEnabled}
                onChange={(checked) => updateSettings({ startSoundEnabled: checked })}
                ariaLabel="Activar sonidos de inicio"
              />
            </div>

            <div className={`space-y-1.5 ${startEnabled ? '' : 'opacity-45'}`}>
              {START_SOUNDS.map((sound) => {
                const active = startSoundId === sound.id;
                return (
                  <div
                    key={sound.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[2px] border transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-glow)]'
                        : 'border-[var(--border)] bg-[var(--bg3)] hover:border-[var(--border2)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => updateSettings({ startSoundId: sound.id })}
                      className="flex-1 text-left cursor-pointer min-w-0"
                    >
                      <div className="font-hud text-[13px] font-bold tracking-wide text-[var(--text)] flex items-center gap-2">
                        <span
                          className="w-1.5 h-1.5 shrink-0"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'var(--border2)',
                          }}
                        />
                        {sound.name}
                      </div>
                      <div className="font-mono-oc text-[9px] text-[var(--text3)] truncate mt-0.5">
                        {sound.description}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => previewStartSound(sound.id)}
                      aria-label={`Probar sonido de inicio ${sound.name}`}
                      className="oc-btn oc-btn-ghost !px-2.5 !py-1.5 !text-[10px] shrink-0"
                    >
                      <Play size={11} fill="currentColor" />
                      PROBAR
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Completion Alarms Section */}
          <div className="pt-3 border-t border-[var(--border)]">
            <div className="flex items-center justify-between mb-2.5">
              <div>
                <div className="font-hud text-[13px] font-bold tracking-[1.5px] uppercase text-[var(--text)] flex items-center gap-1.5">
                  <Bell size={13} className="text-[var(--amber)]" />
                  Alarmas de Finalización
                </div>
                <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                  Potentes, multicapa y claramente distinguibles al terminar el bloque
                </div>
              </div>
              <div className="flex items-center gap-2">
                {alarmPlaying && (
                  <button
                    type="button"
                    onClick={stopAlarm}
                    className="oc-btn oc-btn-danger !text-[10px] !py-1 !px-2"
                  >
                    <Square size={10} fill="currentColor" />
                    DETENER
                  </button>
                )}
                <Toggle
                  checked={completionEnabled}
                  onChange={(checked) => updateSettings({ completionSoundEnabled: checked })}
                  ariaLabel="Activar alarmas de finalización"
                />
              </div>
            </div>

            <div className={`space-y-1.5 ${completionEnabled ? '' : 'opacity-45'}`}>
              {COMPLETION_SOUNDS.map((sound) => {
                const active = completionSoundId === sound.id;
                return (
                  <div
                    key={sound.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[2px] border transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-glow)]'
                        : 'border-[var(--border)] bg-[var(--bg3)] hover:border-[var(--border2)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => updateSettings({ completionSoundId: sound.id })}
                      className="flex-1 text-left cursor-pointer min-w-0"
                    >
                      <div className="font-hud text-[13px] font-bold tracking-wide text-[var(--text)] flex items-center gap-2">
                        <span
                          className="w-1.5 h-1.5 shrink-0"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'var(--border2)',
                          }}
                        />
                        {sound.name}
                      </div>
                      <div className="font-mono-oc text-[9px] text-[var(--text3)] truncate mt-0.5">
                        {sound.description}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => previewCompletionSound(sound.id)}
                      aria-label={`Probar alarma ${sound.name}`}
                      className="oc-btn oc-btn-ghost !px-2.5 !py-1.5 !text-[10px] shrink-0"
                    >
                      <Play size={11} fill="currentColor" />
                      PROBAR
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
