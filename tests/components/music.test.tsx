import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MusicPage from '@/app/music/page';
import SessionPage from '@/app/session/page';
import { MiniMusicPlayer } from '@/components/music/MiniMusicPlayer';
import { audioService } from '@/services/audio';
import { ambientAudioEngine } from '@/services/music-engine';
import { MusicProvider } from '@/state/MusicContext';
import { OverclockProvider } from '@/state/OverclockContext';
import { STORAGE_KEYS } from '@/storage/keys';
import { clearAudioMemoryFallback } from '@/storage/music-db';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

let mockAudioBehavior: 'ok' | 'not-allowed' = 'ok';
let mockAudioInstance: { volume: number; paused: boolean } | null = null;

class TestAudio {
  src = '';
  loop = false;
  preload = 'auto';
  volume = 1;
  paused = true;
  private listeners: Record<string, Set<() => void>> = {};

  addEventListener(event: string, cb: () => void) {
    if (!this.listeners[event]) this.listeners[event] = new Set();
    this.listeners[event].add(cb);
  }
  removeEventListener(event: string, cb: () => void) {
    this.listeners[event]?.delete(cb);
  }
  load() {}
  play(): Promise<void> {
    if (mockAudioBehavior === 'not-allowed') {
      const err = new Error('Blocked');
      err.name = 'NotAllowedError';
      return Promise.reject(err);
    }
    this.paused = false;
    this.listeners['play']?.forEach((cb) => cb());
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
    this.listeners['pause']?.forEach((cb) => cb());
  }
}

const OriginalAudio = window.Audio;

beforeEach(() => {
  window.localStorage.clear();
  clearAudioMemoryFallback();
  ambientAudioEngine.dispose();
  mockAudioBehavior = 'ok';
  mockAudioInstance = null;
  const CapturingAudio = function CapturingAudio() {
    const inst = new TestAudio();
    mockAudioInstance = inst;
    return inst;
  };
  (window as unknown as { Audio: unknown }).Audio = CapturingAudio;

  if (!URL.createObjectURL) {
    URL.createObjectURL = vi.fn(() => 'blob:mock-audio-url');
  } else {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-audio-url');
  }
  if (!URL.revokeObjectURL) {
    URL.revokeObjectURL = vi.fn();
  }
});

afterEach(() => {
  cleanup();
  ambientAudioEngine.dispose();
  window.Audio = OriginalAudio;
  vi.restoreAllMocks();
});

