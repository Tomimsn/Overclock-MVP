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
import { evaluateAchievements } from '@/domain/achievements';
import {
  applyThemeTokensToDocument,
  BACKGROUNDS,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_BACKGROUND_ID,
  DEFAULT_CUSTOM_FALLBACK_GRADIENT,
  DEFAULT_DAILY_GOAL_MINUTES,
  DEFAULT_MAX_CYCLES,
  DEFAULT_SETTINGS,
  DEFAULT_THEME,
  generateCustomThemeId,
  resolveTheme,
} from '@/domain/constants';
import { parseDateKey, resolveTimezone, toDateKey } from '@/domain/dates';
import { BACKUP_VERSION, mergeAppData, type ParsedBackup } from '@/domain/schemas';
import {
  type DailyOverviewStats,
  deriveAllStats,
  deriveDailyOverview,
  type DerivedTelemetry,
  toLegacyStats,
} from '@/domain/stats';
import {
  abortTimerCycle,
  completeTimerPhase,
  createInitialTimerState,
  formatTimerDisplay,
  getPhaseDurationSeconds,
  pauseTimer,
  resetTimerPhase,
  startOrResumeTimer,
  tickTimer,
  type TimerState,
} from '@/domain/timer';
import type {
  AppData,
  CompletionSoundId,
  CustomBackgroundMeta,
  CustomThemeConfig,
  DumpNote,
  Exam,
  ExamNote,
  PresetId,
  Session,
  Settings,
  StartSoundId,
  Subject,
} from '@/domain/types';
import { audioService } from '@/services/audio';
import { pickRandomQuote } from '@/services/quotes';
import {
  deleteBackgroundBlob,
  generateCustomBackgroundId,
  loadBackgroundBlob,
  probeImageUrl,
  saveBackgroundBlob,
  validateImageUrlInput,
  validateStaticImageFile,
} from '@/storage/background-db';
import { createEmptyAppData, getBrowserRepository } from '@/storage/repository';

export interface ResolvedBackground {
  id: string;
  label: string;
  url: string;
  fallbackGradient: string;
  isCustom: boolean;
  source?: 'builtin' | 'upload' | 'url';
}

export interface BackgroundActionResult {
  ok: boolean;
  id?: string;
  error?: string;
}

/**
 * Persistent domain data, derived stats, theme/background/audio settings, and CRUD actions.
 * Deliberately isolated from `TimerContext` so 1-second timer ticks never re-render
 * non-timer pages, charts, backgrounds, or the atmospheric canvas.
 */
export interface OverclockDataContextValue {
  hydrated: boolean;
  todayKey: string;
  data: AppData;
  telemetry: DerivedTelemetry;
  dailyOverview: DailyOverviewStats;
  resolvedTimezone: string;
  // Toast action (referentially stable; toast display state lives in ToastStateContext)
  showToast: (msg: string) => void;
  // Backgrounds
  customBackgrounds: CustomBackgroundMeta[];
  resolvedBgUrls: Record<string, string>;
  activeBackground: ResolvedBackground;
  backgroundErrorId: string | null;
  reportBackgroundError: (bgId: string | null) => void;
  selectBackground: (id: string) => void;
  restoreDefaultBackground: () => void;
  addUploadedBackground: (file: File, label?: string) => Promise<BackgroundActionResult>;
  addUrlBackground: (rawUrl: string, label?: string) => Promise<BackgroundActionResult>;
  deleteCustomBackground: (id: string) => Promise<void>;
  // Subjects
  addSubject: (input: { name: string; color: string; icon: string }) => void;
  updateSubject: (id: string, input: { name: string; color: string; icon: string }) => void;
  deleteSubject: (
    id: string,
    options?: { examAction?: 'delete' | 'reassign'; reassignToSubjectId?: string },
  ) => void;
  // Sessions
  recordManualOrCompletedSession: (minutes: number, subjectId: string) => void;
  // Dump notes
  addDumpNote: (text: string) => void;
  toggleNotePin: (id: string) => void;
  toggleNoteExplore: (id: string) => void;
  toggleNoteComplete: (id: string) => void;
  deleteDumpNote: (id: string) => void;
  // Exams & Exam notes (strictly subject-scoped)
  saveExam: (input: Omit<Exam, 'id' | 'createdAt'> & { id?: string }) => boolean;
  reassignExamSubject: (examId: string, targetSubjectId: string) => boolean;
  deleteExam: (id: string) => void;
  addExamNote: (text: string) => void;
  deleteExamNote: (id: string) => void;
  // Settings, Theme & Audio
  customThemes: CustomThemeConfig[];
  updateSettings: (patch: Partial<Settings>) => void;
  applyTheme: (themeKey: string) => void;
  saveCustomTheme: (
    input: Omit<CustomThemeConfig, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
    applyImmediately?: boolean,
  ) => CustomThemeConfig;
  duplicateThemeAsCustom: (sourceKey: string) => CustomThemeConfig | null;
  deleteCustomTheme: (id: string) => void;
  addCustomQuote: (text: string) => void;
  deleteCustomQuote: (index: number) => void;
  stopAlarm: () => void;
  previewStartSound: (id?: StartSoundId) => void;
  previewCompletionSound: (id?: CompletionSoundId) => void;
  restoreDefaultAudio: () => void;
  testSound: () => void;
  // Data management
  buildExportPayload: () => {
    version: string;
    appName: string;
    exportedAt: string;
    data: AppData & { stats: ReturnType<typeof toLegacyStats> };
  };
  applyImport: (backup: ParsedBackup, mode: 'replace' | 'merge') => void;
  resetStats: () => void;
}

/** High-frequency Pomodoro timer state and controls. */
export interface OverclockTimerContextValue {
  timer: TimerState;
  sessionObjective: string;
  setSessionObjective: (val: string) => void;
  currentQuote: string;
  rotateQuote: () => void;
  startTimer: () => void;
  pauseActiveTimer: () => void;
  resetCurrentPhase: () => void;
  abortMission: () => void;
  selectPreset: (preset: PresetId) => void;
  updateCustomDurations: (patch: {
    focusMin?: number;
    breakMin?: number;
    longBreakMin?: number;
    maxCycles?: number;
  }) => void;
}

export type OverclockContextValue = OverclockDataContextValue &
  OverclockTimerContextValue & {
    nowMs: number;
    toastMessage: string | null;
    alarmPlaying: boolean;
  };

