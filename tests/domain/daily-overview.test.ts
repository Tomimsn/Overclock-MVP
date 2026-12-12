import { describe, expect, it } from 'vitest';
import { deriveAllStats, deriveDailyOverview } from '@/domain/stats';
import type { Session, Subject } from '@/domain/types';

const AR_TZ = 'America/Argentina/Buenos_Aires';

const SUBJECTS: Subject[] = [
  { id: 'math', name: 'Análisis Matemático', color: '#00e5ff', icon: '📐' },
  { id: 'phys', name: 'Física II', color: '#ff8000', icon: '🔬' },
];

describe('deriveDailyOverview — Today’s Overview domain rules', () => {
  const refToday = new Date('2026-12-12T15:00:00-03:00');

  it('handles a day with no recorded activity gracefully without fabricating averages', () => {
    const res = deriveDailyOverview([], SUBJECTS, {
      referenceDate: refToday,
      dailyGoalMinutes: 120,
      cyclesPerPomodoro: 4,
      timeZone: AR_TZ,
    });

    expect(res.dateKey).toBe('2026-12-12');
    expect(res.totalMinutes).toBe(0);
    expect(res.completedSessions).toBe(0);
    expect(res.completedCycles).toBe(0);
    expect(res.sessionsInCurrentCycle).toBe(0);
    expect(res.avgSessionMinutes).toBeNull();
    expect(res.dailyGoalMinutes).toBe(120);
    expect(res.goalProgressPercent).toBe(0);
    expect(res.goalRemainingMinutes).toBe(120);
    expect(res.goalSurplusMinutes).toBe(0);
    expect(res.goalReached).toBe(false);
    expect(res.xpToday).toBe(0);
    expect(res.subjectDistribution).toEqual([]);
    expect(res.todaySessions).toEqual([]);
  });

  it('computes single session, multiple subjects, and orphaned/unassigned buckets accurately', () => {
    const sessions: Session[] = [
      // Yesterday (excluded)
      {
        id: 1,
        date: '2026-12-11',
        minutes: 45,
        subject: 'math',
        timestamp: '2026-12-11T18:00:00-03:00',
      },
      // Today: Math 25m + 35m = 60m (2 sessions)
      {
        id: 2,
        date: '2026-12-12',
        minutes: 25,
        subject: 'math',
        timestamp: '2026-12-12T09:00:00-03:00',
      },
      {
        id: 3,
        date: '2026-12-12',
        minutes: 35,
        subject: 'math',
        timestamp: '2026-12-12T10:00:00-03:00',
      },
      // Today: Physics 30m (1 session)
      {
        id: 4,
        date: '2026-12-12',
        minutes: 30,
        subject: 'phys',
        timestamp: '2026-12-12T11:30:00-03:00',
      },
      // Today: Deleted subject 10m (1 session)
      {
        id: 5,
        date: '2026-12-12',
        minutes: 10,
        subject: 'old_removed',
        timestamp: '2026-12-12T13:00:00-03:00',
      },
      // Invalid 0-minute session (ignored)
      {
        id: 6,
        date: '2026-12-12',
        minutes: 0,
        subject: 'math',
        timestamp: '2026-12-12T14:00:00-03:00',
      },
    ];

    const res = deriveDailyOverview(sessions, SUBJECTS, {
      referenceDate: refToday,
      dailyGoalMinutes: 120,
      cyclesPerPomodoro: 4,
      timeZone: AR_TZ,
    });

    expect(res.totalMinutes).toBe(100);
    expect(res.completedSessions).toBe(4);
    expect(res.completedCycles).toBe(1);
    expect(res.sessionsInCurrentCycle).toBe(0);
    expect(res.avgSessionMinutes).toBe(25);
    expect(res.goalProgressPercent).toBe(83);
    expect(res.goalRemainingMinutes).toBe(20);
    expect(res.goalReached).toBe(false);
    expect(res.xpToday).toBe(200);

    // Sorted newest-first
    expect(res.todaySessions.map((s) => s.id)).toEqual([5, 4, 3, 2]);

    // Subject distribution strictly for today
    expect(res.subjectDistribution).toHaveLength(3);
    expect(res.subjectDistribution[0]).toMatchObject({
      id: 'math',
      minutes: 60,
      sessions: 2,
      percentage: 60,
    });
    expect(res.subjectDistribution[1]).toMatchObject({
      id: 'phys',
      minutes: 30,
      sessions: 1,
      percentage: 30,
    });
    expect(res.subjectDistribution[2]).toMatchObject({
      id: '__deleted__',
      name: 'Materia eliminada',
      minutes: 10,
      sessions: 1,
      percentage: 10,
    });
  });

  it('tracks completed and surpassed daily goals and variable Pomodoro cycle sizes', () => {
    const sessions: Session[] = Array.from({ length: 5 }, (_, idx) => ({
      id: idx + 1,
      date: '2026-12-12',
      minutes: 30,
      subject: 'math',
      timestamp: `2026-12-12T1${idx}:00:00-03:00`,
    }));

    const res = deriveDailyOverview(sessions, SUBJECTS, {
      referenceDate: refToday,
      dailyGoalMinutes: 120,
      cyclesPerPomodoro: 3,
      timeZone: AR_TZ,
    });

    expect(res.totalMinutes).toBe(150);
    expect(res.completedSessions).toBe(5);
    expect(res.completedCycles).toBe(1); // floor(5/3) = 1
    expect(res.sessionsInCurrentCycle).toBe(2); // 5 % 3 = 2
    expect(res.goalReached).toBe(true);
    expect(res.goalProgressPercent).toBe(100);
    expect(res.goalRawPercent).toBe(125);
    expect(res.goalRemainingMinutes).toBe(0);
    expect(res.goalSurplusMinutes).toBe(30);
  });

  it('attributes midnight-crossing sessions identically to Telemetry (local calendar day)', () => {
    // Session A finished 23:55 local on Dec 11 (UTC is already Dec 12 02:55Z!)
    // Session B started 23:45 Dec 11 and finished 00:10 local on Dec 12 (UTC is Dec 12 03:10Z)
    const sessions: Session[] = [
      {
        id: 10,
        date: '2026-12-12', // Legacy UTC bug date
        minutes: 25,
        subject: 'math',
        timestamp: '2026-12-12T02:55:00.000Z', // 23:55 Dec 11 in AR (-03:00)
      },
      {
        id: 11,
        date: '2026-12-12',
        minutes: 25,
        subject: 'phys',
        timestamp: '2026-12-12T03:10:00.000Z', // 00:10 Dec 12 in AR (-03:00)
      },
    ];

    const dailyDec12 = deriveDailyOverview(sessions, SUBJECTS, {
      referenceDate: new Date('2026-12-12T08:00:00-03:00'),
      timeZone: AR_TZ,
    });
    const telemetryDec12 = deriveAllStats(
      sessions,
      SUBJECTS,
      new Date('2026-12-12T08:00:00-03:00'),
      AR_TZ,
    );

    // Only session 11 belongs to local Dec 12; session 10 belongs to local Dec 11
    expect(dailyDec12.totalMinutes).toBe(25);
    expect(dailyDec12.completedSessions).toBe(1);
    expect(dailyDec12.todaySessions[0].id).toBe(11);
    // Exact consistency with Telemetry heatmap for Dec 12
    expect(telemetryDec12.heatmap['2026-12-12']).toBe(dailyDec12.totalMinutes);
    expect(telemetryDec12.heatmap['2026-12-11']).toBe(25);
  });
});
