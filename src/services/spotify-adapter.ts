/**
 * Official Spotify iFrame API Adapter (`https://open.spotify.com/embed/iframe-api/v1`).
 *
 * Capabilities exposed honestly by Spotify's official EmbedController:
 * - Play / Pause / Resume (`togglePlay`, `pause`, `resume`)
 * - Seek (`seek(seconds)`)
 * - Live playback state sync via `playback_update` (`isPaused`, `position`, `duration`)
 *
 * Limitations (never faked):
 * - External Next / Previous track controls are NOT exposed by Spotify's Embed iFrame API.
 * - External volume control is NOT exposed by Spotify's Embed iFrame API.
 */

export interface SpotifyPlaybackUpdateEvent {
  data: {
    isPaused: boolean;
    isBuffering?: boolean;
    duration?: number;
    position?: number;
    playingURI?: string;
  };
}

export interface SpotifyEmbedController {
  loadUri: (uri: string) => void;
  play: () => void;
  resume: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  destroy: () => void;
  addListener: (event: string, cb: (ev: SpotifyPlaybackUpdateEvent) => void) => void;
  removeListener?: (event: string, cb: (ev: SpotifyPlaybackUpdateEvent) => void) => void;
}

export interface SpotifyIFrameAPI {
  createController: (
    element: HTMLElement,
    options: { uri: string; width?: string | number; height?: string | number },
    callback: (controller: SpotifyEmbedController) => void,
  ) => void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIFrameAPI) => void;
    __ocSpotifyIframeApi?: SpotifyIFrameAPI;
  }
}

export interface SpotifyAdapterSnapshot {
  isReady: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTimeSec: number;
  durationSec: number;
  uri: string | null;
  error: string | null;
}

type Listener = (snap: SpotifyAdapterSnapshot) => void;

const SPOTIFY_API_SRC = 'https://open.spotify.com/embed/iframe-api/v1';

let apiPromise: Promise<SpotifyIFrameAPI> | null = null;

/** Lazily loads the official Spotify iFrame API script once per browser session. */
export function loadSpotifyIFrameApi(timeoutMs = 12_000): Promise<SpotifyIFrameAPI> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Entorno sin navegador'));
  }
  if (window.__ocSpotifyIframeApi) {
    return Promise.resolve(window.__ocSpotifyIframeApi);
  }
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<SpotifyIFrameAPI>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      apiPromise = null;
      reject(new Error('No se pudo inicializar la API oficial de Spotify Embed.'));
    }, timeoutMs);

    const prevReady = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = (IFrameAPI: SpotifyIFrameAPI) => {
      window.__ocSpotifyIframeApi = IFrameAPI;
      prevReady?.(IFrameAPI);
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(IFrameAPI);
    };

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SPOTIFY_API_SRC}"]`,
    );
    if (!existing) {
      const script = document.createElement('script');
      script.src = SPOTIFY_API_SRC;
      script.async = true;
      script.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        apiPromise = null;
        reject(new Error('Error de red al cargar el reproductor oficial de Spotify.'));
      };
      document.head.appendChild(script);
    }
  });

  return apiPromise;
}

