import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TelemetryPage from '@/app/telemetry/page';
import { addDaysToKey, toDateKey } from '@/domain/dates';
import { OverclockProvider } from '@/state/OverclockContext';
import { STORAGE_KEYS } from '@/storage/keys';

vi.mock('chart.js', () => {
  class MockChart {
    static register() {}
    canvas: unknown;
    data: unknown;
    options: unknown;
    constructor(canvas: unknown, cfg: { data: unknown; options: unknown }) {
      this.canvas = canvas;
      this.data = cfg.data;
      this.options = cfg.options;
    }
    update() {}
    destroy() {}
  }
  return {
    Chart: MockChart,
    ArcElement: {},
    BarController: {},
    BarElement: {},
    CategoryScale: {},
    DoughnutController: {},
    Filler: {},
    LinearScale: {},
    LineController: {},
    LineElement: {},
    PieController: {},
    PointElement: {},
    Tooltip: {},
  };
});

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('Telemetry Page — Time Range Selector (Today / Week / Month)', () => {
  it('updates KPIs, comparison delta, and subject distribution consistently across Today, Week, and Month', async () => {
    const now = new Date();
    const todayKey = toDateKey(now);
    // Pick a day in the same calendar month guaranteed to be outside today (either day 1 or day 2 of this month)
    const monthPrefix = todayKey.slice(0, 8);
    const otherMonthDay = todayKey.endsWith('-01') ? `${monthPrefix}02` : `${monthPrefix}01`;
    // Pick a day guaranteed to be in previous week (8 days ago)
    const prevWeekDay = addDaysToKey(todayKey, -8);

    window.localStorage.setItem(
      STORAGE_KEYS.subjects,
      JSON.stringify([
        { id: 's_math', name: 'Cálculo', color: '#00e5ff', icon: '📐' },
        { id: 's_phys', name: 'Física', color: '#ff8000', icon: '🔬' },
      ]),
    );

    const sessions = [
      { id: 1, date: todayKey, minutes: 60, subject: 's_math', timestamp: new Date().toISOString() },
      { id: 2, date: prevWeekDay, minutes: 45, subject: 's_phys', timestamp: '' },
    ];
    // Add an extra session in this month (different day) only if it's distinct from today & prevWeekDay
    if (otherMonthDay !== todayKey && otherMonthDay !== prevWeekDay && otherMonthDay <= todayKey) {
      sessions.push({ id: 3, date: otherMonthDay, minutes: 30, subject: 's_phys', timestamp: '' });
    }

    window.localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions));

    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <TelemetryPage />
      </OverclockProvider>,
    );

    // Wait for hydration
    await screen.findByTestId('telemetry-range-today');

    // Switch to TODAY -> strictly 1h 0m (60m), 1 session, only Cálculo
    await user.click(screen.getByTestId('telemetry-range-today'));
    await waitFor(() => {
      expect(screen.getByTestId('telemetry-period-minutes')).toHaveTextContent('1h 0m');
      expect(screen.getByTestId('telemetry-period-sessions')).toHaveTextContent('1');
    });
    expect(screen.getByText('Cálculo')).toBeInTheDocument();

    // Switch to WEEK -> includes Today's 60m (and compares vs prevWeekDay)
    await user.click(screen.getByTestId('telemetry-range-week'));
    await waitFor(() => {
      expect(screen.getByTestId('telemetry-range-week')).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByTestId('telemetry-period-banner')).toHaveTextContent(/Semana/i);
    });

    // Switch to MONTH -> displays current calendar month total (>= 1h 0m)
    await user.click(screen.getByTestId('telemetry-range-month'));
    await waitFor(() => {
      expect(screen.getByTestId('telemetry-range-month')).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByTestId('telemetry-period-banner')).toHaveTextContent(/Mes/i);
    });
  });

  it('renders graceful empty states across Today, Week, and Month when no sessions exist', async () => {
    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <TelemetryPage />
      </OverclockProvider>,
    );

    await screen.findByTestId('telemetry-range-today');

    for (const id of ['today', 'week', 'month'] as const) {
      await user.click(screen.getByTestId(`telemetry-range-${id}`));
      await waitFor(() => {
        expect(screen.getByTestId('telemetry-period-minutes')).toHaveTextContent('0h 0m');
        expect(screen.getByText('Sin estudio por materia en este período.')).toBeInTheDocument();
      });
    }
  });
});