describe('OVERCLOCK Music — Ambient, Uploads & Persistence', () => {
  it('plays, pauses, switches tracks, keeps volume independent from Pomodoro, uploads & persists MP3, and deletes it', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify({ volume: 0.9 }));

    const { unmount } = render(
      <OverclockProvider>
        <MusicProvider>
          <MusicPage />
          <MiniMusicPlayer />
        </MusicProvider>
      </OverclockProvider>,
    );

    await screen.findByTestId('ambient-now-playing-title');
    const firstTitle = screen.getByTestId('ambient-now-playing-title').textContent;

    // Play -> updates both main player and compact persistent player
    await user.click(screen.getByTestId('ambient-play-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('ambient-play-btn')).toHaveTextContent('PAUSAR');
      expect(screen.getByTestId('mini-player-title')).toHaveTextContent(firstTitle || '');
    });

    // Next track -> switches cleanly
    await user.click(screen.getAllByRole('button', { name: 'Siguiente pista' })[0]);
    await waitFor(() => {
      expect(screen.getByTestId('ambient-now-playing-title').textContent).not.toBe(firstTitle);
    });

    // Change music volume -> Pomodoro alarm volume in oc_settings stays 0.9 untouched!
    const volSlider = screen.getByLabelText('Control de volumen de música');
    fireEvent.change(volSlider, { target: { value: '75' } });
    const savedMusic = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.music) || '{}');
    const savedSettings = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.settings) || '{}');
    expect(savedMusic.volume).toBeCloseTo(0.75, 2);
    expect(savedSettings.volume).toBe(0.9);

    // Reject invalid video upload
    const fileInput = screen.getByLabelText('Subir archivo de audio local') as HTMLInputElement;
    const badFile = new File(['vid'], 'clip.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/solo se admiten archivos de audio/i);

    // Upload valid MP3
    const validMp3 = new File([new Uint8Array([73, 68, 51, 3])], 'focus-beats.mp3', {
      type: 'audio/mpeg',
    });
    fireEvent.change(fileInput, { target: { files: [validMp3] } });
    expect(await screen.findByText('focus-beats')).toBeInTheDocument();

    // Reload -> uploaded track persists
    unmount();
    render(
      <OverclockProvider>
        <MusicProvider>
          <MusicPage />
        </MusicProvider>
      </OverclockProvider>,
    );

    expect(await screen.findByText('focus-beats')).toBeInTheDocument();

    // Delete uploaded track -> removed cleanly
    await user.click(screen.getByRole('button', { name: 'Eliminar pista focus-beats' }));
    await waitFor(() => {
      expect(screen.queryByText('focus-beats')).not.toBeInTheDocument();
    });
  });

  it('handles browser autoplay block gracefully on startup restore without retry spam', async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.music,
      JSON.stringify({ enabled: true, activeSource: 'ambient', volume: 0.5 }),
    );
    mockAudioBehavior = 'not-allowed';

    render(
      <OverclockProvider>
        <MusicProvider>
          <MusicPage />
        </MusicProvider>
      </OverclockProvider>,
    );

    expect(await screen.findByTestId('autoplay-blocked-banner')).toBeInTheDocument();

    // User clicks Play -> clears autoplay blocked banner and plays
    mockAudioBehavior = 'ok';
    await userEvent.setup().click(screen.getByRole('button', { name: 'REANUDAR MÚSICA' }));
    await waitFor(() => {
      expect(screen.queryByTestId('autoplay-blocked-banner')).not.toBeInTheDocument();
      expect(screen.getByTestId('ambient-play-btn')).toHaveTextContent('PAUSAR');
    });
  });
});