class SpotifyAdapter {
  private controller: SpotifyEmbedController | null = null;
  private hostElement: HTMLElement | null = null;
  private activeUri: string | null = null;
  private mountingUri: string | null = null;
  private snapshot: SpotifyAdapterSnapshot = {
    isReady: false,
    isPlaying: false,
    isBuffering: false,
    currentTimeSec: 0,
    durationSec: 0,
    uri: null,
    error: null,
  };
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): SpotifyAdapterSnapshot {
    return this.snapshot;
  }

  private update(patch: Partial<SpotifyAdapterSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const cb of this.listeners) {
      cb(this.snapshot);
    }
  }

  /**
   * Mounts or updates the persistent Spotify controller inside a stable top-level host node.
   * Reuses the existing iframe via `controller.loadUri()` whenever possible to prevent reloads.
   */
  async mountOrUpdate(container: HTMLElement, uri: string, height: number): Promise<void> {
    if (!uri) return;

    // Already mounted on the same host with the exact same URI -> zero reload!
    if (this.controller && this.hostElement === container && this.activeUri === uri) {
      return;
    }

    // Already mounted on the same host with a different URI -> hot-swap URI via official API!
    if (this.controller && this.hostElement === container) {
      this.activeUri = uri;
      this.update({
        uri,
        isPlaying: false,
        currentTimeSec: 0,
        durationSec: 0,
        error: null,
      });
      try {
        this.controller.loadUri(uri);
      } catch {
        // Fallback to recreating controller if loadUri fails
        this.destroy();
        await this.mountOrUpdate(container, uri, height);
      }
      return;
    }

    if (this.mountingUri === uri && this.hostElement === container) {
      return;
    }

    this.destroy();
    this.hostElement = container;
    this.mountingUri = uri;
    this.activeUri = uri;
    this.update({
      isReady: false,
      isPlaying: false,
      isBuffering: false,
      currentTimeSec: 0,
      durationSec: 0,
      uri,
      error: null,
    });

    try {
      const api = await loadSpotifyIFrameApi();
      // Guard if container/URI changed while script was loading
      if (this.hostElement !== container || this.activeUri !== uri) {
        return;
      }

      // Create an inner mount slot so Spotify replaces only the child node
      container.innerHTML = '';
      const slot = document.createElement('div');
      container.appendChild(slot);

      api.createController(
        slot,
        { uri, width: '100%', height },
        (controller: SpotifyEmbedController) => {
          if (this.hostElement !== container || this.activeUri !== uri) {
            try {
              controller.destroy();
            } catch {
              // Ignore
            }
            return;
          }

          this.controller = controller;
          this.mountingUri = null;
          this.update({ isReady: true, error: null });

          controller.addListener('playback_update', (ev) => {
            const d = ev?.data;
            if (!d) return;
            const durationSec = Number.isFinite(d.duration) ? Math.max(0, (d.duration ?? 0) / 1000) : 0;
            const currentTimeSec = Number.isFinite(d.position) ? Math.max(0, (d.position ?? 0) / 1000) : 0;
            const nextPlaying = !d.isPaused;
            const nextBuffering = Boolean(d.isBuffering);
            const prev = this.snapshot;
            if (
              prev.isReady &&
              prev.isPlaying === nextPlaying &&
              prev.isBuffering === nextBuffering &&
              Math.floor(prev.currentTimeSec) === Math.floor(currentTimeSec) &&
              Math.floor(prev.durationSec) === Math.floor(durationSec)
            ) {
              return;
            }
            this.update({
              isReady: true,
              isPlaying: nextPlaying,
              isBuffering: nextBuffering,
              currentTimeSec,
              durationSec,
            });
          });
        },
      );
    } catch (err) {
      this.mountingUri = null;
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la API oficial de Spotify Embed.';
      this.update({ isReady: false, error: msg });
    }
  }

  togglePlay(): boolean {
    if (!this.controller || !this.snapshot.isReady) return false;
    try {
      this.controller.togglePlay();
      return true;
    } catch {
      return false;
    }
  }

  pause(): void {
    if (!this.controller || !this.snapshot.isReady) return;
    try {
      this.controller.pause();
    } catch {
      // Ignore
    }
  }

  resume(): void {
    if (!this.controller || !this.snapshot.isReady) return;
    try {
      this.controller.resume();
    } catch {
      // Ignore
    }
  }

  seek(seconds: number): void {
    if (!this.controller || !this.snapshot.isReady) return;
    const clamped = Math.max(0, Math.floor(seconds));
    try {
      this.controller.seek(clamped);
      this.update({ currentTimeSec: clamped });
    } catch {
      // Ignore
    }
  }

  destroy(): void {
    if (this.controller) {
      try {
        this.controller.destroy();
      } catch {
        // Ignore
      }
      this.controller = null;
    }
    if (this.hostElement) {
      this.hostElement.innerHTML = '';
      this.hostElement = null;
    }
    this.activeUri = null;
    this.mountingUri = null;
    this.update({
      isReady: false,
      isPlaying: false,
      isBuffering: false,
      currentTimeSec: 0,
      durationSec: 0,
      uri: null,
      error: null,
    });
  }
}

export const spotifyAdapter = new SpotifyAdapter();
