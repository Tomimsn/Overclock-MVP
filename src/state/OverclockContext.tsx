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
import { DEFAULT_SETTINGS, resolveTheme, THEMES } from '@/domain/constants';
import { resolveTimezone, toDateKey } from '@/domain/dates';
import { BACKUP_VERSION, mergeAppData, type ParsedBackup } from '@/domain/schemas';
import { deriveAllStats, type DerivedTelemetry, toLegacyStats } from '@/domain/stats';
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
  DumpNote,
  Exam,
  ExamNote,
  PresetId,
  Session,
  Settings,
  Subject,
} from '@/domain/types';
import { audioService } from '@/services/audio';
import { pickRandomQuote } from '@/services/quotes';
import { createEmptyAppData, getBrowserRepository } from '@/storage/repository';

export interface OverclockContextValue {
  hydrated: boolean;
  nowMs: number;
  data: AppData;
  telemetry: DerivedTelemetry;
  resolvedTimezone: string;
  // Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;
  // Subjects
  addSubject: (input: { name: string; color: string; icon: string }) => void;
  updateSubject: (id: string, input: { name: string; color: string; icon: string }) => void;
  deleteSubject: (id: string) => void;
  // Sessions
  recordManualOrCompletedSession: (minutes: number, subjectId: string) => void;
  // Dump notes
  addDumpNote: (text: string) => void;
  toggleNotePin: (id: string) => void;
  toggleNoteExplore: (id: string) => void;
  toggleNoteComplete: (id: string) => void;
  deleteDumpNote: (id: string) => void;
  // Exams & Exam notes
  saveExam: (input: Omit<Exam, 'id' | 'createdAt'> & { id?: string }) => void;
  deleteExam: (id: string) => void;
  addExamNote: (text: string) => void;
  deleteExamNote: (id: string) => void;
  // Settings & Theme
  updateSettings: (patch: Partial<Settings>) => void;
  applyTheme: (themeKey: string) => void;
  addCustomQuote: (text: string) => void;
  deleteCustomQuote: (index: number) => void;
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
  // Timer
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

const OverclockContext = createContext<OverclockContextValue | null>(null);

export function OverclockProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [data, setData] = useState<AppData>(() => createEmptyAppData());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [timer, setTimer] = useState<TimerState>(() => createInitialTimerState(DEFAULT_SETTINGS));
  const [sessionObjective, setSessionObjective] = useState('');
  const [currentQuote, setCurrentQuote] = useState('Iniciando sistema de enfoque');
  const [todayTick, setTodayTick] = useState<number>(() => Date.now());

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoStartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  // Load persisted data once on client mount (scheduled in microtask to avoid sync effect setState)
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const repo = getBrowserRepository();
      const loaded = repo.loadAll();
      dataRef.current = loaded;
      setData(loaded);
      setTimer(createInitialTimerState(loaded.settings));
      setCurrentQuote(pickRandomQuote(loaded.settings.customQuotes));
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Refresh reference clock every minute so midnight / week boundaries roll over cleanly
  useEffect(() => {
    const id = setInterval(() => setTodayTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const resolvedTimezone = useMemo(
    () => resolveTimezone(data.settings.examTimezone),
    [data.settings.examTimezone],
  );

  const telemetry = useMemo(
    () => deriveAllStats(data.sessions, data.subjects, new Date(todayTick), undefined),
    [data.sessions, data.subjects, todayTick],
  );

  // Sync theme, animations, and glow CSS attributes on <body>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const themeDef = resolveTheme(data.settings.theme);
    THEMES.forEach((t) => document.body.classList.remove(`theme-${t.key}`));
    document.body.classList.add(`theme-${themeDef.key}`);
    document.documentElement.style.setProperty('--accent', themeDef.accent);
    document.body.dataset.animations = data.settings.animations ? 'on' : 'off';
    document.body.dataset.glow = data.settings.glow ? 'on' : 'off';
  }, [data.settings.theme, data.settings.animations, data.settings.glow]);

  // Helper to evaluate and persist newly unlocked achievements
  const checkAndPersistAchievements = useCallback(
    (nextData: AppData) => {
      const derived = deriveAllStats(nextData.sessions, nextData.subjects);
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
    (id: string) => {
      setData((prev) => {
        const nextSubjects = prev.subjects.filter((s) => s.id !== id);
        const nextSettings =
          prev.settings.lastSubject === id
            ? { ...prev.settings, lastSubject: '' }
            : prev.settings;
        const repo = getBrowserRepository();
        repo.saveSubjects(nextSubjects);
        if (nextSettings !== prev.settings) {
          repo.saveSettings(nextSettings);
        }
        return { ...prev, subjects: nextSubjects, settings: nextSettings };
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
      const newSession: Session = {
        id: Date.now(),
        date: toDateKey(now),
        minutes: Math.round(minutes),
        subject: subjectId || '',
        timestamp: now.toISOString(),
      };
      setData((prev) => {
        const nextSessions = [...prev.sessions, newSession];
        getBrowserRepository().saveSessions(nextSessions, prev.subjects);
        return checkAndPersistAchievements({ ...prev, sessions: nextSessions });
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

  // --- EXAMS ---
  const saveExam = useCallback(
    (input: Omit<Exam, 'id' | 'createdAt'> & { id?: string }) => {
      const isEdit = Boolean(input.id);
      setData((prev) => {
        let nextExams: Exam[];
        if (isEdit) {
          nextExams = prev.exams.map((e) =>
            e.id === input.id ? { ...e, ...input, id: e.id } : e,
          );
        } else {
          const created: Exam = {
            ...input,
            id: `ex_${Date.now()}`,
            createdAt: new Date().toISOString(),
          };
          nextExams = [...prev.exams, created];
        }
        getBrowserRepository().saveExams(nextExams);
        return { ...prev, exams: nextExams };
      });
      showToast(isEdit ? '✓ EXAMEN ACTUALIZADO' : '✓ EXAMEN CREADO');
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

  // --- SETTINGS ---
  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((prev) => {
      const nextSettings: Settings = { ...prev.settings, ...patch };
      getBrowserRepository().saveSettings(nextSettings);
      return { ...prev, settings: nextSettings };
    });
  }, []);

  const applyTheme = useCallback((themeKey: string) => {
    const resolved = resolveTheme(themeKey);
    setData((prev) => {
      const nextSettings: Settings = {
        ...prev.settings,
        theme: resolved.key,
        mode: resolved.key,
      };
      getBrowserRepository().saveSettings(nextSettings);
      return { ...prev, settings: nextSettings };
    });
  }, []);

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

  const testSound = useCallback(() => {
    audioService.play('start', dataRef.current.settings.soundEnabled, dataRef.current.settings.volume);
  }, []);

  // --- QUOTES ---
  const rotateQuote = useCallback(() => {
    if (!dataRef.current.settings.showQuotes) return;
    setCurrentQuote((prev) => pickRandomQuote(dataRef.current.settings.customQuotes, prev));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const id = setInterval(rotateQuote, 300_000);
    return () => clearInterval(id);
  }, [hydrated, rotateQuote]);

  // --- TIMER ENGINE ---
  const startTimer = useCallback(() => {
    if (autoStartTimerRef.current) {
      clearTimeout(autoStartTimerRef.current);
      autoStartTimerRef.current = null;
    }
    const { settings } = dataRef.current;
    audioService.play('start', settings.soundEnabled, settings.volume);
    rotateQuote();
    setTimer((prev) => startOrResumeTimer(prev, Date.now(), settings.lastSubject || ''));
  }, [rotateQuote]);

  const pauseActiveTimer = useCallback(() => {
    setTimer((prev) => pauseTimer(prev, Date.now()));
    showToast('Sesión en pausa.');
  }, [showToast]);

  const resetCurrentPhase = useCallback(() => {
    if (autoStartTimerRef.current) {
      clearTimeout(autoStartTimerRef.current);
      autoStartTimerRef.current = null;
    }
    setTimer((prev) => resetTimerPhase(prev, dataRef.current.settings));
    showToast('Fase reiniciada.');
  }, [showToast]);

  const abortMission = useCallback(() => {
    if (autoStartTimerRef.current) {
      clearTimeout(autoStartTimerRef.current);
      autoStartTimerRef.current = null;
    }
    setTimer((prev) => abortTimerCycle(prev, dataRef.current.settings));
    showToast('Misión abortada. El cronómetro ha sido reiniciado.');
  }, [showToast]);

  const selectPreset = useCallback((preset: PresetId) => {
    setData((prev) => {
      const nextSettings: Settings = { ...prev.settings, preset };
      getBrowserRepository().saveSettings(nextSettings);
      setTimer((t) => {
        if (t.status !== 'idle') return { ...t, preset };
        const totalSec = getPhaseDurationSeconds('focus', preset, nextSettings);
        return { ...t, preset, phase: 'focus', totalSec, remainSec: totalSec };
      });
      return { ...prev, settings: nextSettings };
    });
  }, []);

  const updateCustomDurations = useCallback(
    (patch: {
      focusMin?: number;
      breakMin?: number;
      longBreakMin?: number;
      maxCycles?: number;
    }) => {
      setData((prev) => {
        const nextSettings: Settings = { ...prev.settings, ...patch };
        getBrowserRepository().saveSettings(nextSettings);
        setTimer((t) => {
          const nextMaxCycles = patch.maxCycles ?? t.maxCycles;
          if (t.status === 'idle' && t.preset === 'custom') {
            const totalSec = getPhaseDurationSeconds(t.phase, 'custom', nextSettings);
            return {
              ...t,
              maxCycles: nextMaxCycles,
              totalSec,
              remainSec: totalSec,
            };
          }
          return { ...t, maxCycles: nextMaxCycles };
        });
        return { ...prev, settings: nextSettings };
      });
    },
    [],
  );

  // Timestamp-driven tick loop (250ms cadence for crisp, drift-free display)
  useEffect(() => {
    if (timer.status !== 'running') return;

    const id = setInterval(() => {
      setTimer((prev) => {
        if (prev.status !== 'running') return prev;
        const { state, completed } = tickTimer(prev, Date.now());
        if (!completed) return state;

        const { settings } = dataRef.current;
        const result = completeTimerPhase(prev, settings);

        // Schedule side-effects outside React updater purity
        queueMicrotask(() => {
          if (result.recordedMinutes !== null) {
            recordManualOrCompletedSession(
              result.recordedMinutes,
              prev.sessionSubject || settings.lastSubject || '',
            );
          }
          audioService.play(result.soundEvent, settings.soundEnabled, settings.volume);
          showToast(result.toastMessage);
          rotateQuote();

          if (settings.autostart) {
            if (autoStartTimerRef.current) clearTimeout(autoStartTimerRef.current);
            autoStartTimerRef.current = setTimeout(() => {
              setTimer((curr) =>
                startOrResumeTimer(curr, Date.now(), dataRef.current.settings.lastSubject || ''),
              );
              audioService.play(
                'start',
                dataRef.current.settings.soundEnabled,
                dataRef.current.settings.volume,
              );
            }, 1500);
          }
        });

        return result.nextState;
      });
    }, 250);

    return () => clearInterval(id);
  }, [timer.status, recordManualOrCompletedSession, rotateQuote, showToast]);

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
      setData(nextData);
      setTimer(createInitialTimerState(nextData.settings));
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

  const value = useMemo<OverclockContextValue>(
    () => ({
      hydrated,
      nowMs: todayTick,
      data,
      telemetry,
      resolvedTimezone,
      toastMessage,
      showToast,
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
      deleteExam,
      addExamNote,
      deleteExamNote,
      updateSettings,
      applyTheme,
      addCustomQuote,
      deleteCustomQuote,
      testSound,
      buildExportPayload,
      applyImport,
      resetStats,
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
      hydrated,
      todayTick,
      data,
      telemetry,
      resolvedTimezone,
      toastMessage,
      showToast,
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
      deleteExam,
      addExamNote,
      deleteExamNote,
      updateSettings,
      applyTheme,
      addCustomQuote,
      deleteCustomQuote,
      testSound,
      buildExportPayload,
      applyImport,
      resetStats,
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

  return <OverclockContext.Provider value={value}>{children}</OverclockContext.Provider>;
}

export function useOverclock(): OverclockContextValue {
  const ctx = useContext(OverclockContext);
  if (!ctx) {
    throw new Error('useOverclock must be used within an OverclockProvider');
  }
  return ctx;
}
