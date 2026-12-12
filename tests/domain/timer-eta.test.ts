import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@/domain/constants';
import {
  completeTimerPhase,
  createInitialTimerState,
  crossesMidnight,
  formatTime24h,
  getEstimatedCompletionMs,
  pauseTimer,
  resetTimerPhase,
  startOrResumeTimer,
} from '@/domain/timer';

function localMs(year: number, month1: number, day: number, hour: number, min: number, sec = 0): number {
  return new Date(year, month1 - 1, day, hour, min, sec, 0).getTime();
}

describe('Timer Estimated Completion Time (24-hour local format)', () => {
  const custom25 = {
    ...DEFAULT_SETTINGS,
    preset: 'custom' as const,
    focusMin: 25,
    breakMin: 5,
    longBreakMin: 15,
  };

  it('calculates 14:20 + 25m = 14:45 when idle and when started', () => {
    const state = createInitialTimerState(custom25);
    const now = localMs(2026, 12, 11, 14, 20);

    // Idle preview estimate
    expect(formatTime24h(getEstimatedCompletionMs(state, now))).toBe('14:45');

    // Running locks target endTimeMs
    const running = startOrResumeTimer(state, now, '');
    expect(formatTime24h(getEstimatedCompletionMs(running, now))).toBe('14:45');
    // 5 minutes into running -> estimated completion is STILL 14:45
    const fiveMinLater = localMs(2026, 12, 11, 14, 25);
    expect(formatTime24h(getEstimatedCompletionMs(running, fiveMinLater))).toBe('14:45');
  });

  it('recalculates estimated time when paused and locks new target when resumed', () => {
    const startAt = localMs(2026, 12, 11, 14, 20);
    const running = startOrResumeTimer(createInitialTimerState(custom25), startAt, '');

    // Pause after 5 minutes (at 14:25, 20 minutes remain)
    const pauseAt = localMs(2026, 12, 11, 14, 25);
    const paused = pauseTimer(running, pauseAt);
    expect(formatTime24h(getEstimatedCompletionMs(paused, pauseAt))).toBe('14:45');

    // While paused for 10 minutes (now 14:35), remaining is still 20m -> ETA shifts to 14:55!
    const whilePaused = localMs(2026, 12, 11, 14, 35);
    expect(formatTime24h(getEstimatedCompletionMs(paused, whilePaused))).toBe('14:55');

    // Resume at 14:35 -> locks target at 14:55
    const resumed = startOrResumeTimer(paused, whilePaused, '');
    expect(formatTime24h(getEstimatedCompletionMs(resumed, whilePaused))).toBe('14:55');
  });

  it('updates estimated time on reset, duration change, and cycle completion', () => {
    const now = localMs(2026, 12, 11, 9, 50);
    // 20m popular preset -> 10:10 (hour transition)
    const pop = createInitialTimerState({ ...DEFAULT_SETTINGS, preset: 'popular' });
    expect(formatTime24h(getEstimatedCompletionMs(pop, now))).toBe('10:10');

    // Duration changed to 40m (medium) -> 10:30
    const med = createInitialTimerState({ ...DEFAULT_SETTINGS, preset: 'medium' });
    expect(formatTime24h(getEstimatedCompletionMs(med, now))).toBe('10:30');

    // Reset after pausing returns full 40m -> 10:30
    const paused = pauseTimer(startOrResumeTimer(med, now, ''), now + 600_000);
    const reset = resetTimerPhase(paused, DEFAULT_SETTINGS);
    expect(formatTime24h(getEstimatedCompletionMs(reset, now))).toBe('10:30');

    // Cycle completion moves to short break (5m for custom25) -> 09:55
    const completed = completeTimerPhase(createInitialTimerState(custom25), custom25);
    expect(completed.nextState.phase).toBe('break');
    expect(formatTime24h(getEstimatedCompletionMs(completed.nextState, now))).toBe('09:55');
  });

  it('handles sessions crossing midnight cleanly (23:45 + 25m = 00:10)', () => {
    const state = createInitialTimerState(custom25);
    const lateNight = localMs(2026, 12, 11, 23, 45);
    const running = startOrResumeTimer(state, lateNight, '');
    const endMs = getEstimatedCompletionMs(running, lateNight);

    expect(formatTime24h(endMs)).toBe('00:10');
    expect(crossesMidnight(lateNight, endMs)).toBe(true);
  });
});
