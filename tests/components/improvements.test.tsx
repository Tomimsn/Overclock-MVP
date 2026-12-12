import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SessionPage from '@/app/session/page';
import SettingsPage from '@/app/settings/page';
import { BackgroundLayer } from '@/components/visual-engine/BackgroundLayer';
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
  if (!URL.createObjectURL) {
    URL.createObjectURL = vi.fn(() => 'blob:mock-bg-url');
  } else {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-bg-url');
  }
  if (!URL.revokeObjectURL) {
    URL.revokeObjectURL = vi.fn();
  }
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Custom Background System integration', () => {
  it('previews before applying, persists selection across reload, and stays applied across pages', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <OverclockProvider>
        <BackgroundLayer />
        <SettingsPage />
      </OverclockProvider>,
    );

    // Wait for hydration
    await screen.findByText('FONDO DE PANTALLA Y GALERÍA');

    // Click 'ESPACIO PROFUNDO' in gallery -> previews first, does NOT apply yet
    await user.click(screen.getByText('ESPACIO PROFUNDO'));
    const applyBtn = screen.getByTestId('apply-bg-btn');
    expect(applyBtn).toHaveTextContent('APLICAR FONDO');
    expect(screen.getByTestId('global-background-layer')).toHaveAttribute('data-bg-id', 'cyber');

    // Click APLICAR FONDO -> updates global layer & persists to localStorage
    await user.click(applyBtn);
    await waitFor(() => {
      expect(screen.getByTestId('global-background-layer')).toHaveAttribute('data-bg-id', 'space');
    });

    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.settings) || '{}');
    expect(saved.selectedBg).toBe('space');

    // Simulate reload + navigating to /session -> background remains applied!
    unmount();
    render(
      <OverclockProvider>
        <BackgroundLayer />
        <SessionPage />
      </OverclockProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('global-background-layer')).toHaveAttribute('data-bg-id', 'space');
    });
  });

  it('rejects invalid video uploads and accepts valid static image uploads with delete support', async () => {
    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <BackgroundLayer />
        <SettingsPage />
      </OverclockProvider>,
    );

    await screen.findByText('FONDO DE PANTALLA Y GALERÍA');
    const fileInput = screen.getByLabelText('Subir imagen de fondo') as HTMLInputElement;

    // 1. Reject video file
    const badVideo = new File(['fake'], 'movie.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [badVideo] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/videos no están permitidos/i);

    // 2. Upload valid static PNG
    const validPng = new File([new Uint8Array([137, 80, 78, 71])], 'mi-fondo.png', {
      type: 'image/png',
    });
    fireEvent.change(fileInput, { target: { files: [validPng] } });

    expect(await screen.findByText('MI-FONDO', { selector: 'div.font-mono-oc' })).toBeInTheDocument();

    // Apply uploaded background
    await user.click(screen.getByTestId('apply-bg-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('global-background-layer').getAttribute('data-bg-id')).toMatch(
        /^custom_bg_/,
      );
    });

    // Delete custom background -> reverts cleanly to default ('cyber')
    await user.click(screen.getByRole('button', { name: 'Eliminar fondo MI-FONDO' }));
    await waitFor(() => {
      expect(screen.getByTestId('global-background-layer')).toHaveAttribute('data-bg-id', 'cyber');
    });
  });

  it('rejects invalid URL inputs cleanly without crashing', async () => {
    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <SettingsPage />
      </OverclockProvider>,
    );

    await screen.findByText('FONDO DE PANTALLA Y GALERÍA');
    await user.type(screen.getByLabelText('URL de imagen de fondo'), 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: 'AGREGAR URL' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/https:\/\//i);
  });

  it('adds a valid HTTPS URL background, applies it, and persists across reload', async () => {
    const OriginalImage = window.Image;
    class MockImage {
      naturalWidth = 1920;
      naturalHeight = 1080;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      decoding = 'async';
      referrerPolicy = '';
      set src(_value: string) {
        setTimeout(() => this.onload?.(), 0);
      }
    }
    (window as unknown as { Image: unknown }).Image = MockImage;

    try {
      const user = userEvent.setup();
      const { unmount } = render(
        <OverclockProvider>
          <BackgroundLayer />
          <SettingsPage />
        </OverclockProvider>,
      );

      await screen.findByText('FONDO DE PANTALLA Y GALERÍA');
      await user.type(
        screen.getByLabelText('URL de imagen de fondo'),
        'https://images.example.com/telemetry-cockpit.jpg',
      );
      await user.type(screen.getByLabelText('Nombre del fondo'), 'COCKPIT PRO');
      await user.click(screen.getByRole('button', { name: 'AGREGAR URL' }));

      expect(await screen.findByText('COCKPIT PRO', { selector: 'div.font-mono-oc' })).toBeInTheDocument();
      await user.click(screen.getByTestId('apply-bg-btn'));

      let appliedId = '';
      await waitFor(() => {
        appliedId = screen.getByTestId('global-background-layer').getAttribute('data-bg-id') || '';
        expect(appliedId).toMatch(/^custom_bg_/);
      });

      // Reload & confirm persisted custom URL background stays active
      unmount();
      render(
        <OverclockProvider>
          <BackgroundLayer />
          <SessionPage />
        </OverclockProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('global-background-layer')).toHaveAttribute('data-bg-id', appliedId);
      });
    } finally {
      window.Image = OriginalImage;
    }
  });
});

