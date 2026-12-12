'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  buildSavedExternalItem,
  parseSpotifyUrl,
  parseYouTubeMusicUrl,
  resolveSpotifyUri,
  resolveYouTubeIds,
} from '@/domain/music-providers';
import {
  type AmbientCollectionId,
  type AmbientTrack,
  BUILTIN_AMBIENT_TRACKS,
  DEFAULT_MUSIC_PREFERENCES,
  type MusicPreferences,
  type MusicSource,
  type RepeatMode,
  type SavedExternalItem,
  type SpotifyAccountSession,
  type SpotifyConnectState,
  type SpotifyPlaylistSummary,
  type SpotifySavedTrack,
  type UnifiedPlaybackState,
  type UploadedTrackMeta,
  uploadedMetaToAmbientTrack,
} from '@/domain/music-types';
import { getOrCreateAmbientBlobUrl } from '@/services/ambient-synth';
import { ambientAudioEngine, type AmbientEngineSnapshot } from '@/services/music-engine';
import { spotifyAdapter, type SpotifyAdapterSnapshot } from '@/services/spotify-adapter';
import {
  disconnectSpotifyAccount,
  EMPTY_SPOTIFY_CONNECT,
  EMPTY_SPOTIFY_SESSION,
  fetchSpotifyConnectState,
  fetchSpotifyLibrary,
  fetchSpotifySession,
  sendSpotifyPlayerCommand,
} from '@/services/spotify-api-client';
import { youtubeAdapter, type YouTubeAdapterSnapshot } from '@/services/youtube-adapter';
import { useOverclockData } from '@/state/OverclockContext';
import {
  deleteAudioTrackBlob,
  generateCustomAudioId,
  loadAudioTrackBlob,
  loadMusicPreferences,
  probeAudioDuration,
  saveAudioTrackBlob,
  saveMusicPreferences,
  validateAudioFile,
} from '@/storage/music-db';

export interface MusicActionResult {
  ok: boolean;
  error?: string;
  item?: SavedExternalItem;
  trackId?: string;
}

