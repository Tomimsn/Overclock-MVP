'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Menu, Pause, PenLine, Play, RotateCcw, Square, VolumeX } from 'lucide-react';
import { TimerAudioPopover } from '@/components/timer/TimerAudioPopover';
import { Modal, Toggle } from '@/components/ui/Primitives';
import { CUSTOM_LIMITS, PRESET_LABELS } from '@/domain/constants';
import {
  calculateRingDashOffset,
  crossesMidnight,
  formatTime24h,
  formatTimerDisplay,
  getEstimatedCompletionMs,
  getPhaseLabel,
  getPresetDurations,
  TIMER_RING_CIRCUMFERENCE,
} from '@/domain/timer';
import type { PresetId } from '@/domain/types';
import { useOverclock } from '@/state/OverclockContext';

const PRESET_ORDER: PresetId[] = ['popular', 'medium', 'extended', 'custom'];

export default function SessionPage() {
  const {
    hydrated,
    nowMs,
    data,
    timer,
    alarmPlaying,
    stopAlarm,
    sessionObjective,
    setSessionObjective,
    currentQuote,
    startTimer,
    pauseActiveTimer,
    resetCurrentPhase,
    abortMission,
    selectPreset,
    updateCustomDurations,
    updateSettings,
    addDumpNote,
    showToast,
  } = useOverclock();

  const [menuOpen, setMenuOpen] = useState(false);
  const [audioPopoverOpen, setAudioPopoverOpen] = useState(false);
  const [quickDumpOpen, setQuickDumpOpen] = useState(false);
  const [quickDumpText, setQuickDumpText] = useState('');
  const [clockNowMs, setClockNowMs] = useState<number>(nowMs);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Keep local wall-clock synced every second so paused/idle estimated completion time stays accurate
  useEffect(() => {
    const id = setInterval(() => setClockNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  const selectedSubject = data.subjects.find((s) => s.id === data.settings.lastSubject);
  const durations = getPresetDurations(timer.preset, data.settings);
  const dashOffset = calculateRingDashOffset(timer.remainSec, timer.totalSec);

  const ringColor =
    timer.phase === 'focus'
      ? 'var(--accent)'
      : timer.phase === 'break'
        ? 'var(--green)'
        : 'var(--purple)';

  const statusText =
    timer.status === 'running'
      ? 'ACTIVO'
      : timer.status === 'paused'
        ? 'EN PAUSA'
        : 'LISTO';

  // Estimated completion time derived strictly from TimerState + live wall clock
  const estimatedEndMs = getEstimatedCompletionMs(timer, clockNowMs);
  const estimatedTimeLabel = hydrated ? formatTime24h(estimatedEndMs) : '--:--';
  const nextDay = hydrated && crossesMidnight(clockNowMs, estimatedEndMs);

  const anySoundEnabled =
    (data.settings.startSoundEnabled ?? data.settings.soundEnabled) ||
    (data.settings.completionSoundEnabled ?? data.settings.soundEnabled);

  const handleSaveQuickDump = () => {
    if (quickDumpText.trim()) {
      addDumpNote(quickDumpText);
      showToast('Pensamiento capturado. ¡Vuelve al enfoque!');
    }
    setQuickDumpText('');
    setQuickDumpOpen(false);
  };

  return (
    <div className="relative min-h-[calc(100vh-80px)] flex flex-col items-center">
      <div className="relative z-10 w-full max-w-[820px] mx-auto flex flex-col items-center">
        {/* Top Row: Subject, Cycles, Live Status, Config Menu */}
        <div className="w-full flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 bg-[var(--bg3)] border border-[var(--border)] rounded-[2px] px-3 py-1.5">
              <span
                className="w-2 h-2 shrink-0"
                style={{ backgroundColor: selectedSubject?.color || 'var(--accent)' }}
              />
              <span className="font-mono-oc text-[12px] font-semibold text-[var(--text)]">
                {selectedSubject?.name || 'Sin Materia'}
              </span>
            </div>

            <select
              aria-label="Seleccionar materia de la sesión"
              className="oc-select !w-[170px] !py-1.5"
              value={data.settings.lastSubject || ''}
              onChange={(e) => updateSettings({ lastSubject: e.target.value })}
            >
              <option value="">Sin Materia</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-4">
            <div>
              <div className="oc-label mb-1">CICLO</div>
              <div className="flex items-center gap-1" aria-label={`Ciclo ${timer.cycle} de ${timer.maxCycles}`}>
                {Array.from({ length: timer.maxCycles }).map((_, idx) => {
                  const done = idx < timer.cycle;
                  const active = idx === timer.cycle && timer.phase === 'focus';
                  return (
                    <span
                      key={idx}
                      className="w-4 h-1 border transition-all"
                      style={{
                        backgroundColor: done ? 'var(--accent)' : 'var(--bg4)',
                        borderColor: done || active ? 'var(--accent)' : 'var(--border2)',
                        animation: active ? 'pulseCycle 2s ease-in-out infinite' : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className="oc-dot-live"
                style={{
                  backgroundColor:
                    timer.status === 'paused' ? 'var(--amber)' : 'var(--green)',
                }}
              />
              <span
                className="font-mono-oc text-[10px]"
                style={{
                  color: timer.status === 'paused' ? 'var(--amber)' : 'var(--green)',
                }}
              >
                {statusText}
              </span>
            </div>

            {/* Pomodoro Config Dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-label="Configurar presets del temporizador"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
                className="w-10 h-10 bg-[var(--bg3)] border border-[var(--border2)] rounded-[2px] text-[var(--text2)] hover:border-[var(--accent)] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Menu size={18} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-12 w-[280px] bg-[var(--bg2)] border border-[var(--border2)] rounded-[2px] p-4 shadow-2xl z-50">
                  <div className="oc-label text-[var(--text2)] border-b border-[var(--border)] pb-2 mb-3">
                    MODO DE SESIÓN
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {PRESET_ORDER.map((id) => {
                      const active = timer.preset === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            selectPreset(id);
                            if (id !== 'custom') setMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-[2px] border font-hud text-[12px] font-bold tracking-[1.5px] uppercase flex items-center justify-between cursor-pointer transition-all ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--text)]'
                              : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
                          }`}
                        >
                          <span>{PRESET_LABELS[id]}</span>
                          {active && (
                            <span className="w-1.5 h-1.5 bg-[var(--accent)]" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {timer.preset === 'custom' && (
                    <div className="mt-3 p-3 bg-[var(--bg3)] border border-[var(--border)] rounded-[2px] space-y-3">
                      <div>
                        <div className="oc-label mb-1">
                          ENFOQUE: <span className="text-[var(--text)]">{data.settings.focusMin}m</span>
                        </div>
                        <input
                          type="range"
                          className="oc-range"
                          min={CUSTOM_LIMITS.focus.min}
                          max={CUSTOM_LIMITS.focus.max}
                          step={CUSTOM_LIMITS.focus.step}
                          value={data.settings.focusMin}
                          onChange={(e) =>
                            updateCustomDurations({ focusMin: Number(e.target.value) })
                          }
                        />
                      </div>
                      <div>
                        <div className="oc-label mb-1">
                          DESCANSO: <span className="text-[var(--text)]">{data.settings.breakMin}m</span>
                        </div>
                        <input
                          type="range"
                          className="oc-range"
                          min={CUSTOM_LIMITS.brk.min}
                          max={CUSTOM_LIMITS.brk.max}
                          step={CUSTOM_LIMITS.brk.step}
                          value={data.settings.breakMin}
                          onChange={(e) =>
                            updateCustomDurations({ breakMin: Number(e.target.value) })
                          }
                        />
                      </div>
                      <div>
                        <div className="oc-label mb-1">
                          D. LARGO: <span className="text-[var(--text)]">{data.settings.longBreakMin}m</span>
                        </div>
                        <input
                          type="range"
                          className="oc-range"
                          min={CUSTOM_LIMITS.longBrk.min}
                          max={CUSTOM_LIMITS.longBrk.max}
                          step={CUSTOM_LIMITS.longBrk.step}
                          value={data.settings.longBreakMin}
                          onChange={(e) =>
                            updateCustomDurations({ longBreakMin: Number(e.target.value) })
                          }
                        />
                      </div>
                      <div>
                        <div className="oc-label mb-1">
                          CICLOS: <span className="text-[var(--text)]">{timer.maxCycles}</span>
                        </div>
                        <input
                          type="range"
                          className="oc-range"
                          min={CUSTOM_LIMITS.cycles.min}
                          max={CUSTOM_LIMITS.cycles.max}
                          step={CUSTOM_LIMITS.cycles.step}
                          value={timer.maxCycles}
                          onChange={(e) =>
                            updateCustomDurations({ maxCycles: Number(e.target.value) })
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-[var(--border)]">
                    <span className="oc-label">INICIO AUTOMÁTICO</span>
                    <Toggle
                      checked={data.settings.autostart}
                      onChange={(checked) => updateSettings({ autostart: checked })}
                      ariaLabel="Inicio automático del siguiente pomodoro"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Hero Progress Ring */}
        <div className="flex flex-col items-center my-5 sm:my-6 relative">
          <div className="relative w-[264px] h-[264px] sm:w-[356px] sm:h-[356px]">
            <svg viewBox="0 0 260 260" fill="none" className="w-full h-full oc-timer-svg">
              <circle cx="130" cy="130" r="126" stroke="var(--border)" strokeWidth="1" />
              <circle
                cx="130"
                cy="130"
                r="118"
                stroke="var(--border2)"
                strokeWidth="2"
                strokeDasharray="2 10.36"
                transform="rotate(-90 130 130)"
              />
              <circle cx="130" cy="130" r="118" stroke="var(--surface2)" strokeWidth="12" />
              <circle
                cx="130"
                cy="130"
                r="118"
                stroke={ringColor}
                strokeWidth="12"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={TIMER_RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 130 130)"
                style={{ transition: 'stroke-dashoffset 0.35s linear, stroke 0.5s ease' }}
              />
            </svg>

            {/* Centered Timer Readout + Samsung-Clock-style [BELL] [ESTIMATED COMPLETION TIME] */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <div
                className="font-hud text-[62px] sm:text-[82px] font-extrabold text-[var(--text)] tracking-[2px] leading-none tabular-nums"
                data-testid="timer-display"
              >
                {formatTimerDisplay(timer.remainSec)}
              </div>

              <div
                className="font-mono-oc text-[12px] sm:text-[13px] tracking-[5px] uppercase mt-2"
                style={{ color: ringColor }}
              >
                {getPhaseLabel(timer.phase)}
              </div>

              {/* Centered [ BELL ICON ] [ ESTIMATED COMPLETION TIME ] */}
              <div className="mt-3 pointer-events-auto flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setAudioPopoverOpen((o) => !o)}
                  aria-expanded={audioPopoverOpen}
                  aria-label={`Hora estimada de finalización ${estimatedTimeLabel}${nextDay ? ' (mañana)' : ''}. Abrir ajustes de sonido`}
                  title="Ajustes rápidos de sonido del temporizador"
                  data-testid="timer-eta-control"
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-[2px] border transition-colors cursor-pointer ${
                    audioPopoverOpen
                      ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--text)]'
                      : 'border-transparent hover:border-[var(--border2)] hover:bg-[var(--surface2)] text-[var(--text2)]'
                  }`}
                >
                  {anySoundEnabled ? (
                    <Bell
                      size={13}
                      strokeWidth={1.8}
                      className="shrink-0 text-[var(--accent)] opacity-85"
                      aria-hidden="true"
                    />
                  ) : (
                    <BellOff
                      size={13}
                      strokeWidth={1.8}
                      className="shrink-0 text-[var(--text3)]"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className="font-mono-oc text-[13px] sm:text-[14px] font-medium tracking-[2px] leading-none text-[var(--text2)]"
                    data-testid="timer-eta-time"
                  >
                    {estimatedTimeLabel}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Quick Audio Popover anchored cleanly below the timer center */}
          {audioPopoverOpen && (
            <div className="absolute top-[210px] sm:top-[245px] left-1/2 -translate-x-1/2 z-40">
              <TimerAudioPopover
                open={audioPopoverOpen}
                onClose={() => setAudioPopoverOpen(false)}
              />
            </div>
          )}

          {/* Direct Stop Alarm button when completion alarm is actively sounding */}
          {alarmPlaying && (
            <button
              type="button"
              onClick={stopAlarm}
              data-testid="stop-alarm-btn"
              className="mt-4 oc-btn oc-btn-danger animate-pulse !px-5 !py-2"
            >
              <VolumeX size={15} />
              DETENER ALARMA
            </button>
          )}

          {/* Controls: Reset Phase | Play / Pause | Abort Mission */}
          <div className="flex items-center gap-5 mt-8">
            <button
              type="button"
              onClick={resetCurrentPhase}
              title="Reiniciar fase actual"
              aria-label="Reiniciar fase actual"
              className="w-[52px] h-[52px] rounded-full border border-[var(--border2)] bg-[var(--surface2)] text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer transition-all"
            >
              <RotateCcw size={20} />
            </button>

            {timer.status === 'running' ? (
              <button
                type="button"
                onClick={pauseActiveTimer}
                title="Pausar sesión"
                aria-label="Pausar sesión"
                className="w-[72px] h-[72px] sm:w-[74px] sm:h-[74px] rounded-full border border-[var(--amber)] bg-[var(--amber)] text-[#0d0a04] flex items-center justify-center cursor-pointer shadow-lg hover:brightness-110 transition-all"
              >
                <Pause size={28} fill="currentColor" />
              </button>
            ) : (
              <button
                type="button"
                onClick={startTimer}
                title={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
                aria-label={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
                className="w-[72px] h-[72px] sm:w-[74px] sm:h-[74px] rounded-full border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center cursor-pointer shadow-lg hover:brightness-110 transition-all"
              >
                <Play size={28} fill="currentColor" className="ml-0.5" />
              </button>
            )}

            <button
              type="button"
              onClick={abortMission}
              title="Abortar misión y reiniciar ciclo"
              aria-label="Abortar misión"
              className="w-[52px] h-[52px] rounded-full border border-[var(--border2)] bg-[var(--surface2)] text-[var(--text)] hover:border-[var(--red)] hover:text-[var(--red)] flex items-center justify-center cursor-pointer transition-all"
            >
              <Square size={18} />
            </button>
          </div>
        </div>

        {/* Preset summary strip */}
        <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-6 mt-2 mb-4 opacity-80">
          <div className="text-center">
            <div className="oc-label mb-1">ENFOQUE</div>
            <div className="font-hud text-[17px] font-extrabold text-[var(--accent)]">
              {durations.focus} <span className="text-[10px] text-[var(--text3)]">MIN</span>
            </div>
          </div>
          <div className="w-px h-7 bg-[var(--border)]" />
          <div className="text-center">
            <div className="oc-label mb-1">DESCANSO CORTO</div>
            <div className="font-hud text-[17px] font-extrabold text-[var(--green)]">
              {durations.brk} <span className="text-[10px] text-[var(--text3)]">MIN</span>
            </div>
          </div>
          <div className="w-px h-7 bg-[var(--border)]" />
          <div className="text-center">
            <div className="oc-label mb-1">DESCANSO LARGO</div>
            <div className="font-hud text-[17px] font-extrabold text-[var(--purple)]">
              {durations.longBrk} <span className="text-[10px] text-[var(--text3)]">MIN</span>
            </div>
          </div>
          <div className="w-px h-7 bg-[var(--border)]" />
          <div className="text-center">
            <div className="oc-label mb-1">CICLOS</div>
            <div className="font-hud text-[17px] font-extrabold text-[var(--amber)]">
              {timer.maxCycles}
            </div>
          </div>
        </div>

        {/* Motivational Quote */}
        {data.settings.showQuotes && (
          <p className="w-full max-w-[740px] text-center font-mono-oc text-[11px] italic text-[var(--text3)] hover:text-[var(--text2)] transition-colors px-4 py-2">
            — {currentQuote} —
          </p>
        )}

        {/* Session Objective */}
        <div className="w-full max-w-[600px] mt-4">
          <input
            type="text"
            className="oc-input text-center !text-[13px] !py-3 !bg-black/30 tracking-wider"
            placeholder="OBJETIVO DE SESIÓN (¿en qué estás trabajando?)"
            value={sessionObjective}
            onChange={(e) => setSessionObjective(e.target.value)}
          />
        </div>
      </div>

      {/* Floating Quick Brain Dump FAB */}
      <button
        type="button"
        onClick={() => setQuickDumpOpen(true)}
        title="Descarga Mental Rápida"
        aria-label="Descarga Mental Rápida"
        className="fixed bottom-20 md:bottom-6 right-5 z-[200] w-11 h-11 bg-[var(--accent)] text-[var(--bg)] flex items-center justify-center cursor-pointer shadow-xl hover:brightness-110 transition-transform hover:-translate-y-1"
      >
        <PenLine size={18} strokeWidth={2.2} />
      </button>

      {/* Quick Dump Modal */}
      <Modal
        open={quickDumpOpen}
        title="CAPTURA RÁPIDA"
        onClose={() => setQuickDumpOpen(false)}
        maxWidth={400}
      >
        <p className="font-mono-oc text-[11px] text-[var(--text3)] mb-4">
          Libera el pensamiento — vuelve al enfoque de inmediato.
        </p>
        <textarea
          className="oc-textarea min-h-[100px] text-[13px]"
          placeholder="¿QUÉ TIENES EN MENTE?"
          value={quickDumpText}
          onChange={(e) => setQuickDumpText(e.target.value)}
          autoFocus
        />
        <div className="flex gap-2.5 mt-5">
          <button
            type="button"
            onClick={handleSaveQuickDump}
            className="oc-btn oc-btn-primary flex-1"
          >
            CAPTURAR Y CONTINUAR
          </button>
          <button
            type="button"
            onClick={() => setQuickDumpOpen(false)}
            className="oc-btn oc-btn-ghost"
          >
            DESCARTAR
          </button>
        </div>
      </Modal>
    </div>
  );
}