describe('Spotify, YouTube Music & Single Active Source', () => {
  it('pauses ambient on source switch, embeds valid Spotify & YouTube URLs, and shows fallback for unsupported YT radio', async () => {
    const user = userEvent.setup();

    render(
      <OverclockProvider>
        <MusicProvider>
          <MusicPage />
        </MusicProvider>
      </OverclockProvider>,
    );

    await screen.findByTestId('ambient-play-btn');
    await user.click(screen.getByTestId('ambient-play-btn'));
    await waitFor(() => {
      expect(ambientAudioEngine.getSnapshot().isPlaying).toBe(true);
    });

    // Switch to Spotify -> ambient audio is automatically paused (single active source)
    await user.click(screen.getByTestId('music-tab-spotify'));
    expect(ambientAudioEngine.getSnapshot().isPlaying).toBe(false);

    // Invalid Spotify URL -> clear error
    await user.type(screen.getByLabelText('URL de Spotify'), 'https://example.com/bad');
    await user.click(screen.getByRole('button', { name: 'CARGAR SPOTIFY' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/open\.spotify\.com/i);

    // Valid Spotify playlist URL -> renders official Spotify embed iframe
    await user.clear(screen.getByLabelText('URL de Spotify'));
    await user.type(
      screen.getByLabelText('URL de Spotify'),
      'https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS',
    );
    await user.click(screen.getByRole('button', { name: 'CARGAR SPOTIFY' }));
    const spFrame = await screen.findByTestId('spotify-embed-iframe');
    expect(spFrame.getAttribute('src')).toContain(
      'https://open.spotify.com/embed/playlist/37i9dQZF1DX8Uebhn9wzrS',
    );

    // Save to favorites
    await user.click(screen.getByRole('button', { name: 'GUARDAR FAVORITO' }));

    // Switch to YouTube Music -> Spotify iframe unmounts (no simultaneous playback)
    await user.click(screen.getByTestId('music-tab-youtube'));
    expect(screen.queryByTestId('spotify-embed-iframe')).not.toBeInTheDocument();

    // Load compatible YouTube Music track -> renders youtube-nocookie iframe
    await user.type(
      screen.getByLabelText('URL de YouTube Music'),
      'https://music.youtube.com/watch?v=jfKfPfyJRdk',
    );
    await user.click(screen.getByRole('button', { name: 'CARGAR ENLACE' }));
    const ytFrame = await screen.findByTestId('youtube-embed-iframe');
    expect(ytFrame.getAttribute('src')).toContain('https://www.youtube-nocookie.com/embed/jfKfPfyJRdk');

    // Load unsupported YouTube Music radio mix (RD*) -> renders honest external fallback
    await user.type(
      screen.getByLabelText('URL de YouTube Music'),
      'https://music.youtube.com/playlist?list=RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs',
    );
    await user.click(screen.getByRole('button', { name: 'CARGAR ENLACE' }));
    expect(await screen.findByTestId('youtube-external-fallback')).toBeInTheDocument();
    expect(screen.queryByTestId('youtube-embed-iframe')).not.toBeInTheDocument();
  });
});

describe('Pomodoro Integration — Ducking & Pause Independence', () => {
  it('keeps ambient music playing when Pomodoro pauses, ducks during completion alarm, and restores afterward', async () => {
    let alarmPlayingCb: ((playing: boolean) => void) | undefined;
    vi.spyOn(audioService, 'playStart').mockReturnValue(true);
    vi.spyOn(audioService, 'playCompletion').mockImplementation((_id, _vol, opts) => {
      alarmPlayingCb = opts?.onPlayingChange;
      alarmPlayingCb?.(true);
      return true;
    });
    vi.spyOn(audioService, 'stopAll').mockImplementation(() => {
      alarmPlayingCb?.(false);
    });

    window.localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({
        preset: 'custom',
        focusMin: 1,
        breakMin: 5,
        longBreakMin: 15,
        soundEnabled: true,
        startSoundEnabled: true,
        completionSoundEnabled: true,
        volume: 0.85,
      }),
    );
    window.localStorage.setItem(
      STORAGE_KEYS.music,
      JSON.stringify({
        enabled: false,
        activeSource: 'ambient',
        volume: 0.8,
        duckOnAlarm: true,
        duckRatio: 0.2,
      }),
    );

    vi.useFakeTimers({ shouldAdvanceTime: false });
    try {
      render(
        <OverclockProvider>
          <MusicProvider>
            <SessionPage />
            <MiniMusicPlayer />
          </MusicProvider>
        </OverclockProvider>,
      );

      await act(async () => {
        vi.advanceTimersByTime(20);
      });

      // Start ambient music via compact player
      await act(async () => {
        fireEvent.click(screen.getByTestId('mini-player-toggle'));
      });
      expect(ambientAudioEngine.getSnapshot().isPlaying).toBe(true);
      expect(mockAudioInstance?.volume).toBeCloseTo(0.8, 2);

      // Start and then PAUSE Pomodoro -> ambient music MUST stay playing!
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Iniciar misión' }));
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Pausar sesión' }));
      });
      expect(ambientAudioEngine.getSnapshot().isPlaying).toBe(true);

      // Resume Pomodoro and let 1-minute focus session complete -> triggers completion alarm
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Reanudar sesión' }));
      });
      await act(async () => {
        vi.advanceTimersByTime(62_000);
      });

      // Ducking active: music volume reduced to 20% of 0.8 (0.16)
      await act(async () => {
        vi.advanceTimersByTime(300);
      });
      expect(ambientAudioEngine.getSnapshot().isDucked).toBe(true);
      expect(mockAudioInstance?.volume).toBeCloseTo(0.16, 2);

      // Stop alarm -> music volume smoothly restores back to 0.8
      await act(async () => {
        fireEvent.click(screen.getByTestId('stop-alarm-btn'));
      });
      await act(async () => {
        vi.advanceTimersByTime(600);
      });
      expect(ambientAudioEngine.getSnapshot().isDucked).toBe(false);
      expect(mockAudioInstance?.volume).toBeCloseTo(0.8, 2);
    } finally {
      vi.useRealTimers();
    }
  });
});
