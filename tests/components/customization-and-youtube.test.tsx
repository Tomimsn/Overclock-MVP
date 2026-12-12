import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MusicPage from '@/app/music/page';
import SettingsPage from '@/app/settings/page';
import { MiniMusicPlayer } from '@/components/music/MiniMusicPlayer';
import { PersistentEmbedHost } from '@/components/music/PersistentEmbedHost';
import { BackgroundLayer } from '@/components/visual-engine/BackgroundLayer';
import {
  BACKGROUND_CATEGORIES,
  BACKGROUNDS,
  DEFAULT_BACKGROUND_ID,
  DEFAULT_THEME,
  resolveTheme,
  THEMES,
} from '@/domain/constants';
import { parseYouTubeMusicUrl } from '@/domain/music-providers';
import { normalizeSettings } from '@/domain/schemas';
import { ambientAudioEngine } from '@/services/music-engine';
import { spotifyAdapter } from '@/services/spotify-adapter';
import { youtubeAdapter } from '@/services/youtube-adapter';
import { MusicProvider } from '@/state/MusicContext';
import { OverclockProvider } from '@/state/OverclockContext';
import { STORAGE_KEYS } from '@/storage/keys';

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
  delete window.YT;
});

afterEach(() => {
  cleanup();
  ambientAudioEngine.dispose();
  spotifyAdapter.destroy();
  youtubeAdapter.destroy();
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('Module 1 & 3 — Expanded Background Library & Academia Oscura Removal', () => {
  it('provides 30+ curated backgrounds across all categories, removes Academia Oscura cleanly, and keeps background independent from theme', async () => {
    expect(BACKGROUNDS.length).toBeGreaterThanOrEqual(30);
    expect(BACKGROUND_CATEGORIES.map((c) => c.id)).toEqual(
      expect.arrayContaining(['motorsport', 'space', 'nature', 'abstract', 'urban', 'basic']),
    );

    // Academia Oscura is completely removed from backgrounds & themes
    expect(BACKGROUNDS.some((b) => b.id === 'dark' || /academia oscura/i.test(b.label))).toBe(false);
    expect(THEMES.some((t) => /academia/i.test(t.key) || /academia oscura/i.test(t.name))).toBe(false);

    // Stored legacy references fall back safely without crashing
    expect(normalizeSettings({ selectedBg: 'dark' }).selectedBg).toBe(DEFAULT_BACKGROUND_ID);
    expect(resolveTheme('academia-oscura').key).toBe(DEFAULT_THEME);
    expect(resolveTheme('academia').key).toBe(DEFAULT_THEME);

    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <BackgroundLayer />
        <SettingsPage />
      </OverclockProvider>,
    );

    await screen.findByText('FONDO DE PANTALLA Y GALERÍA');

    // Browse Motorsport category -> preview & apply 'CIRCUITO NOCTURNO'
    await user.click(screen.getByTestId('bg-cat-motorsport'));
    await user.click(screen.getByText('CIRCUITO NOCTURNO'));
    await user.click(screen.getByTestId('apply-bg-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('global-background-layer')).toHaveAttribute('data-bg-id', 'f1-night');
    });

    // Switch theme to Night Circuit -> selected background MUST stay 'f1-night' (independent!)
    await user.click(screen.getByTestId('theme-card-night-circuit'));
    await waitFor(() => {
      expect(document.body.dataset.theme).toBe('night-circuit');
    });
    expect(screen.getByTestId('global-background-layer')).toHaveAttribute('data-bg-id', 'f1-night');
  });
});

describe('Module 2 & 4 — New Motorsport Themes & Custom Theme Creator', () => {
  it('includes new motorsport themes and supports creating, previewing, persisting, editing, duplicating, and deleting custom themes', async () => {
    const builtInCountBefore = THEMES.length;
    const keys = THEMES.map((t) => t.key);
    expect(keys).toEqual(
      expect.arrayContaining(['porsche', 'carbon-racing', 'night-circuit', 'pit-wall']),
    );

    const user = userEvent.setup();
    const { unmount } = render(
      <OverclockProvider>
        <SettingsPage />
      </OverclockProvider>,
    );

    await screen.findByText('TEMAS Y PALETAS DE INTERFAZ');

    // 1. Open Custom Theme Creator
    await user.click(screen.getByTestId('create-custom-theme-btn'));
    expect(screen.getByTestId('custom-theme-live-preview')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/NOMBRE DEL TEMA/i), 'Monza Gold');
    fireEvent.change(screen.getByLabelText('Acento Primario'), { target: { value: '#ffcc00' } });

    // Live preview updates immediately
    expect(screen.getByTestId('custom-theme-live-preview')).toHaveTextContent('Monza Gold');

    // Save & Apply
    await user.click(screen.getByTestId('save-and-apply-theme-btn'));

    await waitFor(() => {
      expect(document.body.dataset.theme).toMatch(/^custom_theme_/);
      expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#ffcc00');
    });

    const createdId = document.body.dataset.theme!;

    // 2. Reload -> custom theme stays persisted and active!
    unmount();
    render(
      <OverclockProvider>
        <SettingsPage />
      </OverclockProvider>,
    );

    await waitFor(() => {
      expect(document.body.dataset.theme).toBe(createdId);
      expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#ffcc00');
    });

    // 3. Edit custom theme
    await user.click(screen.getByRole('button', { name: 'Editar tema Monza Gold' }));
    const nameInput = screen.getByLabelText(/NOMBRE DEL TEMA/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Monza Gold V2');
    await user.click(screen.getByTestId('save-and-apply-theme-btn'));
    expect(await screen.findByText('Monza Gold V2')).toBeInTheDocument();

    // 4. Duplicate custom theme
    await user.click(screen.getByRole('button', { name: 'Duplicar tema Monza Gold V2' }));
    expect(await screen.findByText('Monza Gold V2 (Copia)')).toBeInTheDocument();

    // 5. Delete custom theme with confirmation -> reverts active theme cleanly to default
    await user.click(screen.getByRole('button', { name: 'Eliminar tema Monza Gold V2' }));
    await user.click(screen.getByTestId('confirm-delete-theme-btn'));
    await waitFor(() => {
      expect(document.body.dataset.theme).toBe(DEFAULT_THEME);
    });

    // Built-in themes catalog remains 100% immutable
    expect(THEMES.length).toBe(builtInCountBefore);
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.settings) || '{}');
    expect(saved.customThemes).toHaveLength(1);
    expect(saved.customThemes[0].name).toBe('Monza Gold V2 (Copia)');
  });
});

