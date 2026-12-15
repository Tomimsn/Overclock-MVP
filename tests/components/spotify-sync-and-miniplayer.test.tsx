import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MusicPage from '@/app/music/page';
import { MiniMusicPlayer } from '@/components/music/MiniMusicPlayer';
import { PersistentEmbedHost } from '@/components/music/PersistentEmbedHost';
import { ambientAudioEngine } from '@/services/music-engine';
import { spotifyAdapter, type SpotifyPlaybackUpdateEvent } from '@/services/spotify-adapter';
import { youtubeAdapter } from '@/services/youtube-adapter';
import { MusicProvider } from '@/state/MusicContext';
import { OverclockProvider } from '@/state/OverclockContext';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const originalFetch = global.fetch;

beforeEach(() => {
  window.localStorage.clear();
  ambientAudioEngine.dispose();
  spotifyAdapter.destroy();
  youtubeAdapter.destroy();
});

afterEach(() => {
  cleanup();
  ambientAudioEngine.dispose();
  spotifyAdapter.destroy();
  youtubeAdapter.destroy();
  global.fetch = originalFetch;
  delete window.__ocSpotifyIframeApi;
  vi.restoreAllMocks();
});

describe('Spotify OAuth Removal & Preserved Spotify Embed + MiniPlayer', () => {
  it('makes zero Spotify OAuth API requests and renders zero OAuth controls while preserving Spotify Embed', async () => {
    const fetchSpy = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(async () =>
      new Response(JSON.stringify({}), { status: 200 }),
    );
    global.fetch = fetchSpy as typeof fetch;

    let playbackListener: ((ev: SpotifyPlaybackUpdateEvent) => void) | null = null;
    const mockController = {
      loadUri: vi.fn(),
      play: vi.fn(),
      resume: vi.fn(),
      pause: vi.fn(),
      togglePlay: vi.fn(),
      seek: vi.fn(),
      destroy: vi.fn(),
      addListener: vi.fn((_event: string, cb: (ev: SpotifyPlaybackUpdateEvent) => void) => {
        playbackListener = cb;
      }),
    };
    window.__ocSpotifyIframeApi = {
      createController: vi.fn((_el, _opts, cb) => cb(mockController)),
    };

    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <MusicProvider>
          <PersistentEmbedHost />
          <MusicPage />
          <MiniMusicPlayer />
        </MusicProvider>
      </OverclockProvider>,
    );

    await user.click(await screen.findByTestId('music-tab-spotify'));

    // Zero OAuth UI remains
    expect(screen.queryByTestId('sync-spotify-btn')).not.toBeInTheDocument();
    expect(screen.queryByText(/SYNC WITH SPOTIFY/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/OAUTH 2\.0 PKCE/i)).not.toBeInTheDocument();

    // Zero /api/spotify/* network requests were triggered on mount or source switch
    const spotifyApiCalls = fetchSpy.mock.calls.filter(([url]) =>
      String(url).includes('/api/spotify'),
    );
    expect(spotifyApiCalls).toHaveLength(0);

    // Official Spotify Embed still loads and synchronizes with Floating MiniPlayer
    await user.type(
      screen.getByLabelText('URL de Spotify'),
      'https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS',
    );
    await user.type(screen.getByLabelText('Nombre personalizado de Spotify'), 'Focus GP Mix');
    await user.click(screen.getByRole('button', { name: 'CARGAR SPOTIFY' }));

    await waitFor(() => {
      expect(screen.getByTestId('spotify-embed-dock')).toBeInTheDocument();
    });

    act(() => {
      playbackListener?.({ data: { isPaused: false, position: 30000, duration: 210000 } });
    });

    expect(screen.getByTestId('mini-player-provider')).toHaveTextContent('SPOTIFY');
    expect(screen.getByTestId('mini-player-title')).toHaveTextContent('Focus GP Mix');
    expect(screen.getByTestId('mini-player-toggle')).toBeEnabled();
    expect(screen.getByTestId('mini-player-prev')).toBeDisabled();
    expect(screen.getByTestId('mini-player-next')).toBeDisabled();
    expect(screen.getByTestId('mini-player-volume-limitation')).toBeInTheDocument();

    await user.click(screen.getByTestId('mini-player-toggle'));
    expect(mockController.togglePlay).toHaveBeenCalledTimes(1);
  });
});
