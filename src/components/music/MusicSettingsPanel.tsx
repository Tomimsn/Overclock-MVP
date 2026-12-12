'use client';

import React from 'react';
import Link from 'next/link';
import { Sliders, Volume2 } from 'lucide-react';
import { Panel, Toggle } from '@/components/ui/Primitives';
import { useMusic } from '@/state/MusicContext';

const DUCK_LEVELS = [
  { ratio: 0.15, label: '15% (Fuerte)' },
  { ratio: 0.2, label: '20% (Estándar)' },
  { ratio: 0.35, label: '35% (Suave)' },
] as const;

export function MusicSettingsPanel() {
  const {
    prefs,
    setMusicVolume,
    toggleShuffle,
    updateMusicPrefs,
    previewDucking,
  } = useMusic();

  return (
    <Panel
      title="AJUSTES DE OVERCLOCK MUSIC"
      action={
        <Link
          href="/settings#audio"
          className="font-mono-oc text-[10px] text-[var(--accent)] hover:underline"
        >
          VOLUMEN DE ALARMAS →
        </Link>
      }
    >
      <div className="divide-y divide-[var(--border)]">
        {/* Independent Music Volume */}
        <div className="py-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)] flex items-center gap-1.5">
                <Volume2 size={14} className="text-[var(--accent)]" />
                Volumen de Música Ambiental
              </div>
              <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                Completamente independiente de los sonidos de inicio y alarmas Pomodoro.
              </div>
            </div>
            <span className="font-mono-oc text-[12px] font-bold text-[var(--accent)] tabular-nums">
              {Math.round(prefs.volume * 100)}%
            </span>
          </div>
          <input
            type="range"
            aria-label="Volumen maestro de música ambiental"
            min={0}
            max={100}
            step={1}
            value={Math.round(prefs.volume * 100)}
            onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
            className="oc-range"
          />
        </div>

        {/* Pomodoro Alarm Ducking */}
        <div className="py-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                Atenuación Automática en Alarmas Pomodoro (Ducking)
              </div>
              <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                Reduce suavemente la música cuando suena la alarma de fin de sesión y restaura el
                volumen al terminar.
              </div>
            </div>
            <Toggle
              checked={prefs.duckOnAlarm}
              onChange={(checked) => updateMusicPrefs({ duckOnAlarm: checked })}
              ariaLabel="Activar atenuación automática en alarmas Pomodoro"
            />
          </div>

          {prefs.duckOnAlarm && (
            <div className="flex flex-wrap items-center justify-between gap-2 pl-2 border-l-2 border-[var(--border2)]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="oc-label mr-1">NIVEL DURANTE ALARMA:</span>
                {DUCK_LEVELS.map((opt) => {
                  const active = Math.abs(prefs.duckRatio - opt.ratio) < 0.02;
                  return (
                    <button
                      key={opt.ratio}
                      type="button"
                      onClick={() => updateMusicPrefs({ duckRatio: opt.ratio })}
                      className={`px-2 py-1 rounded-[3px] border font-mono-oc text-[10px] cursor-pointer transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)] font-semibold'
                          : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={previewDucking}
                className="oc-btn oc-btn-outline !py-1 !px-2.5 !min-h-[28px] !text-[10px]"
              >
                <Sliders size={11} />
                PROBAR ATENUACIÓN
              </button>
            </div>
          )}
        </div>

        {/* Shuffle */}
        <div className="flex items-center justify-between gap-3 py-3.5">
          <div>
            <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
              Orden Aleatorio (Shuffle)
            </div>
            <div className="font-mono-oc text-[10px] text-[var(--text3)]">
              Mezclar el orden al pasar de pista en OVERCLOCK Ambient
            </div>
          </div>
          <Toggle
            checked={prefs.shuffle}
            onChange={() => toggleShuffle()}
            ariaLabel="Reproducción aleatoria"
          />
        </div>

        {/* Persistent Mini-Player */}
        <div className="flex items-center justify-between gap-3 py-3.5">
          <div>
            <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
              Mostrar Reproductor Compacto Persistente
            </div>
            <div className="font-mono-oc text-[10px] text-[var(--text3)]">
              Mantener controles de música accesibles al navegar por toda la aplicación
            </div>
          </div>
          <Toggle
            checked={prefs.showMiniPlayer}
            onChange={(checked) => updateMusicPrefs({ showMiniPlayer: checked })}
            ariaLabel="Mostrar reproductor compacto persistente"
          />
        </div>
      </div>
    </Panel>
  );
}
