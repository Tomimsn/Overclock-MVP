'use client';

import React from 'react';
import { Bell, BellOff, Pause, Play, RotateCcw, Square } from 'lucide-react';
import { formatDuration } from '@/domain/dates';
import {
  formatTimerDisplay,
  getPhaseLabel,
  type TimerDurations,
  type TimerState,
} from '@/domain/timer';
import type { TimerDesignId } from '@/domain/types';

export interface TimerViewProps {
  design: TimerDesignId;
  timer: TimerState;
  durations: TimerDurations;
  subjectName: string;
  subjectColor: string;
  estimatedTimeLabel: string;
  nextDay: boolean;
  anySoundEnabled: boolean;
  audioPopoverOpen: boolean;
  onToggleAudioPopover: () => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onAbort: () => void;
  // Daily stats for contextual modules (sourced from single-source-of-truth dailyOverview & telemetry)
  currentStreak: number;
  sessionsToday: number;
  minutesToday: number;
  dailyGoalMinutes: number;
  goalProgressPercent: number;
}

function getNextPhaseInfo(timer: TimerState, durations: TimerDurations): { label: string; time: string } {
  if (timer.phase === 'focus') {
    const isLastBeforeLong = timer.cycle + 1 >= timer.maxCycles;
    return isLastBeforeLong
      ? { label: 'Descanso largo', time: `${String(durations.longBrk).padStart(2, '0')}:00` }
      : { label: 'Descanso corto', time: `${String(durations.brk).padStart(2, '0')}:00` };
  }
  return { label: 'Enfoque', time: `${String(durations.focus).padStart(2, '0')}:00` };
}

function getPhaseAccentColor(phase: TimerState['phase']): string {
  if (phase === 'focus') return 'var(--accent)';
  if (phase === 'break') return 'var(--green)';
  return 'var(--purple)';
}

/** Shared clickable Samsung-Clock-style [BELL] [HH:MM] ETA control used inside every design. */
function EtaBellButton({
  estimatedTimeLabel,
  nextDay,
  anySoundEnabled,
  audioPopoverOpen,
  onClick,
  compact = false,
}: {
  estimatedTimeLabel: string;
  nextDay: boolean;
  anySoundEnabled: boolean;
  audioPopoverOpen: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={audioPopoverOpen}
      aria-label={`Hora estimada de finalización ${estimatedTimeLabel}${nextDay ? ' (mañana)' : ''}. Abrir ajustes de sonido`}
      title="Ajustes rápidos de sonido del temporizador"
      data-testid="timer-eta-control"
      className={`inline-flex items-center justify-center gap-1.5 rounded-full border transition-colors cursor-pointer ${
        compact ? 'px-2 py-0.5' : 'px-3 py-1'
      } ${
        audioPopoverOpen
          ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--text)]'
          : 'border-transparent hover:border-[var(--border2)] hover:bg-[var(--surface2)] text-[var(--text2)]'
      }`}
    >
      {anySoundEnabled ? (
        <Bell
          size={compact ? 12 : 13}
          strokeWidth={1.8}
          className="shrink-0 text-[var(--accent)] opacity-90"
          aria-hidden="true"
        />
      ) : (
        <BellOff
          size={compact ? 12 : 13}
          strokeWidth={1.8}
          className="shrink-0 text-[var(--text3)]"
          aria-hidden="true"
        />
      )}
      <span
        className={`font-mono-oc font-medium tracking-[2px] leading-none text-[var(--text2)] tabular-nums ${
          compact ? 'text-[12px]' : 'text-[13px] sm:text-[14px]'
        }`}
        data-testid="timer-eta-time"
      >
        {estimatedTimeLabel}
      </span>
    </button>
  );
}

/**
 * 1. RACING GAUGE — Tacómetro de Competición
 * Open-bottom 270° racing tachometer with numerical scale, telemetry color arc,
 * flanking stat modules (Streak/Sessions left, Goal/Progress right), and cockpit transport bar.
 */