const OverclockDataContext = createContext<OverclockDataContextValue | null>(null);
const OverclockTimerContext = createContext<OverclockTimerContextValue | null>(null);
const TimerStatusContext = createContext<TimerState['status']>('idle');
const ToastStateContext = createContext<string | null>(null);
const ToastActionContext = createContext<(msg: string) => void>(() => {});
const OverclockClockContext = createContext<number>(Date.now());
const AlarmStateContext = createContext<boolean>(false);

function dateFromKey(dateKey: string): Date {
  const p = parseDateKey(dateKey);
  if (!p) return new Date();
  return new Date(p.year, p.month - 1, p.day, 12, 0, 0);
}

interface OverclockTimerProviderProps {
  hydrated: boolean;
  dataRef: React.RefObject<AppData>;
  timerSyncRef: React.MutableRefObject<((settings: Settings, pickQuote?: boolean) => void) | null>;
  updateSettings: (patch: Partial<Settings>) => void;
  recordManualOrCompletedSession: (minutes: number, subjectId: string) => void;
  showToast: (msg: string) => void;
  setAlarmPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  children: React.ReactNode;
}

/**
 * Isolated Pomodoro timer subtree nested inside OverclockDataContext.
 * Every 1-second countdown tick re-renders ONLY this lightweight provider and active
 * timer subscribers — never re-executing OverclockProvider's data, telemetry, theme,
 * or background hook tree.
 */
function OverclockTimerProvider({
  hydrated,
  dataRef,
  timerSyncRef,
  updateSettings,
  recordManualOrCompletedSession,
  showToast,
  setAlarmPlaying,
  children,
}: OverclockTimerProviderProps) {
  const [timer, setTimer] = useState<TimerState>(() => createInitialTimerState(DEFAULT_SETTINGS));
  const [sessionObjective, setSessionObjective] = useState('');
  const [currentQuote, setCurrentQuote] = useState('Iniciando sistema de enfoque');

  const timerRef = useRef(timer);
  const autoStartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handledCompletionsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  // Register imperative sync callback for client hydration & backup imports.
  // Child effects run before parent effects in React, guaranteeing registration prior to hydration.
  useEffect(() => {
    timerSyncRef.current = (settings: Settings, shouldPickQuote = false) => {
      if (autoStartTimerRef.current) {
        clearTimeout(autoStartTimerRef.current);
        autoStartTimerRef.current = null;
      }
      const nextTimer = createInitialTimerState(settings);
      timerRef.current = nextTimer;
      setTimer(nextTimer);
      if (shouldPickQuote) {
        setCurrentQuote(pickRandomQuote(settings.customQuotes));
      }
    };
    return () => {
      timerSyncRef.current = null;
      if (autoStartTimerRef.current) {
        clearTimeout(autoStartTimerRef.current);
        autoStartTimerRef.current = null;
      }
    };
  }, [timerSyncRef]);

  // --- QUOTES ---
  const rotateQuote = useCallback(() => {
    if (!dataRef.current.settings.showQuotes) return;
    setCurrentQuote((prev) => pickRandomQuote(dataRef.current.settings.customQuotes, prev));
  }, [dataRef]);

  useEffect(() => {
    if (!hydrated) return;
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      rotateQuote();
    }, 300_000);
    return () => clearInterval(id);
  }, [hydrated, rotateQuote]);

  // --- TIMER ENGINE ---
  const startTimer = useCallback(() => {
    audioService.unlock();
    audioService.stopAll();
    setAlarmPlaying(false);

    if (autoStartTimerRef.current) {
      clearTimeout(autoStartTimerRef.current);
      autoStartTimerRef.current = null;
    }

    const currentTimer = timerRef.current;
    if (currentTimer.status === 'running') return;

    const { settings } = dataRef.current;
    const isFreshStart = currentTimer.status === 'idle';
    const startOn = settings.startSoundEnabled ?? settings.soundEnabled;

    if (isFreshStart && startOn) {
      audioService.playStart(
        settings.startSoundId ?? DEFAULT_AUDIO_SETTINGS.startSoundId,
        settings.volume,
      );
    }

    if (isFreshStart) {
      rotateQuote();
    }

    const next = startOrResumeTimer(currentTimer, Date.now(), settings.lastSubject || '');
    timerRef.current = next;
    setTimer(next);
  }, [dataRef, rotateQuote, setAlarmPlaying]);

  const pauseActiveTimer = useCallback(() => {
    const next = pauseTimer(timerRef.current, Date.now());
    timerRef.current = next;
    setTimer(next);
    showToast('Sesión en pausa.');
  }, [showToast]);

  const resetCurrentPhase = useCallback(() => {
    audioService.stopAll();
    setAlarmPlaying(false);
    if (autoStartTimerRef.current) {
      clearTimeout(autoStartTimerRef.current);
      autoStartTimerRef.current = null;
    }
    const next = resetTimerPhase(timerRef.current, dataRef.current.settings);
    timerRef.current = next;
    setTimer(next);
    showToast('Fase reiniciada.');
  }, [dataRef, setAlarmPlaying, showToast]);

  const abortMission = useCallback(() => {
    audioService.stopAll();
    setAlarmPlaying(false);
    if (autoStartTimerRef.current) {
      clearTimeout(autoStartTimerRef.current);
      autoStartTimerRef.current = null;
    }
    const next = abortTimerCycle(timerRef.current, dataRef.current.settings);
    timerRef.current = next;
    setTimer(next);
    showToast('Misión abortada. El cronómetro ha sido reiniciado.');
  }, [dataRef, setAlarmPlaying, showToast]);

  const selectPreset = useCallback(
    (preset: PresetId) => {
      const nextSettings: Settings = { ...dataRef.current.settings, preset };
      updateSettings({ preset });
      const curr = timerRef.current;
      const nextTimer =
        curr.status !== 'idle'
          ? { ...curr, preset }
          : (() => {
              const totalSec = getPhaseDurationSeconds('focus', preset, nextSettings);
              return { ...curr, preset, phase: 'focus' as const, totalSec, remainSec: totalSec };
            })();
      timerRef.current = nextTimer;
      setTimer(nextTimer);
    },
    [dataRef, updateSettings],
  );

  const updateCustomDurations = useCallback(
    (patch: {
      focusMin?: number;
      breakMin?: number;
      longBreakMin?: number;
      maxCycles?: number;
    }) => {
      const nextSettings: Settings = { ...dataRef.current.settings, ...patch };
      updateSettings(patch);
      const curr = timerRef.current;
      const nextMaxCycles = patch.maxCycles ?? curr.maxCycles;
      const nextTimer =
        curr.status === 'idle' && curr.preset === 'custom'
          ? (() => {
              const totalSec = getPhaseDurationSeconds(curr.phase, 'custom', nextSettings);
              return { ...curr, maxCycles: nextMaxCycles, totalSec, remainSec: totalSec };
            })()
          : { ...curr, maxCycles: nextMaxCycles };
      timerRef.current = nextTimer;
      setTimer(nextTimer);
    },
    [dataRef, updateSettings],
  );

  // Drift-free second-boundary-aligned tick loop (1 wakeup/sec instead of 4/sec polling)
  useEffect(() => {
    if (timer.status !== 'running') return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = () => {
      if (cancelled) return;
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      const cur = timerRef.current;
      if (cur.status !== 'running' || cur.endTimeMs === null) return;
      const remainMs = Math.max(0, cur.endTimeMs - Date.now());
      const msToNextSecond = remainMs <= 0 ? 16 : remainMs % 1000 || 1000;
      const delay = Math.max(16, Math.min(1000, msToNextSecond));
      timeoutId = setTimeout(step, delay);
    };

    const step = () => {
      if (cancelled) return;
      timeoutId = null;
      const current = timerRef.current;
      if (current.status !== 'running' || current.endTimeMs === null) return;

      const { state, completed } = tickTimer(current, Date.now());
      if (!completed) {
        if (state !== current) {
          timerRef.current = state;
          setTimer(state);
        }
        scheduleNext();
        return;
      }

      const completionKey = current.endTimeMs;
      if (handledCompletionsRef.current.has(completionKey)) return;
      handledCompletionsRef.current.add(completionKey);
      if (handledCompletionsRef.current.size > 32) {
        const oldest = handledCompletionsRef.current.values().next().value;
        if (oldest !== undefined) handledCompletionsRef.current.delete(oldest);
      }

      const { settings } = dataRef.current;
      const result = completeTimerPhase(current, settings);
      timerRef.current = result.nextState;
      setTimer(result.nextState);

      if (result.recordedMinutes !== null) {
        recordManualOrCompletedSession(
          result.recordedMinutes,
          current.sessionSubject || settings.lastSubject || '',
        );
      }

      const completionOn = settings.completionSoundEnabled ?? settings.soundEnabled;
      const startOn = settings.startSoundEnabled ?? settings.soundEnabled;
      if (current.phase === 'focus') {
        if (completionOn) {
          audioService.playCompletion(
            settings.completionSoundId ?? DEFAULT_AUDIO_SETTINGS.completionSoundId,
            settings.volume,
            {
              repeat: Boolean(settings.alarmRepeat),
              onPlayingChange: setAlarmPlaying,
            },
          );
        }
      } else if (completionOn || startOn) {
        audioService.playBreakEnd(settings.volume);
      }

      showToast(result.toastMessage);
      rotateQuote();

      if (settings.autostart) {
        if (autoStartTimerRef.current) clearTimeout(autoStartTimerRef.current);
        autoStartTimerRef.current = setTimeout(() => {
          const curSettings = dataRef.current.settings;
          const next = startOrResumeTimer(
            timerRef.current,
            Date.now(),
            curSettings.lastSubject || '',
          );
          timerRef.current = next;
          setTimer(next);
          if (curSettings.startSoundEnabled ?? curSettings.soundEnabled) {
            audioService.playStart(
              curSettings.startSoundId ?? DEFAULT_AUDIO_SETTINGS.startSoundId,
              curSettings.volume,
            );
          }
        }, 2500);
      }
    };

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        step();
      }
    };

    scheduleNext();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      if (timeoutId !== null) clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [
    timer.status,
    dataRef,
    recordManualOrCompletedSession,
    rotateQuote,
    setAlarmPlaying,
    showToast,
  ]);

  // Document title sync when timer is active
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (timer.status === 'running') {
      document.title = `${formatTimerDisplay(timer.remainSec)} — OVERCLOCK`;
    } else if (timer.status === 'paused') {
      document.title = `⏸ ${formatTimerDisplay(timer.remainSec)} — OVERCLOCK`;
    } else {
      document.title = 'OVERCLOCK — Sistema de Estudio';
    }
  }, [timer.status, timer.remainSec]);

  const timerValue = useMemo<OverclockTimerContextValue>(
    () => ({
      timer,
      sessionObjective,
      setSessionObjective,
      currentQuote,
      rotateQuote,
      startTimer,
      pauseActiveTimer,
      resetCurrentPhase,
      abortMission,
      selectPreset,
      updateCustomDurations,
    }),
    [
      timer,
      sessionObjective,
      currentQuote,
      rotateQuote,
      startTimer,
      pauseActiveTimer,
      resetCurrentPhase,
      abortMission,
      selectPreset,
      updateCustomDurations,
    ],
  );

  return (
    <TimerStatusContext.Provider value={timer.status}>
      <OverclockTimerContext.Provider value={timerValue}>
        {children}
      </OverclockTimerContext.Provider>
    </TimerStatusContext.Provider>
  );
}

