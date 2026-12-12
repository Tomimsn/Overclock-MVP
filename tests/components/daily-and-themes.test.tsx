import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HomePage from '@/app/page';
import SettingsPage from '@/app/settings/page';
import { AtmosphericEngine } from '@/components/visual-engine/AtmosphericEngine';
import { toDateKey } from '@/domain/dates';
import {
  OverclockProvider,
  useOverclockData,
  useOverclockTimer,
} from '@/state/OverclockContext';
import { STORAGE_KEYS } from '@/storage/keys';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Today’s Overview Homepage integration', () => {
  it('renders graceful empty states when no sessions have been recorded today', async () => {
    render(
      <OverclockProvider>
        <HomePage />
      </OverclockProvider>,
    );

    expect(await screen.findByText(/TODAY'S OVERVIEW/i)).toBeInTheDocument();
    expect(screen.getByTestId('daily-studied-time')).toHaveTextContent('0h 0m');
    expect(screen.getByText('Aún no registraste estudio hoy.')).toBeInTheDocument();
    expect(screen.getByText('Todavía no completaste sesiones hoy.')).toBeInTheDocument();
  });

  it('displays today’s sessions, updates reactively when a new session completes, and persists daily goal changes', async () => {
    const user = userEvent.setup();
    const today = toDateKey(new Date());
    const nowIso = new Date().toISOString();

    window.localStorage.setItem(
      STORAGE_KEYS.subjects,
      JSON.stringify([{ id: 's1', name: 'Algoritmos', color: '#00e5ff', icon: '💻' }]),
    );
    window.localStorage.setItem(
      STORAGE_KEYS.sessions,
      JSON.stringify([
        { id: 101, date: today, minutes: 30, subject: 's1', timestamp: nowIso },
      ]),
    );

    function SessionTrigger() {
      const { recordManualOrCompletedSession } = useOverclockData();
      return (
        <button
          type="button"
          onClick={() => recordManualOrCompletedSession(45, 's1')}
        >
          SIMULAR SESION
        </button>
      );
    }

    const { unmount } = render(
      <OverclockProvider>
        <HomePage />
        <SessionTrigger />
      </OverclockProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('daily-studied-time')).toHaveTextContent('0h 30m');
    });

    // Complete a new 45m session -> updates immediately without reload (30 + 45 = 1h 15m)
    await user.click(screen.getByRole('button', { name: 'SIMULAR SESION' }));
    await waitFor(() => {
      expect(screen.getByTestId('daily-studied-time')).toHaveTextContent('1h 15m');
    });

    // Adjust daily goal to 60m (1h) -> goal immediately switches to reached!
    await user.click(screen.getByRole('button', { name: 'Configurar meta diaria' }));
    await user.click(screen.getByRole('button', { name: '1h' }));
    await waitFor(() => {
      expect(screen.getByText('OBJETIVO CUMPLIDO')).toBeInTheDocument();
    });

    // Reload -> persisted daily goal (60m) and sessions (1h 15m) remain accurate
    unmount();
    render(
      <OverclockProvider>
        <HomePage />
      </OverclockProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('daily-studied-time')).toHaveTextContent('1h 15m');
      expect(screen.getByText('OBJETIVO CUMPLIDO')).toBeInTheDocument();
    });
  });
});

describe('Theme Overhaul & Zero Tint Overlay integration', () => {
  it('switches themes via ThemeSelector, removes fog/tint overlays, and persists across reload', async () => {
    const user = userEvent.setup();
    const { container, unmount } = render(
      <OverclockProvider>
        <AtmosphericEngine />
        <SettingsPage />
      </OverclockProvider>,
    );

    await screen.findByText('TEMAS Y PALETAS DE INTERFAZ');

    // Verify NO full-screen color fog or scanline elements exist
    expect(container.querySelector('.atm-fog-a')).toBeNull();
    expect(container.querySelector('.atm-fog-b')).toBeNull();
    expect(container.querySelector('.atm-fog-c')).toBeNull();
    expect(container.querySelector('.atm-scanline')).toBeNull();

    // Select Ferrari -> applies neutral carbon surface (#0a0a0c) + Rosso Corsa accent (#e10600)
    await user.click(screen.getByTestId('theme-card-ferrari'));
    await waitFor(() => {
      expect(document.body.dataset.theme).toBe('ferrari');
      expect(document.documentElement.style.getPropertyValue('--bg')).toBe('#0a0a0c');
      expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#e10600');
    });

    // Switch to new Clean Light theme
    await user.click(screen.getByTestId('theme-card-clean-light'));
    await waitFor(() => {
      expect(document.body.dataset.theme).toBe('clean-light');
      expect(document.body.dataset.themeScheme).toBe('light');
      expect(document.documentElement.style.colorScheme).toBe('light');
    });

    // Reload -> Clean Light remains persisted
    unmount();
    render(
      <OverclockProvider>
        <SettingsPage />
      </OverclockProvider>,
    );

    await waitFor(() => {
      expect(document.body.dataset.theme).toBe('clean-light');
    });
  });
});

describe('Performance Optimization — Context Split Render Isolation', () => {
  it('does not re-render useOverclockData consumers during active per-second timer ticks', async () => {
    let dataRenderCount = 0;

    const DataOnlyConsumer = React.memo(function DataOnlyConsumer() {
      useOverclockData();
      dataRenderCount += 1;
      return <div data-testid="data-consumer">ok</div>;
    });

    function TimerDriver() {
      const { timer, startTimer } = useOverclockTimer();
      return (
        <div>
          <span data-testid="tick-val">{timer.remainSec}</span>
          <button type="button" onClick={startTimer}>
            GO
          </button>
        </div>
      );
    }

    vi.useFakeTimers({ shouldAdvanceTime: false });
    try {
      render(
        <OverclockProvider>
          <DataOnlyConsumer />
          <TimerDriver />
        </OverclockProvider>,
      );

      await act(async () => {
        vi.advanceTimersByTime(20);
      });

      const rendersBeforeTimerStart = dataRenderCount;

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'GO' }));
      });

      const initialSec = Number(screen.getByTestId('tick-val').textContent);

      // Advance 5 full seconds -> timer ticks 5 times
      await act(async () => {
        vi.advanceTimersByTime(5_100);
      });

      const afterSec = Number(screen.getByTestId('tick-val').textContent);
      expect(afterSec).toBeLessThan(initialSec);

      // Data-only consumer experienced ZERO re-renders during the 5 seconds of timer ticking!
      expect(dataRenderCount).toBe(rendersBeforeTimerStart);
    } finally {
      vi.useRealTimers();
    }
  });
});