function RacingGaugeTimer(props: TimerViewProps) {
  const {
    timer,
    durations,
    subjectName,
    estimatedTimeLabel,
    nextDay,
    anySoundEnabled,
    audioPopoverOpen,
    onToggleAudioPopover,
    onStart,
    onPause,
    onReset,
    onAbort,
    currentStreak,
    sessionsToday,
    dailyGoalMinutes,
    goalProgressPercent,
  } = props;

  const phaseColor = getPhaseAccentColor(timer.phase);
  const progress = timer.totalSec > 0 ? Math.min(1, Math.max(0, 1 - timer.remainSec / timer.totalSec)) : 0;
  const remainFraction = 1 - progress;
  // 270° arc on r=112 -> circumference = 2*PI*112 ≈ 703.72; 270° = 527.79
  const arcLen = 527.79;
  const activeArc = arcLen * remainFraction;
  const totalMins = Math.round(timer.totalSec / 60);
  const currentCycle = Math.min(timer.cycle + 1, timer.maxCycles);

  const scaleMarks = [
    { label: '0', angle: 135 },
    { label: '15', angle: 202.5 },
    { label: '30', angle: 270 },
    { label: '45', angle: 337.5 },
    { label: '60', angle: 405 },
  ];

  return (
    <div
      data-testid="timer-design-root"
      data-timer-design="racing-gauge"
      className="w-full max-w-[820px] flex flex-col items-center"
    >
      <div className="w-full grid grid-cols-1 md:grid-cols-[150px_1fr_150px] gap-4 items-center my-2">
        {/* Left Telemetry Rail */}
        <div className="grid grid-cols-2 md:grid-cols-1 gap-2.5 order-2 md:order-1">
          <div className="oc-panel !p-3 text-center md:text-left">
            <div className="oc-label">RACHA</div>
            <div className="font-hud text-[26px] font-black text-[var(--text)] leading-none mt-1 tabular-nums">
              {currentStreak}
              <span className="font-mono-oc text-[10px] text-[var(--text3)] ml-1">DÍAS</span>
            </div>
          </div>
          <div className="oc-panel !p-3 text-center md:text-left">
            <div className="oc-label">SESIONES HOY</div>
            <div className="flex items-end justify-center md:justify-between mt-1 gap-2">
              <span className="font-hud text-[26px] font-black text-[var(--accent)] leading-none tabular-nums">
                {sessionsToday}
              </span>
              <svg width="44" height="20" viewBox="0 0 44 20" fill="none" aria-hidden="true" className="opacity-80">
                <path
                  d="M2 17L12 11L20 14L31 6L42 3"
                  stroke="var(--accent)"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Center Racing Tachometer */}
        <div className="relative mx-auto w-[276px] h-[276px] sm:w-[332px] sm:h-[332px] order-1 md:order-2">
          <div className="oc-timer-halo" aria-hidden="true" />
          <svg viewBox="0 0 260 260" fill="none" className="relative w-full h-full oc-timer-svg">
            <defs>
              <linearGradient id="oc-racing-gauge-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--accent)" />
                <stop offset="60%" stopColor="var(--amber)" />
                <stop offset="100%" stopColor="var(--red)" />
              </linearGradient>
            </defs>

            {/* Outer bezel */}
            <circle cx="130" cy="130" r="124" stroke="var(--border)" strokeWidth="1" />
            {/* Segmented tick track */}
            <circle
              cx="130"
              cy="130"
              r="100"
              stroke="var(--border2)"
              strokeWidth="4"
              strokeDasharray="2 9.2"
              transform="rotate(135 130 130)"
              opacity="0.7"
            />
            {/* Background 270° arc */}
            <circle
              cx="130"
              cy="130"
              r="112"
              stroke="var(--surface2)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${arcLen} 710`}
              transform="rotate(135 130 130)"
            />
            {/* Active telemetry 270° arc */}
            <circle
              cx="130"
              cy="130"
              r="112"
              stroke={timer.phase === 'focus' ? 'url(#oc-racing-gauge-grad)' : phaseColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${Math.round(activeArc * 2) / 2} 710`}
              transform="rotate(135 130 130)"
              style={
                timer.status === 'running'
                  ? undefined
                  : { transition: 'stroke-dasharray 0.35s linear, stroke 0.4s ease' }
              }
            />

            {/* Scale labels */}
            {scaleMarks.map((m) => {
              const rad = (m.angle * Math.PI) / 180;
              const x = 130 + Math.cos(rad) * 86;
              const y = 130 + Math.sin(rad) * 86;
              return (
                <text
                  key={m.label}
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--text3)"
                  fontSize="9"
                  fontFamily="'IBM Plex Mono', monospace"
                >
                  {m.label}
                </text>
              );
            })}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none pt-3">
            <div
              className="font-mono-oc text-[10px] font-semibold tracking-[3.5px] uppercase"
              style={{ color: phaseColor }}
            >
              {getPhaseLabel(timer.phase)}
            </div>
            <div
              className="font-hud text-[56px] sm:text-[68px] font-extrabold text-[var(--text)] tracking-[2px] leading-none mt-1 tabular-nums"
              data-testid="timer-display"
            >
              {formatTimerDisplay(timer.remainSec)}
            </div>
            <div className="font-mono-oc text-[10px] text-[var(--text3)] mt-0.5 tabular-nums">
              / {String(totalMins).padStart(2, '0')}:00
            </div>
            <div className="mt-2 pointer-events-auto">
              <EtaBellButton
                estimatedTimeLabel={estimatedTimeLabel}
                nextDay={nextDay}
                anySoundEnabled={anySoundEnabled}
                audioPopoverOpen={audioPopoverOpen}
                onClick={onToggleAudioPopover}
                compact
              />
            </div>
            <div className="mt-2 font-mono-oc text-[9px] uppercase tracking-[1.5px] text-[var(--accent)] truncate max-w-[165px]">
              CICLO {currentCycle}/{timer.maxCycles} · {subjectName}
            </div>
          </div>
        </div>

        {/* Right Telemetry Rail */}
        <div className="grid grid-cols-2 md:grid-cols-1 gap-2.5 order-3">
          <div className="oc-panel !p-3 text-center md:text-right">
            <div className="oc-label">OBJETIVO HOY</div>
            <div className="font-hud text-[24px] font-black text-[var(--text)] leading-none mt-1 tabular-nums">
              {formatDuration(dailyGoalMinutes, true)}
            </div>
          </div>
          <div className="oc-panel !p-3 text-center md:text-right">
            <div className="oc-label">PROGRESO</div>
            <div className="font-hud text-[24px] font-black text-[var(--accent)] leading-none mt-1 tabular-nums">
              {goalProgressPercent}%
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--bg4)] mt-2 overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, goalProgressPercent)}%`,
                  background: 'var(--accent)',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Cockpit Transport Strip */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 mt-4 px-4 py-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg2)]">
        <button
          type="button"
          onClick={onAbort}
          aria-label="Abortar misión"
          title="Abortar misión y reiniciar ciclo"
          className="h-10 px-3.5 rounded-[8px] border border-[var(--border2)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--red)] hover:text-[var(--red)] inline-flex items-center gap-1.5 font-hud text-[11px] font-bold tracking-[1.5px] uppercase cursor-pointer transition-colors"
        >
          <Square size={13} />
          <span>Detener</span>
        </button>

        {timer.status === 'running' ? (
          <button
            type="button"
            onClick={onPause}
            aria-label="Pausar sesión"
            title="Pausar sesión"
            className="h-11 px-7 rounded-[10px] border border-[var(--amber)] bg-[var(--amber)] text-[#0d0a04] inline-flex items-center gap-2 font-hud text-[13px] font-extrabold tracking-[2px] uppercase cursor-pointer shadow-lg hover:brightness-110 transition-all"
          >
            <Pause size={17} fill="currentColor" />
            <span>Pausar</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStart}
            aria-label={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
            title={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
            className="h-11 px-7 rounded-[10px] border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] inline-flex items-center gap-2 font-hud text-[13px] font-extrabold tracking-[2px] uppercase cursor-pointer shadow-lg hover:brightness-110 transition-all"
          >
            <Play size={17} fill="currentColor" />
            <span>{timer.status === 'paused' ? 'Reanudar' : 'Iniciar'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          aria-label="Reiniciar fase actual"
          title="Reiniciar fase actual"
          className="h-10 px-3.5 rounded-[8px] border border-[var(--border2)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--accent)] hover:text-[var(--accent)] inline-flex items-center gap-1.5 font-hud text-[11px] font-bold tracking-[1.5px] uppercase cursor-pointer transition-colors"
        >
          <RotateCcw size={13} />
          <span>Reiniciar</span>
        </button>
      </div>

      {/* Phase Legend */}
      <div className="flex flex-wrap items-center justify-center gap-5 mt-3 font-mono-oc text-[10px] text-[var(--text3)] uppercase">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
          Enfoque ({durations.focus}m)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--green)]" />
          Descanso corto ({durations.brk}m)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--purple)]" />
          Descanso largo ({durations.longBrk}m)
        </span>
      </div>
    </div>
  );
}

/**
 * 2. TELEMETRY RING — Anillo Minimalista (DEFAULT DESIGN)
 * Minimalist circular ring with a deliberately thicker ring stroke (`strokeWidth="15"`)
 * for strong visual presence without clutter, centered timer + ETA, circular transport controls,
 * and a sleek two-column next-phase footer strip.
 */
