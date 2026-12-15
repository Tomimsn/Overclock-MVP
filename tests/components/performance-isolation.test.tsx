import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import {
  deriveAllStats,
  deriveHeatmap,
  deriveStreaks,
  deriveSubjectDistribution,
  deriveSubjectStatsMap,
  deriveWeeklyBreakdown,
} from '@/domain/stats';
import type { Session, Subject } from '@/domain/types';
import {
  OverclockProvider,
  useOverclockData,
  useToastAction,
  useToastMessage,
} from '@/state/OverclockContext';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Performance & Render Isolation Guarantees', () => {
  it('isolates useOverclockData consumers from toast updates and 60-second clock ticks', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    let dataConsumerRenders = 0;
    let triggerToast: ((msg: string) => void) | null = null;

    function DataConsumer() {
      useOverclockData();
      dataConsumerRenders += 1;
      return <div data-testid="data-renders">{dataConsumerRenders}</div>;
    }

    function ToastSpy() {
      const msg = useToastMessage();
      triggerToast = useToastAction();
      return <div data-testid="toast-spy">{msg ?? ''}</div>;
    }

    render(
      <OverclockProvider>
        <DataConsumer />
        <ToastSpy />
      </OverclockProvider>,
    );

    // Flush hydration microtask
    await act(async () => {
      vi.advanceTimersByTime(10);
    });

    const baselineRenders = dataConsumerRenders;

    // Triggering a toast + waiting 3s auto-hide must NOT re-render useOverclockData consumers
    await act(async () => {
      triggerToast?.('Prueba de aislamiento');
    });
    expect(screen.getByTestId('toast-spy')).toHaveTextContent('Prueba de aislamiento');
    expect(dataConsumerRenders).toBe(baselineRenders);

    await act(async () => {
      vi.advanceTimersByTime(3500);
    });
    expect(screen.getByTestId('toast-spy')).toHaveTextContent('');
    expect(dataConsumerRenders).toBe(baselineRenders);

    // Advancing 5 minutes of clock ticks (same calendar day) must NOT re-render useOverclockData consumers
    await act(async () => {
      vi.advanceTimersByTime(5 * 60_000);
    });
    expect(dataConsumerRenders).toBe(baselineRenders);
  });

  it('produces identical results from single-pass deriveAllStats vs standalone derivations', () => {
    const subjects: Subject[] = [
      { id: 's1', name: 'Física', color: '#ef4444', icon: '🔬', totalMinutes: 0, sessions: 0, createdAt: '2026-01-01T00:00:00Z' },
      { id: 's2', name: 'Álgebra', color: '#00d2be', icon: '📐', totalMinutes: 0, sessions: 0, createdAt: '2026-01-01T00:00:00Z' },
    ];
    const refDate = new Date('2026-12-15T15:00:00-03:00');
    const sessions: Session[] = [];
    for (let i = 0; i < 300; i++) {
      const d = new Date(refDate.getTime() - (i % 90) * 86_400_000);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      sessions.push({
        id: i + 1,
        date: `${yyyy}-${mm}-${dd}`,
        minutes: 25 + (i % 4) * 5,
        subject: i % 5 === 0 ? '' : i % 5 === 1 ? 'deleted_id' : subjects[i % 2].id,
        timestamp: d.toISOString(),
      });
    }

    const all = deriveAllStats(sessions, subjects, refDate, 'America/Argentina/Buenos_Aires');
    expect(all.heatmap).toEqual(deriveHeatmap(sessions, 'America/Argentina/Buenos_Aires'));
    expect(all.weekly).toEqual(deriveWeeklyBreakdown(sessions, refDate, 'America/Argentina/Buenos_Aires'));
    expect(all.streaks).toEqual(deriveStreaks(sessions, refDate, 'America/Argentina/Buenos_Aires'));
    expect(all.subjectStats).toEqual(deriveSubjectStatsMap(sessions));
    expect(all.subjectDistribution).toEqual(deriveSubjectDistribution(sessions, subjects));
  });
});
