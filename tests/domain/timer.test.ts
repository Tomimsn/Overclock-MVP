import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@/domain/constants';
import {
  abortTimerCycle,
  calculateRingDashOffset,
  completeTimerPhase,
  createInitialTimerState,
  formatTimerDisplay,
  pauseTimer,
  resetTimerPhase,
  startOrResumeTimer,
  tickTimer,
  TIMER_RING_CIRCUMFERENCE,
} from '@/domain/timer';

describe('Timer state machine', () => {
  it('fixes BUG-05: initializes with saved custom preset duration (e.g. 45m from real backup)', () => {
    const customSettings = { ...DEFAULT_SETTINGS, preset: 'custom' as const, focusMin: 45, breakMin: 5, longBreakMin: 15 };
    const state = createInitialTimerState(customSettings);
    expect(state.preset).toBe('custom');
    expect(state.totalSec).toBe(45 * 60);
    expect(state.remainSec).toBe(45 * 60);
    expect(formatTimerDisplay(state.remainSec)).toBe('45:00');
  });

  it('fixes BUG-06: timestamp-based ticking stays accurate even after long background throttling', () => {
    const s0 = createInitialTimerState({ ...DEFAULT_SETTINGS, preset: 'popular' }); // 20m = 1200s
    const t0 = 1_700_000_000_000;
    const running = startOrResumeTimer(s0, t0, 'subj1');
    expect(running.status).toBe('running');
    expect(running.endTimeMs).toBe(t0 + 1200_000);

    // Jump 15 minutes ahead in one tick (simulating backgrounded tab)
    const tick1 = tickTimer(running, t0 + 900_000);
    expect(tick1.completed).toBe(false);
    expect(tick1.state.remainSec).toBe(300);
    expect(formatTimerDisplay(tick1.state.remainSec)).toBe('05:00');

    // Jump past end
    const tick2 = tickTimer(tick1.state, t0 + 1205_000);
    expect(tick2.completed).toBe(true);
    expect(tick2.state.remainSec).toBe(0);
  });

  it('fixes BUG-07: supports Pause & Resume without resetting phase or cycle', () => {
    const settings = { ...DEFAULT_SETTINGS, preset: 'popular' as const };
    const s0 = createInitialTimerState(settings);
    const t0 = 1_000_000;

    const running = startOrResumeTimer(s0, t0, 's1');
    const paused = pauseTimer(running, t0 + 60_500); // 1139.5s remaining
    expect(paused.status).toBe('paused');
    expect(paused.pausedRemainMs).toBe(1_139_500);
    expect(paused.remainSec).toBe(1140);

    // Wait 5 minutes while paused -> resume should keep remaining time
    const resumed = startOrResumeTimer(paused, t0 + 360_500, 's2');
    expect(resumed.status).toBe('running');
    expect(resumed.endTimeMs).toBe(t0 + 360_500 + 1_139_500);
    expect(resumed.sessionSubject).toBe('s1'); // retains locked subject
  });

  it('distinguishes Reset Phase (preserves cycle) from Abort Cycle (resets to focus cycle 0)', () => {
    const settings = { ...DEFAULT_SETTINGS, preset: 'popular' as const };
    let state = createInitialTimerState(settings);
    // Complete 1 focus -> now on break, cycle=1
    state = completeTimerPhase(state, settings).nextState;
    expect(state.phase).toBe('break');
    expect(state.cycle).toBe(1);

    const startedBreak = startOrResumeTimer(state, 10_000, '');
    const ticked = tickTimer(startedBreak, 40_000).state;
    expect(ticked.remainSec).toBe(270);

    const reset = resetTimerPhase(ticked, settings);
    expect(reset.phase).toBe('break');
    expect(reset.cycle).toBe(1);
    expect(reset.remainSec).toBe(300);

    const aborted = abortTimerCycle(ticked, settings);
    expect(aborted.phase).toBe('focus');
    expect(aborted.cycle).toBe(0);
    expect(aborted.remainSec).toBe(1200);
  });

  it('cycles focus -> break -> ... -> longbreak after maxCycles and records focus minutes only', () => {
    const settings = { ...DEFAULT_SETTINGS, preset: 'popular' as const, maxCycles: 2 };
    const state = createInitialTimerState(settings);

    const c1 = completeTimerPhase(state, settings);
    expect(c1.recordedMinutes).toBe(20);
    expect(c1.nextState.phase).toBe('break');
    expect(c1.nextState.cycle).toBe(1);
    expect(c1.soundEvent).toBe('break');

    const c2 = completeTimerPhase(c1.nextState, settings);
    expect(c2.recordedMinutes).toBeNull();
    expect(c2.nextState.phase).toBe('focus');
    expect(c2.nextState.cycle).toBe(1);

    const c3 = completeTimerPhase(c2.nextState, settings);
    expect(c3.recordedMinutes).toBe(20);
    expect(c3.nextState.phase).toBe('longbreak');
    expect(c3.nextState.cycle).toBe(0);
    expect(c3.soundEvent).toBe('longbreak');

    const c4 = completeTimerPhase(c3.nextState, settings);
    expect(c4.recordedMinutes).toBeNull();
    expect(c4.nextState.phase).toBe('focus');
  });

  it('calculates SVG ring dashoffset accurately', () => {
    expect(calculateRingDashOffset(1200, 1200)).toBe(0);
    expect(calculateRingDashOffset(600, 1200)).toBeCloseTo(TIMER_RING_CIRCUMFERENCE / 2);
    expect(calculateRingDashOffset(0, 1200)).toBe(TIMER_RING_CIRCUMFERENCE);
  });
});
