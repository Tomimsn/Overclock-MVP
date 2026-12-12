import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SessionPage from '@/app/session/page';
import SettingsPage from '@/app/settings/page';
import { TIMER_DESIGNS } from '@/domain/constants';
import { audioService } from '@/services/audio';
import { OverclockProvider } from '@/state/OverclockContext';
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
  vi.spyOn(audioService, 'playStart').mockReturnValue(true);
  vi.spyOn(audioService, 'playCompletion').mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Module 1 — Six Selectable Timer Designs', () => {
  it('defaults to Telemetry Ring (#2) for new installations and switches/persists all 6 designs', async () => {
    const user = userEvent.setup();

    const { unmount } = render(
      <OverclockProvider>
        <SettingsPage />
        <SessionPage />
      </OverclockProvider>,
    );

    // Default design must be #2 Telemetry Ring
    await waitFor(() => {
      expect(screen.getByTestId('timer-design-root')).toHaveAttribute(
        'data-timer-design',
        'telemetry-ring',
      );
    });

    // Switch through every one of the 6 designs from Settings and confirm SessionPage renders each
    for (const def of TIMER_DESIGNS) {
      await user.click(screen.getByTestId(`select-timer-design-${def.id}`));
      await waitFor(() => {
        expect(screen.getByTestId('timer-design-root')).toHaveAttribute(
          'data-timer-design',
          def.id,
        );
      });
      // Every design exposes real timer display and ETA bell control
      expect(screen.getByTestId('timer-display').textContent).toMatch(/^\d{2}:\d{2}$/);
      expect(screen.getByTestId('timer-eta-control')).toBeInTheDocument();
    }

    // Last selected design (`hybrid-cockpit`) persists in localStorage
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.settings) || '{}');
    expect(saved.timerDesign).toBe('hybrid-cockpit');

    // Simulate reload -> selected design restores cleanly
    unmount();
    render(
      <OverclockProvider>
        <SessionPage />
      </OverclockProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('timer-design-root')).toHaveAttribute(
        'data-timer-design',
        'hybrid-cockpit',
      );
    });
  });

  it('preserves active running Pomodoro session state when switching designs mid-session', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    try {
      render(
        <OverclockProvider>
          <SettingsPage />
          <SessionPage />
        </OverclockProvider>,
      );

      await act(async () => {
        vi.advanceTimersByTime(20);
      });

      // Start session on default Telemetry Ring
      expect(screen.getByTestId('timer-design-root')).toHaveAttribute(
        'data-timer-design',
        'telemetry-ring',
      );
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Iniciar misión' }));
      });

      // Advance 10 seconds
      await act(async () => {
        vi.advanceTimersByTime(10_000);
      });
      const timeBeforeSwitch = screen.getByTestId('timer-display').textContent;
      expect(timeBeforeSwitch).toBe('19:50');

      // Switch to Digital Racing (#4) while running -> timer stays running at exact same remaining time!
      await act(async () => {
        fireEvent.click(screen.getByTestId('select-timer-design-digital-racing'));
      });
      expect(screen.getByTestId('timer-design-root')).toHaveAttribute(
        'data-timer-design',
        'digital-racing',
      );
      expect(screen.getByTestId('timer-display').textContent).toBe('19:50');
      expect(screen.getByRole('button', { name: 'Pausar sesión' })).toBeInTheDocument();

      // Switch to Pit Wall (#3), advance 5s, pause, and reset cleanly
      await act(async () => {
        fireEvent.click(screen.getByTestId('select-timer-design-pit-wall'));
        vi.advanceTimersByTime(5_000);
      });
      expect(screen.getByTestId('timer-design-root')).toHaveAttribute(
        'data-timer-design',
        'pit-wall',
      );
      expect(screen.getByTestId('timer-display').textContent).toBe('19:45');

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Pausar sesión' }));
      });
      expect(screen.getByRole('button', { name: 'Reanudar sesión' })).toBeInTheDocument();

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Reiniciar fase actual' }));
      });
      expect(screen.getByTestId('timer-display').textContent).toBe('20:00');
    } finally {
      vi.useRealTimers();
    }
  });
});
