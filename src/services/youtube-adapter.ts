/**
 * Official YouTube IFrame Player API Adapter (`https://www.youtube.com/iframe_api`).
 *
 * Root-cause fixes implemented:
 * 1. Uses the standard `https://www.youtube.com` IFrame API host (avoiding
 *    `youtube-nocookie.com` postMessage handshake stalls and Error 150/153 on playlists).
 * 2. Eliminates `loadYouTubeIFrameApi()` script-already-loaded race condition via
 *    `YT.ready()` + readiness polling fallback.
 * 3. Omits `videoId` cleanly on playlist-only URLs (`list=PL...`) and recreates
 *    cleanly if the prior player was in an errored state.
 * 4. Syncs real title, author, videoId (thumbnail), duration, and playlist length
 *    immediately on `onReady`, `CUED (5)`, and `PLAYING (1)`.
 * 5. Queues `play()` requests triggered while the iframe is still initializing so
 *    user clicks never silently drop.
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
  ready?: (cb: () => void) => void;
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
  thumbnailUrl: string | null;
  isPlaylist: boolean;
  playlistLength: number;
  playlistIndex: number;
  error: string | null;
}

type Listener = (snap: YouTubeAdapterSnapshot) => void;

const YT_API_SRC = 'https://www.youtube.com/iframe_api';

let ytApiPromise: Promise<YTGlobalNamespace> | null = null;

/** Lazily loads the official YouTube IFrame Player API once per browser session (race-free). */
export function loadYouTubeIFrameApi(timeoutMs = 15_000): Promise<YTGlobalNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Entorno sin navegador'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobalNamespace>((resolve, reject) => {
    let settled = false;
    let pollId: ReturnType<typeof setInterval> | null = null;

    const finishOk = (yt: YTGlobalNamespace) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (pollId) clearInterval(pollId);
      resolve(yt);
    };

    const finishErr = (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (pollId) clearInterval(pollId);
      ytApiPromise = null;
      reject(err);
    };

    const timer = setTimeout(() => {
      finishErr(
        new Error(
          'No se pudo inicializar la API oficial de YouTube IFrame (verifica bloqueadores de anuncios o conexión).',
        ),
      );
    }, timeoutMs);

    // Fallback poll in case script finished loading before our callback was attached
    pollId = setInterval(() => {
      if (window.YT?.Player) {
        finishOk(window.YT);
      }
    }, 150);

    if (typeof window.YT?.ready === 'function') {
      window.YT.ready(() => {
        if (window.YT?.Player) finishOk(window.YT);
      });
    }

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT?.Player) {
        finishOk(window.YT);
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(`script[src="${YT_API_SRC}"]`);
    if (!existing) {
      const script = document.createElement('script');
      script.src = YT_API_SRC;
      script.async = true;
      script.onerror = () => {
        finishErr(new Error('Error de red al cargar el reproductor oficial de YouTube.'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function mapYouTubeError(code: number): string {
  switch (code) {
    case 2:
      return 'El enlace de YouTube contiene un ID o parámetro inválido.';
    case 5:
      return 'El contenido no pudo reproducirse en el reproductor HTML5 de este navegador.';
    case 100:
      return 'El video o pista fue eliminado o marcado como privado en YouTube.';
    case 101:
    case 150:
      return 'El propietario o sello discográfico restringió la reproducción embebida. Usa "ABRIR EN YT MUSIC".';
    case 153:
      return 'Error de configuración de reproductor embebido (153). Intenta recargar el enlace o abrirlo en YouTube Music.';
    default:
      return `No se pudo reproducir este enlace embebido de YouTube (código ${code}).`;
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
  private pendingPlay = false;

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
    thumbnailUrl: null,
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

  /** Allows enriching metadata from official YouTube oEmbed before playback starts. */
  applyExternalMetadata(meta: { title?: string; author?: string; thumbnailUrl?: string | null }): void {
    this.update({
      videoTitle: this.snapshot.videoTitle || meta.title || '',
      videoAuthor: this.snapshot.videoAuthor || meta.author || '',
      thumbnailUrl: this.snapshot.thumbnailUrl || meta.thumbnailUrl || null,
    });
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
      // Ignore transient iframe state errors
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
      const nextVideoId = data?.video_id || this.snapshot.videoId;
      const nextTitle = data?.title || this.snapshot.videoTitle;
      const nextAuthor = data?.author || this.snapshot.videoAuthor;
      const nextThumb = nextVideoId
        ? `https://i.ytimg.com/vi/${encodeURIComponent(nextVideoId)}/hqdefault.jpg`
        : this.snapshot.thumbnailUrl;
      const nextIsPlaylist = playlistLength > 1 || this.snapshot.isPlaylist;
      const nextTime = Number.isFinite(currentTime) ? Math.max(0, currentTime) : 0;
      const nextDur = Number.isFinite(duration) ? Math.max(0, duration) : 0;
      const prev = this.snapshot;

      if (
        prev.videoId === nextVideoId &&
        prev.videoTitle === nextTitle &&
        prev.videoAuthor === nextAuthor &&
        prev.thumbnailUrl === nextThumb &&
        prev.isPlaylist === nextIsPlaylist &&
        prev.playlistLength === playlistLength &&
        prev.playlistIndex === playlistIndex &&
        Math.floor(prev.currentTimeSec) === Math.floor(nextTime) &&
        Math.floor(prev.durationSec) === Math.floor(nextDur)
      ) {
        return;
      }

      this.update({
        videoId: nextVideoId,
        videoTitle: nextTitle,
        videoAuthor: nextAuthor,
        thumbnailUrl: nextThumb,
        isPlaylist: nextIsPlaylist,
        playlistLength,
        playlistIndex,
        currentTimeSec: nextTime,
        durationSec: nextDur,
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
    }, 1000);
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

    // Exact same content already mounted cleanly on same persistent host -> zero reload!
    if (
      this.player &&
      this.hostElement === container &&
      this.activeKey === key &&
      !this.snapshot.error
    ) {
      return;
    }

    const isPlaylist = Boolean(params.listId);
    const initialThumb = params.videoId
      ? `https://i.ytimg.com/vi/${encodeURIComponent(params.videoId)}/hqdefault.jpg`
      : null;

    // Hot-cue on existing healthy live player to avoid iframe recreation when switching tracks
    if (
      this.player &&
      this.hostElement === container &&
      this.snapshot.isReady &&
      !this.snapshot.error
    ) {
      this.activeKey = key;
      this.pendingPlay = false;
      this.stopPolling();
      this.update({
        isPlaying: false,
        isBuffering: false,
        currentTimeSec: 0,
        durationSec: 0,
        videoId: params.videoId ?? '',
        videoTitle: '',
        videoAuthor: '',
        thumbnailUrl: initialThumb,
        isPlaylist,
        playlistLength: isPlaylist ? 2 : 0,
        playlistIndex: 0,
        error: null,
      });
      try {
        if (params.listId && !params.videoId) {
          this.player.cuePlaylist({ listType: 'playlist', list: params.listId, index: 0 });
        } else if (params.listId && params.videoId) {
          this.player.cuePlaylist({ listType: 'playlist', list: params.listId, index: 0 });
        } else if (params.videoId) {
          this.player.cueVideoById({ videoId: params.videoId });
        }
        setTimeout(() => this.syncMetadataFromPlayer(), 300);
        return;
      } catch {
        // Fall through to clean re-mount if cue fails
      }
    }

    this.destroy();
    this.hostElement = container;
    this.activeKey = key;
    this.pendingPlay = false;
    this.update({
      isReady: false,
      isPlaying: false,
      isBuffering: false,
      currentTimeSec: 0,
      durationSec: 0,
      videoId: params.videoId ?? '',
      videoTitle: '',
      videoAuthor: '',
      thumbnailUrl: initialThumb,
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
        enablejsapi: 1,
        playsinline: 1,
        fs: 1,
      };
      if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
        playerVars.origin = window.location.origin;
      }
      if (params.listId) {
        playerVars.listType = 'playlist';
        playerVars.list = params.listId;
      }

      // Use official standard `https://www.youtube.com` host for reliable IFrame API postMessage
      // handshake and playlist playback (fixes youtube-nocookie Error 150/153 stalls).
      const playerConfig: {
        host: string;
        width: string;
        height: string;
        videoId?: string;
        playerVars: Record<string, string | number | undefined>;
        events: {
          onReady: () => void;
          onStateChange: (ev: { data: number }) => void;
          onError: (ev: { data: number }) => void;
        };
      } = {
        host: 'https://www.youtube.com',
        width: '100%',
        height: '100%',
        playerVars,
        events: {
          onReady: () => {
            if (this.hostElement !== container || this.activeKey !== key) return;
            this.update({ isReady: true, error: null });
            this.applyEffectiveVolume();
            this.syncMetadataFromPlayer();
            if (this.pendingPlay) {
              this.pendingPlay = false;
              this.play();
            }
          },
          onStateChange: (ev) => {
            const state = ev.data;
            // YT.PlayerState: UNSTARTED=-1, ENDED=0, PLAYING=1, PAUSED=2, BUFFERING=3, CUED=5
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
            } else if (state === 5 || state === -1) {
              this.syncMetadataFromPlayer();
            }
          },
          onError: (ev) => {
            this.pendingPlay = false;
            this.stopPolling();
            this.update({
              isPlaying: false,
              isBuffering: false,
              error: mapYouTubeError(ev.data),
            });
          },
        },
      };

      // Only pass videoId when explicitly present (avoids broken playlist-only URLs)
      if (params.videoId) {
        playerConfig.videoId = params.videoId;
      }

      this.player = new YT.Player(slot, playerConfig);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la API oficial de YouTube.';
      this.update({ isReady: false, error: msg });
    }
  }

  play(): boolean {
    if (!this.player) return false;
    if (!this.snapshot.isReady) {
      this.pendingPlay = true;
      return true;
    }
    try {
      this.player.playVideo();
      return true;
    } catch {
      return false;
    }
  }

  pause(): void {
    this.pendingPlay = false;
    if (!this.player || !this.snapshot.isReady) return;
    try {
      this.player.pauseVideo();
    } catch {
      // Ignore
    }
  }

  togglePlay(): boolean {
    if (!this.player || !this.snapshot.isReady) {
      if (this.player && !this.snapshot.isReady) {
        this.pendingPlay = true;
        return true;
      }
      return false;
    }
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
    this.pendingPlay = false;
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
      thumbnailUrl: null,
      isPlaylist: false,
      playlistLength: 0,
      playlistIndex: 0,
      error: null,
    });
  }
}

export const youtubeAdapter = new YouTubeAdapter();