export function OverclockProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [data, setData] = useState<AppData>(() => createEmptyAppData());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [todayKey, setTodayKey] = useState<string>(() => toDateKey(new Date()));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [alarmPlaying, setAlarmPlaying] = useState(false);
  const [resolvedBgUrls, setResolvedBgUrls] = useState<Record<string, string>>({});
  const [backgroundErrorId, setBackgroundErrorId] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dataRef = useRef(data);
  const timerSyncRef = useRef<((settings: Settings, pickQuote?: boolean) => void) | null>(null);
  const objectUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Revoke any created Object URLs, clear timers, and stop audio on unmount
  useEffect(() => {
    const urlsMap = objectUrlsRef.current;
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      audioService.stopAll();
      Object.values(urlsMap).forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // Ignore
        }
      });
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  // Load persisted data once on client mount
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const repo = getBrowserRepository();
      const loaded = repo.loadAll();
      dataRef.current = loaded;
      const currentDayKey = toDateKey(new Date());
      setData(loaded);
      timerSyncRef.current?.(loaded.settings, true);
      setTodayKey(currentDayKey);
      setNowMs(Date.now());
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Hydrate uploaded custom background Blobs from IndexedDB into Object URLs
  const customBackgrounds = useMemo(
    () => data.settings.customBackgrounds ?? [],
    [data.settings.customBackgrounds],
  );
  const customThemes = useMemo(
    () => data.settings.customThemes ?? [],
    [data.settings.customThemes],
  );

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    const hydrateBlobs = async () => {
      const uploadEntries = customBackgrounds.filter((b) => b.source === 'upload');
      const neededIds = new Set(uploadEntries.map((b) => b.id));
      let changed = false;

      for (const existingId of Object.keys(objectUrlsRef.current)) {
        if (!neededIds.has(existingId)) {
          try {
            URL.revokeObjectURL(objectUrlsRef.current[existingId]);
          } catch {
            // Ignore
          }
          delete objectUrlsRef.current[existingId];
          changed = true;
        }
      }

      for (const entry of uploadEntries) {
        if (objectUrlsRef.current[entry.id]) continue;
        const blob = await loadBackgroundBlob(entry.id);
        if (cancelled) return;
        if (blob) {
          objectUrlsRef.current[entry.id] = URL.createObjectURL(blob);
          changed = true;
        }
      }

      if (!cancelled && changed) {
        setResolvedBgUrls({ ...objectUrlsRef.current });
      }
    };

    void hydrateBlobs();
    return () => {
      cancelled = true;
    };
  }, [hydrated, customBackgrounds]);

  // Check for local calendar midnight rollover once per minute + sync immediately on tab focus.
  // `nowMs` lives in its own `OverclockClockContext` so 60s updates only notify exam-status views.
  useEffect(() => {
    const syncClock = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const now = new Date();
      const nextKey = toDateKey(now);
      setTodayKey((prev) => (prev === nextKey ? prev : nextKey));
      setNowMs(now.getTime());
    };
    const id = setInterval(syncClock, 60_000);
    document.addEventListener('visibilitychange', syncClock);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, []);

  const resolvedTimezone = useMemo(
    () => resolveTimezone(data.settings.examTimezone),
    [data.settings.examTimezone],
  );

  // Derived strictly from `sessions`, `subjects`, and `todayKey` (never recomputes on minute or timer ticks)
  const telemetry = useMemo(
    () => deriveAllStats(data.sessions, data.subjects, dateFromKey(todayKey), undefined),
    [data.sessions, data.subjects, todayKey],
  );

  const dailyGoalMinutes = data.settings.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES;
  const maxCycles = data.settings.maxCycles ?? DEFAULT_MAX_CYCLES;

  const dailyOverview = useMemo(
    () =>
      deriveDailyOverview(data.sessions, data.subjects, {
        referenceDate: dateFromKey(todayKey),
        dailyGoalMinutes,
        cyclesPerPomodoro: maxCycles,
      }),
    [data.sessions, data.subjects, todayKey, dailyGoalMinutes, maxCycles],
  );

  // Sync centralized design-token CSS variables, animations, and glow attributes on document
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const themeDef = resolveTheme(data.settings.theme, customThemes);
    applyThemeTokensToDocument(themeDef);
    document.body.dataset.animations = data.settings.animations ? 'on' : 'off';
    document.body.dataset.glow = data.settings.glow ? 'on' : 'off';
  }, [data.settings.theme, customThemes, data.settings.animations, data.settings.glow]);

  // Resolve currently active background across built-in & custom sources
  const activeBackground = useMemo<ResolvedBackground>(() => {
    const selectedId = data.settings.selectedBg || DEFAULT_BACKGROUND_ID;
    const builtin = BACKGROUNDS.find((b) => b.id === selectedId);
    if (builtin) {
      return {
        id: builtin.id,
        label: builtin.label,
        url: builtin.url,
        fallbackGradient: builtin.fallbackGradient,
        isCustom: false,
        source: 'builtin',
      };
    }

    const custom = customBackgrounds.find((b) => b.id === selectedId);
    if (custom) {
      const url = custom.source === 'upload' ? (resolvedBgUrls[custom.id] ?? '') : (custom.url ?? '');
      return {
        id: custom.id,
        label: custom.label,
        url,
        fallbackGradient: DEFAULT_CUSTOM_FALLBACK_GRADIENT,
        isCustom: true,
        source: custom.source,
      };
    }

    const fallback = BACKGROUNDS.find((b) => b.id === DEFAULT_BACKGROUND_ID) ?? BACKGROUNDS[0];
    return {
      id: fallback.id,
      label: fallback.label,
      url: fallback.url,
      fallbackGradient: fallback.fallbackGradient,
      isCustom: false,
      source: 'builtin',
    };
  }, [data.settings.selectedBg, customBackgrounds, resolvedBgUrls]);

  const reportBackgroundError = useCallback((bgId: string | null) => {
    setBackgroundErrorId(bgId);
  }, []);

  // --- BACKGROUNDS ---
  const selectBackground = useCallback((id: string) => {
    setBackgroundErrorId(null);
    setData((prev) => {
      const nextSettings: Settings = { ...prev.settings, selectedBg: id };
      getBrowserRepository().saveSettings(nextSettings);
      return { ...prev, settings: nextSettings };
    });
  }, []);

  const restoreDefaultBackground = useCallback(() => {
    selectBackground(DEFAULT_BACKGROUND_ID);
    showToast('Fondo predeterminado restaurado.');
  }, [selectBackground, showToast]);

  const addUploadedBackground = useCallback(
    async (file: File, customLabel?: string): Promise<BackgroundActionResult> => {
      const check = validateStaticImageFile(file);
      if (!check.ok) {
        showToast(`⚠ ${check.error}`);
        return { ok: false, error: check.error };
      }

      const id = generateCustomBackgroundId();
      const baseName = file.name.replace(/\.[^/.]+$/, '').trim().slice(0, 48);
      const label = (customLabel?.trim() || baseName || 'Imagen personalizada').toUpperCase();

      await saveBackgroundBlob(id, file);
      const objUrl = URL.createObjectURL(file);
      objectUrlsRef.current[id] = objUrl;
      setResolvedBgUrls({ ...objectUrlsRef.current });

      const meta: CustomBackgroundMeta = {
        id,
        label,
        source: 'upload',
        mimeType: file.type,
        createdAt: new Date().toISOString(),
      };

      setData((prev) => {
        const nextCustom = [...(prev.settings.customBackgrounds ?? []), meta];
        const nextSettings: Settings = { ...prev.settings, customBackgrounds: nextCustom };
        getBrowserRepository().saveSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });

      showToast(`Imagen agregada: ${label}`);
      return { ok: true, id };
    },
    [showToast],
  );

  const addUrlBackground = useCallback(
    async (rawUrl: string, customLabel?: string): Promise<BackgroundActionResult> => {
      const check = validateImageUrlInput(rawUrl);
      if (!check.ok) {
        showToast(`⚠ ${check.error}`);
        return { ok: false, error: check.error };
      }

      const probe = await probeImageUrl(check.url);
      if (!probe.ok) {
        showToast(`⚠ ${probe.error}`);
        return { ok: false, error: probe.error };
      }

      const id = generateCustomBackgroundId();
      let defaultLabel = 'IMAGEN URL';
      try {
        const u = new URL(check.url);
        const seg = u.pathname.split('/').filter(Boolean).pop();
        if (seg) defaultLabel = seg.replace(/\.[^/.]+$/, '').slice(0, 32).toUpperCase();
      } catch {
        // Keep default label
      }
      const label = (customLabel?.trim() || defaultLabel).toUpperCase();

      const meta: CustomBackgroundMeta = {
        id,
        label,
        source: 'url',
        url: check.url,
        createdAt: new Date().toISOString(),
      };

      setData((prev) => {
        const nextCustom = [...(prev.settings.customBackgrounds ?? []), meta];
        const nextSettings: Settings = { ...prev.settings, customBackgrounds: nextCustom };
        getBrowserRepository().saveSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });

      showToast(`Fondo agregado: ${label}`);
      return { ok: true, id };
    },
    [showToast],
  );

  const deleteCustomBackground = useCallback(
    async (id: string): Promise<void> => {
      await deleteBackgroundBlob(id);
      if (objectUrlsRef.current[id]) {
        try {
          URL.revokeObjectURL(objectUrlsRef.current[id]);
        } catch {
          // Ignore
        }
        delete objectUrlsRef.current[id];
        setResolvedBgUrls({ ...objectUrlsRef.current });
      }

      setData((prev) => {
        const nextCustom = (prev.settings.customBackgrounds ?? []).filter((b) => b.id !== id);
        const nextSelected =
          prev.settings.selectedBg === id ? DEFAULT_BACKGROUND_ID : prev.settings.selectedBg;
        const nextSettings: Settings = {
          ...prev.settings,
          customBackgrounds: nextCustom,
          selectedBg: nextSelected,
        };
        getBrowserRepository().saveSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
      showToast('Fondo personalizado eliminado.');
    },
    [showToast],
  );

  // Helper to evaluate and persist newly unlocked achievements (reuses precomputed telemetry when available)
  const checkAndPersistAchievements = useCallback(
    (nextData: AppData, precomputed?: DerivedTelemetry) => {
      const derived = precomputed ?? deriveAllStats(nextData.sessions, nextData.subjects);
      const evalRes = evaluateAchievements(
        {
          totalSessions: derived.totalSessions,
          totalMinutes: derived.totalMinutes,
          streak: derived.streaks.currentStreak,
          longestStreak: derived.streaks.longestStreak,
          subjectsCount: nextData.subjects.length,
          notesCount: nextData.notes.length,
        },
        nextData.achievements,
      );
      if (evalRes.newlyUnlocked.length > 0) {
        getBrowserRepository().saveAchievements(evalRes.unlockedIds);
        const first = evalRes.newlyUnlocked[0];
        showToast(`🏆 LOGRO: ${first.name}`);
        return { ...nextData, achievements: evalRes.unlockedIds };
      }
      return nextData;
    },
    [showToast],
  );

  // --- SUBJECTS ---
  const addSubject = useCallback(
    (input: { name: string; color: string; icon: string }) => {
      const name = input.name.trim();
      if (!name) return;
      const newSubj: Subject = {
        id: String(Date.now()),
        name,
        color: input.color,
        icon: input.icon,
        totalMinutes: 0,
        sessions: 0,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => {
        const nextSubjects = [...prev.subjects, newSubj];
        getBrowserRepository().saveSubjects(nextSubjects);
        return checkAndPersistAchievements({ ...prev, subjects: nextSubjects });
      });
      showToast(`Materia desplegada: ${name}`);
    },
    [checkAndPersistAchievements, showToast],
  );

  const updateSubject = useCallback(
    (id: string, input: { name: string; color: string; icon: string }) => {
      const name = input.name.trim();
      if (!name) return;
      setData((prev) => {
        const nextSubjects = prev.subjects.map((s) =>
          s.id === id ? { ...s, name, color: input.color, icon: input.icon } : s,
        );
        getBrowserRepository().saveSubjects(nextSubjects);
        return { ...prev, subjects: nextSubjects };
      });
      showToast(`Materia actualizada: ${name}`);
    },
    [showToast],
  );

  const deleteSubject = useCallback(
    (
      id: string,
      options?: { examAction?: 'delete' | 'reassign'; reassignToSubjectId?: string },
    ) => {
      const action = options?.examAction ?? 'delete';
      const targetId = options?.reassignToSubjectId;
      setData((prev) => {
        const nextSubjects = prev.subjects.filter((s) => s.id !== id);
        const nextSettings =
          prev.settings.lastSubject === id
            ? { ...prev.settings, lastSubject: '' }
            : prev.settings;

        const hasValidTarget =
          action === 'reassign' &&
          Boolean(targetId) &&
          nextSubjects.some((s) => s.id === targetId);

        let nextExams = prev.exams;
        const hadExams = prev.exams.some((e) => e.subjectId === id);
        if (hadExams) {
          if (hasValidTarget && targetId) {
            nextExams = prev.exams.map((e) =>
              e.subjectId === id ? { ...e, subjectId: targetId } : e,
            );
          } else {
            nextExams = prev.exams.filter((e) => e.subjectId !== id);
          }
        }

        const repo = getBrowserRepository();
        repo.saveSubjects(nextSubjects);
        if (nextExams !== prev.exams) {
          repo.saveExams(nextExams);
        }
        if (nextSettings !== prev.settings) {
          repo.saveSettings(nextSettings);
        }
        return {
          ...prev,
          subjects: nextSubjects,
          exams: nextExams,
          settings: nextSettings,
        };
      });
      showToast('Materia eliminada.');
    },
    [showToast],
  );

  // --- SESSIONS ---
  const recordManualOrCompletedSession = useCallback(
    (minutes: number, subjectId: string) => {
      if (!Number.isFinite(minutes) || minutes < 1) return;
      const now = new Date();
      const dayKey = toDateKey(now);
      const newSession: Session = {
        id: Date.now(),
        date: dayKey,
        minutes: Math.round(minutes),
        subject: subjectId || '',
        timestamp: now.toISOString(),
      };
      setTodayKey((prev) => (prev === dayKey ? prev : dayKey));
      setData((prev) => {
        const nextSessions = [...prev.sessions, newSession];
        const derived = deriveAllStats(nextSessions, prev.subjects);
        getBrowserRepository().saveSessions(nextSessions, prev.subjects, derived);
        return checkAndPersistAchievements({ ...prev, sessions: nextSessions }, derived);
      });
    },
    [checkAndPersistAchievements],
  );

  // --- DUMP NOTES ---
  const addDumpNote = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      const note: DumpNote = {
        id: String(Date.now()),
        text,
        timestamp: Date.now(),
        pinned: false,
        explore: false,
        completed: false,
      };
      setData((prev) => {
        const nextNotes = [...prev.notes, note];
        getBrowserRepository().saveNotes(nextNotes);
        return checkAndPersistAchievements({ ...prev, notes: nextNotes });
      });
      showToast('¡Capturado!');
    },
    [checkAndPersistAchievements, showToast],
  );

  const mutateNote = useCallback((id: string, updater: (n: DumpNote) => DumpNote) => {
    setData((prev) => {
      const nextNotes = prev.notes.map((n) => (n.id === id ? updater(n) : n));
      getBrowserRepository().saveNotes(nextNotes);
      return { ...prev, notes: nextNotes };
    });
  }, []);

  const toggleNotePin = useCallback(
    (id: string) => mutateNote(id, (n) => ({ ...n, pinned: !n.pinned })),
    [mutateNote],
  );
  const toggleNoteExplore = useCallback(
    (id: string) => mutateNote(id, (n) => ({ ...n, explore: !n.explore })),
    [mutateNote],
  );
  const toggleNoteComplete = useCallback(
    (id: string) => mutateNote(id, (n) => ({ ...n, completed: !n.completed })),
    [mutateNote],
  );

  const deleteDumpNote = useCallback((id: string) => {
    setData((prev) => {
      const nextNotes = prev.notes.filter((n) => n.id !== id);
      getBrowserRepository().saveNotes(nextNotes);
      return { ...prev, notes: nextNotes };
    });
  }, []);

  // --- EXAMS (strictly associated with an existing subject) ---
  const saveExam = useCallback(
    (input: Omit<Exam, 'id' | 'createdAt'> & { id?: string }): boolean => {
      const targetSubjectId = (input.subjectId ?? '').trim();
      const subjectExists = dataRef.current.subjects.some((s) => s.id === targetSubjectId);
      if (!targetSubjectId || !subjectExists) {
        showToast('⚠ Todo examen debe estar asociado a una materia existente.');
        return false;
      }

      const isEdit = Boolean(input.id);
      setData((prev) => {
        if (!prev.subjects.some((s) => s.id === targetSubjectId)) {
          return prev;
        }
        let nextExams: Exam[];
        if (isEdit) {
          nextExams = prev.exams.map((e) =>
            e.id === input.id
              ? { ...e, ...input, subjectId: targetSubjectId, id: e.id }
              : e,
          );
        } else {
          const created: Exam = {
            ...input,
            subjectId: targetSubjectId,
            id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: new Date().toISOString(),
          };
          nextExams = [...prev.exams, created];
        }
        getBrowserRepository().saveExams(nextExams);
        return { ...prev, exams: nextExams };
      });
      showToast(isEdit ? '✓ EXAMEN ACTUALIZADO' : '✓ EXAMEN CREADO');
      return true;
    },
    [showToast],
  );

  const reassignExamSubject = useCallback(
    (examId: string, targetSubjectId: string): boolean => {
      if (!targetSubjectId || !dataRef.current.subjects.some((s) => s.id === targetSubjectId)) {
        showToast('⚠ Selecciona una materia válida.');
        return false;
      }
      setData((prev) => {
        if (!prev.subjects.some((s) => s.id === targetSubjectId)) return prev;
        const nextExams = prev.exams.map((e) =>
          e.id === examId ? { ...e, subjectId: targetSubjectId } : e,
        );
        getBrowserRepository().saveExams(nextExams);
        return { ...prev, exams: nextExams };
      });
      showToast('✓ EXAMEN ASOCIADO A LA MATERIA');
      return true;
    },
    [showToast],
  );

  const deleteExam = useCallback(
    (id: string) => {
      setData((prev) => {
        const nextExams = prev.exams.filter((e) => e.id !== id);
        getBrowserRepository().saveExams(nextExams);
        return { ...prev, exams: nextExams };
      });
      showToast('✓ EXAMEN ELIMINADO');
    },
    [showToast],
  );

  const addExamNote = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      const note: ExamNote = {
        id: `en_${Date.now()}`,
        text,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => {
        const nextNotes = [...prev.examNotes, note];
        getBrowserRepository().saveExamNotes(nextNotes);
        return { ...prev, examNotes: nextNotes };
      });
      showToast('✓ NOTA GUARDADA');
    },
    [showToast],
  );

  const deleteExamNote = useCallback((id: string) => {
    setData((prev) => {
      const nextNotes = prev.examNotes.filter((n) => n.id !== id);
      getBrowserRepository().saveExamNotes(nextNotes);
      return { ...prev, examNotes: nextNotes };
    });
  }, []);

  // --- SETTINGS & AUDIO ---
  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((prev) => {
      const merged: Settings = { ...prev.settings, ...patch };
      const startOn = merged.startSoundEnabled ?? merged.soundEnabled;
      const compOn = merged.completionSoundEnabled ?? merged.soundEnabled;
      merged.soundEnabled = Boolean(startOn || compOn);
      getBrowserRepository().saveSettings(merged);
      const next = { ...prev, settings: merged };
      dataRef.current = next;
      return next;
    });
  }, []);

  const applyTheme = useCallback((themeKey: string) => {
    setData((prev) => {
      const resolved = resolveTheme(themeKey, prev.settings.customThemes);
      const nextSettings: Settings = {
        ...prev.settings,
        theme: resolved.key,
        mode: resolved.key,
      };
      getBrowserRepository().saveSettings(nextSettings);
      return { ...prev, settings: nextSettings };
    });
  }, []);

  const saveCustomTheme = useCallback(
    (
      input: Omit<CustomThemeConfig, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
      applyImmediately = true,
    ): CustomThemeConfig => {
      const nowIso = new Date().toISOString();
      const existing = input.id
        ? (dataRef.current.settings.customThemes ?? []).find((t) => t.id === input.id)
        : undefined;
      const saved: CustomThemeConfig = {
        id: existing?.id ?? generateCustomThemeId(),
        name: input.name.trim().slice(0, 48) || 'Mi Tema',
        bg: input.bg,
        bg2: input.bg2,
        bg3: input.bg3,
        accent: input.accent,
        accent2: input.accent2,
        text: input.text,
        text2: input.text2,
        border: input.border,
        glowIntensity: Math.max(0, Math.min(100, Math.round(input.glowIntensity))),
        panelOpacity: Math.max(65, Math.min(100, Math.round(input.panelOpacity))),
        gradient: input.gradient?.trim() || undefined,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };

      setData((prev) => {
        const list = prev.settings.customThemes ?? [];
        const exists = list.some((t) => t.id === saved.id);
        const nextCustomThemes = exists
          ? list.map((t) => (t.id === saved.id ? saved : t))
          : [...list, saved];
        const nextSettings: Settings = {
          ...prev.settings,
          customThemes: nextCustomThemes,
          ...(applyImmediately ? { theme: saved.id, mode: saved.id } : {}),
        };
        getBrowserRepository().saveSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });

      showToast(existing ? `Tema actualizado: ${saved.name}` : `Tema creado: ${saved.name}`);
      return saved;
    },
    [showToast],
  );

  const duplicateThemeAsCustom = useCallback(
    (sourceKey: string): CustomThemeConfig | null => {
      const existingCustom = (dataRef.current.settings.customThemes ?? []).find(
        (t) => t.id === sourceKey,
      );
      if (existingCustom) {
        return saveCustomTheme(
          {
            name: `${existingCustom.name} (Copia)`.slice(0, 48),
            bg: existingCustom.bg,
            bg2: existingCustom.bg2,
            bg3: existingCustom.bg3,
            accent: existingCustom.accent,
            accent2: existingCustom.accent2,
            text: existingCustom.text,
            text2: existingCustom.text2,
            border: existingCustom.border,
            glowIntensity: existingCustom.glowIntensity,
            panelOpacity: existingCustom.panelOpacity,
            gradient: existingCustom.gradient,
          },
          false,
        );
      }

      const builtIn = resolveTheme(sourceKey);
      const t = builtIn.tokens;
      return saveCustomTheme(
        {
          name: `${builtIn.name} Custom`.slice(0, 48),
          bg: t.bg.startsWith('#') ? t.bg : '#090b0f',
          bg2: t.bg2.startsWith('#') ? t.bg2 : '#101319',
          bg3: t.bg3.startsWith('#') ? t.bg3 : '#161a22',
          accent: builtIn.accent,
          accent2: builtIn.accent2,
          text: t.text.startsWith('#') ? t.text : '#edf2f7',
          text2: t.text2.startsWith('#') ? t.text2 : '#9aa5b4',
          border: builtIn.scheme === 'light' ? '#cbd5e1' : '#334155',
          glowIntensity: 45,
          panelOpacity: 94,
          gradient: builtIn.livery,
        },
        false,
      );
    },
    [saveCustomTheme],
  );

  const deleteCustomTheme = useCallback(
    (id: string) => {
      setData((prev) => {
        const nextCustomThemes = (prev.settings.customThemes ?? []).filter((t) => t.id !== id);
        const wasActive = prev.settings.theme === id;
        const nextThemeKey = wasActive ? DEFAULT_THEME : prev.settings.theme;
        const nextSettings: Settings = {
          ...prev.settings,
          customThemes: nextCustomThemes,
          theme: nextThemeKey,
          mode: nextThemeKey,
        };
        getBrowserRepository().saveSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
      showToast('Tema personalizado eliminado.');
    },
    [showToast],
  );

  const addCustomQuote = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text) {
        showToast('Escribe una cita primero.');
        return;
      }
      setData((prev) => {
        const nextSettings: Settings = {
          ...prev.settings,
          customQuotes: [...prev.settings.customQuotes, text],
        };
        getBrowserRepository().saveSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
      showToast('Cita personalizada agregada.');
    },
    [showToast],
  );

  const deleteCustomQuote = useCallback((index: number) => {
    setData((prev) => {
      const nextQuotes = prev.settings.customQuotes.filter((_, i) => i !== index);
      const nextSettings: Settings = { ...prev.settings, customQuotes: nextQuotes };
      getBrowserRepository().saveSettings(nextSettings);
      return { ...prev, settings: nextSettings };
    });
  }, []);

  const stopAlarm = useCallback(() => {
    audioService.stopAll();
    setAlarmPlaying(false);
  }, []);

  const previewStartSound = useCallback(
    (id?: StartSoundId) => {
      audioService.stopAll();
      setAlarmPlaying(false);
      const { settings } = dataRef.current;
      const soundId = id ?? settings.startSoundId ?? DEFAULT_AUDIO_SETTINGS.startSoundId;
      const ok = audioService.playStart(soundId, settings.volume);
      if (!ok && settings.volume <= 0.001) {
        showToast('Volumen en 0%. Sube el volumen para escuchar.');
      }
    },
    [showToast],
  );

  const previewCompletionSound = useCallback(
    (id?: CompletionSoundId) => {
      const { settings } = dataRef.current;
      const soundId =
        id ?? settings.completionSoundId ?? DEFAULT_AUDIO_SETTINGS.completionSoundId;
      const ok = audioService.playCompletion(soundId, settings.volume, {
        repeat: false,
        onPlayingChange: setAlarmPlaying,
      });
      if (!ok && settings.volume <= 0.001) {
        showToast('Volumen en 0%. Sube el volumen para escuchar.');
      }
    },
    [showToast],
  );

  const restoreDefaultAudio = useCallback(() => {
    audioService.stopAll();
    setAlarmPlaying(false);
    updateSettings({
      soundEnabled: DEFAULT_AUDIO_SETTINGS.soundEnabled,
      startSoundEnabled: DEFAULT_AUDIO_SETTINGS.startSoundEnabled,
      completionSoundEnabled: DEFAULT_AUDIO_SETTINGS.completionSoundEnabled,
      startSoundId: DEFAULT_AUDIO_SETTINGS.startSoundId,
      completionSoundId: DEFAULT_AUDIO_SETTINGS.completionSoundId,
      alarmRepeat: DEFAULT_AUDIO_SETTINGS.alarmRepeat,
      volume: DEFAULT_AUDIO_SETTINGS.volume,
    });
    showToast('Configuración de audio restaurada.');
  }, [updateSettings, showToast]);

  const testSound = useCallback(() => {
    previewStartSound();
  }, [previewStartSound]);

  // --- EXPORT / IMPORT / RESET ---
  const buildExportPayload = useCallback(() => {
    const current = dataRef.current;
    const derived = deriveAllStats(current.sessions, current.subjects);
    return {
      version: BACKUP_VERSION,
      appName: 'OverClock',
      exportedAt: new Date().toISOString(),
      data: {
        ...current,
        stats: toLegacyStats(derived),
      },
    };
  }, []);

  const applyImport = useCallback(
    (backup: ParsedBackup, mode: 'replace' | 'merge') => {
      const nextData =
        mode === 'merge' ? mergeAppData(dataRef.current, backup.data) : backup.data;
      try {
        getBrowserRepository().saveAll(nextData);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Error de almacenamiento';
        showToast(`⚠ ERROR AL GUARDAR: ${message}`);
        return;
      }
      dataRef.current = nextData;
      setData(nextData);
      timerSyncRef.current?.(nextData.settings, false);
      showToast(
        mode === 'merge'
          ? '✓ DATOS COMBINADOS CORRECTAMENTE'
          : '✓ DATOS IMPORTADOS CORRECTAMENTE',
      );
    },
    [showToast],
  );

  const resetStats = useCallback(() => {
    setData((prev) => {
      const nextSubjects = prev.subjects.map((s) => ({
        ...s,
        totalMinutes: 0,
        sessions: 0,
      }));
      const nextData: AppData = {
        ...prev,
        sessions: [],
        subjects: nextSubjects,
      };
      getBrowserRepository().saveAll(nextData);
      return nextData;
    });
    showToast('Estadísticas reiniciadas.');
  }, [showToast]);

  const dataValue = useMemo<OverclockDataContextValue>(
    () => ({
      hydrated,
      todayKey,
      data,
      telemetry,
      dailyOverview,
      resolvedTimezone,
      showToast,
      customBackgrounds,
      resolvedBgUrls,
      activeBackground,
      backgroundErrorId,
      reportBackgroundError,
      selectBackground,
      restoreDefaultBackground,
      addUploadedBackground,
      addUrlBackground,
      deleteCustomBackground,
      addSubject,
      updateSubject,
      deleteSubject,
      recordManualOrCompletedSession,
      addDumpNote,
      toggleNotePin,
      toggleNoteExplore,
      toggleNoteComplete,
      deleteDumpNote,
      saveExam,
      reassignExamSubject,
      deleteExam,
      addExamNote,
      deleteExamNote,
      customThemes,
      updateSettings,
      applyTheme,
      saveCustomTheme,
      duplicateThemeAsCustom,
      deleteCustomTheme,
      addCustomQuote,
      deleteCustomQuote,
      stopAlarm,
      previewStartSound,
      previewCompletionSound,
      restoreDefaultAudio,
      testSound,
      buildExportPayload,
      applyImport,
      resetStats,
    }),
    [
      hydrated,
      todayKey,
      data,
      telemetry,
      dailyOverview,
      resolvedTimezone,
      showToast,
      customBackgrounds,
      resolvedBgUrls,
      activeBackground,
      backgroundErrorId,
      reportBackgroundError,
      selectBackground,
      restoreDefaultBackground,
      addUploadedBackground,
      addUrlBackground,
      deleteCustomBackground,
      addSubject,
      updateSubject,
      deleteSubject,
      recordManualOrCompletedSession,
      addDumpNote,
      toggleNotePin,
      toggleNoteExplore,
      toggleNoteComplete,
      deleteDumpNote,
      saveExam,
      reassignExamSubject,
      deleteExam,
      addExamNote,
      deleteExamNote,
      customThemes,
      updateSettings,
      applyTheme,
      saveCustomTheme,
      duplicateThemeAsCustom,
      deleteCustomTheme,
      addCustomQuote,
      deleteCustomQuote,
      stopAlarm,
      previewStartSound,
      previewCompletionSound,
      restoreDefaultAudio,
      testSound,
      buildExportPayload,
      applyImport,
      resetStats,
    ],
  );

  return (
    <ToastActionContext.Provider value={showToast}>
      <ToastStateContext.Provider value={toastMessage}>
        <AlarmStateContext.Provider value={alarmPlaying}>
          <OverclockClockContext.Provider value={nowMs}>
            <OverclockDataContext.Provider value={dataValue}>
              <OverclockTimerProvider
                hydrated={hydrated}
                dataRef={dataRef}
                timerSyncRef={timerSyncRef}
                updateSettings={updateSettings}
                recordManualOrCompletedSession={recordManualOrCompletedSession}
                showToast={showToast}
                setAlarmPlaying={setAlarmPlaying}
              >
                {children}
              </OverclockTimerProvider>
            </OverclockDataContext.Provider>
          </OverclockClockContext.Provider>
        </AlarmStateContext.Provider>
      </ToastStateContext.Provider>
    </ToastActionContext.Provider>
  );
}

