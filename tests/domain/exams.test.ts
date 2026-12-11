import { describe, expect, it } from 'vitest';
import { wallClockToEpochMs } from '@/domain/dates';
import {
  calculateGradeAverage,
  getExamCountdown,
  getHistoryExams,
  getUpcomingExams,
  isPastExam,
  resolveExamStatus,
} from '@/domain/exams';
import type { Exam } from '@/domain/types';

describe('Exam timezone & countdown calculations', () => {
  it('fixes BUG-04: converts wall-clock time accurately in any IANA timezone regardless of host TZ', () => {
    // 2026-06-15 10:00 in America/Argentina/Buenos_Aires (UTC-3) = 13:00Z
    const arMs = wallClockToEpochMs('2026-06-15', '10:00', 'America/Argentina/Buenos_Aires');
    expect(new Date(arMs).toISOString()).toBe('2026-06-15T13:00:00.000Z');

    // 2026-06-15 10:00 in Asia/Tokyo (UTC+9) = 01:00Z
    const jpMs = wallClockToEpochMs('2026-06-15', '10:00', 'Asia/Tokyo');
    expect(new Date(jpMs).toISOString()).toBe('2026-06-15T01:00:00.000Z');

    // 2026-07-01 10:00 in Europe/Madrid (CEST UTC+2) = 08:00Z
    const esSummer = wallClockToEpochMs('2026-07-01', '10:00', 'Europe/Madrid');
    expect(new Date(esSummer).toISOString()).toBe('2026-07-01T08:00:00.000Z');

    // 2026-01-15 10:00 in Europe/Madrid (CET UTC+1) = 09:00Z
    const esWinter = wallClockToEpochMs('2026-01-15', '10:00', 'Europe/Madrid');
    expect(new Date(esWinter).toISOString()).toBe('2026-01-15T09:00:00.000Z');
  });

  it('computes exact countdown and urgent state', () => {
    const exam: Exam = {
      id: 'ex_1',
      title: 'Parcial 1',
      subjectId: '',
      desc: '',
      date: '2026-12-15',
      time: '14:00',
      type: 'Parcial',
      status: 'pending',
      grade: null,
    };

    // 2 days, 3 hours, 15 mins, 30 secs before 2026-12-15T17:00:00Z (14:00 AR)
    const now = Date.parse('2026-12-13T13:44:30Z');
    const cd = getExamCountdown(exam, now, 'America/Argentina/Buenos_Aires');
    expect(cd).toEqual({
      days: 2,
      hours: 3,
      mins: 15,
      secs: 30,
      totalSec: 2 * 86400 + 3 * 3600 + 15 * 60 + 30,
      isUrgent: false,
      isReached: false,
    });

    // 5 hours before -> urgent
    const urgentNow = Date.parse('2026-12-15T12:00:00Z');
    const urgentCd = getExamCountdown(exam, urgentNow, 'America/Argentina/Buenos_Aires');
    expect(urgentCd.days).toBe(0);
    expect(urgentCd.hours).toBe(5);
    expect(urgentCd.isUrgent).toBe(true);
  });

  it('handles pending, today-state (0..24h past), past-pending (>24h past), approved, and failed', () => {
    const base: Exam = {
      id: 'ex_2',
      title: 'Final',
      subjectId: '',
      desc: '',
      date: '2026-12-10',
      time: '10:00',
      type: 'Final',
      status: 'pending',
      grade: null,
    };

    expect(resolveExamStatus(base, Date.parse('2026-12-10T09:00:00Z'), 'UTC')).toBe('pending');
    expect(isPastExam(base, Date.parse('2026-12-10T09:00:00Z'), 'UTC')).toBe(false);

    // 2 hours past -> today-state (still shown in upcoming with HOY badge)
    expect(resolveExamStatus(base, Date.parse('2026-12-10T12:00:00Z'), 'UTC')).toBe('today-state');
    expect(isPastExam(base, Date.parse('2026-12-10T12:00:00Z'), 'UTC')).toBe(false);

    // 25 hours past -> past-pending (moves to history)
    expect(resolveExamStatus(base, Date.parse('2026-12-11T11:00:00Z'), 'UTC')).toBe('past-pending');
    expect(isPastExam(base, Date.parse('2026-12-11T11:00:00Z'), 'UTC')).toBe(true);

    // Explicit approved/failed always in history even if date is future
    const approved = { ...base, status: 'approved' as const, grade: '9' };
    expect(resolveExamStatus(approved, Date.parse('2026-12-01T00:00:00Z'), 'UTC')).toBe('approved');
    expect(isPastExam(approved, Date.parse('2026-12-01T00:00:00Z'), 'UTC')).toBe(true);
  });

  it('sorts upcoming ascending, history descending, and computes grade average', () => {
    const exams: Exam[] = [
      { id: '1', title: 'Later', subjectId: '', desc: '', date: '2026-12-20', time: '09:00', type: 'Parcial', status: 'pending', grade: null },
      { id: '2', title: 'Soon', subjectId: '', desc: '', date: '2026-12-12', time: '09:00', type: 'Parcial', status: 'pending', grade: null },
      { id: '3', title: 'OldA', subjectId: '', desc: '', date: '2026-11-01', time: '09:00', type: 'Parcial', status: 'approved', grade: '8.5' },
      { id: '4', title: 'OldB', subjectId: '', desc: '', date: '2026-11-20', time: '09:00', type: 'Final', status: 'approved', grade: 9.5 },
    ];
    const now = Date.parse('2026-12-11T00:00:00Z');
    expect(getUpcomingExams(exams, now, 'UTC').map((e) => e.id)).toEqual(['2', '1']);
    expect(getHistoryExams(exams, now, 'UTC').map((e) => e.id)).toEqual(['4', '3']);

    const avg = calculateGradeAverage(getHistoryExams(exams, now, 'UTC'));
    expect(avg.gradedCount).toBe(2);
    expect(avg.average).toBeCloseTo(9.0);
  });
});
