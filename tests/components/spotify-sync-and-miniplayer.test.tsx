import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MusicPage from '@/app/music/page';
import { MiniMusicPlayer } from '@/components/music/MiniMusicPlayer';
import { ambientAudioEngine } from '@/services/music-engine';
import { spotifyAdapter } from '@/services/spotify-adapter';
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
  vi.restoreAllMocks();
});

describe('Module 3 — Spotify OAuth Sync & Upgraded Floating Mini-Player', () => {
  it('shows SYNC WITH SPOTIFY button when disconnected and explains setup when unconfigured', async () => {
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/spotify/session')) {
        return new Response(
          JSON.stringify({
            configured: false,
            connected: false,
            redirectUri: 'http://127.0.0.1:3000/api/spotify/callback',
            loopbackWarning: false,
            user: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    }) as typeof fetch;

    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <MusicProvider>
          <MusicPage />
          <MiniMusicPlayer />
        </MusicProvider>
      </OverclockProvider>,
    );

    await user.click(await screen.findByTestId('music-tab-spotify'));
    const syncBtn = await screen.findByTestId('sync-spotify-btn');
    expect(syncBtn).toHaveTextContent('SYNC WITH SPOTIFY');

    await user.click(syncBtn);
    expect(await screen.findByTestId('spotify-oauth-alert')).toHaveTextContent(/SPOTIFY_CLIENT_ID/i);
  });

  it('syncs connected Premium Spotify account, displays real track/artist/artwork in MiniPlayer, controls playback & volume, and disconnects cleanly', async () => {
    const commandCalls: unknown[] = [];
    let connected = true;

    global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/spotify/session')) {
        return new Response(
          JSON.stringify({
            configured: true,
            connected,
            redirectUri: 'http://127.0.0.1:3000/api/spotify/callback',
            loopbackWarning: false,
            user: connected
              ? {
                  id: 'tomi_f1',
                  displayName: 'Tomás GP',
                  avatarUrl: null,
                  product: 'premium',
                  isPremium: true,
                  profileUrl: 'https://open.spotify.com/user/tomi_f1',
                }
              : null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/spotify/library')) {
        return new Response(
          JSON.stringify({
            playlists: [
              {
                id: 'pl_focus',
                name: 'Deep Telemetry Study',
                uri: 'spotify:playlist:pl_focus',
                imageUrl: 'https://i.scdn.co/image/mock-pl',
                trackCount: 24,
                ownerName: 'Tomás GP',
                externalUrl: 'https://open.spotify.com/playlist/pl_focus',
              },
            ],
            savedTracks: [
              {
                id: 'tr_1',
                name: 'Nightcall',
                artist: 'Kavinsky',
                albumName: 'OutRun',
                uri: 'spotify:track:tr_1',
                durationSec: 258,
                artworkUrl: 'https://i.scdn.co/image/mock-tr',
                externalUrl: 'https://open.spotify.com/track/tr_1',
              },
            ],
            warnings: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/spotify/player') && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            active: true,
            isPlaying: true,
            currentTimeSec: 42,
            durationSec: 240,
            trackTitle: 'Veridis Quo',
            trackArtist: 'Daft Punk',
            albumName: 'Discovery',
            artworkUrl: 'https://i.scdn.co/image/mock-cover',
            trackUri: 'spotify:track:2LD2gT7gwAurzdQD6ORds1',
            device: {
              id: 'dev_1',
              name: 'Desktop Overclock',
              type: 'Computer',
              volumePercent: 65,
              supportsVolume: true,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/spotify/player') && init?.method === 'POST') {
        commandCalls.push(JSON.parse(String(init.body)));
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/spotify/logout') && init?.method === 'POST') {
        connected = false;
        return new Response(JSON.stringify({ ok: true, connected: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    }) as typeof fetch;

    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <MusicProvider>
          <MusicPage />
          <MiniMusicPlayer />
        </MusicProvider>
      </OverclockProvider>,
    );

    // Switch to Spotify using the inline MiniPlayer source selector!
    await user.click(await screen.findByTestId('mini-source-spotify'));

    // MiniPlayer displays real live Spotify track, artist, artwork, and enabled Prev/Next/Volume controls
    await waitFor(() => {
      expect(screen.getByTestId('mini-player-title')).toHaveTextContent('Veridis Quo');
    });
    expect(screen.getByTestId('mini-player-artist')).toHaveTextContent('Daft Punk');
    expect(screen.getByTestId('mini-player-artwork')).toHaveAttribute(
      'src',
      'https://i.scdn.co/image/mock-cover',
    );
    expect(screen.getByTestId('mini-player-prev')).toBeEnabled();
    expect(screen.getByTestId('mini-player-next')).toBeEnabled();
    expect(screen.getByTestId('mini-player-volume')).toBeInTheDocument();

    // Control Spotify playback & volume directly from MiniPlayer
    await user.click(screen.getByTestId('mini-player-next'));
    fireEvent.change(screen.getByTestId('mini-player-volume'), { target: { value: '80' } });

    await waitFor(() => {
      expect(commandCalls).toEqual(
        expect.arrayContaining([
          { action: 'next' },
          { action: 'volume', volumePercent: 80 },
        ]),
      );
    });

    // Open Spotify tab on MusicPage -> displays connected profile & imported playlists
    await user.click(screen.getByTestId('music-tab-spotify'));
    expect(await screen.findByTestId('spotify-connected-user')).toHaveTextContent('Tomás GP');
    expect(await screen.findByText('Deep Telemetry Study')).toBeInTheDocument();

    // Disconnect account cleanly
    await user.click(screen.getByTestId('disconnect-spotify-btn'));
    expect(await screen.findByTestId('sync-spotify-btn')).toBeInTheDocument();
  });
});
