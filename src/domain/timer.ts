/**
 * Pure timestamp-based Pomodoro timer state machine.
 *
 * Fixes legacy BUG-05 (init preset order), BUG-06 (setInterval drift),
 * and BUG-07 (missing Pause/Resume distinct from Reset & Abort).
 */
import { DEFAULT_MAX_CYCLES, PRESETS } from './constants';
import type { PresetId, Settings, TimerPhase } from './types';

export type TimerStatus = 'idle' | 'running' | 'paused';

export interface TimerDurations {
  focus: number;
  brk: number;
  longBrk: number;
}

export interface TimerState {
  status: TimerStatus;
  phase: TimerPhase;
  preset: PresetId;
  cycle: number; // 0 .. maxCycles - 1
  maxCycles: number;
  totalSec: number;
  remainSec: number;
  /** Target completion epoch ms while `status === 'running'`. */
  endTimeMs: number | null;
  /** Exact remaining ms captured on pause so resume is lossless. */
  pausedRemainMs: number | null;
  /** Subject locked when focus block began. */
  sessionSubject: string;
}

export function getPresetDurations(preset: PresetId, settings: Pick<Settings, 'focusMin' | 'breakMin' | 'longBreakMin'>): TimerDurations {
  if (preset === 'custom') {
    return {
      focus: Math.max(1, settings.focusMin || 25),
      brk: Math.max(1, settings.breakMin || 5),
      longBrk: Math.max(1, settings.longBreakMin || 15),
    };
  }
  return PRESETS[preset] ?? PRESETS.popular;
}

export function getPhaseDurationSeconds(
  phase: TimerPhase,
  preset: PresetId,
  settings: Pick<Settings, 'focusMin' | 'breakMin' | 'longBreakMin'>,
): number {
  const d = getPresetDurations(preset, settings);
  const mins = phase === 'focus' ? d.focus : phase === 'break' ? d.brk : d.longBrk;
  return mins * 60;
}

export function createInitialTimerState(
  settings: Pick<Settings, 'preset' | 'focusMin' | 'breakMin' | 'longBreakMin' | 'maxCycles' | 'lastSubject'>,
): TimerState {
  const preset: PresetId = settings.preset || 'popular';
  const totalSec = getPhaseDurationSeconds('focus', preset, settings);
  return {
    status: 'idle',
    phase: 'focus',
    preset,
    cycle: 0,
    maxCycles: Math.max(1, Math.min(10, settings.maxCycles ?? DEFAULT_MAX_CYCLES)),
    totalSec,
    remainSec: totalSec,
    endTimeMs: null,
    pausedRemainMs: null,
    sessionSubject: settings.lastSubject || '',
  };
}

export function startOrResumeTimer(
  state: TimerState,
  nowMs: number,
  currentSubject: string,
): TimerState {
  if (state.status === 'running') return state;
  const remainMs =
    state.status === 'paused' && state.pausedRemainMs !== null
      ? Math.max(0, state.pausedRemainMs)
      : Math.max(1000, (state.remainSec > 0 ? state.remainSec : state.totalSec) * 1000);

  return {
    ...state,
    status: 'running',
    endTimeMs: nowMs + remainMs,
    pausedRemainMs: null,
    remainSec: Math.ceil(remainMs / 1000),
    sessionSubject: state.status === 'idle' ? currentSubject : state.sessionSubject,
  };
}

export function pauseTimer(state: TimerState, nowMs: number): TimerState {
  if (state.status !== 'running' || state.endTimeMs === null) return state;
  const remainMs = Math.max(0, state.endTimeMs - nowMs);
  return {
    ...state,
    status: 'paused',
    endTimeMs: null,
    pausedRemainMs: remainMs,
    remainSec: Math.ceil(remainMs / 1000),
  };
}

/** Resets only the current phase back to its full duration (preserves current cycle). */
export function resetTimerPhase(
  state: TimerState,
  settings: Pick<Settings, 'focusMin' | 'breakMin' | 'longBreakMin'>,
): TimerState {
  const totalSec = getPhaseDurationSeconds(state.phase, state.preset, settings);
  return {
    ...state,
    status: 'idle',
    totalSec,
    remainSec: totalSec,
    endTimeMs: null,
    pausedRemainMs: null,
  };
}

/** Aborts the entire active mission cycle and returns to Focus cycle 0. */
export function abortTimerCycle(
  state: TimerState,
  settings: Pick<Settings, 'focusMin' | 'breakMin' | 'longBreakMin'>,
): TimerState {
  const totalSec = getPhaseDurationSeconds('focus', state.preset, settings);
  return {
    ...state,
    status: 'idle',
    phase: 'focus',
    cycle: 0,
    totalSec,
    remainSec: totalSec,
    endTimeMs: null,
    pausedRemainMs: null,
  };
}

export interface TickResult {
  state: TimerState;
  completed: boolean;
}

