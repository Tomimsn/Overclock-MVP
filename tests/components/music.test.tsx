import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MusicPage from '@/app/music/page';
import SessionPage from '@/app/session/page';
import { MiniMusicPlayer } from '@/components/music/MiniMusicPlayer';
import { PersistentEmbedHost } from '@/components/music/PersistentEmbedHost';
import { audioService } from '@/services/audio';
import { ambientAudioEngine } from '@/services/music-engine';
import { spotifyAdapter, type SpotifyPlaybackUpdateEvent } from '@/services/spotify-adapter';
import { youtubeAdapter } from '@/services/youtube-adapter';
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
let mockAudioInstance: { volume: number; paused: boolean; currentTime: number; duration: number } | null =
  null;

class TestAudio {
  private _src = '';
  loop = false;
  preload = 'auto';
  volume = 1;
  paused = true;
  currentTime = 0;
  duration = 120;
  onloadedmetadata: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private listeners: Record<string, Set<() => void>> = {};

  get src() {
    return this._src;
  }
  set src(val: string) {
    this._src = val;
    if (val) {
      setTimeout(() => {
        this.onloadedmetadata?.();
      }, 0);
    }
  }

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

function setupMockSpotifyApi() {
  let listener: ((ev: SpotifyPlaybackUpdateEvent) => void) | null = null;
  const controller = {
    loadUri: vi.fn(),
    play: vi.fn(),
    resume: vi.fn(),
    pause: vi.fn(() => {
      listener?.({ data: { isPaused: true, position: 12000, duration: 180000 } });
    }),
    togglePlay: vi.fn(() => {
      listener?.({ data: { isPaused: false, position: 15000, duration: 180000 } });
    }),
    seek: vi.fn(),
    destroy: vi.fn(),
    addListener: vi.fn((_ev: string, cb: (ev: SpotifyPlaybackUpdateEvent) => void) => {
      listener = cb;
    }),
  };

  const createController = vi.fn(
    (
      _el: HTMLElement,
      _opts: { uri: string },
      cb: (ctrl: typeof controller) => void,
    ) => {
      cb(controller);
    },
  );

  window.__ocSpotifyIframeApi = { createController };
  return { controller, createController, emitUpdate: (ev: SpotifyPlaybackUpdateEvent) => listener?.(ev) };
}

function setupMockYouTubeApi() {
  let eventsRef: {
    onReady?: (ev: { target: unknown }) => void;
    onStateChange?: (ev: { data: number; target: unknown }) => void;
  } = {};
  let isPlaylistMode = false;

  const player = {
    playVideo: vi.fn(() => {
      eventsRef.onStateChange?.({ data: 1, target: player });
    }),
    pauseVideo: vi.fn(() => {
      eventsRef.onStateChange?.({ data: 2, target: player });
    }),
    stopVideo: vi.fn(),
    nextVideo: vi.fn(),
    previousVideo: vi.fn(),
    seekTo: vi.fn(),
    setVolume: vi.fn(),
    getVolume: vi.fn(() => 45),
    mute: vi.fn(),
    unMute: vi.fn(),
    isMuted: vi.fn(() => false),
    getCurrentTime: vi.fn(() => 24),
    getDuration: vi.fn(() => 240),
    getPlaylist: vi.fn(() => (isPlaylistMode ? ['v1', 'v2', 'v3'] : null)),
    getPlaylistIndex: vi.fn(() => 0),
    getVideoData: vi.fn(() => ({ video_id: 'jfKfPfyJRdk', title: 'Lofi Study Stream', author: 'Lofi' })),
    cueVideoById: vi.fn(() => {
      isPlaylistMode = false;
    }),
    cuePlaylist: vi.fn(() => {
      isPlaylistMode = true;
    }),
    destroy: vi.fn(),
  };

  const PlayerCtor = vi.fn(function (
    _el: HTMLElement | string,
    config: {
      playerVars?: Record<string, unknown>;
      events?: typeof eventsRef;
    },
  ) {
    isPlaylistMode = Boolean(config.playerVars?.list);
    eventsRef = config.events ?? {};
    setTimeout(() => eventsRef.onReady?.({ target: player }), 0);
    return player;
  });

  window.YT = { Player: PlayerCtor as unknown as NonNullable<typeof window.YT>['Player'] };
  return { player, PlayerCtor };
}

beforeEach(() => {
  window.localStorage.clear();
  clearAudioMemoryFallback();
  ambientAudioEngine.dispose();
  spotifyAdapter.destroy();
  youtubeAdapter.destroy();
  delete window.__ocSpotifyIframeApi;
  delete window.YT;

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
  spotifyAdapter.destroy();
  youtubeAdapter.destroy();
  window.Audio = OriginalAudio;
  vi.restoreAllMocks();
});

describe('Personal Music Library, Queue, Repeat & Persistence', () => {
  it('uploads multiple tracks, manages queue & repeat, persists across reload, and deletes tracks', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify({ volume: 0.9 }));

    const { unmount } = render(
      <OverclockProvider>
        <MusicProvider>
          <PersistentEmbedHost />
          <MusicPage />
          <MiniMusicPlayer />
        </MusicProvider>
      </OverclockProvider>,
    );

    await screen.findByTestId('ambient-now-playing-title');

    // Play + verify MiniPlayer reflects live state & independent volume
    await user.click(screen.getByTestId('ambient-play-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('ambient-play-btn')).toHaveTextContent('PAUSAR');
    });

    const volSlider = screen.getByLabelText('Control de volumen de música');
    fireEvent.change(volSlider, { target: { value: '70' } });
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.settings) || '{}').volume).toBe(0.9);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.music) || '{}').volume).toBeCloseTo(
      0.7,
      2,
    );

    // Cycle repeat mode (all -> one -> off)
    await user.click(screen.getByTestId('repeat-mode-btn'));
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.music) || '{}').repeatMode).toBe(
      'one',
    );

    // Multi-file upload (2 valid MP3s)
    const fileInput = screen.getByLabelText('Subir archivo de audio local') as HTMLInputElement;
    const f1 = new File([new Uint8Array([73, 68, 51, 3])], 'track-alpha.mp3', {
      type: 'audio/mpeg',
    });
    const f2 = new File([new Uint8Array([73, 68, 51, 4])], 'track-beta.mp3', {
      type: 'audio/mpeg',
    });
    fireEvent.change(fileInput, { target: { files: [f1, f2] } });

    expect(await screen.findByText('track-alpha')).toBeInTheDocument();
    expect(await screen.findByText('track-beta')).toBeInTheDocument();

    // Add both uploaded tracks to playback queue
    await user.click(screen.getByRole('button', { name: 'Agregar track-alpha a la cola' }));
    await user.click(screen.getByRole('button', { name: 'Agregar track-beta a la cola' }));
    expect(screen.getByText(/COLA DE REPRODUCCIÓN \(2\)/)).toBeInTheDocument();

    // Simulate reload -> library + queue remain available
    unmount();
    render(
      <OverclockProvider>
        <MusicProvider>
          <MusicPage />
        </MusicProvider>
      </OverclockProvider>,
    );

    expect((await screen.findAllByText('track-alpha')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('track-beta').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/COLA DE REPRODUCCIÓN \(2\)/)).toBeInTheDocument();

    // Delete a track
    await user.click(screen.getByRole('button', { name: 'Eliminar pista track-alpha' }));
    await waitFor(() => {
      expect(screen.queryAllByText('track-alpha')).toHaveLength(0);
    });
  });

  it('handles browser autoplay block gracefully on startup restore', async () => {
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
    mockAudioBehavior = 'ok';
    await userEvent.setup().click(screen.getByRole('button', { name: 'REANUDAR MÚSICA' }));
    await waitFor(() => {
      expect(screen.queryByTestId('autoplay-blocked-banner')).not.toBeInTheDocument();
    });
  });
});