describe('Module 5 — YouTube / YouTube Music Fixes & Persistence', () => {
  it('parses /live/ URLs, uses standard youtube.com host without off-screen throttling, enriches oEmbed metadata, and syncs MiniPlayer', async () => {
    const liveParsed = parseYouTubeMusicUrl('https://www.youtube.com/live/jfKfPfyJRdk?si=abc');
    expect(liveParsed.ok).toBe(true);
    if (liveParsed.ok) {
      expect(liveParsed.embeddable).toBe(true);
      expect(liveParsed.youtubeVideoId).toBe('jfKfPfyJRdk');
    }

    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/youtube/oembed')) {
        return new Response(
          JSON.stringify({
            ok: true,
            title: 'lofi hip hop radio - beats to relax/study to',
            author: 'Lofi Girl',
            thumbnailUrl: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ configured: false, connected: false }), { status: 200 });
    }) as typeof fetch;

    let capturedConfig: { host?: string; videoId?: string } | null = null;
    let eventsRef: {
      onReady?: (ev: { target: unknown }) => void;
      onStateChange?: (ev: { data: number; target: unknown }) => void;
    } = {};

    const mockPlayer = {
      playVideo: vi.fn(() => eventsRef.onStateChange?.({ data: 1, target: mockPlayer })),
      pauseVideo: vi.fn(() => eventsRef.onStateChange?.({ data: 2, target: mockPlayer })),
      stopVideo: vi.fn(),
      nextVideo: vi.fn(),
      previousVideo: vi.fn(),
      seekTo: vi.fn(),
      setVolume: vi.fn(),
      getVolume: vi.fn(() => 60),
      mute: vi.fn(),
      unMute: vi.fn(),
      isMuted: vi.fn(() => false),
      getCurrentTime: vi.fn(() => 35),
      getDuration: vi.fn(() => 300),
      getPlaylist: vi.fn(() => null),
      getPlaylistIndex: vi.fn(() => 0),
      getVideoData: vi.fn(() => ({
        video_id: 'jfKfPfyJRdk',
        title: 'lofi hip hop radio - beats to relax/study to',
        author: 'Lofi Girl',
      })),
      cueVideoById: vi.fn(),
      cuePlaylist: vi.fn(),
      destroy: vi.fn(),
    };

    window.YT = {
      Player: vi.fn(function (
        _el: HTMLElement | string,
        cfg: { host?: string; videoId?: string; events?: typeof eventsRef },
      ) {
        capturedConfig = cfg;
        eventsRef = cfg.events ?? {};
        setTimeout(() => eventsRef.onReady?.({ target: mockPlayer }), 0);
        return mockPlayer;
      }) as unknown as NonNullable<typeof window.YT>['Player'],
    };

    const user = userEvent.setup();
    const { rerender } = render(
      <OverclockProvider>
        <MusicProvider>
          <PersistentEmbedHost />
          <MusicPage />
          <MiniMusicPlayer />
        </MusicProvider>
      </OverclockProvider>,
    );

    await user.click(await screen.findByTestId('music-tab-youtube'));
    await user.type(
      screen.getByLabelText('URL de YouTube Music'),
      'https://www.youtube.com/live/jfKfPfyJRdk',
    );
    await user.click(screen.getByRole('button', { name: 'CARGAR ENLACE' }));

    await waitFor(() => {
      expect(capturedConfig?.host).toBe('https://www.youtube.com');
      expect(capturedConfig?.videoId).toBe('jfKfPfyJRdk');
    });

    // MiniPlayer receives real title, real channel author, and real YouTube thumbnail artwork
    await waitFor(() => {
      expect(screen.getByTestId('mini-player-title')).toHaveTextContent(
        'lofi hip hop radio - beats to relax/study to',
      );
      expect(screen.getByTestId('mini-player-artist')).toHaveTextContent('Lofi Girl');
      expect(screen.getByTestId('mini-player-artwork')).toHaveAttribute(
        'src',
        'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
      );
    });

    // Play, Seek & Volume from MiniPlayer invoke real YouTube IFrame API methods
    await user.click(screen.getByTestId('mini-player-toggle'));
    expect(mockPlayer.playVideo).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByTestId('mini-player-seek'), { target: { value: '120' } });
    expect(mockPlayer.seekTo).toHaveBeenCalledWith(120, true);

    fireEvent.change(screen.getByTestId('mini-player-volume'), { target: { value: '75' } });
    expect(mockPlayer.setVolume).toHaveBeenCalledWith(75);

    // Navigate away -> hidden container stays inside viewport (NOT left: -9999) and never destroys player!
    rerender(
      <OverclockProvider>
        <MusicProvider>
          <PersistentEmbedHost />
          <div data-testid="other-route">Other</div>
          <MiniMusicPlayer />
        </MusicProvider>
      </OverclockProvider>,
    );

    const ytHost = screen.getByTestId('persistent-youtube-container');
    expect(ytHost.style.left).not.toBe('-9999px');
    expect(mockPlayer.destroy).not.toHaveBeenCalled();
  });
});
