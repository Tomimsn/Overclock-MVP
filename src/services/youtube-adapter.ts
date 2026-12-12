/**
 * Official YouTube IFrame Player API Adapter (`https://www.youtube.com/iframe_api`).
 *
 * Uses `https://www.youtube-nocookie.com` host for privacy-enhanced official embedding.
 * Supports:
 * - Play / Pause / Resume (`playVideo`, `pauseVideo`)
 * - Playlist Previous / Next (`previousVideo`, `nextVideo`) ONLY when active content is a playlist
 * - Seek (`seekTo`)
 * - Volume & Mute (`setVolume`, `mute`, `unMute`) — including Pomodoro Alarm Ducking!
 * - Real-time playback state & current video title sync
 */

export interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  nextVideo: () => void;
  previousVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume0To100: number) => void;
  getVolume: () => number;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlaylist: () => string[] | null;
  getPlaylistIndex: () => number;
  getVideoData: () => { video_id?: string; title?: string; author?: string } | undefined;
  cueVideoById: (opts: { videoId: string }) => void;
  cuePlaylist: (opts: { listType: 'playlist'; list: string; index?: number }) => void;
  destroy: () => void;
}

export interface YTGlobalNamespace {
  Player: new (
    element: HTMLElement | string,
    config: {
      host?: string;
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number | undefined>;
      events?: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
        onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
        onError?: (ev: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState?: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobalNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface YouTubeAdapterSnapshot {
  isReady: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTimeSec: number;
  durationSec: number;
  videoId: string;
  videoTitle: string;
  videoAuthor: string;
  isPlaylist: boolean;
  playlistLength: number;
  playlistIndex: number;
  error: string | null;
}

type Listener = (snap: YouTubeAdapterSnapshot) => void;

const YT_API_SRC = 'https://www.youtube.com/iframe_api';

let ytApiPromise: Promise<YTGlobalNamespace> | null = null;

/** Lazily loads the official YouTube IFrame Player API once per browser session. */
export function loadYouTubeIFrameApi(timeoutMs = 12_000): Promise<YTGlobalNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Entorno sin navegador'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobalNamespace>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      ytApiPromise = null;
      reject(new Error('No se pudo inicializar la API oficial de YouTube IFrame.'));
    }, timeoutMs);

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (settled) return;
      if (window.YT?.Player) {
        settled = true;
        clearTimeout(timer);
        resolve(window.YT);
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(`script[src="${YT_API_SRC}"]`);
    if (!existing) {
      const script = document.createElement('script');
      script.src = YT_API_SRC;
      script.async = true;
      script.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        ytApiPromise = null;
        reject(new Error('Error de red al cargar el reproductor oficial de YouTube.'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function mapYouTubeError(code: number): string {
  switch (code) {
    case 2:
      return 'El enlace de YouTube contiene un parámetro inválido.';
    case 5:
      return 'El contenido no pudo reproducirse en el reproductor HTML5.';
    case 100:
      return 'El video o pista fue eliminado o marcado como privado en YouTube.';
    case 101:
    case 150:
      return 'El propietario restringió la reproducción embebida. Usa "Abrir en YouTube Music".';
    default:
      return 'No se pudo reproducir este enlace embebido de YouTube.';
  }
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

class YouTubeAdapter {
  private player: YTPlayerInstance | null = null;
  private hostElement: HTMLElement | null = null;
  private activeKey: string | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  private baseVolume = 0.45;
  private muted = false;
  private ducked = false;
  private duckRatio = 0.2;

  private snapshot: YouTubeAdapterSnapshot = {
    isReady: false,
    isPlaying: false,
    isBuffering: false,
    currentTimeSec: 0,
    durationSec: 0,
    videoId: '',
    videoTitle: '',
    videoAuthor: '',
    isPlaylist: false,
    playlistLength: 0,
    playlistIndex: 0,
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

  getSnapshot(): YouTubeAdapterSnapshot {
    return this.snapshot;
  }

  private update(patch: Partial<YouTubeAdapterSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const cb of this.listeners) {
      cb(this.snapshot);
    }
  }

  private applyEffectiveVolume(): void {
    if (!this.player || !this.snapshot.isReady) return;
    try {
      if (this.muted) {
        this.player.mute();
        return;
      }
      this.player.unMute();
      const target = this.ducked ? this.baseVolume * this.duckRatio : this.baseVolume;
      this.player.setVolume(Math.round(clamp01(target) * 100));
    } catch {
      // Ignore player state errors
    }
  }

  private syncMetadataFromPlayer(): void {
    if (!this.player) return;
    try {
      const data = this.player.getVideoData?.();
      const playlist = this.player.getPlaylist?.();
      const playlistLength = Array.isArray(playlist) ? playlist.length : 0;
      const playlistIndex =
        playlistLength > 0 ? Math.max(0, this.player.getPlaylistIndex?.() ?? 0) : 0;
      const currentTime = Number(this.player.getCurrentTime?.() ?? 0);
      const duration = Number(this.player.getDuration?.() ?? 0);

      this.update({
        videoId: data?.video_id || this.snapshot.videoId,
        videoTitle: data?.title || this.snapshot.videoTitle,
        videoAuthor: data?.author || this.snapshot.videoAuthor,
        isPlaylist: playlistLength > 1 || this.snapshot.isPlaylist,
        playlistLength,
        playlistIndex,
        currentTimeSec: Number.isFinite(currentTime) ? Math.max(0, currentTime) : 0,
        durationSec: Number.isFinite(duration) ? Math.max(0, duration) : 0,
      });
    } catch {
      // Ignore transient iframe read errors
    }
  }

  private startPolling(): void {
    if (this.pollTimer !== null) return;
    this.pollTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      this.syncMetadataFromPlayer();
    }, 500);
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async mountOrUpdate(
    container: HTMLElement,
    params: { videoId?: string; listId?: string },
  ): Promise<void> {
    const key = `${params.videoId ?? ''}|${params.listId ?? ''}`;
    if (!params.videoId && !params.listId) return;

    // Exact same content already mounted on same persistent host -> zero reload!
    if (this.player && this.hostElement === container && this.activeKey === key) {
      return;
    }

    const isPlaylist = Boolean(params.listId);

    // Hot-cue on existing live player to avoid iframe recreation when possible
    if (this.player && this.hostElement === container && this.snapshot.isReady) {
      this.activeKey = key;
      this.stopPolling();
      this.update({
        isPlaying: false,
        isBuffering: false,
        currentTimeSec: 0,
        durationSec: 0,
        videoId: params.videoId ?? '',
        videoTitle: '',
        videoAuthor: '',
        isPlaylist,
        playlistLength: isPlaylist ? 2 : 0,
        playlistIndex: 0,
        error: null,
      });
      try {
        if (params.listId) {
          this.player.cuePlaylist({ listType: 'playlist', list: params.listId, index: 0 });
        } else if (params.videoId) {
          this.player.cueVideoById({ videoId: params.videoId });
        }
        return;
      } catch {
        // Fall through to clean re-mount if cue fails
      }
    }

    this.destroy();
    this.hostElement = container;
    this.activeKey = key;
    this.update({
      isReady: false,
      isPlaying: false,
      isBuffering: false,
      currentTimeSec: 0,
      durationSec: 0,
      videoId: params.videoId ?? '',
      videoTitle: '',
      videoAuthor: '',
      isPlaylist,
      playlistLength: isPlaylist ? 2 : 0,
      playlistIndex: 0,
      error: null,
    });

    try {
      const YT = await loadYouTubeIFrameApi();
      if (this.hostElement !== container || this.activeKey !== key) return;

      container.innerHTML = '';
      const slot = document.createElement('div');
      slot.style.width = '100%';
      slot.style.height = '100%';
      container.appendChild(slot);

      const playerVars: Record<string, string | number | undefined> = {
        rel: 0,
        modestbranding: 1,
        enablejsapi: 1,
        playsinline: 1,
        origin: typeof window !== 'undefined' ? window.location.origin : undefined,
      };
      if (params.listId) {
        playerVars.listType = 'playlist';
        playerVars.list = params.listId;
      }

      this.player = new YT.Player(slot, {
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        videoId: params.videoId,
        playerVars,
        events: {
          onReady: () => {
            if (this.hostElement !== container || this.activeKey !== key) return;
            this.update({ isReady: true, error: null });
            this.applyEffectiveVolume();
            this.syncMetadataFromPlayer();
          },
          onStateChange: (ev) => {
            const state = ev.data;
            // YT.PlayerState: PLAYING=1, PAUSED=2, BUFFERING=3, ENDED=0
            if (state === 1) {
              this.update({ isReady: true, isPlaying: true, isBuffering: false, error: null });
              this.applyEffectiveVolume();
              this.syncMetadataFromPlayer();
              this.startPolling();
            } else if (state === 3) {
              this.update({ isBuffering: true });
            } else if (state === 2 || state === 0) {
              this.stopPolling();
              this.update({ isPlaying: false, isBuffering: false });
              this.syncMetadataFromPlayer();
            }
          },
          onError: (ev) => {
            this.stopPolling();
            this.update({
              isPlaying: false,
              isBuffering: false,
              error: mapYouTubeError(ev.data),
            });
          },
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la API oficial de YouTube.';
      this.update({ isReady: false, error: msg });
    }
  }

  play(): boolean {
    if (!this.player || !this.snapshot.isReady) return false;
    try {
      this.player.playVideo();
      return true;
    } catch {
      return false;
    }
  }

  pause(): void {
    if (!this.player || !this.snapshot.isReady) return;
    try {
      this.player.pauseVideo();
    } catch {
      // Ignore
    }
  }

  togglePlay(): boolean {
    if (!this.player || !this.snapshot.isReady) return false;
    if (this.snapshot.isPlaying) {
      this.pause();
      return true;
    }
    return this.play();
  }

  next(): boolean {
    if (!this.player || !this.snapshot.isReady || !this.snapshot.isPlaylist) return false;
    try {
      this.player.nextVideo();
      setTimeout(() => this.syncMetadataFromPlayer(), 350);
      return true;
    } catch {
      return false;
    }
  }

  previous(): boolean {
    if (!this.player || !this.snapshot.isReady || !this.snapshot.isPlaylist) return false;
    try {
      this.player.previousVideo();
      setTimeout(() => this.syncMetadataFromPlayer(), 350);
      return true;
    } catch {
      return false;
    }
  }

  seek(seconds: number): void {
    if (!this.player || !this.snapshot.isReady) return;
    const clamped = Math.max(0, seconds);
    try {
      this.player.seekTo(clamped, true);
      this.update({ currentTimeSec: clamped });
    } catch {
      // Ignore
    }
  }

  setBaseVolume(volume: number): void {
    this.baseVolume = clamp01(volume);
    this.applyEffectiveVolume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyEffectiveVolume();
  }

  /** Pomodoro Alarm Ducking for YouTube playback (never alters user's saved volume). */
  setDucked(active: boolean, ratio = 0.2): void {
    this.ducked = active;
    this.duckRatio = Math.max(0.05, Math.min(0.6, Number.isFinite(ratio) ? ratio : 0.2));
    this.applyEffectiveVolume();
  }

  destroy(): void {
    this.stopPolling();
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // Ignore
      }
      this.player = null;
    }
    if (this.hostElement) {
      this.hostElement.innerHTML = '';
      this.hostElement = null;
    }
    this.activeKey = null;
    this.update({
      isReady: false,
      isPlaying: false,
      isBuffering: false,
      currentTimeSec: 0,
      durationSec: 0,
      videoId: '',
      videoTitle: '',
      videoAuthor: '',
      isPlaylist: false,
      playlistLength: 0,
      playlistIndex: 0,
      error: null,
    });
  }
}

export const youtubeAdapter = new YouTubeAdapter();