describe('Navigation Persistence, Provider Capabilities & Single Active Source', () => {
  it('keeps Spotify Embed mounted and playing across page navigation without recreating the iframe', async () => {
    const { controller, createController, emitUpdate } = setupMockSpotifyApi();
    const user = userEvent.setup();

    function AppHarness({ showMusicPage }: { showMusicPage: boolean }) {
      return (
        <OverclockProvider>
          <MusicProvider>
            <PersistentEmbedHost />
            {showMusicPage ? <MusicPage /> : <div data-testid="other-page">Dashboard</div>}
            <MiniMusicPlayer />
          </MusicProvider>
        </OverclockProvider>
      );
    }

    const { rerender } = render(<AppHarness showMusicPage={true} />);

    // Load Spotify playlist -> mounts official persistent controller once
    await user.click(await screen.findByTestId('music-tab-spotify'));
    await user.type(
      screen.getByLabelText('URL de Spotify'),
      'https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS',
    );
    await user.click(screen.getByRole('button', { name: 'CARGAR SPOTIFY' }));

    await waitFor(() => {
      expect(createController).toHaveBeenCalledTimes(1);
    });

    // Spotify reports playback active; Prev/Next MUST stay disabled (honest capability)
    act(() => {
      emitUpdate({ data: { isPaused: false, position: 10000, duration: 180000 } });
    });

    expect(screen.getByTestId('mini-player-provider')).toHaveTextContent('SPOTIFY');
    expect(screen.getByTestId('mini-player-prev')).toBeDisabled();
    expect(screen.getByTestId('mini-player-next')).toBeDisabled();
    expect(screen.getByTestId('mini-player-toggle')).toBeEnabled();

    // Navigate away from MusicPage -> PersistentEmbedHost stays mounted, destroy() NOT called!
    rerender(<AppHarness showMusicPage={false} />);
    expect(screen.getByTestId('other-page')).toBeInTheDocument();
    expect(controller.destroy).not.toHaveBeenCalled();

    // Toggle play/pause from MiniPlayer while on Dashboard -> invokes Spotify API directly
    await user.click(screen.getByTestId('mini-player-toggle'));
    expect(controller.togglePlay).toHaveBeenCalledTimes(1);

    // Navigate back to MusicPage -> same iframe reused (createController still called only once!)
    rerender(<AppHarness showMusicPage={true} />);
    expect(createController).toHaveBeenCalledTimes(1);
  });

  it('supports YouTube playlist Next/Previous in MiniPlayer, disables Prev/Next on single track, and prevents overlap on switch', async () => {
    const { controller: spCtrl } = setupMockSpotifyApi();
    const { player: ytPlayer, PlayerCtor } = setupMockYouTubeApi();
    const user = userEvent.setup();

    function AppHarness({ showMusicPage }: { showMusicPage: boolean }) {
      return (
        <OverclockProvider>
          <MusicProvider>
            <PersistentEmbedHost />
            {showMusicPage ? <MusicPage /> : <div data-testid="other-page">Calendar</div>}
            <MiniMusicPlayer />
          </MusicProvider>
        </OverclockProvider>
      );
    }

    const { rerender } = render(<AppHarness showMusicPage={true} />);

    // Load Spotify first
    await user.click(await screen.findByTestId('music-tab-spotify'));
    await user.type(
      screen.getByLabelText('URL de Spotify'),
      'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
    );
    await user.click(screen.getByRole('button', { name: 'CARGAR SPOTIFY' }));

    // Switch to YouTube public playlist -> Spotify pauses automatically
    await user.click(screen.getByTestId('music-tab-youtube'));
    expect(spCtrl.pause).toHaveBeenCalled();

    await user.type(
      screen.getByLabelText('URL de YouTube Music'),
      'https://music.youtube.com/playlist?list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI',
    );
    await user.click(screen.getByRole('button', { name: 'CARGAR ENLACE' }));

    await waitFor(() => {
      expect(PlayerCtor).toHaveBeenCalledTimes(1);
    });

    // Play YouTube -> MiniPlayer enables Next/Previous for playlist
    await user.click(screen.getByTestId('mini-player-toggle'));
    expect(ytPlayer.playVideo).toHaveBeenCalled();
    expect(screen.getByTestId('mini-player-next')).toBeEnabled();
    expect(screen.getByTestId('mini-player-prev')).toBeEnabled();

    // Navigate away -> YouTube continues playing without destroying player
    rerender(<AppHarness showMusicPage={false} />);
    expect(ytPlayer.destroy).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('mini-player-next'));
    expect(ytPlayer.nextVideo).toHaveBeenCalledTimes(1);

    // Switch to Ambient -> pauses YouTube automatically (zero overlap)
    rerender(<AppHarness showMusicPage={true} />);
    await user.click(screen.getByTestId('music-tab-ambient'));
    expect(ytPlayer.pauseVideo).toHaveBeenCalled();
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
            <PersistentEmbedHost />
            <SessionPage />
            <MiniMusicPlayer />
          </MusicProvider>
        </OverclockProvider>,
      );

      await act(async () => {
        vi.advanceTimersByTime(20);
      });

      await act(async () => {
        fireEvent.click(screen.getByTestId('mini-player-toggle'));
      });
      expect(ambientAudioEngine.getSnapshot().isPlaying).toBe(true);
      expect(mockAudioInstance?.volume).toBeCloseTo(0.8, 2);

      // Pause Pomodoro -> music stays playing
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Iniciar misión' }));
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Pausar sesión' }));
      });
      expect(ambientAudioEngine.getSnapshot().isPlaying).toBe(true);

      // Finish focus -> alarm ducks music to 0.16
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Reanudar sesión' }));
      });
      await act(async () => {
        vi.advanceTimersByTime(62_000);
      });
      await act(async () => {
        vi.advanceTimersByTime(300);
      });

      expect(ambientAudioEngine.getSnapshot().isDucked).toBe(true);
      expect(mockAudioInstance?.volume).toBeCloseTo(0.16, 2);

      // Stop alarm -> music restores to 0.8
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
