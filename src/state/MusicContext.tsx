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
} from '@/domain/music-providers';
import {
  type AmbientCollectionId,
  type AmbientTrack,
  BUILTIN_AMBIENT_TRACKS,
  DEFAULT_MUSIC_PREFERENCES,
  type MusicPreferences,
  type MusicSource,
  type SavedExternalItem,
  type UploadedTrackMeta,
  uploadedMetaToAmbientTrack,
} from '@/domain/music-types';
import { getOrCreateAmbientBlobUrl } from '@/services/ambient-synth';
import { ambientAudioEngine, type AmbientEngineSnapshot } from '@/services/music-engine';
import { useOverclockData } from '@/state/OverclockContext';
import {
  deleteAudioTrackBlob,
  generateCustomAudioId,
  loadAudioTrackBlob,
  loadMusicPreferences,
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
  currentTrack: AmbientTrack;
  isPlaying: boolean;
  isBuffering: boolean;
  isDucked: boolean;
  autoplayBlocked: boolean;
  playbackError: string | null;
  missingBlobTrackIds: Record<string, boolean>;
  // Source switching (enforces single active source)
  setActiveSource: (source: MusicSource) => void;
  // Ambient controls
  playAmbient: (trackId?: string) => Promise<void>;
  pauseAmbient: () => void;
  toggleAmbientPlay: () => Promise<void>;
  selectAmbientTrack: (trackId: string, autoPlay?: boolean) => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  setCollection: (collection: AmbientCollectionId) => void;
  setMusicVolume: (volume: number) => void;
  toggleMusicMute: () => void;
  toggleShuffle: () => void;
  updateMusicPrefs: (patch: Partial<MusicPreferences>) => void;
  // User audio uploads (IndexedDB)
  uploadAudioTrack: (file: File, customTitle?: string, customArtist?: string) => Promise<MusicActionResult>;
  deleteUploadedTrack: (trackId: string) => Promise<void>;
  // External providers (Spotify Embed & YouTube Music)
  loadSpotifyUrl: (rawUrl: string, customTitle?: string) => MusicActionResult;
  loadYouTubeUrl: (rawUrl: string, customTitle?: string) => MusicActionResult;
  clearExternalActive: (provider: 'spotify' | 'youtube') => void;
  saveFavoriteItem: (item: SavedExternalItem) => void;
  removeFavoriteItem: (id: string) => void;
  activateFavoriteItem: (item: SavedExternalItem) => void;
  // Ducking preview helper
  previewDucking: () => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

export function MusicProvider({ children }: { children: React.ReactNode }) {
  // Read ONLY alarmPlaying & showToast from OverclockDataContext (zero re-renders on timer ticks!)
  const { alarmPlaying, showToast } = useOverclockData();

  const [hydrated, setHydrated] = useState(false);
  const [prefs, setPrefs] = useState<MusicPreferences>(() => ({ ...DEFAULT_MUSIC_PREFERENCES }));
  const [engineSnap, setEngineSnap] = useState<AmbientEngineSnapshot>(() =>
    ambientAudioEngine.getSnapshot(),
  );
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [missingBlobTrackIds, setMissingBlobTrackIds] = useState<Record<string, boolean>>({});
  const [previewingDuck, setPreviewingDuck] = useState(false);

  const prefsRef = useRef(prefs);
  const uploadedUrlsRef = useRef<Record<string, string>>({});
  const startupRestoreTriedRef = useRef(false);
  const duckPreviewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  const persistPrefs = useCallback((updater: (prev: MusicPreferences) => MusicPreferences) => {
    setPrefs((prev) => {
      const next = updater(prev);
      prefsRef.current = next;
      saveMusicPreferences(next);
      return next;
    });
  }, []);

  // Subscribe to singleton AmbientAudioEngine
  useEffect(() => {
    const urls = uploadedUrlsRef.current;
    const unsub = ambientAudioEngine.subscribe(setEngineSnap);
    return () => {
      unsub();
      if (duckPreviewTimerRef.current) {
        clearTimeout(duckPreviewTimerRef.current);
        duckPreviewTimerRef.current = null;
      }
      Object.values(urls).forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // Ignore
        }
      });
    };
  }, []);

  // Hydrate preferences from localStorage once on mount
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const loaded = loadMusicPreferences();
      prefsRef.current = loaded;
      ambientAudioEngine.setBaseVolume(loaded.volume);
      ambientAudioEngine.setMuted(loaded.muted);
      setPrefs(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const allTracks = useMemo<AmbientTrack[]>(() => {
    const uploaded = prefs.uploadedTracks.map(uploadedMetaToAmbientTrack);
    return [...BUILTIN_AMBIENT_TRACKS, ...uploaded];
  }, [prefs.uploadedTracks]);

  const filteredTracks = useMemo<AmbientTrack[]>(() => {
    if (prefs.selectedCollection === 'all') return allTracks;
    return allTracks.filter((t) => t.collection === prefs.selectedCollection);
  }, [allTracks, prefs.selectedCollection]);

  const currentTrack = useMemo<AmbientTrack>(() => {
    return (
      allTracks.find((t) => t.id === prefs.selectedAmbientTrackId) ?? BUILTIN_AMBIENT_TRACKS[0]
    );
  }, [allTracks, prefs.selectedAmbientTrackId]);

  // Resolve playable Object URL for any track (synthesizes CC0 WAV for built-in, loads IndexedDB blob for uploads)
  const resolveTrackUrl = useCallback(async (track: AmbientTrack): Promise<string | null> => {
    if (track.source === 'builtin') {
      return getOrCreateAmbientBlobUrl(track.synthProfile ?? 'midnight-drift');
    }

    const cached = uploadedUrlsRef.current[track.id];
    if (cached) return cached;

    const blob = await loadAudioTrackBlob(track.id);
    if (!blob) {
      setMissingBlobTrackIds((prev) => ({ ...prev, [track.id]: true }));
      return null;
    }
    const url = URL.createObjectURL(blob);
    uploadedUrlsRef.current[track.id] = url;
    setMissingBlobTrackIds((prev) => {
      if (!prev[track.id]) return prev;
      const copy = { ...prev };
      delete copy[track.id];
      return copy;
    });
    return url;
  }, []);

  // Hydrate uploaded track blobs presence check after hydration
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    const uploaded = prefs.uploadedTracks;

    const syncUploaded = async () => {
      const neededIds = new Set(uploaded.map((u) => u.id));
      for (const existingId of Object.keys(uploadedUrlsRef.current)) {
        if (!neededIds.has(existingId)) {
          try {
            URL.revokeObjectURL(uploadedUrlsRef.current[existingId]);
          } catch {
            // Ignore
          }
          delete uploadedUrlsRef.current[existingId];
        }
      }

      const missing: Record<string, boolean> = {};
      for (const item of uploaded) {
        if (uploadedUrlsRef.current[item.id]) continue;
        const blob = await loadAudioTrackBlob(item.id);
        if (cancelled) return;
        if (blob) {
          uploadedUrlsRef.current[item.id] = URL.createObjectURL(blob);
        } else {
          missing[item.id] = true;
        }
      }
      if (!cancelled) {
        setMissingBlobTrackIds(missing);
      }
    };

    void syncUploaded();
    return () => {
      cancelled = true;
    };
  }, [hydrated, prefs.uploadedTracks]);

  const playTrackInternal = useCallback(
    async (track: AmbientTrack, markEnabled = true) => {
      setLocalError(null);
      setAutoplayBlocked(false);

      const url = await resolveTrackUrl(track);
      if (!url) {
        const msg = `Archivo no disponible para "${track.title}". Vuelve a subirlo o selecciona otra pista.`;
        setLocalError(msg);
        showToast(`⚠ ${msg}`);
        return;
      }

      // Built-in ambient loops seamlessly; uploaded tracks play sequentially if multiple tracks exist
      const shouldLoop = track.source === 'builtin' || allTracks.length <= 1;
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

  // One-time startup playback restore if music was enabled on last visit (respects browser autoplay)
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

  // Pomodoro Alarm Ducking — smooth volume reduction during completion alarm, clean restore after.
  // Never mutates user's persisted `prefs.volume` and never alters Pomodoro alarm volume.
  useEffect(() => {
    const shouldDuck = (alarmPlaying || previewingDuck) && prefs.duckOnAlarm;
    ambientAudioEngine.setDucked(shouldDuck, prefs.duckRatio);
  }, [alarmPlaying, previewingDuck, prefs.duckOnAlarm, prefs.duckRatio]);

  // Advance to next track when an uploaded non-looping track finishes
  const pickNextTrack = useCallback(
    (direction: 1 | -1): AmbientTrack => {
      const pool = filteredTracks.length > 0 ? filteredTracks : allTracks;
      if (pool.length <= 1) return pool[0] ?? BUILTIN_AMBIENT_TRACKS[0];

      const currentIdx = pool.findIndex((t) => t.id === prefsRef.current.selectedAmbientTrackId);
      if (prefsRef.current.shuffle && pool.length > 2) {
        const candidates = pool.filter((_, i) => i !== currentIdx);
        return candidates[Math.floor(Math.random() * candidates.length)];
      }
      const baseIdx = currentIdx < 0 ? 0 : currentIdx;
      const nextIdx = (baseIdx + direction + pool.length) % pool.length;
      return pool[nextIdx];
    },
    [allTracks, filteredTracks],
  );

  useEffect(() => {
    return ambientAudioEngine.onTrackEnded(() => {
      if (prefsRef.current.activeSource !== 'ambient') return;
      const next = pickNextTrack(1);
      void playTrackInternal(next, true);
    });
  }, [pickNextTrack, playTrackInternal]);

  // --- PUBLIC ACTIONS ---

  /** Enforces single active source: pauses ambient whenever switching to Spotify or YouTube. */
  const setActiveSource = useCallback(
    (source: MusicSource) => {
      if (source !== 'ambient') {
        ambientAudioEngine.pause();
        setAutoplayBlocked(false);
      }
      setLocalError(null);
      persistPrefs((prev) => ({
        ...prev,
        activeSource: source,
      }));
    },
    [persistPrefs],
  );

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
      }
    },
    [allTracks, persistPrefs, playTrackInternal],
  );

  const nextTrack = useCallback(async () => {
    const next = pickNextTrack(1);
    const shouldPlay = ambientAudioEngine.getSnapshot().isPlaying || prefsRef.current.enabled;
    await selectAmbientTrack(next.id, shouldPlay);
  }, [pickNextTrack, selectAmbientTrack]);

  const prevTrack = useCallback(async () => {
    const prev = pickNextTrack(-1);
    const shouldPlay = ambientAudioEngine.getSnapshot().isPlaying || prefsRef.current.enabled;
    await selectAmbientTrack(prev.id, shouldPlay);
  }, [pickNextTrack, selectAmbientTrack]);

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
      if (clamped > 0 && prefsRef.current.muted) {
        ambientAudioEngine.setMuted(false);
      }
      persistPrefs((prev) => ({
        ...prev,
        volume: clamped,
        muted: clamped <= 0.001 ? true : false,
      }));
    },
    [persistPrefs],
  );

  const toggleMusicMute = useCallback(() => {
    const nextMuted = !prefsRef.current.muted;
    ambientAudioEngine.setMuted(nextMuted);
    persistPrefs((prev) => ({ ...prev, muted: nextMuted }));
  }, [persistPrefs]);

  const toggleShuffle = useCallback(() => {
    persistPrefs((prev) => ({ ...prev, shuffle: !prev.shuffle }));
  }, [persistPrefs]);

  const updateMusicPrefs = useCallback(
    (patch: Partial<MusicPreferences>) => {
      if (patch.volume !== undefined) {
        ambientAudioEngine.setBaseVolume(patch.volume);
      }
      if (patch.muted !== undefined) {
        ambientAudioEngine.setMuted(patch.muted);
      }
      persistPrefs((prev) => ({ ...prev, ...patch }));
    },
    [persistPrefs],
  );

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

      await saveAudioTrackBlob(id, file);
      const objUrl = URL.createObjectURL(file);
      uploadedUrlsRef.current[id] = objUrl;

      const meta: UploadedTrackMeta = {
        id,
        title,
        artist,
        mimeType: file.type || 'audio/mpeg',
        sizeBytes: file.size,
        durationSec: 0,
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

  const deleteUploadedTrack = useCallback(
    async (trackId: string): Promise<void> => {
      const wasSelected = prefsRef.current.selectedAmbientTrackId === trackId;
      if (wasSelected) {
        ambientAudioEngine.pause();
      }

      await deleteAudioTrackBlob(trackId);
      if (uploadedUrlsRef.current[trackId]) {
        try {
          URL.revokeObjectURL(uploadedUrlsRef.current[trackId]);
        } catch {
          // Ignore
        }
        delete uploadedUrlsRef.current[trackId];
      }

      setMissingBlobTrackIds((prev) => {
        if (!prev[trackId]) return prev;
        const copy = { ...prev };
        delete copy[trackId];
        return copy;
      });

      persistPrefs((prev) => {
        const nextUploads = prev.uploadedTracks.filter((t) => t.id !== trackId);
        const nextSelected =
          prev.selectedAmbientTrackId === trackId
            ? BUILTIN_AMBIENT_TRACKS[0].id
            : prev.selectedAmbientTrackId;
        return {
          ...prev,
          uploadedTracks: nextUploads,
          selectedAmbientTrackId: nextSelected,
          enabled: wasSelected ? false : prev.enabled,
        };
      });

      showToast('Pista eliminada.');
    },
    [persistPrefs, showToast],
  );

  // --- EXTERNAL PROVIDERS ---

  const loadSpotifyUrl = useCallback(
    (rawUrl: string, customTitle?: string): MusicActionResult => {
      const parsed = parseSpotifyUrl(rawUrl);
      if (!parsed.ok) {
        showToast(`⚠ ${parsed.error}`);
        return { ok: false, error: parsed.error };
      }

      // Single active source: pause native ambient audio
      ambientAudioEngine.pause();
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

      // Single active source: pause native ambient audio
      ambientAudioEngine.pause();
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

  const value = useMemo<MusicContextValue>(
    () => ({
      hydrated,
      prefs,
      allTracks,
      filteredTracks,
      currentTrack,
      isPlaying: engineSnap.isPlaying,
      isBuffering: engineSnap.isBuffering,
      isDucked: engineSnap.isDucked,
      autoplayBlocked,
      playbackError: localError ?? engineSnap.error,
      missingBlobTrackIds,
      setActiveSource,
      playAmbient,
      pauseAmbient,
      toggleAmbientPlay,
      selectAmbientTrack,
      nextTrack,
      prevTrack,
      setCollection,
      setMusicVolume,
      toggleMusicMute,
      toggleShuffle,
      updateMusicPrefs,
      uploadAudioTrack,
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
      currentTrack,
      engineSnap,
      autoplayBlocked,
      localError,
      missingBlobTrackIds,
      setActiveSource,
      playAmbient,
      pauseAmbient,
      toggleAmbientPlay,
      selectAmbientTrack,
      nextTrack,
      prevTrack,
      setCollection,
      setMusicVolume,
      toggleMusicMute,
      toggleShuffle,
      updateMusicPrefs,
      uploadAudioTrack,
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