/** Subscribe only to persistent data, telemetry, daily overview, and settings (isolated from timer ticks, toasts, alarm, and minute clock). */
export function useOverclockData(): OverclockDataContextValue {
  const ctx = useContext(OverclockDataContext);
  if (!ctx) {
    throw new Error('useOverclockData must be used within an OverclockProvider');
  }
  return ctx;
}

/** Subscribe ONLY to active toast message (used by AppShell ToastHost so toasts never re-render pages). */
export function useToastMessage(): string | null {
  return useContext(ToastStateContext);
}

/** Referentially stable toast trigger that never causes subscriber re-renders. */
export function useToastAction(): (msg: string) => void {
  return useContext(ToastActionContext);
}

/** Subscribe ONLY to minute-level clock ticks (used by exam status lists). */
export function useOverclockClock(): number {
  return useContext(OverclockClockContext);
}

/** Subscribe ONLY to alarm active state (`true | false`), keeping MusicProvider isolated from unrelated data updates. */
export function useAlarmPlaying(): boolean {
  return useContext(AlarmStateContext);
}

/** Subscribe only to timer status transitions (`idle | running | paused`), ignoring per-second countdown ticks. */
export function useTimerStatus(): TimerState['status'] {
  return useContext(TimerStatusContext);
}

/** Subscribe to high-frequency timer countdown state and controls. */
export function useOverclockTimer(): OverclockTimerContextValue {
  const ctx = useContext(OverclockTimerContext);
  if (!ctx) {
    throw new Error('useOverclockTimer must be used within an OverclockProvider');
  }
  return ctx;
}

/** Combined hook preserved for backward compatibility and pages that need both data & timer. */
export function useOverclock(): OverclockContextValue {
  const data = useOverclockData();
  const timer = useOverclockTimer();
  const nowMs = useOverclockClock();
  const toastMessage = useToastMessage();
  const alarmPlaying = useAlarmPlaying();
  return useMemo(
    () => ({ ...data, ...timer, nowMs, toastMessage, alarmPlaying }),
    [data, timer, nowMs, toastMessage, alarmPlaying],
  );
}
