'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, PenLine, VolumeX } from 'lucide-react';
import { TimerAudioPopover } from '@/components/timer/TimerAudioPopover';
import { TimerDisplayRenderer } from '@/components/timer/TimerDesigns';
import { Modal, Toggle } from '@/components/ui/Primitives';
import {
  CUSTOM_LIMITS,
  DEFAULT_TIMER_DESIGN,
  PRESET_LABELS,
  TIMER_DESIGNS,
} from '@/domain/constants';
import {
  crossesMidnight,
  formatTime24h,
  getEstimatedCompletionMs,
  getPresetDurations,
} from '@/domain/timer';
import type { PresetId, TimerDesignId } from '@/domain/types';
import {
  useAlarmPlaying,
  useOverclockData,
  useOverclockTimer,
} from '@/state/OverclockContext';

const PRESET_ORDER: PresetId[] = ['popular', 'medium', 'extended', 'custom'];

export default function SessionPage() {
  const {
    hydrated,
    data,
    telemetry,
    dailyOverview,
    stopAlarm,
    updateSettings,
    addDumpNote,
    showToast,
  } = useOverclockData();
  const {
    timer,
    sessionObjective,
    setSessionObjective,
    currentQuote,
    startTimer,
    pauseActiveTimer,
    resetCurrentPhase,
    abortMission,
    selectPreset,
    updateCustomDurations,
  } = useOverclockTimer();
  const alarmPlaying = useAlarmPlaying();

  const [menuOpen, setMenuOpen] = useState(false);
  const [audioPopoverOpen, setAudioPopoverOpen] = useState(false);
  const [quickDumpOpen, setQuickDumpOpen] = useState(false);
  const [quickDumpText, setQuickDumpText] = useState('');
  const [clockNowMs, setClockNowMs] = useState<number>(() => Date.now());
  const menuRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef(timer);

  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  // Sync wall-clock strictly on minute boundaries of the displayed ETA (at most 1 wakeup/min
  // instead of a 1-second interval) and immediately on status transitions / tab focus.
  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const syncIfEtaChanged = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const now = Date.now();
      setClockNowMs((prev) => {
        const t = timerRef.current;
        const prevEnd = getEstimatedCompletionMs(t, prev);
        const nextEnd = getEstimatedCompletionMs(t, now);
        if (
          formatTime24h(prevEnd) === formatTime24h(nextEnd) &&
          crossesMidnight(prev, prevEnd) === crossesMidnight(now, nextEnd)
        ) {
          return prev;
        }
        return now;
      });
    };

    const scheduleNextMinute = () => {
      if (cancelled) return;
      if (timeoutId !== null) clearTimeout(timeoutId);
      const now = Date.now();
      const t = timerRef.current;
      // While running, ETA (`endTimeMs`) is constant so only midnight crossover can change it.
      const referenceMs = t.status === 'running' ? now : getEstimatedCompletionMs(t, now);
      const msToNextMinute = 60_000 - (referenceMs % 60_000);
      const delay = Math.max(1000, Math.min(60_000, msToNextMinute + 25));
      timeoutId = setTimeout(() => {
        if (cancelled) return;
        syncIfEtaChanged();
        scheduleNextMinute();
      }, delay);
    };

    // Sync asynchronously via microtask on status/duration transitions (avoids cascading setState in effect)
    queueMicrotask(() => {
      if (!cancelled) syncIfEtaChanged();
    });
    scheduleNextMinute();

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        syncIfEtaChanged();
        scheduleNextMinute();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      if (timeoutId !== null) clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [timer.status, timer.pausedRemainMs, timer.totalSec]);

  const handleToggleAudioPopover = useCallback(() => {
    setAudioPopoverOpen((o) => !o);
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

  const selectedSubject = useMemo(
    () => data.subjects.find((s) => s.id === data.settings.lastSubject),
    [data.subjects, data.settings.lastSubject],
  );
  const durations = useMemo(
    () => getPresetDurations(timer.preset, data.settings),
    [timer.preset, data.settings],
  );
  const selectedDesign: TimerDesignId = data.settings.timerDesign ?? DEFAULT_TIMER_DESIGN;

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
            <div className="flex items-center gap-2 bg-[var(--bg2)] border border-[var(--border)] rounded-full px-3.5 py-1.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: selectedSubject?.color || 'var(--accent)' }}
              />
              <span className="font-mono-oc text-[12px] font-semibold text-[var(--text)]">
                {selectedSubject?.name || 'Sin Materia'}
              </span>
            </div>

            <select
              aria-label="Seleccionar materia de la sesión"
              className="oc-select !w-[175px] !py-1.5 !rounded-full !px-3.5"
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

          <div className="flex items-center gap-3.5">
            <div className="px-3 py-1.5 rounded-full bg-[var(--bg2)] border border-[var(--border)] flex items-center gap-2">
              <span className="oc-label">CICLO</span>
              <div className="flex items-center gap-1" aria-label={`Ciclo ${timer.cycle} de ${timer.maxCycles}`}>
                {Array.from({ length: timer.maxCycles }).map((_, idx) => {
                  const done = idx < timer.cycle;
                  const active = idx === timer.cycle && timer.phase === 'focus';
                  const shouldPulse = active && timer.status === 'running';
                  return (
                    <span
                      key={idx}
                      className="w-4 h-1.5 rounded-full border transition-colors"
                      style={{
                        backgroundColor: done
                          ? 'var(--accent)'
                          : active
                            ? 'var(--accent-glow)'
                            : 'var(--bg4)',
                        borderColor: done || active ? 'var(--accent)' : 'var(--border2)',
                        boxShadow: shouldPulse ? '0 0 8px var(--accent-glow)' : undefined,
                        animation: shouldPulse ? 'pulseCycle 2s ease-in-out 3' : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg2)] border border-[var(--border)]">
              <span
                className={timer.status === 'running' ? 'oc-dot-live' : 'oc-dot-static'}
                style={{
                  backgroundColor:
                    timer.status === 'paused' ? 'var(--amber)' : 'var(--green)',
                }}
              />
              <span
                className="font-mono-oc text-[10px] font-semibold"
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
                className="w-10 h-10 bg-[var(--bg2)] border border-[var(--border2)] rounded-[10px] text-[var(--text2)] hover:border-[var(--accent)] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Menu size={18} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-12 w-[284px] bg-[var(--bg2)] border border-[var(--border2)] rounded-[12px] p-4 shadow-2xl z-50 backdrop-blur-md">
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
                          className={`w-full text-left px-3 py-2 rounded-[8px] border font-hud text-[12px] font-bold tracking-[1.5px] uppercase flex items-center justify-between cursor-pointer transition-all ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--text)]'
                              : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
                          }`}
                        >
                          <span>{PRESET_LABELS[id]}</span>
                          {active && (
                            <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {timer.preset === 'custom' && (
                    <div className="mt-3 p-3 bg-[var(--bg3)] border border-[var(--border)] rounded-[8px] space-y-3">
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

                  {/* Quick Timer Design Switcher (shares same underlying timer state) */}
                  <div className="mt-3 pt-3 border-t border-[var(--border)]">
                    <div className="oc-label mb-2">DISEÑO DEL TIMER</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {TIMER_DESIGNS.map((d) => {
                        const active = selectedDesign === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => updateSettings({ timerDesign: d.id })}
                            className={`px-2 py-1.5 rounded-[6px] border text-left font-hud text-[10px] font-bold tracking-[1px] uppercase cursor-pointer transition-colors truncate ${
                              active
                                ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)]'
                                : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
                            }`}
                          >
                            {d.number}. {d.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Selected Timer Design Renderer (1 of 6 distinct interfaces sharing 1 timer engine) */}
        <div className="w-full flex flex-col items-center relative my-2">
          <TimerDisplayRenderer
            design={selectedDesign}
            timer={timer}
            durations={durations}
            subjectName={selectedSubject?.name || 'Sin Materia'}
            subjectColor={selectedSubject?.color || 'var(--accent)'}
            estimatedTimeLabel={estimatedTimeLabel}
            nextDay={nextDay}
            anySoundEnabled={anySoundEnabled}
            audioPopoverOpen={audioPopoverOpen}
            onToggleAudioPopover={handleToggleAudioPopover}
            onStart={startTimer}
            onPause={pauseActiveTimer}
            onReset={resetCurrentPhase}
            onAbort={abortMission}
            currentStreak={telemetry.streaks.currentStreak}
            sessionsToday={dailyOverview.completedSessions}
            minutesToday={dailyOverview.totalMinutes}
            dailyGoalMinutes={dailyOverview.dailyGoalMinutes}
            goalProgressPercent={dailyOverview.goalProgressPercent}
          />

          {/* Quick Audio Popover anchored cleanly below center */}
          {audioPopoverOpen && (
            <div className="fixed sm:absolute top-1/2 sm:top-[240px] left-1/2 -translate-x-1/2 -translate-y-1/2 sm:translate-y-0 z-50">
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
              className="mt-4 oc-btn oc-btn-danger animate-pulse !rounded-full !px-5 !py-2"
            >
              <VolumeX size={15} />
              DETENER ALARMA
            </button>
          )}
        </div>

        {/* Motivational Quote */}
        {data.settings.showQuotes && (
          <p className="w-full max-w-[740px] text-center font-mono-oc text-[11px] italic text-[var(--text3)] hover:text-[var(--text2)] transition-colors px-4 py-2 mt-2">
            — {currentQuote} —
          </p>
        )}

        {/* Session Objective */}
        <div className="w-full max-w-[600px] mt-2">
          <input
            type="text"
            className="oc-input text-center !text-[13px] !py-3 !rounded-[10px] tracking-wider"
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
        className="fixed bottom-[132px] md:bottom-[104px] right-4 md:right-5 z-[180] w-11 h-11 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center cursor-pointer shadow-xl hover:brightness-110 transition-transform hover:-translate-y-1"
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
