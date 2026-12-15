/**
 * Pure exam status, timezone countdown, and grade average calculations.
 * Fixes legacy BUG-04 (examDateInTZ double-timezone conversion).
 */
import { resolveTimezone, wallClockToEpochMs } from './dates';
import type { Exam, ExamStatus, Subject } from './types';

export type ResolvedExamStatus =
  | 'pending'
  | 'prepared'
  | 'completed'
  | 'today-state'
  | 'past-pending'
  | 'approved'
  | 'failed';

export type ExamTypeCategory = 'midterm' | 'final' | 'retake' | 'other';

export interface ExamCountdown {
  days: number;
  hours: number;
  mins: number;
  secs: number;
  totalSec: number;
  isUrgent: boolean;
  isReached: boolean;
}

const MS_PER_DAY = 86_400_000;

/** Computes the UTC epoch ms when an exam occurs in the user's selected timezone. */
export function getExamEpochMs(exam: Pick<Exam, 'date' | 'time'>, examTimezone?: string): number {
  const tz = resolveTimezone(examTimezone);
  return wallClockToEpochMs(exam.date, exam.time || '23:59', tz);
}

/**
 * Resolves display status of an exam at `nowMs`:
 * - Explicit `'completed'`, `'approved'`, or `'failed'` always win (history).
 * - Within 24 hours past scheduled time -> `'today-state'`.
 * - More than 24 hours past scheduled time -> `'past-pending'`.
 * - Future -> `'prepared'` if marked prepared, else `'pending'`.
 */
export function resolveExamStatus(
  exam: Pick<Exam, 'date' | 'time' | 'status'>,
  nowMs: number = Date.now(),
  examTimezone?: string,
): ResolvedExamStatus {
  if (exam.status === 'approved' || exam.status === 'failed' || exam.status === 'completed') {
    return exam.status;
  }
  const examMs = getExamEpochMs(exam, examTimezone);
  if (Number.isNaN(examMs)) return exam.status === 'prepared' ? 'prepared' : 'pending';

  const diff = examMs - nowMs;
  if (diff <= 0 && diff > -MS_PER_DAY) return 'today-state';
  if (diff <= -MS_PER_DAY) return 'past-pending';
  return exam.status === 'prepared' ? 'prepared' : 'pending';
}

export function isPastExam(
  exam: Pick<Exam, 'date' | 'time' | 'status'>,
  nowMs: number = Date.now(),
  examTimezone?: string,
): boolean {
  const status = resolveExamStatus(exam, nowMs, examTimezone);
  return (
    status === 'completed' ||
    status === 'approved' ||
    status === 'failed' ||
    status === 'past-pending'
  );
}

export function getExamCountdown(
  exam: Pick<Exam, 'date' | 'time'>,
  nowMs: number = Date.now(),
  examTimezone?: string,
): ExamCountdown {
  const examMs = getExamEpochMs(exam, examTimezone);
  const diff = Number.isNaN(examMs) ? 0 : Math.max(0, examMs - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return {
    days,
    hours,
    mins,
    secs,
    totalSec,
    isUrgent: days === 0 && totalSec > 0,
    isReached: totalSec === 0,
  };
}

export function getUpcomingExams(
  exams: Exam[],
  nowMs: number = Date.now(),
  examTimezone?: string,
): Exam[] {
  const tz = resolveTimezone(examTimezone);
  const entries: { exam: Exam; epoch: number }[] = [];
  for (let i = 0; i < exams.length; i++) {
    const e = exams[i];
    if (!isPastExam(e, nowMs, tz)) {
      entries.push({ exam: e, epoch: getExamEpochMs(e, tz) });
    }
  }
  entries.sort((a, b) => a.epoch - b.epoch);
  return entries.map((x) => x.exam);
}

export function getHistoryExams(
  exams: Exam[],
  nowMs: number = Date.now(),
  examTimezone?: string,
): Exam[] {
  const tz = resolveTimezone(examTimezone);
  const entries: { exam: Exam; epoch: number }[] = [];
  for (let i = 0; i < exams.length; i++) {
    const e = exams[i];
    if (isPastExam(e, nowMs, tz)) {
      entries.push({ exam: e, epoch: getExamEpochMs(e, tz) });
    }
  }
  entries.sort((a, b) => b.epoch - a.epoch);
  return entries.map((x) => x.exam);
}

export interface GradeAverageInfo {
  average: number | null;
  gradedCount: number;
}

export function calculateGradeAverage(exams: Exam[]): GradeAverageInfo {
  const numericGrades: number[] = [];
  for (const e of exams) {
    if (e.grade === null || e.grade === '') continue;
    const n = typeof e.grade === 'number' ? e.grade : Number.parseFloat(e.grade);
    if (Number.isFinite(n)) {
      numericGrades.push(n);
    }
  }
  if (numericGrades.length === 0) {
    return { average: null, gradedCount: 0 };
  }
  const sum = numericGrades.reduce((a, b) => a + b, 0);
  return {
    average: sum / numericGrades.length,
    gradedCount: numericGrades.length,
  };
}

/** Returns all exams strictly associated with a specific subject. */
export function getExamsForSubject(exams: Exam[], subjectId: string): Exam[] {
  if (!subjectId) return [];
  return exams.filter((e) => e.subjectId === subjectId);
}

/** Detects legacy exams without a valid existing subjectId so zero historical data is lost. */
export function getOrphanedExams(exams: Exam[], subjects: Pick<Subject, 'id'>[]): Exam[] {
  const validIds = new Set(subjects.map((s) => s.id));
  return exams.filter((e) => !e.subjectId || !validIds.has(e.subjectId));
}

/** Classifies exam type for visual differentiation between Parcial, Final, Recuperatorio, and others. */
export function getExamTypeCategory(type: string): ExamTypeCategory {
  const normalized = type.trim().toLowerCase();
  if (normalized.includes('final')) return 'final';
  if (normalized.includes('recupera')) return 'retake';
  if (normalized.includes('parcial') || normalized.includes('midterm')) return 'midterm';
  return 'other';
}

export function formatExamStatusLabel(status: ExamStatus | ResolvedExamStatus): string {
  switch (status) {
    case 'prepared':
      return 'PREPARADO';
    case 'completed':
      return 'COMPLETADO';
    case 'approved':
      return 'APROBADO';
    case 'failed':
      return 'REPROBADO';
    case 'today-state':
      return 'HOY';
    case 'past-pending':
      return 'PENDIENTE (PASADO)';
    case 'pending':
    default:
      return 'PENDIENTE';
  }
}