/** Pure drift-free tick computed from `endTimeMs - nowMs`. */
export function tickTimer(state: TimerState, nowMs: number): TickResult {
  if (state.status !== 'running' || state.endTimeMs === null) {
    return { state, completed: false };
  }
  const remainMs = Math.max(0, state.endTimeMs - nowMs);
  const remainSec = Math.ceil(remainMs / 1000);
  if (remainMs <= 0) {
    return {
      state: { ...state, remainSec: 0 },
      completed: true,
    };
  }
  if (remainSec === state.remainSec) {
    return { state, completed: false };
  }
  return {
    state: { ...state, remainSec },
    completed: false,
  };
}

export interface PhaseCompletionResult {
  nextState: TimerState;
  recordedMinutes: number | null;
  soundEvent: 'break' | 'longbreak' | 'end';
  toastMessage: string;
}

/** Advances timer to the next phase upon completion. */
export function completeTimerPhase(
  state: TimerState,
  settings: Pick<Settings, 'focusMin' | 'breakMin' | 'longBreakMin'>,
): PhaseCompletionResult {
  if (state.phase === 'focus') {
    const durations = getPresetDurations(state.preset, settings);
    const nextCycle = state.cycle + 1;

    if (nextCycle >= state.maxCycles) {
      const totalSec = durations.longBrk * 60;
      return {
        nextState: {
          ...state,
          status: 'idle',
          phase: 'longbreak',
          cycle: 0,
          totalSec,
          remainSec: totalSec,
          endTimeMs: null,
          pausedRemainMs: null,
        },
        recordedMinutes: durations.focus,
        soundEvent: 'longbreak',
        toastMessage: '🎯 ¡Ciclo completo! Tómate un descanso largo. Lo mereces.',
      };
    }

    const totalSec = durations.brk * 60;
    return {
      nextState: {
        ...state,
        status: 'idle',
        phase: 'break',
        cycle: nextCycle,
        totalSec,
        remainSec: totalSec,
        endTimeMs: null,
        pausedRemainMs: null,
      },
      recordedMinutes: durations.focus,
      soundEvent: 'break',
      toastMessage: '✓ ¡Sesión completada! Hora de recargar energías.',
    };
  }

  const wasLongBreak = state.phase === 'longbreak';
  const totalSec = getPhaseDurationSeconds('focus', state.preset, settings);
  return {
    nextState: {
      ...state,
      status: 'idle',
      phase: 'focus',
      totalSec,
      remainSec: totalSec,
      endTimeMs: null,
      pausedRemainMs: null,
    },
    recordedMinutes: null,
    soundEvent: 'end',
    toastMessage: wasLongBreak
      ? '⚡ Descanso largo terminado. Nuevo ciclo de misión iniciado.'
      : '⚡ Descanso terminado. Es hora de concentrarse.',
  };
}

export function formatTimerDisplay(remainSec: number): string {
  const safe = Math.max(0, Math.floor(remainSec));
  const m = Math.floor(safe / 60).toString().padStart(2, '0');
  const s = (safe % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function getPhaseLabel(phase: TimerPhase): string {
  if (phase === 'focus') return 'ENFOQUE';
  if (phase === 'break') return 'DESCANSO CORTO';
  return 'DESCANSO LARGO';
}

/** Legacy SVG ring circumference (`2 * PI * 118 ≈ 741.4`). */
export const TIMER_RING_CIRCUMFERENCE = 741;

export function calculateRingDashOffset(remainSec: number, totalSec: number): number {
  const progress = totalSec > 0 ? Math.min(1, Math.max(0, remainSec / totalSec)) : 1;
  return TIMER_RING_CIRCUMFERENCE * (1 - progress);
}

/**
 * Computes the exact estimated local completion timestamp (epoch ms)
 * directly from the real TimerState:
 * - running -> uses locked target `endTimeMs`
 * - paused  -> `nowMs + pausedRemainMs` (shifts forward while paused)
 * - idle    -> `nowMs + remainSec * 1000` (updates immediately on duration/preset/reset changes)
 */
export function getEstimatedCompletionMs(state: TimerState, nowMs: number): number {
  if (state.status === 'running' && state.endTimeMs !== null) {
    return state.endTimeMs;
  }
  if (state.status === 'paused' && state.pausedRemainMs !== null) {
    return nowMs + Math.max(0, state.pausedRemainMs);
  }
  const secs = state.remainSec > 0 ? state.remainSec : state.totalSec;
  return nowMs + Math.max(0, secs) * 1000;
}

/** Formats an epoch timestamp in local 24-hour `HH:MM` format (e.g. `14:45`, `00:10`). */
export function formatTime24h(epochMs: number): string {
  const d = new Date(epochMs);
  if (Number.isNaN(d.getTime())) return '--:--';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Returns true when `targetMs` falls on a later local calendar day than `nowMs`. */
export function crossesMidnight(nowMs: number, targetMs: number): boolean {
  const start = new Date(nowMs);
  const end = new Date(targetMs);
  return (
    end.getFullYear() !== start.getFullYear() ||
    end.getMonth() !== start.getMonth() ||
    end.getDate() !== start.getDate()
  );
}
