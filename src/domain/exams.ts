/**
 * Pure exam status, timezone countdown, and grade average calculations.
 * Fixes legacy BUG-04 (examDateInTZ double-timezone conversion).
 */
import { resolveTimezone, wallClockToEpochMs } from './dates';
import type { Exam } from './types';

export type ResolvedExamStatus = 'pending' | 'today-state' | 'past-pending' | 'approved' | 'failed';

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
 * - Explicit `'approved'` / `'failed'` always win.
 * - Within 24 hours past scheduled time -> `'today-state'`.
 * - More than 24 hours past scheduled time -> `'past-pending'`.
 * - Future -> `'pending'`.
 */
export function resolveExamStatus(
  exam: Pick<Exam, 'date' | 'time' | 'status'>,
  nowMs: number = Date.now(),
  examTimezone?: string,
): ResolvedExamStatus {
  if (exam.status === 'approved' || exam.status === 'failed') {
    return exam.status;
  }
  const examMs = getExamEpochMs(exam, examTimezone);
  if (Number.isNaN(examMs)) return 'pending';

  const diff = examMs - nowMs;
  if (diff <= 0 && diff > -MS_PER_DAY) return 'today-state';
  if (diff <= -MS_PER_DAY) return 'past-pending';
  return 'pending';
}

export function isPastExam(
  exam: Pick<Exam, 'date' | 'time' | 'status'>,
  nowMs: number = Date.now(),
  examTimezone?: string,
): boolean {
  const status = resolveExamStatus(exam, nowMs, examTimezone);
  return status === 'approved' || status === 'failed' || status === 'past-pending';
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
  return exams
    .filter((e) => !isPastExam(e, nowMs, examTimezone))
    .sort((a, b) => getExamEpochMs(a, examTimezone) - getExamEpochMs(b, examTimezone));
}

export function getHistoryExams(
  exams: Exam[],
  nowMs: number = Date.now(),
  examTimezone?: string,
): Exam[] {
  return exams
    .filter((e) => isPastExam(e, nowMs, examTimezone))
    .sort((a, b) => getExamEpochMs(b, examTimezone) - getExamEpochMs(a, examTimezone));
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