describe('Audio Settings & Timer Bell + ETA integration', () => {
  it('allows selecting, previewing, persisting, and restoring procedural audio settings', async () => {
    const playStartSpy = vi.spyOn(audioService, 'playStart').mockReturnValue(true);
    const playCompSpy = vi.spyOn(audioService, 'playCompletion').mockReturnValue(true);
    const user = userEvent.setup();

    render(
      <OverclockProvider>
        <SettingsPage />
      </OverclockProvider>,
    );

    await screen.findByText('SISTEMA DE AUDIO (WEB AUDIO API)');

    // Select a different start sound & preview it
    await user.click(screen.getByText('Cristal F1'));
    await user.click(screen.getByRole('button', { name: 'Probar sonido de inicio Cristal F1' }));
    expect(playStartSpy).toHaveBeenCalledWith('glass-tap', expect.any(Number));

    // Select a different completion alarm & preview it
    await user.click(screen.getByText('Campana Crono'));
    await user.click(screen.getByRole('button', { name: 'Probar alarma Campana Crono' }));
    expect(playCompSpy).toHaveBeenCalledWith(
      'chrono-bell',
      expect.any(Number),
      expect.objectContaining({ repeat: false }),
    );

    // Verify persistence in localStorage
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.settings) || '{}');
    expect(saved.startSoundId).toBe('glass-tap');
    expect(saved.completionSoundId).toBe('chrono-bell');

    // Restore audio defaults
    await user.click(screen.getByRole('button', { name: 'RESTAURAR' }));
    const restored = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.settings) || '{}');
    expect(restored.startSoundId).toBe('pulse-chime');
    expect(restored.completionSoundId).toBe('apex-horn');
  });

  it('plays start sound once on start, zero sounds on pause/resume/reset, and opens bell quick-audio popover', async () => {
    const playStartSpy = vi.spyOn(audioService, 'playStart').mockReturnValue(true);
    const playCompSpy = vi.spyOn(audioService, 'playCompletion').mockReturnValue(true);
    const user = userEvent.setup();

    render(
      <OverclockProvider>
        <SessionPage />
      </OverclockProvider>,
    );

    // ETA control is rendered in 24-hour HH:MM format inside timer center
    const etaTime = await screen.findByTestId('timer-eta-time');
    await waitFor(() => {
      expect(etaTime.textContent).toMatch(/^\d{2}:\d{2}$/);
    });

    // Click bell + ETA control -> opens Quick Audio Popover right on /session
    await user.click(screen.getByTestId('timer-eta-control'));
    expect(
      screen.getByRole('dialog', { name: 'Ajustes rápidos de sonido del temporizador' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cerrar ajustes rápidos de sonido' }));

    // Start -> plays start sound ONCE
    await user.click(screen.getByRole('button', { name: 'Iniciar misión' }));
    expect(playStartSpy).toHaveBeenCalledTimes(1);

    // Pause -> NO sound
    await user.click(screen.getByRole('button', { name: 'Pausar sesión' }));
    expect(playStartSpy).toHaveBeenCalledTimes(1);
    expect(playCompSpy).toHaveBeenCalledTimes(0);

    // Resume from pause -> NO duplicate start sound
    await user.click(screen.getByRole('button', { name: 'Reanudar sesión' }));
    expect(playStartSpy).toHaveBeenCalledTimes(1);

    // Reset -> NO sound
    await user.click(screen.getByRole('button', { name: 'Reiniciar fase actual' }));
    expect(playStartSpy).toHaveBeenCalledTimes(1);
    expect(playCompSpy).toHaveBeenCalledTimes(0);

    // Switching duration preset updates ETA accordingly (e.g. POPULAR 20m -> EXTENDIDO 60m shifts ETA by +40m)
    const etaInitial = screen.getByTestId('timer-eta-time').textContent;
    await user.click(screen.getByRole('button', { name: 'Configurar presets del temporizador' }));
    await user.click(screen.getByRole('button', { name: 'EXTENDIDO' }));
    await waitFor(() => {
      expect(screen.getByTestId('timer-eta-time').textContent).not.toBe(etaInitial);
    });
  });

  it('plays completion alarm exactly once on work finish and respects disabled completion sound setting', async () => {
    const playCompSpy = vi.spyOn(audioService, 'playCompletion').mockReturnValue(true);
    vi.spyOn(audioService, 'playStart').mockReturnValue(true);

    // Seed a 1-minute custom focus preset with completionSoundEnabled: true
    window.localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({
        soundEnabled: true,
        startSoundEnabled: true,
        completionSoundEnabled: true,
        startSoundId: 'pulse-chime',
        completionSoundId: 'radar-klaxon',
        volume: 0.8,
        alarmRepeat: false,
        focusMin: 1,
        breakMin: 5,
        longBreakMin: 15,
        preset: 'custom',
      }),
    );

    vi.useFakeTimers({ shouldAdvanceTime: false });
    try {
      vi.setSystemTime(new Date(2026, 11, 11, 23, 59, 0));

      const { unmount } = render(
        <OverclockProvider>
          <SessionPage />
        </OverclockProvider>,
      );

      // Flush hydration effects
      await React.act(async () => {
        vi.advanceTimersByTime(10);
      });

      // Verify midnight crossover ETA: 23:59 + 1m => 00:00
      expect(screen.getByTestId('timer-eta-time').textContent).toBe('00:00');

      // Start timer
      await React.act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Iniciar misión' }));
      });

      // Advance past 60s completion + extra ticks to ensure no duplicate firing
      await React.act(async () => {
        vi.advanceTimersByTime(63_000);
      });

      expect(playCompSpy).toHaveBeenCalledTimes(1);
      expect(playCompSpy).toHaveBeenCalledWith(
        'radar-klaxon',
        0.8,
        expect.objectContaining({ repeat: false }),
      );

      unmount();
      playCompSpy.mockClear();

      // Now disable completionSoundEnabled and verify zero completion alarm playback
      window.localStorage.setItem(
        STORAGE_KEYS.settings,
        JSON.stringify({
          soundEnabled: true,
          startSoundEnabled: true,
          completionSoundEnabled: false,
          startSoundId: 'pulse-chime',
          completionSoundId: 'radar-klaxon',
          volume: 0.8,
          alarmRepeat: false,
          focusMin: 1,
          breakMin: 5,
          longBreakMin: 15,
          preset: 'custom',
        }),
      );

      render(
        <OverclockProvider>
          <SessionPage />
        </OverclockProvider>,
      );

      await React.act(async () => {
        vi.advanceTimersByTime(10);
      });
      await React.act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Iniciar misión' }));
      });
      await React.act(async () => {
        vi.advanceTimersByTime(63_000);
      });

      expect(playCompSpy).toHaveBeenCalledTimes(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