function TelemetryRingTimer(props: TimerViewProps) {
  const {
    timer,
    durations,
    subjectName,
    estimatedTimeLabel,
    nextDay,
    anySoundEnabled,
    audioPopoverOpen,
    onToggleAudioPopover,
    onStart,
    onPause,
    onReset,
    onAbort,
  } = props;

  const phaseColor = getPhaseAccentColor(timer.phase);
  const radius = 114;
  const circumference = 2 * Math.PI * radius;
  const remainFraction =
    timer.totalSec > 0 ? Math.min(1, Math.max(0, timer.remainSec / timer.totalSec)) : 1;
  const dashOffset = circumference * (1 - remainFraction);
  const totalMins = Math.round(timer.totalSec / 60);
  const currentCycle = Math.min(timer.cycle + 1, timer.maxCycles);
  const nextInfo = getNextPhaseInfo(timer, durations);

  return (
    <div
      data-testid="timer-design-root"
      data-timer-design="telemetry-ring"
      className="w-full max-w-[680px] flex flex-col items-center"
    >
      {/* Minimalist Thicker Telemetry Ring */}
      <div className="relative w-[280px] h-[280px] sm:w-[356px] sm:h-[356px] my-2">
        <div className="oc-timer-halo" aria-hidden="true" />
        <svg viewBox="0 0 260 260" fill="none" className="relative w-full h-full oc-timer-svg">
          <defs>
            <linearGradient id="oc-telemetry-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="70%" stopColor="var(--accent)" />
              <stop offset="100%" stopColor="var(--accent2)" />
            </linearGradient>
          </defs>

          {/* Subtle outer halo */}
          <circle cx="130" cy="130" r="127" stroke="var(--border)" strokeWidth="1" opacity="0.7" />
          {/* Background track — thicker minimalist presence */}
          <circle cx="130" cy="130" r={radius} stroke="var(--surface2)" strokeWidth="15" />
          {/* Active bold progress ring */}
          <circle
            cx="130"
            cy="130"
            r={radius}
            stroke={timer.phase === 'focus' ? 'url(#oc-telemetry-ring-grad)' : phaseColor}
            strokeWidth="15"
            strokeLinecap="round"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={Math.round(dashOffset * 2) / 2}
            transform="rotate(-90 130 130)"
            style={
              timer.status === 'running'
                ? undefined
                : { transition: 'stroke-dashoffset 0.35s linear, stroke 0.4s ease' }
            }
          />
        </svg>

        {/* Centered Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-8">
          <div
            className="font-mono-oc text-[11px] sm:text-[12px] font-semibold tracking-[4px] uppercase"
            style={{ color: phaseColor }}
          >
            {getPhaseLabel(timer.phase)}
          </div>

          <div
            className="font-hud text-[64px] sm:text-[82px] font-extrabold text-[var(--text)] tracking-[2px] leading-none mt-1.5 tabular-nums"
            data-testid="timer-display"
          >
            {formatTimerDisplay(timer.remainSec)}
          </div>

          <div className="font-mono-oc text-[11px] text-[var(--text3)] mt-1 tabular-nums">
            / {String(totalMins).padStart(2, '0')}:00
          </div>

          <div className="mt-2.5 pointer-events-auto">
            <EtaBellButton
              estimatedTimeLabel={estimatedTimeLabel}
              nextDay={nextDay}
              anySoundEnabled={anySoundEnabled}
              audioPopoverOpen={audioPopoverOpen}
              onClick={onToggleAudioPopover}
            />
          </div>

          <div className="mt-2.5 font-mono-oc text-[10px] uppercase tracking-[1.5px] text-[var(--text3)] truncate max-w-[190px]">
            CICLO {currentCycle}/{timer.maxCycles} · <span className="text-[var(--accent)]">{subjectName}</span>
          </div>
        </div>
      </div>

      {/* Circular Minimalist Transport Controls */}
      <div className="flex items-center justify-center gap-4 sm:gap-5 mt-5">
        <button
          type="button"
          onClick={onAbort}
          aria-label="Abortar misión"
          title="Abortar misión y reiniciar ciclo"
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full border border-[var(--border2)] bg-[var(--bg2)] text-[var(--text2)] group-hover:border-[var(--red)] group-hover:text-[var(--red)] flex items-center justify-center transition-colors">
            <Square size={15} />
          </span>
          <span className="font-mono-oc text-[9px] tracking-[1.5px] uppercase text-[var(--text3)] group-hover:text-[var(--text2)]">
            Detener
          </span>
        </button>

        {timer.status === 'running' ? (
          <button
            type="button"
            onClick={onPause}
            aria-label="Pausar sesión"
            title="Pausar sesión"
            className="flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <span className="w-16 h-16 rounded-full border-2 border-[var(--amber)] bg-[var(--amber)] text-[#0d0a04] flex items-center justify-center shadow-lg group-hover:brightness-110 transition-all">
              <Pause size={24} fill="currentColor" />
            </span>
            <span className="font-mono-oc text-[9px] font-semibold tracking-[1.5px] uppercase text-[var(--amber)]">
              Pausar
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStart}
            aria-label={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
            title={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
            className="flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <span className="w-16 h-16 rounded-full border-2 border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center shadow-lg group-hover:brightness-110 transition-all">
              <Play size={24} fill="currentColor" className="ml-0.5" />
            </span>
            <span className="font-mono-oc text-[9px] font-semibold tracking-[1.5px] uppercase text-[var(--accent)]">
              {timer.status === 'paused' ? 'Reanudar' : 'Iniciar'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          aria-label="Reiniciar fase actual"
          title="Reiniciar fase actual"
          className="flex flex-col items-center gap-1.5 group cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full border border-[var(--border2)] bg-[var(--bg2)] text-[var(--text2)] group-hover:border-[var(--accent)] group-hover:text-[var(--accent)] flex items-center justify-center transition-colors">
            <RotateCcw size={16} />
          </span>
          <span className="font-mono-oc text-[9px] tracking-[1.5px] uppercase text-[var(--text3)] group-hover:text-[var(--text2)]">
            Reiniciar
          </span>
        </button>
      </div>

      {/* Minimalist Bottom Strip: Next Phase | Session Duration */}
      <div className="w-full max-w-[520px] grid grid-cols-2 gap-3 mt-5 px-5 py-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg2)]">
        <div>
          <div className="oc-label">SIGUIENTE</div>
          <div className="font-hud text-[15px] font-bold text-[var(--amber)] mt-0.5">
            {nextInfo.label}{' '}
            <span className="font-mono-oc text-[11px] text-[var(--text2)]">{nextInfo.time}</span>
          </div>
        </div>
        <div className="text-right">
          <div className="oc-label">TIEMPO DE SESIÓN</div>
          <div className="font-hud text-[15px] font-bold text-[var(--accent)] mt-0.5 tabular-nums">
            {String(durations.focus).padStart(2, '0')}:00 · {timer.maxCycles} ciclos
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 3. PIT WALL — Centro de Control
 * Modular engineering pit-wall dashboard: compact arc + inline controls on top-left,
 * contextual telemetry stack on top-right, segmented session progress bar in the middle,
 * and a 4-column daily metric strip across the bottom.
 */
function PitWallTimer(props: TimerViewProps) {
  const {
    timer,
    subjectName,
    subjectColor,
    estimatedTimeLabel,
    nextDay,
    anySoundEnabled,
    audioPopoverOpen,
    onToggleAudioPopover,
    onStart,
    onPause,
    onReset,
    onAbort,
    currentStreak,
    sessionsToday,
    minutesToday,
    dailyGoalMinutes,
  } = props;

  const phaseColor = getPhaseAccentColor(timer.phase);
  const elapsedSec = Math.max(0, timer.totalSec - timer.remainSec);
  const elapsedPct = timer.totalSec > 0 ? Math.round((elapsedSec / timer.totalSec) * 100) : 0;
  const elapsedMins = Math.floor(elapsedSec / 60);
  const remainMins = Math.ceil(timer.remainSec / 60);
  const currentCycle = Math.min(timer.cycle + 1, timer.maxCycles);
  const totalMins = Math.round(timer.totalSec / 60);

  // 240° compact arc (r=86 -> circ ≈ 540.35, 240° ≈ 360.2)
  const arcLen = 360.2;
  const activeArc = arcLen * (1 - elapsedPct / 100);
  const totalSegments = 30;
  const filledSegments = Math.round((elapsedPct / 100) * totalSegments);

  return (
    <div
      data-testid="timer-design-root"
      data-timer-design="pit-wall"
      className="w-full max-w-[820px] space-y-3 my-2"
    >
      {/* Top Grid: Compact Gauge Module + Right Info Stack */}
      <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-3">
        <div className="oc-panel !p-5 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between mb-1">
            <span className="oc-label">TEMPORIZADOR</span>
            <span className="font-mono-oc text-[10px] uppercase" style={{ color: phaseColor }}>
              CICLO {currentCycle}/{timer.maxCycles}
            </span>
          </div>

          <div className="relative w-[224px] h-[194px] my-1">
            <svg viewBox="0 0 220 190" fill="none" className="w-full h-full">
              <defs>
                <linearGradient id="oc-pitwall-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="var(--accent)" />
                  <stop offset="65%" stopColor="var(--amber)" />
                  <stop offset="100%" stopColor="var(--red)" />
                </linearGradient>
              </defs>
              <circle
                cx="110"
                cy="112"
                r="86"
                stroke="var(--surface2)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${arcLen} 600`}
                transform="rotate(150 110 112)"
              />
              <circle
                cx="110"
                cy="112"
                r="86"
                stroke={timer.phase === 'focus' ? 'url(#oc-pitwall-grad)' : phaseColor}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${Math.round(activeArc * 2) / 2} 600`}
                transform="rotate(150 110 112)"
                style={
                  timer.status === 'running'
                    ? undefined
                    : { transition: 'stroke-dasharray 0.35s linear' }
                }
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pt-5 text-center">
              <div
                className="font-hud text-[52px] font-extrabold text-[var(--text)] leading-none tabular-nums"
                data-testid="timer-display"
              >
                {formatTimerDisplay(timer.remainSec)}
              </div>
              <div className="font-mono-oc text-[10px] text-[var(--text3)] mt-1 tabular-nums">
                / {String(totalMins).padStart(2, '0')}:00
              </div>
            </div>
          </div>

          {/* Inline Pit-Wall Transport Buttons */}
          <div className="w-full flex flex-wrap items-center justify-center gap-2 mt-2">
            {timer.status === 'running' ? (
              <button
                type="button"
                onClick={onPause}
                aria-label="Pausar sesión"
                className="oc-btn !bg-[var(--amber)] !text-[#0d0a04] !border-[var(--amber)] flex-1 min-w-[110px]"
              >
                <Pause size={14} fill="currentColor" />
                PAUSAR
              </button>
            ) : (
              <button
                type="button"
                onClick={onStart}
                aria-label={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
                className="oc-btn oc-btn-primary flex-1 min-w-[110px]"
              >
                <Play size={14} fill="currentColor" />
                {timer.status === 'paused' ? 'REANUDAR' : 'INICIAR'}
              </button>
            )}
            <button
              type="button"
              onClick={onReset}
              aria-label="Reiniciar fase actual"
              title="Reiniciar fase actual"
              className="oc-btn oc-btn-ghost !px-3"
            >
              <RotateCcw size={14} />
            </button>
            <button
              type="button"
              onClick={onAbort}
              aria-label="Abortar misión"
              title="Abortar misión"
              className="oc-btn oc-btn-danger !px-3"
            >
              <Square size={13} />
            </button>
          </div>
        </div>

        {/* Right Telemetry Stack */}
        <div className="grid grid-cols-1 gap-2.5">
          <div className="oc-panel !p-3.5" style={{ borderLeft: `3px solid ${subjectColor}` }}>
            <div className="oc-label">MATERIA ACTUAL</div>
            <div className="font-hud text-[18px] font-bold text-[var(--text)] mt-1 truncate">
              {subjectName}
            </div>
          </div>
          <div className="oc-panel !p-3.5">
            <div className="oc-label">TIPO DE SESIÓN</div>
            <div
              className="font-hud text-[18px] font-bold mt-1 uppercase"
              style={{ color: phaseColor }}
            >
              {getPhaseLabel(timer.phase)}
            </div>
          </div>
          <div className="oc-panel !p-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="oc-label">FINALIZA A LAS</div>
              <div className="font-mono-oc text-[10px] text-[var(--text3)] mt-0.5">
                Hora estimada + audio
              </div>
            </div>
            <EtaBellButton
              estimatedTimeLabel={estimatedTimeLabel}
              nextDay={nextDay}
              anySoundEnabled={anySoundEnabled}
              audioPopoverOpen={audioPopoverOpen}
              onClick={onToggleAudioPopover}
            />
          </div>
        </div>
      </div>

      {/* Middle Module: Segmented Session Progress Bar */}
      <div className="oc-panel !p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="oc-label">PROGRESO DE SESIÓN</span>
          <span className="font-hud text-[18px] font-extrabold text-[var(--accent)] tabular-nums">
            {elapsedPct}%
          </span>
        </div>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${totalSegments}, minmax(0, 1fr))` }}>
          {Array.from({ length: totalSegments }).map((_, idx) => {
            const active = idx < filledSegments;
            return (
              <span
                key={idx}
                className="h-3 rounded-[2px] transition-colors"
                style={{
                  backgroundColor: active ? phaseColor : 'var(--bg4)',
                  opacity: active ? 0.95 : 0.55,
                }}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between font-mono-oc text-[10px] text-[var(--text3)] mt-2 tabular-nums">
          <span>{elapsedMins}m transcurridos</span>
          <span>{remainMins}m restantes</span>
        </div>
      </div>

      {/* Bottom 4-Column Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="oc-panel !p-3">
          <div className="oc-label">RACHA</div>
          <div className="font-hud text-[20px] font-extrabold text-[var(--text)] mt-0.5 tabular-nums">
            {currentStreak} <span className="font-mono-oc text-[10px] text-[var(--text3)]">DÍAS</span>
          </div>
        </div>
        <div className="oc-panel !p-3">
          <div className="oc-label">SESIONES HOY</div>
          <div className="font-hud text-[20px] font-extrabold text-[var(--accent)] mt-0.5 tabular-nums">
            {sessionsToday}
          </div>
        </div>
        <div className="oc-panel !p-3">
          <div className="oc-label">TIEMPO HOY</div>
          <div className="font-hud text-[20px] font-extrabold text-[var(--text)] mt-0.5 tabular-nums">
            {formatDuration(minutesToday, true)}
          </div>
        </div>
        <div className="oc-panel !p-3">
          <div className="oc-label">OBJETIVO HOY</div>
          <div className="font-hud text-[20px] font-extrabold text-[var(--text)] mt-0.5 tabular-nums">
            {formatDuration(dailyGoalMinutes, true)}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 4. DIGITAL RACING — Display de Competición
 * Bold motorsport LED timer flanked by dual vertical 12-segment telemetry LED columns
 * (left = elapsed progress, right = intensity/limit), 3 compact info blocks, and sharp controls.
 */
function DigitalRacingTimer(props: TimerViewProps) {
  const {
    timer,
    durations,
    subjectName,
    estimatedTimeLabel,
    nextDay,
    anySoundEnabled,
    audioPopoverOpen,
    onToggleAudioPopover,
    onStart,
    onPause,
    onReset,
    onAbort,
    currentStreak,
    sessionsToday,
  } = props;

  const phaseColor = getPhaseAccentColor(timer.phase);
  const progress = timer.totalSec > 0 ? Math.min(1, Math.max(0, 1 - timer.remainSec / timer.totalSec)) : 0;
  const remainFraction = 1 - progress;
  const totalLeds = 12;
  const leftLit = Math.max(1, Math.round(remainFraction * totalLeds));
  const rightLit = Math.max(1, Math.round(progress * totalLeds));
  const currentCycle = Math.min(timer.cycle + 1, timer.maxCycles);
  const nextInfo = getNextPhaseInfo(timer, durations);

  return (
    <div
      data-testid="timer-design-root"
      data-timer-design="digital-racing"
      className="w-full max-w-[740px] space-y-3.5 my-2"
    >
      {/* Main Digital Display Deck */}
      <div className="oc-panel !p-5 sm:!p-7">
        <div className="grid grid-cols-[44px_1fr_44px] sm:grid-cols-[58px_1fr_58px] items-center gap-3 sm:gap-5">
          {/* Left LED Column: Remaining / Start */}
          <div className="flex flex-col items-center gap-1" aria-hidden="true">
            <span className="font-mono-oc text-[8px] tracking-[1.5px] text-[var(--text3)] uppercase mb-1">
              INICIO
            </span>
            {Array.from({ length: totalLeds }).map((_, idx) => {
              const fromBottom = totalLeds - 1 - idx;
              const lit = fromBottom < leftLit;
              return (
                <span
                  key={idx}
                  className="w-6 sm:w-8 h-2 rounded-[2px] transition-opacity"
                  style={{
                    backgroundColor: lit ? phaseColor : 'var(--bg4)',
                    opacity: lit ? 0.95 : 0.35,
                  }}
                />
              );
            })}
            <span className="font-mono-oc text-[9px] text-[var(--text3)] mt-1">0%</span>
          </div>

          {/* Center Giant Motorsport Digital Readout */}
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-3 w-full justify-center mb-2">
              <span className="h-px flex-1 max-w-[48px] bg-[var(--border2)]" />
              <span
                className="font-mono-oc text-[11px] font-bold tracking-[4px] uppercase"
                style={{ color: phaseColor }}
              >
                {getPhaseLabel(timer.phase)}
              </span>
              <span className="h-px flex-1 max-w-[48px] bg-[var(--border2)]" />
            </div>

            <div
              className="font-hud text-[68px] sm:text-[98px] font-black leading-none tracking-[4px] tabular-nums"
              style={{ color: phaseColor }}
              data-testid="timer-display"
            >
              {formatTimerDisplay(timer.remainSec)}
            </div>

            <div className="mt-3">
              <EtaBellButton
                estimatedTimeLabel={estimatedTimeLabel}
                nextDay={nextDay}
                anySoundEnabled={anySoundEnabled}
                audioPopoverOpen={audioPopoverOpen}
                onClick={onToggleAudioPopover}
              />
            </div>

            <div className="mt-2.5 font-mono-oc text-[10px] tracking-[2px] uppercase text-[var(--text3)]">
              CICLO {currentCycle}/{timer.maxCycles} ·{' '}
              <span className="text-[var(--text)]">{subjectName}</span>
            </div>
          </div>

          {/* Right LED Column: Elapsed / Limit */}
          <div className="flex flex-col items-center gap-1" aria-hidden="true">
            <span className="font-mono-oc text-[8px] tracking-[1.5px] text-[var(--text3)] uppercase mb-1">
              LÍMITE
            </span>
            {Array.from({ length: totalLeds }).map((_, idx) => {
              const fromBottom = totalLeds - 1 - idx;
              const lit = fromBottom < rightLit;
              const color = fromBottom >= 8 ? 'var(--red)' : fromBottom >= 4 ? 'var(--amber)' : 'var(--accent)';
              return (
                <span
                  key={idx}
                  className="w-6 sm:w-8 h-2 rounded-[2px] transition-opacity"
                  style={{
                    backgroundColor: lit ? color : 'var(--bg4)',
                    opacity: lit ? 0.95 : 0.35,
                  }}
                />
              );
            })}
            <span className="font-mono-oc text-[9px] text-[var(--text3)] mt-1">100%</span>
          </div>
        </div>
      </div>

      {/* 3 Telemetry Readout Tiles */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="oc-panel !p-3">
          <div className="oc-label">SIGUIENTE</div>
          <div className="font-hud text-[14px] font-bold text-[var(--amber)] mt-1 truncate">
            {nextInfo.label}
          </div>
          <div className="font-mono-oc text-[11px] text-[var(--text2)]">{nextInfo.time}</div>
        </div>
        <div className="oc-panel !p-3 text-center">
          <div className="oc-label">SESIONES HOY</div>
          <div className="font-hud text-[24px] font-black text-[var(--text)] mt-0.5 tabular-nums">
            {sessionsToday}
          </div>
        </div>
        <div className="oc-panel !p-3 text-right">
          <div className="oc-label">RACHA</div>
          <div className="font-hud text-[24px] font-black text-[var(--accent)] mt-0.5 tabular-nums">
            {currentStreak}
            <span className="font-mono-oc text-[9px] text-[var(--text3)] ml-1">DÍAS</span>
          </div>
        </div>
      </div>

      {/* Motorsport Horizontal Control Bar */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onAbort}
          aria-label="Abortar misión"
          className="oc-btn oc-btn-danger !py-3"
        >
          <Square size={14} />
          DETENER
        </button>

        {timer.status === 'running' ? (
          <button
            type="button"
            onClick={onPause}
            aria-label="Pausar sesión"
            className="oc-btn !py-3 !bg-[var(--amber)] !text-[#0d0a04] !border-[var(--amber)]"
          >
            <Pause size={16} fill="currentColor" />
            PAUSAR
          </button>
        ) : (
          <button
            type="button"
            onClick={onStart}
            aria-label={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
            className="oc-btn oc-btn-primary !py-3"
          >
            <Play size={16} fill="currentColor" />
            {timer.status === 'paused' ? 'REANUDAR' : 'INICIAR'}
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          aria-label="Reiniciar fase actual"
          className="oc-btn oc-btn-ghost !py-3"
        >
          <RotateCcw size={14} />
          REINICIAR
        </button>
      </div>
    </div>
  );
}

/**
 * 5. PERFORMANCE ARC — Arco de Rendimiento
 * Wide 180° semicircular performance arc with 0%–100% scale markers, centered timer + ETA,
 * 3-card session metric row, and bold cockpit transport controls.
 */
function PerformanceArcTimer(props: TimerViewProps) {
  const {
    timer,
    durations,
    subjectName,
    estimatedTimeLabel,
    nextDay,
    anySoundEnabled,
    audioPopoverOpen,
    onToggleAudioPopover,
    onStart,
    onPause,
    onReset,
    onAbort,
  } = props;

  const phaseColor = getPhaseAccentColor(timer.phase);
  const progress = timer.totalSec > 0 ? Math.min(1, Math.max(0, 1 - timer.remainSec / timer.totalSec)) : 0;
  const pct = Math.round(progress * 100);
  // Semicircle path radius 136 -> length = PI * 136 ≈ 427.26
  const semiLen = Math.PI * 136;
  const activeSemi = semiLen * (1 - progress);
  const totalMins = Math.round(timer.totalSec / 60);
  const currentCycle = Math.min(timer.cycle + 1, timer.maxCycles);
  const nextInfo = getNextPhaseInfo(timer, durations);

  const pctMarks = [
    { label: '0%', angle: 180 },
    { label: '25%', angle: 225 },
    { label: '50%', angle: 270 },
    { label: '75%', angle: 315 },
    { label: '100%', angle: 360 },
  ];

  return (
    <div
      data-testid="timer-design-root"
      data-timer-design="performance-arc"
      className="w-full max-w-[760px] flex flex-col items-center space-y-4 my-2"
    >
      {/* Wide 180° Performance Arc */}
      <div className="relative w-full max-w-[440px] aspect-[440/250]">
        <svg viewBox="0 0 340 198" fill="none" className="w-full h-full oc-timer-svg">
          <defs>
            <linearGradient id="oc-perf-arc-grad" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="65%" stopColor="var(--amber)" />
              <stop offset="100%" stopColor="var(--red)" />
            </linearGradient>
          </defs>

          {/* Scale ticks */}
          <path
            d="M 46 176 A 124 124 0 0 1 294 176"
            stroke="var(--border2)"
            strokeWidth="4"
            strokeDasharray="2 9"
            opacity="0.7"
          />

          {/* Track semicircle */}
          <path
            d="M 34 176 A 136 136 0 0 1 306 176"
            stroke="var(--surface2)"
            strokeWidth="12"
            strokeLinecap="round"
          />

          {/* Active progress semicircle */}
          <path
            d="M 34 176 A 136 136 0 0 1 306 176"
            stroke={timer.phase === 'focus' ? 'url(#oc-perf-arc-grad)' : phaseColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={semiLen}
            strokeDashoffset={Math.round((semiLen - activeSemi) * 2) / 2}
            style={
              timer.status === 'running'
                ? undefined
                : { transition: 'stroke-dashoffset 0.35s linear' }
            }
          />

          {/* Percentage markers */}
          {pctMarks.map((m) => {
            const rad = (m.angle * Math.PI) / 180;
            const x = 170 + Math.cos(rad) * 154;
            const y = 176 + Math.sin(rad) * 154;
            return (
              <text
                key={m.label}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--text3)"
                fontSize="8.5"
                fontFamily="'IBM Plex Mono', monospace"
              >
                {m.label}
              </text>
            );
          })}
        </svg>

        {/* Centered Readout nested inside arc */}
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center text-center pointer-events-none">
          <div
            className="font-mono-oc text-[10px] font-semibold tracking-[4px] uppercase"
            style={{ color: phaseColor }}
          >
            {getPhaseLabel(timer.phase)}
          </div>
          <div
            className="font-hud text-[56px] sm:text-[68px] font-extrabold text-[var(--text)] leading-none mt-1 tabular-nums"
            data-testid="timer-display"
          >
            {formatTimerDisplay(timer.remainSec)}
          </div>
          <div className="font-mono-oc text-[10px] text-[var(--text3)] mt-0.5 tabular-nums">
            / {String(totalMins).padStart(2, '0')}:00
          </div>
          <div className="mt-1.5 pointer-events-auto">
            <EtaBellButton
              estimatedTimeLabel={estimatedTimeLabel}
              nextDay={nextDay}
              anySoundEnabled={anySoundEnabled}
              audioPopoverOpen={audioPopoverOpen}
              onClick={onToggleAudioPopover}
              compact
            />
          </div>
          <div className="mt-1.5 font-mono-oc text-[9px] uppercase tracking-[1.5px] text-[var(--accent)]">
            CICLO {currentCycle}/{timer.maxCycles} · {subjectName}
          </div>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="oc-panel !p-3.5">
          <div className="oc-label">TIEMPO DE SESIÓN</div>
          <div className="font-hud text-[22px] font-extrabold text-[var(--accent)] mt-1 tabular-nums">
            {String(durations.focus).padStart(2, '0')}:00
          </div>
        </div>
        <div className="oc-panel !p-3.5">
          <div className="oc-label">PROGRESO</div>
          <div className="font-hud text-[22px] font-extrabold text-[var(--text)] mt-1 tabular-nums">
            {pct}%
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--bg4)] mt-1.5 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${pct}%`, backgroundColor: phaseColor }}
            />
          </div>
        </div>
        <div className="oc-panel !p-3.5">
          <div className="oc-label">SIGUIENTE</div>
          <div className="font-hud text-[16px] font-bold text-[var(--amber)] mt-1">
            {nextInfo.label}
          </div>
          <div className="font-mono-oc text-[10px] text-[var(--text2)]">{nextInfo.time}</div>
        </div>
      </div>

      {/* Pill Controls */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={onAbort}
          aria-label="Abortar misión"
          className="h-11 px-4 rounded-full border border-[var(--border2)] bg-[var(--bg2)] text-[var(--text2)] hover:border-[var(--red)] hover:text-[var(--red)] inline-flex items-center gap-1.5 font-hud text-[12px] font-bold tracking-[1.5px] uppercase cursor-pointer transition-colors"
        >
          <Square size={13} />
          Detener
        </button>

        {timer.status === 'running' ? (
          <button
            type="button"
            onClick={onPause}
            aria-label="Pausar sesión"
            className="h-12 px-8 rounded-full border border-[var(--amber)] bg-[var(--amber)] text-[#0d0a04] inline-flex items-center gap-2 font-hud text-[14px] font-extrabold tracking-[2px] uppercase cursor-pointer shadow-lg hover:brightness-110 transition-all"
          >
            <Pause size={18} fill="currentColor" />
            Pausar
          </button>
        ) : (
          <button
            type="button"
            onClick={onStart}
            aria-label={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
            className="h-12 px-8 rounded-full border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] inline-flex items-center gap-2 font-hud text-[14px] font-extrabold tracking-[2px] uppercase cursor-pointer shadow-lg hover:brightness-110 transition-all"
          >
            <Play size={18} fill="currentColor" />
            {timer.status === 'paused' ? 'Reanudar' : 'Iniciar'}
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          aria-label="Reiniciar fase actual"
          className="h-11 px-4 rounded-full border border-[var(--border2)] bg-[var(--bg2)] text-[var(--text2)] hover:border-[var(--accent)] hover:text-[var(--accent)] inline-flex items-center gap-1.5 font-hud text-[12px] font-bold tracking-[1.5px] uppercase cursor-pointer transition-colors"
        >
          <RotateCcw size={14} />
          Reiniciar
        </button>
      </div>
    </div>
  );
}

/**
 * 6. HYBRID COCKPIT — Instrumento Híbrido
 * Combines a circular telemetry instrument in the center, 4 surrounding telemetry stat panels
 * with inline mini-visuals (sparkline, bars, goal, mini progress donut), and a 3-module bottom dock.
 */
function HybridCockpitTimer(props: TimerViewProps) {
  const {
    timer,
    durations,
    subjectName,
    estimatedTimeLabel,
    nextDay,
    anySoundEnabled,
    audioPopoverOpen,
    onToggleAudioPopover,
    onStart,
    onPause,
    onReset,
    onAbort,
    currentStreak,
    sessionsToday,
    dailyGoalMinutes,
    goalProgressPercent,
  } = props;

  const phaseColor = getPhaseAccentColor(timer.phase);
  const remainFraction =
    timer.totalSec > 0 ? Math.min(1, Math.max(0, timer.remainSec / timer.totalSec)) : 1;
  // 280° sweep on r=108 -> circ ≈ 678.58, 280° ≈ 527.78
  const arcLen = 527.78;
  const activeArc = arcLen * remainFraction;
  const totalMins = Math.round(timer.totalSec / 60);
  const currentCycle = Math.min(timer.cycle + 1, timer.maxCycles);
  const nextInfo = getNextPhaseInfo(timer, durations);

  return (
    <div
      data-testid="timer-design-root"
      data-timer-design="hybrid-cockpit"
      className="w-full max-w-[840px] space-y-3.5 my-2"
    >
      {/* Upper Hybrid Instrument Grid */}
      <div className="grid grid-cols-1 md:grid-cols-[160px_1fr_160px] gap-3 items-center">
        {/* Left Panels */}
        <div className="grid grid-cols-2 md:grid-cols-1 gap-2.5 order-2 md:order-1">
          <div className="oc-panel !p-3.5">
            <div className="oc-label">RACHA</div>
            <div className="font-hud text-[26px] font-black text-[var(--text)] leading-none mt-1 tabular-nums">
              {currentStreak}
              <span className="font-mono-oc text-[9px] text-[var(--text3)] ml-1">DÍAS</span>
            </div>
            <svg width="100%" height="22" viewBox="0 0 100 22" fill="none" aria-hidden="true" className="mt-2 opacity-80">
              <path
                d="M2 18L22 12L44 15L68 6L98 3"
                stroke="var(--accent)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="oc-panel !p-3.5">
            <div className="oc-label">SESIONES HOY</div>
            <div className="flex items-end justify-between mt-1">
              <span className="font-hud text-[26px] font-black text-[var(--accent)] leading-none tabular-nums">
                {sessionsToday}
              </span>
              <div className="flex items-end gap-1 h-6" aria-hidden="true">
                {[38, 66, 48, 92, 60].map((h, i) => (
                  <span
                    key={i}
                    className="w-1.5 rounded-t-[2px]"
                    style={{
                      height: `${h}%`,
                      backgroundColor: i === 3 ? 'var(--accent)' : 'var(--border2)',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Center Hybrid Instrument */}
        <div className="relative mx-auto w-[274px] h-[274px] sm:w-[318px] sm:h-[318px] order-1 md:order-2">
          <div className="oc-timer-halo" aria-hidden="true" />
          <svg viewBox="0 0 260 260" fill="none" className="relative w-full h-full oc-timer-svg">
            <defs>
              <linearGradient id="oc-hybrid-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--accent)" />
                <stop offset="55%" stopColor="var(--accent2)" />
                <stop offset="85%" stopColor="var(--amber)" />
                <stop offset="100%" stopColor="var(--red)" />
              </linearGradient>
            </defs>

            <circle cx="130" cy="130" r="125" stroke="var(--border)" strokeWidth="1" />
            <circle cx="130" cy="130" r="95" stroke="var(--border)" strokeWidth="0.75" opacity="0.6" />
            <circle
              cx="130"
              cy="130"
              r="100"
              stroke="var(--border2)"
              strokeWidth="3.5"
              strokeDasharray="1.5 10.5"
              transform="rotate(130 130 130)"
            />
            <circle
              cx="130"
              cy="130"
              r="108"
              stroke="var(--surface2)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${arcLen} 700`}
              transform="rotate(130 130 130)"
            />
            <circle
              cx="130"
              cy="130"
              r="108"
              stroke={timer.phase === 'focus' ? 'url(#oc-hybrid-grad)' : phaseColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${Math.round(activeArc * 2) / 2} 700`}
              transform="rotate(130 130 130)"
              style={
                timer.status === 'running'
                  ? undefined
                  : { transition: 'stroke-dasharray 0.35s linear' }
              }
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none pt-2">
            <div
              className="font-mono-oc text-[10px] font-semibold tracking-[3.5px] uppercase"
              style={{ color: phaseColor }}
            >
              {getPhaseLabel(timer.phase)}
            </div>
            <div
              className="font-hud text-[56px] sm:text-[66px] font-extrabold text-[var(--text)] leading-none mt-1 tabular-nums"
              data-testid="timer-display"
            >
              {formatTimerDisplay(timer.remainSec)}
            </div>
            <div className="font-mono-oc text-[10px] text-[var(--text3)] mt-0.5 tabular-nums">
              / {String(totalMins).padStart(2, '0')}:00
            </div>
            <div className="mt-2 pointer-events-auto">
              <EtaBellButton
                estimatedTimeLabel={estimatedTimeLabel}
                nextDay={nextDay}
                anySoundEnabled={anySoundEnabled}
                audioPopoverOpen={audioPopoverOpen}
                onClick={onToggleAudioPopover}
                compact
              />
            </div>
            <div className="mt-2 font-mono-oc text-[9px] uppercase tracking-[1.5px] text-[var(--accent)] truncate max-w-[165px]">
              CICLO {currentCycle}/{timer.maxCycles} · {subjectName}
            </div>
          </div>
        </div>

        {/* Right Panels */}
        <div className="grid grid-cols-2 md:grid-cols-1 gap-2.5 order-3">
          <div className="oc-panel !p-3.5 text-left md:text-right">
            <div className="oc-label">OBJETIVO HOY</div>
            <div className="font-hud text-[24px] font-black text-[var(--text)] leading-none mt-1 tabular-nums">
              {formatDuration(dailyGoalMinutes, true)}
            </div>
          </div>
          <div className="oc-panel !p-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="oc-label">PROGRESO</div>
              <div className="font-hud text-[24px] font-black text-[var(--accent)] leading-none mt-1 tabular-nums">
                {goalProgressPercent}%
              </div>
            </div>
            <svg width="38" height="38" viewBox="0 0 38 38" className="-rotate-90 shrink-0" aria-hidden="true">
              <circle cx="19" cy="19" r="14" stroke="var(--bg4)" strokeWidth="4" fill="none" />
              <circle
                cx="19"
                cy="19"
                r="14"
                stroke="var(--accent)"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={87.96}
                strokeDashoffset={87.96 * (1 - Math.min(100, goalProgressPercent) / 100)}
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom 3-Module Control Dock */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2.5 items-stretch">
        <div className="oc-panel !p-3 flex flex-col justify-center">
          <div className="oc-label">SIGUIENTE</div>
          <div className="font-hud text-[15px] font-bold text-[var(--amber)] mt-0.5">
            {nextInfo.label}{' '}
            <span className="font-mono-oc text-[11px] text-[var(--text2)]">{nextInfo.time}</span>
          </div>
        </div>

        <div className="oc-panel !p-3 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onAbort}
            aria-label="Abortar misión"
            title="Abortar misión"
            className="w-10 h-10 rounded-[8px] border border-[var(--border2)] bg-[var(--bg3)] text-[var(--red)] hover:border-[var(--red)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <Square size={14} />
          </button>

          {timer.status === 'running' ? (
            <button
              type="button"
              onClick={onPause}
              aria-label="Pausar sesión"
              title="Pausar sesión"
              className="h-11 px-6 rounded-full border border-[var(--amber)] bg-[var(--amber)] text-[#0d0a04] inline-flex items-center gap-2 font-hud text-[13px] font-extrabold tracking-[1.5px] uppercase cursor-pointer shadow-lg hover:brightness-110 transition-all"
            >
              <Pause size={16} fill="currentColor" />
              Pausar
            </button>
          ) : (
            <button
              type="button"
              onClick={onStart}
              aria-label={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
              title={timer.status === 'paused' ? 'Reanudar sesión' : 'Iniciar misión'}
              className="h-11 px-6 rounded-full border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] inline-flex items-center gap-2 font-hud text-[13px] font-extrabold tracking-[1.5px] uppercase cursor-pointer shadow-lg hover:brightness-110 transition-all"
            >
              <Play size={16} fill="currentColor" />
              {timer.status === 'paused' ? 'Reanudar' : 'Iniciar'}
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            aria-label="Reiniciar fase actual"
            title="Reiniciar fase actual"
            className="w-10 h-10 rounded-[8px] border border-[var(--border2)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--accent)] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <RotateCcw size={15} />
          </button>
        </div>

        <div className="oc-panel !p-3 flex flex-col justify-center sm:text-right">
          <div className="oc-label">TIEMPO DE SESIÓN</div>
          <div className="font-hud text-[16px] font-extrabold text-[var(--accent)] mt-0.5 tabular-nums">
            {String(durations.focus).padStart(2, '0')}:00
          </div>
        </div>
      </div>
    </div>
  );
}

/** Dispatches to the user's selected Timer layout while sharing 100% identical Pomodoro state & controls. */
export const TimerDisplayRenderer = React.memo(function TimerDisplayRenderer(props: TimerViewProps) {
  switch (props.design) {
    case 'racing-gauge':
      return <RacingGaugeTimer {...props} />;
    case 'pit-wall':
      return <PitWallTimer {...props} />;
    case 'digital-racing':
      return <DigitalRacingTimer {...props} />;
    case 'performance-arc':
      return <PerformanceArcTimer {...props} />;
    case 'hybrid-cockpit':
      return <HybridCockpitTimer {...props} />;
    case 'telemetry-ring':
    default:
      return <TelemetryRingTimer {...props} />;
  }
});
