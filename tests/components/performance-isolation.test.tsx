import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PersistentEmbedHost } from '@/components/music/PersistentEmbedHost';
import {
  deriveAllStats,
  deriveHeatmap,
  deriveStreaks,
  deriveSubjectDistribution,
  deriveSubjectStatsMap,
  deriveWeeklyBreakdown,
} from '@/domain/stats';
import type { Session, Subject } from '@/domain/types';
import { audioService } from '@/services/audio';
import { ambientAudioEngine } from '@/services/music-engine';
import { spotifyAdapter, type SpotifyPlaybackUpdateEvent } from '@/services/spotify-adapter';
import { youtubeAdapter } from '@/services/youtube-adapter';
import { MusicProvider, useMusic, useMusicEmbedHost } from '@/state/MusicContext';
import {
  OverclockProvider,
  useOverclockData,
  useOverclockTimer,
  useToastAction,
  useToastMessage,
} from '@/state/OverclockContext';
import { STORAGE_KEYS } from '@/storage/keys';

beforeEach(() => {
  window.localStorage.clear();
  ambientAudioEngine.dispose();
  spotifyAdapter.destroy();
  youtubeAdapter.destroy();
  delete window.__ocSpotifyIframeApi;
  delete window.YT;
});

afterEach(() => {
  cleanup();
  ambientAudioEngine.dispose();
  spotifyAdapter.destroy();
  youtubeAdapter.destroy();
  delete window.__ocSpotifyIframeApi;
  delete window.YT;
  vi.restoreAllMocks();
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

  it('isolates useOverclockData consumers from 1-second running Pomodoro timer ticks', async () => {
    vi.spyOn(audioService, 'playStart').mockReturnValue(true);
    vi.useFakeTimers({ shouldAdvanceTime: false });

    let dataConsumerRenders = 0;

    function DataConsumer() {
      useOverclockData();
      dataConsumerRenders += 1;
      return <div data-testid="data-tick-renders">{dataConsumerRenders}</div>;
    }

    function TimerDriver() {
      const { timer, startTimer } = useOverclockTimer();
      return (
        <div>
          <span data-testid="driver-remain">{timer.remainSec}</span>
          <button type="button" onClick={startTimer}>
            start
          </button>
        </div>
      );
    }

    render(
      <OverclockProvider>
        <DataConsumer />
        <TimerDriver />
      </OverclockProvider>,
    );

    await act(async () => {
      vi.advanceTimersByTime(10);
    });

    const baselineRenders = dataConsumerRenders;
    const initialSec = Number(screen.getByTestId('driver-remain').textContent);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'start' }));
    });

    await act(async () => {
      vi.advanceTimersByTime(10_000);
    });

    expect(Number(screen.getByTestId('driver-remain').textContent)).toBe(initialSec - 10);
    expect(dataConsumerRenders).toBe(baselineRenders);
  });

  it('mounts ONLY the active external music iframe and isolates embed host from progress ticks', async () => {
    let spotifyListener: ((ev: SpotifyPlaybackUpdateEvent) => void) | null = null;
    const spotifyController = {
      loadUri: vi.fn(),
      play: vi.fn(),
      resume: vi.fn(),
      pause: vi.fn(),
      togglePlay: vi.fn(),
      seek: vi.fn(),
      destroy: vi.fn(),
      addListener: vi.fn((_ev: string, cb: (ev: SpotifyPlaybackUpdateEvent) => void) => {
        spotifyListener = cb;
      }),
    };
    const createController = vi.fn((_el, _opts, cb: (c: typeof spotifyController) => void) => {
      cb(spotifyController);
    });
    window.__ocSpotifyIframeApi = { createController };

    const ytPlayer = {
      playVideo: vi.fn(),
      pauseVideo: vi.fn(),
      stopVideo: vi.fn(),
      nextVideo: vi.fn(),
      previousVideo: vi.fn(),
      seekTo: vi.fn(),
      setVolume: vi.fn(),
      getVolume: vi.fn(() => 45),
      mute: vi.fn(),
      unMute: vi.fn(),
      isMuted: vi.fn(() => false),
      getCurrentTime: vi.fn(() => 0),
      getDuration: vi.fn(() => 180),
      getPlaylist: vi.fn(() => null),
      getPlaylistIndex: vi.fn(() => 0),
      getVideoData: vi.fn(() => ({ video_id: 'jfKfPfyJRdk', title: 'Lofi', author: 'Lofi' })),
      cueVideoById: vi.fn(),
      cuePlaylist: vi.fn(),
      destroy: vi.fn(),
    };
    const PlayerCtor = vi.fn(function (
      _el: HTMLElement | string,
      cfg: { events?: { onReady?: (ev: { target: unknown }) => void } },
    ) {
      setTimeout(() => cfg.events?.onReady?.({ target: ytPlayer }), 0);
      return ytPlayer;
    });
    window.YT = { Player: PlayerCtor as unknown as NonNullable<typeof window.YT>['Player'] };

    // Both Spotify and YouTube saved in storage, but activeSource starts as 'ambient'
    window.localStorage.setItem(
      STORAGE_KEYS.music,
      JSON.stringify({
        activeSource: 'ambient',
        activeSpotify: {
          id: 'sp1',
          provider: 'spotify',
          kind: 'playlist',
          title: 'Saved Spotify',
          originalUrl: 'https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS',
          embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX8Uebhn9wzrS',
          spotifyUri: 'spotify:playlist:37i9dQZF1DX8Uebhn9wzrS',
          embeddable: true,
          addedAt: '2026-12-10T00:00:00Z',
        },
        activeYouTube: {
          id: 'yt1',
          provider: 'youtube',
          kind: 'video',
          title: 'Saved YT',
          originalUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
          embedUrl: 'https://www.youtube.com/embed/jfKfPfyJRdk',
          youtubeVideoId: 'jfKfPfyJRdk',
          embeddable: true,
          addedAt: '2026-12-10T00:00:00Z',
        },
      }),
    );

    let embedHostRenders = 0;
    const EmbedHostSpy = React.memo(function EmbedHostSpy() {
      const host = useMusicEmbedHost();
      embedHostRenders += 1;
      return <span data-testid="host-source">{host.activeSource}</span>;
    });

    function SourceSwitcher() {
      const { setActiveSource, playback } = useMusic();
      return (
        <div>
          <span data-testid="playback-sec">{Math.floor(playback.currentTimeSec)}</span>
          <button type="button" onClick={() => setActiveSource('spotify')}>
            to-spotify
          </button>
          <button type="button" onClick={() => setActiveSource('youtube')}>
            to-youtube
          </button>
          <button type="button" onClick={() => setActiveSource('ambient')}>
            to-ambient
          </button>
        </div>
      );
    }

    render(
      <OverclockProvider>
        <MusicProvider>
          <PersistentEmbedHost />
          <EmbedHostSpy />
          <SourceSwitcher />
        </MusicProvider>
      </OverclockProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('host-source')).toHaveTextContent('ambient');
    });

    // Zero external iframes mounted while on ambient!
    expect(createController).not.toHaveBeenCalled();
    expect(PlayerCtor).not.toHaveBeenCalled();

    // Switch to Spotify -> ONLY Spotify mounts (zero YouTube!)
    fireEvent.click(screen.getByRole('button', { name: 'to-spotify' }));
    await waitFor(() => {
      expect(createController).toHaveBeenCalledTimes(1);
    });
    expect(PlayerCtor).not.toHaveBeenCalled();

    // 10 consecutive 1-second Spotify progress ticks must NOT re-render useMusicEmbedHost()
    const hostRendersBeforeTicks = embedHostRenders;
    for (let sec = 1; sec <= 10; sec++) {
      act(() => {
        spotifyListener?.({
          data: { isPaused: false, position: sec * 1000, duration: 180_000 },
        });
      });
    }
    expect(screen.getByTestId('playback-sec')).toHaveTextContent('10');
    expect(embedHostRenders).toBe(hostRendersBeforeTicks);

    // Switch to YouTube -> Spotify is destroyed cleanly, ONLY YouTube mounts!
    fireEvent.click(screen.getByRole('button', { name: 'to-youtube' }));
    await waitFor(() => {
      expect(PlayerCtor).toHaveBeenCalledTimes(1);
    });
    expect(spotifyController.destroy).toHaveBeenCalledTimes(1);

    // Switch back to Ambient -> YouTube is destroyed cleanly!
    fireEvent.click(screen.getByRole('button', { name: 'to-ambient' }));
    await waitFor(() => {
      expect(ytPlayer.destroy).toHaveBeenCalledTimes(1);
    });
  });
});