export interface MusicContextValue {
  hydrated: boolean;
  prefs: MusicPreferences;
  allTracks: AmbientTrack[];
  filteredTracks: AmbientTrack[];
  queueTracks: AmbientTrack[];
  currentTrack: AmbientTrack;
  /** Unified provider-aware playback state & capabilities for MiniPlayer and /music. */
  playback: UnifiedPlaybackState;
  spotifyState: SpotifyAdapterSnapshot;
  youtubeState: YouTubeAdapterSnapshot;
  // Spotify OAuth + Web API Sync
  spotifyAccount: SpotifyAccountSession;
  spotifyConnect: SpotifyConnectState;
  spotifyPlaylists: SpotifyPlaylistSummary[];
  spotifySavedTracks: SpotifySavedTrack[];
  spotifyLibraryLoading: boolean;
  spotifyLibraryWarnings: string[];
  refreshSpotifySession: () => Promise<void>;
  refreshSpotifyLibrary: () => Promise<void>;
  refreshSpotifyConnect: () => Promise<void>;
  disconnectSpotify: () => Promise<void>;
  playSpotifySyncedItem: (opts: {
    uri: string;
    kind: 'playlist' | 'track' | 'album';
    title: string;
    externalUrl: string;
  }) => Promise<void>;
  isPlaying: boolean;
  isBuffering: boolean;
  isDucked: boolean;
  autoplayBlocked: boolean;
  playbackError: string | null;
  missingBlobTrackIds: Record<string, boolean>;
  totalUploadedBytes: number;
  // Dock registration for persistent iframes (prevents iframe reload across navigation)
  registerEmbedDock: (provider: 'spotify' | 'youtube', el: HTMLElement | null) => void;
  embedDocks: { spotify: HTMLElement | null; youtube: HTMLElement | null };
  // Source switching (enforces single active source)
  setActiveSource: (source: MusicSource) => void;
  // Unified provider-aware controls
  unifiedTogglePlay: () => Promise<void>;
  unifiedNext: () => Promise<void>;
  unifiedPrevious: () => Promise<void>;
  unifiedSeek: (seconds: number) => void;
  // Ambient / Personal Library controls
  playAmbient: (trackId?: string) => Promise<void>;
  pauseAmbient: () => void;
  toggleAmbientPlay: () => Promise<void>;
  selectAmbientTrack: (trackId: string, autoPlay?: boolean) => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seekAmbient: (seconds: number) => void;
  setCollection: (collection: AmbientCollectionId) => void;
  setMusicVolume: (volume: number) => void;
  toggleMusicMute: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  updateMusicPrefs: (patch: Partial<MusicPreferences>) => void;
  // Playback Queue
  addToQueue: (trackId: string) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  // Personal Library audio uploads (IndexedDB)
  uploadAudioTrack: (
    file: File,
    customTitle?: string,
    customArtist?: string,
  ) => Promise<MusicActionResult>;
  uploadMultipleAudioTracks: (files: File[]) => Promise<{ added: number; errors: string[] }>;
  deleteUploadedTrack: (trackId: string) => Promise<void>;
  // External providers (Spotify Embed & YouTube IFrame API)
  loadSpotifyUrl: (rawUrl: string, customTitle?: string) => MusicActionResult;
  loadYouTubeUrl: (rawUrl: string, customTitle?: string) => MusicActionResult;
  clearExternalActive: (provider: 'spotify' | 'youtube') => void;
  saveFavoriteItem: (item: SavedExternalItem) => void;
  removeFavoriteItem: (id: string) => void;
  activateFavoriteItem: (item: SavedExternalItem) => void;
  previewDucking: () => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

export function MusicProvider({ children }: { children: React.ReactNode }) {
  // Read ONLY alarmPlaying & showToast from OverclockDataContext (zero re-renders on timer ticks)
  const { alarmPlaying, showToast } = useOverclockData();

  const [hydrated, setHydrated] = useState(false);
  const [prefs, setPrefs] = useState<MusicPreferences>(() => ({ ...DEFAULT_MUSIC_PREFERENCES }));
  const [engineSnap, setEngineSnap] = useState<AmbientEngineSnapshot>(() =>
    ambientAudioEngine.getSnapshot(),
  );
  const [spotifySnap, setSpotifySnap] = useState<SpotifyAdapterSnapshot>(() =>
    spotifyAdapter.getSnapshot(),
  );
  const [youtubeSnap, setYoutubeSnap] = useState<YouTubeAdapterSnapshot>(() =>
    youtubeAdapter.getSnapshot(),
  );
  const [spotifyAccount, setSpotifyAccount] = useState<SpotifyAccountSession>(() => ({
    ...EMPTY_SPOTIFY_SESSION,
    loading: true,
  }));
  const [spotifyConnect, setSpotifyConnect] = useState<SpotifyConnectState>(EMPTY_SPOTIFY_CONNECT);
  const [spotifyPlaylists, setSpotifyPlaylists] = useState<SpotifyPlaylistSummary[]>([]);
  const [spotifySavedTracks, setSpotifySavedTracks] = useState<SpotifySavedTrack[]>([]);
  const [spotifyLibraryLoading, setSpotifyLibraryLoading] = useState(false);
  const [spotifyLibraryWarnings, setSpotifyLibraryWarnings] = useState<string[]>([]);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [missingBlobTrackIds, setMissingBlobTrackIds] = useState<Record<string, boolean>>({});
  const [previewingDuck, setPreviewingDuck] = useState(false);
  const [embedDocks, setEmbedDocks] = useState<{
    spotify: HTMLElement | null;
    youtube: HTMLElement | null;
  }>({ spotify: null, youtube: null });

  const prefsRef = useRef(prefs);
  const spotifyAccountRef = useRef(spotifyAccount);
  const spotifyConnectRef = useRef(spotifyConnect);
  const spotifyPreDuckVolumeRef = useRef<number | null>(null);
  // Holds ONLY the active uploaded track's Object URL to avoid loading entire library into memory
  const activeUploadUrlRef = useRef<{ id: string; url: string } | null>(null);
  const startupRestoreTriedRef = useRef(false);
  const duckPreviewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  useEffect(() => {
    spotifyAccountRef.current = spotifyAccount;
  }, [spotifyAccount]);

  useEffect(() => {
    spotifyConnectRef.current = spotifyConnect;
  }, [spotifyConnect]);

  const persistPrefs = useCallback((updater: (prev: MusicPreferences) => MusicPreferences) => {
    setPrefs((prev) => {
      const next = updater(prev);
      prefsRef.current = next;
      saveMusicPreferences(next);
      return next;
    });
  }, []);

  const revokeActiveUploadUrl = useCallback(() => {
    if (activeUploadUrlRef.current) {
      try {
        URL.revokeObjectURL(activeUploadUrlRef.current.url);
      } catch {
        // Ignore
      }
      activeUploadUrlRef.current = null;
    }
  }, []);

  // Subscribe to all 3 audio/provider engines
  useEffect(() => {
    const unsubAmbient = ambientAudioEngine.subscribe(setEngineSnap);
    const unsubSpotify = spotifyAdapter.subscribe(setSpotifySnap);
    const unsubYouTube = youtubeAdapter.subscribe(setYoutubeSnap);

    return () => {
      unsubAmbient();
      unsubSpotify();
      unsubYouTube();
      if (duckPreviewTimerRef.current) {
        clearTimeout(duckPreviewTimerRef.current);
        duckPreviewTimerRef.current = null;
      }
      revokeActiveUploadUrl();
    };
  }, [revokeActiveUploadUrl]);

  // Enforce single active source even if user clicks Play directly inside Spotify or YouTube iframes
  useEffect(() => {
    if (spotifySnap.isPlaying) {
      if (ambientAudioEngine.getSnapshot().isPlaying) {
        ambientAudioEngine.pause();
      }
      if (youtubeAdapter.getSnapshot().isPlaying) {
        youtubeAdapter.pause();
      }
      if (prefsRef.current.activeSource !== 'spotify') {
        persistPrefs((prev) => ({ ...prev, activeSource: 'spotify', enabled: false }));
      }
    }
  }, [spotifySnap.isPlaying, persistPrefs]);

  useEffect(() => {
    if (youtubeSnap.isPlaying) {
      if (ambientAudioEngine.getSnapshot().isPlaying) {
        ambientAudioEngine.pause();
      }
      if (spotifyAdapter.getSnapshot().isPlaying) {
        spotifyAdapter.pause();
      }
      if (prefsRef.current.activeSource !== 'youtube') {
        persistPrefs((prev) => ({ ...prev, activeSource: 'youtube', enabled: false }));
      }
    }
  }, [youtubeSnap.isPlaying, persistPrefs]);

  // Hydrate preferences from localStorage once on mount
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const loaded = loadMusicPreferences();
      prefsRef.current = loaded;
      ambientAudioEngine.setBaseVolume(loaded.volume);
      ambientAudioEngine.setMuted(loaded.muted);
      youtubeAdapter.setBaseVolume(loaded.volume);
      youtubeAdapter.setMuted(loaded.muted);
      setPrefs(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // --- SPOTIFY OAUTH & WEB API SYNC ---
  const refreshSpotifyConnect = useCallback(async () => {
    if (!spotifyAccountRef.current.connected) {
      setSpotifyConnect(EMPTY_SPOTIFY_CONNECT);
      return;
    }
    const next = await fetchSpotifyConnectState();
    setSpotifyConnect(next);
  }, []);

  const refreshSpotifyLibrary = useCallback(async () => {
    if (!spotifyAccountRef.current.connected) return;
    setSpotifyLibraryLoading(true);
    try {
      const lib = await fetchSpotifyLibrary();
      setSpotifyPlaylists(lib.playlists);
      setSpotifySavedTracks(lib.savedTracks);
      setSpotifyLibraryWarnings(lib.warnings);
      if (lib.error) showToast(`⚠ ${lib.error}`);
    } finally {
      setSpotifyLibraryLoading(false);
    }
  }, [showToast]);

  const refreshSpotifySession = useCallback(async () => {
    const session = await fetchSpotifySession();
    spotifyAccountRef.current = session;
    setSpotifyAccount(session);
    if (session.connected) {
      void fetchSpotifyConnectState().then(setSpotifyConnect);
      void (async () => {
        setSpotifyLibraryLoading(true);
        try {
          const lib = await fetchSpotifyLibrary();
          setSpotifyPlaylists(lib.playlists);
          setSpotifySavedTracks(lib.savedTracks);
          setSpotifyLibraryWarnings(lib.warnings);
        } finally {
          setSpotifyLibraryLoading(false);
        }
      })();
    } else {
      setSpotifyConnect(EMPTY_SPOTIFY_CONNECT);
      setSpotifyPlaylists([]);
      setSpotifySavedTracks([]);
      setSpotifyLibraryWarnings([]);
    }
  }, []);

  const disconnectSpotify = useCallback(async () => {
    await disconnectSpotifyAccount();
    const cleared: SpotifyAccountSession = {
      ...EMPTY_SPOTIFY_SESSION,
      configured: spotifyAccountRef.current.configured,
      redirectUri: spotifyAccountRef.current.redirectUri,
      loopbackWarning: spotifyAccountRef.current.loopbackWarning,
    };
    spotifyAccountRef.current = cleared;
    setSpotifyAccount(cleared);
    setSpotifyConnect(EMPTY_SPOTIFY_CONNECT);
    setSpotifyPlaylists([]);
    setSpotifySavedTracks([]);
    setSpotifyLibraryWarnings([]);
    showToast('Cuenta de Spotify desconectada.');
  }, [showToast]);

  // Check server-side HttpOnly Spotify session once on client mount
  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void refreshSpotifySession();
      }
    });
    return () => {
      active = false;
    };
  }, [hydrated, refreshSpotifySession]);

  // Poll live Spotify Connect playback state cleanly while connected & on Spotify source
  useEffect(() => {
    if (!hydrated || !spotifyAccount.connected || prefs.activeSource !== 'spotify') return;
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void fetchSpotifyConnectState().then(setSpotifyConnect);
    }, 3500);
    return () => clearInterval(id);
  }, [hydrated, spotifyAccount.connected, prefs.activeSource]);

  // Enrich active YouTube item with official public oEmbed metadata (title, channel, thumbnail)
  useEffect(() => {
    if (!hydrated || !prefs.activeYouTube?.embeddable || typeof fetch !== 'function') return;
    const url = prefs.activeYouTube.originalUrl;
    let cancelled = false;
    void fetch(`/api/youtube/oembed?url=${encodeURIComponent(url)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; title?: string; author?: string; thumbnailUrl?: string | null } | null) => {
        if (cancelled || !data?.ok) return;
        youtubeAdapter.applyExternalMetadata({
          title: data.title,
          author: data.author,
          thumbnailUrl: data.thumbnailUrl ?? null,
        });
      })
      .catch(() => {
        // Ignore offline/oEmbed errors; YouTube IFrame API will populate metadata directly
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, prefs.activeYouTube?.id, prefs.activeYouTube?.embeddable, prefs.activeYouTube?.originalUrl]);

  // Enforce single active source if Spotify Connect starts playing externally
  useEffect(() => {
    if (spotifyConnect.active && spotifyConnect.isPlaying && prefsRef.current.activeSource === 'spotify') {
      if (ambientAudioEngine.getSnapshot().isPlaying) ambientAudioEngine.pause();
      if (youtubeAdapter.getSnapshot().isPlaying) youtubeAdapter.pause();
    }
  }, [spotifyConnect.active, spotifyConnect.isPlaying]);

  const allTracks = useMemo<AmbientTrack[]>(() => {
    const uploaded = prefs.uploadedTracks.map(uploadedMetaToAmbientTrack);
    return [...BUILTIN_AMBIENT_TRACKS, ...uploaded];
  }, [prefs.uploadedTracks]);

  const filteredTracks = useMemo<AmbientTrack[]>(() => {
    if (prefs.selectedCollection === 'all') return allTracks;
    return allTracks.filter((t) => t.collection === prefs.selectedCollection);
  }, [allTracks, prefs.selectedCollection]);

  const queueTracks = useMemo<AmbientTrack[]>(() => {
    const byId = new Map(allTracks.map((t) => [t.id, t]));
    return prefs.queue
      .map((id) => byId.get(id))
      .filter((t): t is AmbientTrack => Boolean(t));
  }, [allTracks, prefs.queue]);

  const currentTrack = useMemo<AmbientTrack>(() => {
    return (
      allTracks.find((t) => t.id === prefs.selectedAmbientTrackId) ?? BUILTIN_AMBIENT_TRACKS[0]
    );
  }, [allTracks, prefs.selectedAmbientTrackId]);

  const totalUploadedBytes = useMemo(
    () => prefs.uploadedTracks.reduce((sum, t) => sum + (t.sizeBytes || 0), 0),
    [prefs.uploadedTracks],
  );

  // Resolve playable Object URL on demand for a single track (revoking prior upload URL)
  const resolveTrackUrl = useCallback(
    async (track: AmbientTrack): Promise<string | null> => {
      if (track.source === 'builtin') {
        return getOrCreateAmbientBlobUrl(track.synthProfile ?? 'midnight-drift');
      }

      if (activeUploadUrlRef.current?.id === track.id) {
        return activeUploadUrlRef.current.url;
      }

      const blob = await loadAudioTrackBlob(track.id);
      if (!blob) {
        setMissingBlobTrackIds((prev) => ({ ...prev, [track.id]: true }));
        return null;
      }

      revokeActiveUploadUrl();
      const url = URL.createObjectURL(blob);
      activeUploadUrlRef.current = { id: track.id, url };

      setMissingBlobTrackIds((prev) => {
        if (!prev[track.id]) return prev;
        const copy = { ...prev };
        delete copy[track.id];
        return copy;
      });
      return url;
    },
    [revokeActiveUploadUrl],
  );

  const playTrackInternal = useCallback(
    async (track: AmbientTrack, markEnabled = true) => {
      setLocalError(null);
      setAutoplayBlocked(false);

      // Pause external sources so only one source ever plays
      spotifyAdapter.pause();
      youtubeAdapter.pause();
      if (
        spotifyAccountRef.current.connected &&
        spotifyAccountRef.current.user?.isPremium &&
        spotifyConnectRef.current.active &&
        spotifyConnectRef.current.isPlaying
      ) {
        void sendSpotifyPlayerCommand({ action: 'pause' });
      }

      const url = await resolveTrackUrl(track);
      if (!url) {
        const msg = `Archivo no disponible para "${track.title}". Vuelve a subirlo o selecciona otra pista.`;
        setLocalError(msg);
        showToast(`⚠ ${msg}`);
        return;
      }

      // Loop single track if repeatMode === 'one' or built-in with queue empty and repeatMode !== 'off'
      const shouldLoop =
        prefsRef.current.repeatMode === 'one' ||
        (track.source === 'builtin' &&
          prefsRef.current.queue.length === 0 &&
          allTracks.length <= 1);

      const result = await ambientAudioEngine.play(url, shouldLoop);

      if (result.status === 'playing') {
        setAutoplayBlocked(false);
        setLocalError(null);
        if (markEnabled) {
          persistPrefs((prev) => ({
            ...prev,
            enabled: true,
            activeSource: 'ambient',
            selectedAmbientTrackId: track.id,
          }));
        }
      } else if (result.status === 'autoplay-blocked') {
        setAutoplayBlocked(true);
      } else {
        setLocalError(result.message);
        showToast(`⚠ ${result.message}`);
      }
    },
    [allTracks.length, persistPrefs, resolveTrackUrl, showToast],
  );

  // One-time startup playback restore if ambient music was enabled (respects browser autoplay)
  useEffect(() => {
    if (!hydrated || startupRestoreTriedRef.current) return;
    startupRestoreTriedRef.current = true;

    const current = prefsRef.current;
    if (current.enabled && current.activeSource === 'ambient') {
      const target =
        allTracks.find((t) => t.id === current.selectedAmbientTrackId) ?? BUILTIN_AMBIENT_TRACKS[0];
      void playTrackInternal(target, false);
    }
  }, [hydrated, allTracks, playTrackInternal]);

  // Pomodoro Alarm Ducking for Ambient, YouTube & active Premium Spotify Connect (never alters saved volume)
  useEffect(() => {
    const shouldDuck = (alarmPlaying || previewingDuck) && prefs.duckOnAlarm;
    ambientAudioEngine.setDucked(shouldDuck, prefs.duckRatio);
    youtubeAdapter.setDucked(shouldDuck, prefs.duckRatio);

    const spConn = spotifyConnectRef.current;
    const spAcct = spotifyAccountRef.current;
    if (
      spAcct.connected &&
      spAcct.user?.isPremium &&
      spConn.active &&
      spConn.device?.supportsVolume
    ) {
      if (shouldDuck && spotifyPreDuckVolumeRef.current === null) {
        const currentVol = spConn.device.volumePercent ?? Math.round(prefs.volume * 100);
        spotifyPreDuckVolumeRef.current = currentVol;
        const duckedPct = Math.max(0, Math.round(currentVol * prefs.duckRatio));
        void sendSpotifyPlayerCommand({ action: 'volume', volumePercent: duckedPct });
      } else if (!shouldDuck && spotifyPreDuckVolumeRef.current !== null) {
        const restorePct = spotifyPreDuckVolumeRef.current;
        spotifyPreDuckVolumeRef.current = null;
        void sendSpotifyPlayerCommand({ action: 'volume', volumePercent: restorePct });
      }
    }
  }, [alarmPlaying, previewingDuck, prefs.duckOnAlarm, prefs.duckRatio, prefs.volume]);

  // Next / Previous track resolution with Queue, Shuffle & Repeat support
  const pickNextTrack = useCallback(
    (direction: 1 | -1, consumeQueue = false): AmbientTrack | null => {
      if (direction === 1 && consumeQueue && prefsRef.current.queue.length > 0) {
        const nextId = prefsRef.current.queue[0];
        const queued = allTracks.find((t) => t.id === nextId);
        if (queued) {
          persistPrefs((prev) => ({ ...prev, queue: prev.queue.slice(1) }));
          return queued;
        }
      }

      const pool = filteredTracks.length > 0 ? filteredTracks : allTracks;
      if (pool.length === 0) return null;
      if (pool.length === 1) return pool[0];

      const currentIdx = pool.findIndex((t) => t.id === prefsRef.current.selectedAmbientTrackId);
      if (prefsRef.current.shuffle && pool.length > 2) {
        const candidates = pool.filter((_, i) => i !== currentIdx);
        return candidates[Math.floor(Math.random() * candidates.length)];
      }

      const baseIdx = currentIdx < 0 ? 0 : currentIdx;
      const rawNext = baseIdx + direction;
      if (prefsRef.current.repeatMode === 'off' && (rawNext >= pool.length || rawNext < 0)) {
        return null;
      }
      const nextIdx = (rawNext + pool.length) % pool.length;
      return pool[nextIdx];
    },
    [allTracks, filteredTracks, persistPrefs],
  );

  useEffect(() => {
    return ambientAudioEngine.onTrackEnded(() => {
      if (prefsRef.current.activeSource !== 'ambient') return;
      if (prefsRef.current.repeatMode === 'one') {
        const curr =
          allTracks.find((t) => t.id === prefsRef.current.selectedAmbientTrackId) ??
          BUILTIN_AMBIENT_TRACKS[0];
        void playTrackInternal(curr, true);
        return;
      }
      const next = pickNextTrack(1, true);
      if (!next) {
        persistPrefs((prev) => ({ ...prev, enabled: false }));
        return;
      }
      void playTrackInternal(next, true);
    });
  }, [allTracks, persistPrefs, pickNextTrack, playTrackInternal]);

  // --- DOCK REGISTRATION ---
  const registerEmbedDock = useCallback(
    (provider: 'spotify' | 'youtube', el: HTMLElement | null) => {
      setEmbedDocks((prev) => (prev[provider] === el ? prev : { ...prev, [provider]: el }));
    },
    [],
  );

  // --- SOURCE SWITCHING (SINGLE ACTIVE SOURCE) ---
  const setActiveSource = useCallback(
    (source: MusicSource) => {
      if (source !== 'ambient') {
        ambientAudioEngine.pause();
        setAutoplayBlocked(false);
      }
      if (source !== 'spotify') {
        spotifyAdapter.pause();
        if (
          spotifyAccountRef.current.connected &&
          spotifyAccountRef.current.user?.isPremium &&
          spotifyConnectRef.current.active &&
          spotifyConnectRef.current.isPlaying
        ) {
          void sendSpotifyPlayerCommand({ action: 'pause' });
        }
      }
      if (source !== 'youtube') {
        youtubeAdapter.pause();
      }
      setLocalError(null);
      persistPrefs((prev) => ({
        ...prev,
        activeSource: source,
        enabled: source === 'ambient' ? prev.enabled : false,
      }));
    },
    [persistPrefs],
  );

  // --- AMBIENT / PERSONAL LIBRARY CONTROLS ---
  const playAmbient = useCallback(
    async (trackId?: string) => {
      const targetId = trackId ?? prefsRef.current.selectedAmbientTrackId;
      const target = allTracks.find((t) => t.id === targetId) ?? BUILTIN_AMBIENT_TRACKS[0];
      await playTrackInternal(target, true);
    },
    [allTracks, playTrackInternal],
  );

  const pauseAmbient = useCallback(() => {
    ambientAudioEngine.pause();
    setAutoplayBlocked(false);
    persistPrefs((prev) => ({ ...prev, enabled: false }));
  }, [persistPrefs]);

  const toggleAmbientPlay = useCallback(async () => {
    if (ambientAudioEngine.getSnapshot().isPlaying) {
      pauseAmbient();
    } else {
      await playAmbient();
    }
  }, [pauseAmbient, playAmbient]);

  const selectAmbientTrack = useCallback(
    async (trackId: string, autoPlay = true) => {
      const target = allTracks.find((t) => t.id === trackId);
      if (!target) return;
      persistPrefs((prev) => ({
        ...prev,
        activeSource: 'ambient',
        selectedAmbientTrackId: target.id,
      }));
      if (autoPlay) {
        await playTrackInternal(target, true);
      } else {
        spotifyAdapter.pause();
        youtubeAdapter.pause();
      }
    },
    [allTracks, persistPrefs, playTrackInternal],
  );

  const nextTrack = useCallback(async () => {
    const next = pickNextTrack(1, true) ?? BUILTIN_AMBIENT_TRACKS[0];
    const shouldPlay = ambientAudioEngine.getSnapshot().isPlaying || prefsRef.current.enabled;
    await selectAmbientTrack(next.id, shouldPlay);
  }, [pickNextTrack, selectAmbientTrack]);

  const prevTrack = useCallback(async () => {
    const prev = pickNextTrack(-1, false) ?? BUILTIN_AMBIENT_TRACKS[0];
    const shouldPlay = ambientAudioEngine.getSnapshot().isPlaying || prefsRef.current.enabled;
    await selectAmbientTrack(prev.id, shouldPlay);
  }, [pickNextTrack, selectAmbientTrack]);

  const seekAmbient = useCallback((seconds: number) => {
    ambientAudioEngine.seek(seconds);
  }, []);

  const setCollection = useCallback(
    (collection: AmbientCollectionId) => {
      persistPrefs((prev) => ({ ...prev, selectedCollection: collection }));
    },
    [persistPrefs],
  );

  const setMusicVolume = useCallback(
    (volume: number) => {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.45));
      ambientAudioEngine.setBaseVolume(clamped);
      youtubeAdapter.setBaseVolume(clamped);
      if (
        prefsRef.current.activeSource === 'spotify' &&
        spotifyAccountRef.current.connected &&
        spotifyAccountRef.current.user?.isPremium &&
        spotifyConnectRef.current.active &&
        spotifyConnectRef.current.device?.supportsVolume
      ) {
        const pct = Math.round(clamped * 100);
        setSpotifyConnect((prev) =>
          prev.device ? { ...prev, device: { ...prev.device, volumePercent: pct } } : prev,
        );
        void sendSpotifyPlayerCommand({ action: 'volume', volumePercent: pct });
      }
      if (clamped > 0 && prefsRef.current.muted) {
        ambientAudioEngine.setMuted(false);
        youtubeAdapter.setMuted(false);
      }
      persistPrefs((prev) => ({
        ...prev,
        volume: clamped,
        muted: clamped <= 0.001,
      }));
    },
    [persistPrefs],
  );

  const toggleMusicMute = useCallback(() => {
    const nextMuted = !prefsRef.current.muted;
    ambientAudioEngine.setMuted(nextMuted);
    youtubeAdapter.setMuted(nextMuted);
    if (
      prefsRef.current.activeSource === 'spotify' &&
      spotifyAccountRef.current.connected &&
      spotifyAccountRef.current.user?.isPremium &&
      spotifyConnectRef.current.active &&
      spotifyConnectRef.current.device?.supportsVolume
    ) {
      const pct = nextMuted ? 0 : Math.round(prefsRef.current.volume * 100);
      void sendSpotifyPlayerCommand({ action: 'volume', volumePercent: pct });
    }
    persistPrefs((prev) => ({ ...prev, muted: nextMuted }));
  }, [persistPrefs]);

  const toggleShuffle = useCallback(() => {
    persistPrefs((prev) => ({ ...prev, shuffle: !prev.shuffle }));
  }, [persistPrefs]);

  const cycleRepeatMode = useCallback(() => {
    const order: RepeatMode[] = ['all', 'one', 'off'];
    persistPrefs((prev) => {
      const next = order[(order.indexOf(prev.repeatMode) + 1) % order.length];
      return { ...prev, repeatMode: next };
    });
  }, [persistPrefs]);

  const updateMusicPrefs = useCallback(
    (patch: Partial<MusicPreferences>) => {
      if (patch.volume !== undefined) {
        ambientAudioEngine.setBaseVolume(patch.volume);
        youtubeAdapter.setBaseVolume(patch.volume);
      }
      if (patch.muted !== undefined) {
        ambientAudioEngine.setMuted(patch.muted);
        youtubeAdapter.setMuted(patch.muted);
      }
      persistPrefs((prev) => ({ ...prev, ...patch }));
    },
    [persistPrefs],
  );

  // --- QUEUE MANAGEMENT ---
  const addToQueue = useCallback(
    (trackId: string) => {
      persistPrefs((prev) => ({ ...prev, queue: [...prev.queue, trackId] }));
      const track = allTracks.find((t) => t.id === trackId);
      if (track) showToast(`En cola: ${track.title}`);
    },
    [allTracks, persistPrefs, showToast],
  );

  const removeFromQueue = useCallback(
    (index: number) => {
      persistPrefs((prev) => ({
        ...prev,
        queue: prev.queue.filter((_, i) => i !== index),
      }));
    },
    [persistPrefs],
  );

  const moveQueueItem = useCallback(
    (fromIndex: number, toIndex: number) => {
      persistPrefs((prev) => {
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= prev.queue.length ||
          toIndex >= prev.queue.length ||
          fromIndex === toIndex
        ) {
          return prev;
        }
        const next = [...prev.queue];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return { ...prev, queue: next };
      });
    },
    [persistPrefs],
  );

  const clearQueue = useCallback(() => {
    persistPrefs((prev) => ({ ...prev, queue: [] }));
  }, [persistPrefs]);

  // --- PERSONAL LIBRARY UPLOADS ---
  const uploadAudioTrack = useCallback(
    async (
      file: File,
      customTitle?: string,
      customArtist?: string,
    ): Promise<MusicActionResult> => {
      const check = validateAudioFile(file);
      if (!check.ok) {
        showToast(`⚠ ${check.error}`);
        return { ok: false, error: check.error };
      }

      const id = generateCustomAudioId();
      const baseTitle = file.name.replace(/\.[^/.]+$/, '').trim().slice(0, 120);
      const title = customTitle?.trim() || baseTitle || 'Pista local';
      const artist = customArtist?.trim() || 'Audio local';

      try {
        await saveAudioTrackBlob(id, file);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'No se pudo guardar el archivo en IndexedDB.';
        showToast(`⚠ ${msg}`);
        return { ok: false, error: msg };
      }

      const durationSec = await probeAudioDuration(file);
      const meta: UploadedTrackMeta = {
        id,
        title,
        artist,
        mimeType: file.type || 'audio/mpeg',
        sizeBytes: file.size,
        durationSec,
        createdAt: new Date().toISOString(),
      };

      persistPrefs((prev) => ({
        ...prev,
        uploadedTracks: [...prev.uploadedTracks, meta],
      }));

      showToast(`Pista agregada: ${title}`);
      return { ok: true, trackId: id };
    },
    [persistPrefs, showToast],
  );

  const uploadMultipleAudioTracks = useCallback(
    async (files: File[]): Promise<{ added: number; errors: string[] }> => {
      let added = 0;
      const errors: string[] = [];
      for (const file of files) {
        const res = await uploadAudioTrack(file);
        if (res.ok) {
          added += 1;
        } else if (res.error) {
          errors.push(`${file.name}: ${res.error}`);
        }
      }
      return { added, errors };
    },
    [uploadAudioTrack],
  );

  const deleteUploadedTrack = useCallback(
    async (trackId: string): Promise<void> => {
      const wasSelected = prefsRef.current.selectedAmbientTrackId === trackId;
      if (wasSelected) {
        ambientAudioEngine.pause();
      }

      await deleteAudioTrackBlob(trackId);
      if (activeUploadUrlRef.current?.id === trackId) {
        revokeActiveUploadUrl();
      }

      setMissingBlobTrackIds((prev) => {
        if (!prev[trackId]) return prev;
        const copy = { ...prev };
        delete copy[trackId];
        return copy;
      });

      persistPrefs((prev) => {
        const nextUploads = prev.uploadedTracks.filter((t) => t.id !== trackId);
        const nextQueue = prev.queue.filter((qId) => qId !== trackId);
        const nextSelected =
          prev.selectedAmbientTrackId === trackId
            ? BUILTIN_AMBIENT_TRACKS[0].id
            : prev.selectedAmbientTrackId;
        return {
          ...prev,
          uploadedTracks: nextUploads,
          queue: nextQueue,
          selectedAmbientTrackId: nextSelected,
          enabled: wasSelected ? false : prev.enabled,
        };
      });

      showToast('Pista eliminada.');
    },
    [persistPrefs, revokeActiveUploadUrl, showToast],
  );

  // --- EXTERNAL PROVIDERS ---
  const loadSpotifyUrl = useCallback(
    (rawUrl: string, customTitle?: string): MusicActionResult => {
      const parsed = parseSpotifyUrl(rawUrl);
      if (!parsed.ok) {
        showToast(`⚠ ${parsed.error}`);
        return { ok: false, error: parsed.error };
      }

      ambientAudioEngine.pause();
      youtubeAdapter.pause();
      setAutoplayBlocked(false);

      const item = buildSavedExternalItem('spotify', parsed, customTitle);
      persistPrefs((prev) => ({
        ...prev,
        activeSource: 'spotify',
        activeSpotify: item,
        enabled: false,
      }));

      showToast(`Spotify cargado: ${item.title}`);
      return { ok: true, item };
    },
    [persistPrefs, showToast],
  );

  const loadYouTubeUrl = useCallback(
    (rawUrl: string, customTitle?: string): MusicActionResult => {
      const parsed = parseYouTubeMusicUrl(rawUrl);
      if (!parsed.ok) {
        showToast(`⚠ ${parsed.error}`);
        return { ok: false, error: parsed.error };
      }

      ambientAudioEngine.pause();
      spotifyAdapter.pause();
      setAutoplayBlocked(false);

      const item = buildSavedExternalItem('youtube', parsed, customTitle);
      persistPrefs((prev) => ({
        ...prev,
        activeSource: 'youtube',
        activeYouTube: item,
        enabled: false,
      }));

      showToast(
        item.embeddable
          ? `YouTube Music cargado: ${item.title}`
          : 'Enlace cargado con apertura externa en YouTube Music.',
      );
      return { ok: true, item };
    },
    [persistPrefs, showToast],
  );

  const clearExternalActive = useCallback(
    (provider: 'spotify' | 'youtube') => {
      if (provider === 'spotify') spotifyAdapter.destroy();
      if (provider === 'youtube') youtubeAdapter.destroy();
      persistPrefs((prev) => ({
        ...prev,
        activeSpotify: provider === 'spotify' ? null : prev.activeSpotify,
        activeYouTube: provider === 'youtube' ? null : prev.activeYouTube,
      }));
    },
    [persistPrefs],
  );

  const saveFavoriteItem = useCallback(
    (item: SavedExternalItem) => {
      const exists = prefsRef.current.favorites.some(
        (f) => f.provider === item.provider && f.originalUrl === item.originalUrl,
      );
      if (exists) {
        showToast('Este enlace ya está en tus favoritos.');
        return;
      }
      persistPrefs((prev) => ({
        ...prev,
        favorites: [item, ...prev.favorites],
      }));
      showToast(`Guardado en favoritos: ${item.title}`);
    },
    [persistPrefs, showToast],
  );

  const removeFavoriteItem = useCallback(
    (id: string) => {
      persistPrefs((prev) => ({
        ...prev,
        favorites: prev.favorites.filter((f) => f.id !== id),
      }));
      showToast('Eliminado de favoritos.');
    },
    [persistPrefs, showToast],
  );

  const activateFavoriteItem = useCallback(
    (item: SavedExternalItem) => {
      ambientAudioEngine.pause();
      if (item.provider === 'spotify') youtubeAdapter.pause();
      if (item.provider === 'youtube') spotifyAdapter.pause();
      setAutoplayBlocked(false);
      persistPrefs((prev) => ({
        ...prev,
        activeSource: item.provider,
        activeSpotify: item.provider === 'spotify' ? item : prev.activeSpotify,
        activeYouTube: item.provider === 'youtube' ? item : prev.activeYouTube,
        enabled: false,
      }));
      showToast(`Activado: ${item.title}`);
    },
    [persistPrefs, showToast],
  );

  const previewDucking = useCallback(() => {
    if (duckPreviewTimerRef.current) clearTimeout(duckPreviewTimerRef.current);
    setPreviewingDuck(true);
    showToast('Probando atenuación de alarma (2.5s)...');
    duckPreviewTimerRef.current = setTimeout(() => {
      setPreviewingDuck(false);
      duckPreviewTimerRef.current = null;
    }, 2500);
  }, [showToast]);

  const playSpotifySyncedItem = useCallback(
    async (opts: {
      uri: string;
      kind: 'playlist' | 'track' | 'album';
      title: string;
      externalUrl: string;
    }) => {
      ambientAudioEngine.pause();
      youtubeAdapter.pause();
      setAutoplayBlocked(false);

      const acct = spotifyAccountRef.current;
      const conn = spotifyConnectRef.current;

      // If connected with Premium & an active Spotify Connect device, trigger Web API playback directly
      if (acct.connected && acct.user?.isPremium && conn.active) {
        const res = await sendSpotifyPlayerCommand(
          opts.kind === 'track'
            ? { action: 'play', uris: [opts.uri] }
            : { action: 'play', contextUri: opts.uri },
        );
        if (res.ok) {
          persistPrefs((prev) => ({ ...prev, activeSource: 'spotify', enabled: false }));
          showToast(`Reproduciendo en ${conn.device?.name ?? 'Spotify'}: ${opts.title}`);
          setTimeout(() => void refreshSpotifyConnect(), 450);
          return;
        }
        if (res.error) {
          showToast(`⚠ ${res.error}`);
        }
      }

      // Fallback cleanly to official persistent Spotify Embed
      loadSpotifyUrl(opts.externalUrl, opts.title);
    },
    [loadSpotifyUrl, persistPrefs, refreshSpotifyConnect, showToast],
  );

  // --- UNIFIED PROVIDER-AWARE STATE & CONTROLS ---
  const playback = useMemo<UnifiedPlaybackState>(() => {
    if (prefs.activeSource === 'spotify') {
      // Mode A: Connected Spotify Account with active Spotify Connect device (real Web API metadata + controls)
      if (spotifyAccount.connected && spotifyConnect.active) {
        const isPremium = Boolean(spotifyAccount.user?.isPremium);
        const supportsVol = Boolean(isPremium && spotifyConnect.device?.supportsVolume);
        const statusLabel = spotifyConnect.error
          ? 'error'
          : spotifyConnect.isPlaying
            ? 'playing'
            : 'paused';
        return {
          isPlaying: spotifyConnect.isPlaying,
          isBuffering: false,
          isReady: true,
          statusLabel,
          currentTimeSec: spotifyConnect.currentTimeSec,
          durationSec: spotifyConnect.durationSec,
          trackTitle: spotifyConnect.trackTitle || 'Spotify Connect',
          trackArtist:
            spotifyConnect.trackArtist || spotifyConnect.albumName || 'Spotify',
          trackSubtitle: spotifyConnect.device?.name
            ? `${spotifyConnect.trackArtist || 'Spotify'} · ${spotifyConnect.device.name}`
            : spotifyConnect.trackArtist || 'Spotify Connect',
          artworkUrl: spotifyConnect.artworkUrl,
          activeDeviceName: spotifyConnect.device?.name,
          playlistLength: 0,
          playlistIndex: 0,
          error: spotifyConnect.error,
          capabilities: {
            canPlayPause: isPremium,
            canPrevNext: isPremium,
            canSeek: isPremium && spotifyConnect.durationSec > 0,
            canVolume: supportsVol,
            canShuffle: false,
            canRepeat: false,
            prevNextReason: isPremium
              ? undefined
              : 'Spotify Web API requiere cuenta Spotify Premium para controlar reproducción.',
            volumeReason: !isPremium
              ? 'Spotify Web API requiere cuenta Spotify Premium para ajustar volumen.'
              : 'El dispositivo Spotify activo no permite control remoto de volumen.',
          },
        };
      }

      // Mode B: Official Persistent Spotify Embed (honest Embed API capabilities)
      const active = prefs.activeSpotify;
      const hasUri = Boolean(active && resolveSpotifyUri(active));
      const statusLabel = spotifySnap.error
        ? 'error'
        : spotifySnap.isBuffering
          ? 'buffering'
          : spotifySnap.isPlaying
            ? 'playing'
            : hasUri && spotifySnap.isReady
              ? 'paused'
              : 'idle';
      return {
        isPlaying: spotifySnap.isPlaying,
        isBuffering: spotifySnap.isBuffering,
        isReady: hasUri && spotifySnap.isReady,
        statusLabel,
        currentTimeSec: spotifySnap.currentTimeSec,
        durationSec: spotifySnap.durationSec,
        trackTitle: active?.title ?? 'Sin enlace Spotify',
        trackArtist: active ? `Spotify · ${active.kind}` : 'Conecta tu cuenta o pega una URL',
        trackSubtitle: active ? `Spotify · ${active.kind}` : 'Pega una URL en Música',
        artworkUrl: null,
        playlistLength: 0,
        playlistIndex: 0,
        error: spotifySnap.error,
        capabilities: {
          canPlayPause: hasUri && spotifySnap.isReady,
          canPrevNext: false,
          canSeek: hasUri && spotifySnap.isReady && spotifySnap.durationSec > 0,
          canVolume: false,
          canShuffle: false,
          canRepeat: false,
          prevNextReason:
            'Spotify Embed no expone Anterior/Siguiente. Conecta tu cuenta Spotify Premium (SYNC WITH SPOTIFY) con un dispositivo activo para control completo.',
          volumeReason:
            'Spotify Embed no expone control externo de volumen. Usa el control dentro del reproductor o conecta tu cuenta Spotify Premium.',
        },
      };
    }

    if (prefs.activeSource === 'youtube') {
      const active = prefs.activeYouTube;
      const ids = active ? resolveYouTubeIds(active) : {};
      const isEmbed = Boolean(active?.embeddable && (ids.videoId || ids.listId));
      const isPlaylist = Boolean(ids.listId || youtubeSnap.isPlaylist);
      const liveVideoId = youtubeSnap.videoId || ids.videoId || '';
      const artworkUrl =
        youtubeSnap.thumbnailUrl ||
        (liveVideoId
          ? `https://i.ytimg.com/vi/${encodeURIComponent(liveVideoId)}/hqdefault.jpg`
          : null);
      const statusLabel = youtubeSnap.error
        ? 'error'
        : youtubeSnap.isBuffering
          ? 'buffering'
          : youtubeSnap.isPlaying
            ? 'playing'
            : isEmbed && youtubeSnap.isReady
              ? 'paused'
              : 'idle';
      return {
        isPlaying: youtubeSnap.isPlaying,
        isBuffering: youtubeSnap.isBuffering,
        isReady: isEmbed && youtubeSnap.isReady,
        statusLabel,
        currentTimeSec: youtubeSnap.currentTimeSec,
        durationSec: youtubeSnap.durationSec,
        trackTitle: youtubeSnap.videoTitle || active?.title || 'Sin enlace YouTube',
        trackArtist:
          youtubeSnap.videoAuthor ||
          (active ? (active.embeddable ? 'YouTube Music' : 'Requiere apertura externa') : 'Pega una URL en Música'),
        trackSubtitle: active
          ? active.embeddable
            ? youtubeSnap.videoAuthor || (isPlaylist ? 'Playlist de YouTube' : 'YouTube Music')
            : 'Requiere apertura externa'
          : 'Pega una URL en Música',
        artworkUrl,
        playlistLength: youtubeSnap.playlistLength,
        playlistIndex: youtubeSnap.playlistIndex,
        error: youtubeSnap.error,
        capabilities: {
          canPlayPause: isEmbed && youtubeSnap.isReady,
          canPrevNext: isEmbed && youtubeSnap.isReady && isPlaylist,
          canSeek: isEmbed && youtubeSnap.isReady && youtubeSnap.durationSec > 0,
          canVolume: isEmbed && youtubeSnap.isReady,
          canShuffle: false,
          canRepeat: false,
          prevNextReason: isEmbed
            ? 'Anterior/Siguiente disponible solo en playlists de YouTube.'
            : 'Este enlace requiere apertura externa en YouTube Music.',
        },
      };
    }

    // Default: OVERCLOCK Ambient & Personal Music Library
    const ambientErr = localError ?? engineSnap.error;
    const statusLabel = ambientErr
      ? 'error'
      : engineSnap.isBuffering
        ? 'buffering'
        : engineSnap.isPlaying
          ? 'playing'
          : 'paused';
    return {
      isPlaying: engineSnap.isPlaying,
      isBuffering: engineSnap.isBuffering,
      isReady: true,
      statusLabel,
      currentTimeSec: engineSnap.currentTimeSec,
      durationSec: engineSnap.durationSec || currentTrack.durationSec,
      trackTitle: currentTrack.title,
      trackArtist: currentTrack.artist,
      trackSubtitle: currentTrack.artist,
      artworkUrl: null,
      playlistLength: allTracks.length,
      playlistIndex: Math.max(0, allTracks.findIndex((t) => t.id === currentTrack.id)),
      error: ambientErr,
      capabilities: {
        canPlayPause: true,
        canPrevNext: true,
        canSeek: (engineSnap.durationSec || currentTrack.durationSec) > 0,
        canVolume: true,
        canShuffle: true,
        canRepeat: true,
      },
    };
  }, [
    prefs.activeSource,
    prefs.activeSpotify,
    prefs.activeYouTube,
    spotifyAccount,
    spotifyConnect,
    spotifySnap,
    youtubeSnap,
    engineSnap,
    currentTrack,
    allTracks,
    localError,
  ]);

  const unifiedTogglePlay = useCallback(async () => {
    const src = prefsRef.current.activeSource;
    if (src === 'spotify') {
      if (spotifyAccountRef.current.connected && spotifyConnectRef.current.active) {
        const nextAction = spotifyConnectRef.current.isPlaying ? 'pause' : 'play';
        const res = await sendSpotifyPlayerCommand({ action: nextAction });
        if (res.ok) {
          setSpotifyConnect((prev) => ({ ...prev, isPlaying: nextAction === 'play' }));
          setTimeout(() => void refreshSpotifyConnect(), 400);
        } else if (res.error) {
          showToast(`⚠ ${res.error}`);
        }
        return;
      }
      spotifyAdapter.togglePlay();
      return;
    }
    if (src === 'youtube') {
      youtubeAdapter.togglePlay();
      return;
    }
    if (autoplayBlocked) {
      await playAmbient();
    } else {
      await toggleAmbientPlay();
    }
  }, [autoplayBlocked, playAmbient, refreshSpotifyConnect, showToast, toggleAmbientPlay]);

  const unifiedNext = useCallback(async () => {
    const src = prefsRef.current.activeSource;
    if (src === 'spotify') {
      if (spotifyAccountRef.current.connected && spotifyConnectRef.current.active) {
        const res = await sendSpotifyPlayerCommand({ action: 'next' });
        if (res.ok) {
          setTimeout(() => void refreshSpotifyConnect(), 450);
        } else if (res.error) {
          showToast(`⚠ ${res.error}`);
        }
      }
      return;
    }
    if (src === 'youtube') {
      youtubeAdapter.next();
      return;
    }
    if (src === 'ambient') {
      await nextTrack();
    }
  }, [nextTrack, refreshSpotifyConnect, showToast]);

  const unifiedPrevious = useCallback(async () => {
    const src = prefsRef.current.activeSource;
    if (src === 'spotify') {
      if (spotifyAccountRef.current.connected && spotifyConnectRef.current.active) {
        const res = await sendSpotifyPlayerCommand({ action: 'previous' });
        if (res.ok) {
          setTimeout(() => void refreshSpotifyConnect(), 450);
        } else if (res.error) {
          showToast(`⚠ ${res.error}`);
        }
      }
      return;
    }
    if (src === 'youtube') {
      youtubeAdapter.previous();
      return;
    }
    if (src === 'ambient') {
      await prevTrack();
    }
  }, [prevTrack, refreshSpotifyConnect, showToast]);

  const unifiedSeek = useCallback(
    (seconds: number) => {
      const src = prefsRef.current.activeSource;
      if (src === 'spotify') {
        if (spotifyAccountRef.current.connected && spotifyConnectRef.current.active) {
          const clamped = Math.max(0, Math.floor(seconds));
          setSpotifyConnect((prev) => ({ ...prev, currentTimeSec: clamped }));
          void sendSpotifyPlayerCommand({ action: 'seek', positionMs: clamped * 1000 });
          return;
        }
        spotifyAdapter.seek(seconds);
        return;
      }
      if (src === 'youtube') {
        youtubeAdapter.seek(seconds);
        return;
      }
      ambientAudioEngine.seek(seconds);
    },
    [],
  );

  const value = useMemo<MusicContextValue>(
    () => ({
      hydrated,
      prefs,
      allTracks,
      filteredTracks,
      queueTracks,
      currentTrack,
      playback,
      spotifyState: spotifySnap,
      youtubeState: youtubeSnap,
      spotifyAccount,
      spotifyConnect,
      spotifyPlaylists,
      spotifySavedTracks,
      spotifyLibraryLoading,
      spotifyLibraryWarnings,
      refreshSpotifySession,
      refreshSpotifyLibrary,
      refreshSpotifyConnect,
      disconnectSpotify,
      playSpotifySyncedItem,
      isPlaying: playback.isPlaying,
      isBuffering: playback.isBuffering,
      isDucked: engineSnap.isDucked,
      autoplayBlocked,
      playbackError: playback.error,
      missingBlobTrackIds,
      totalUploadedBytes,
      registerEmbedDock,
      embedDocks,
      setActiveSource,
      unifiedTogglePlay,
      unifiedNext,
      unifiedPrevious,
      unifiedSeek,
      playAmbient,
      pauseAmbient,
      toggleAmbientPlay,
      selectAmbientTrack,
      nextTrack,
      prevTrack,
      seekAmbient,
      setCollection,
      setMusicVolume,
      toggleMusicMute,
      toggleShuffle,
      cycleRepeatMode,
      updateMusicPrefs,
      addToQueue,
      removeFromQueue,
      moveQueueItem,
      clearQueue,
      uploadAudioTrack,
      uploadMultipleAudioTracks,
      deleteUploadedTrack,
      loadSpotifyUrl,
      loadYouTubeUrl,
      clearExternalActive,
      saveFavoriteItem,
      removeFavoriteItem,
      activateFavoriteItem,
      previewDucking,
    }),
    [
      hydrated,
      prefs,
      allTracks,
      filteredTracks,
      queueTracks,
      currentTrack,
      playback,
      spotifySnap,
      youtubeSnap,
      spotifyAccount,
      spotifyConnect,
      spotifyPlaylists,
      spotifySavedTracks,
      spotifyLibraryLoading,
      spotifyLibraryWarnings,
      refreshSpotifySession,
      refreshSpotifyLibrary,
      refreshSpotifyConnect,
      disconnectSpotify,
      playSpotifySyncedItem,
      engineSnap.isDucked,
      autoplayBlocked,
      missingBlobTrackIds,
      totalUploadedBytes,
      registerEmbedDock,
      embedDocks,
      setActiveSource,
      unifiedTogglePlay,
      unifiedNext,
      unifiedPrevious,
      unifiedSeek,
      playAmbient,
      pauseAmbient,
      toggleAmbientPlay,
      selectAmbientTrack,
      nextTrack,
      prevTrack,
      seekAmbient,
      setCollection,
      setMusicVolume,
      toggleMusicMute,
      toggleShuffle,
      cycleRepeatMode,
      updateMusicPrefs,
      addToQueue,
      removeFromQueue,
      moveQueueItem,
      clearQueue,
      uploadAudioTrack,
      uploadMultipleAudioTracks,
      deleteUploadedTrack,
      loadSpotifyUrl,
      loadYouTubeUrl,
      clearExternalActive,
      saveFavoriteItem,
      removeFavoriteItem,
      activateFavoriteItem,
      previewDucking,
    ],
  );

  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
}

export function useMusic(): MusicContextValue {
  const ctx = useContext(MusicContext);
  if (!ctx) {
    throw new Error('useMusic must be used within a MusicProvider');
  }
  return ctx;
}
