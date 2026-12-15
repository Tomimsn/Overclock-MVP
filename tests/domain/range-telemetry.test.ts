import { describe, expect, it } from 'vitest';
import {
  getCalendarMonthRange,
  getPreviousTelemetryPeriodRange,
} from '@/domain/dates';
import { deriveDailyOverview, deriveRangeTelemetry } from '@/domain/stats';
import type { Session, Subject } from '@/domain/types';

const AR_TZ = 'America/Argentina/Buenos_Aires';

const SUBJECTS: Subject[] = [
  { id: 'math', name: 'Análisis', color: '#00e5ff', icon: '📐' },
  { id: 'algo', name: 'Algoritmos', color: '#ff8000', icon: '💻' },
];

describe('Calendar month & previous period date boundaries', () => {
  it('computes exact month boundaries including leap years and Jan→Dec year rollover', () => {
    // Leap year Feb 2024 -> 29 days
    const febLeap = getCalendarMonthRange(new Date('2024-02-15T12:00:00Z'), 'UTC');
    expect(febLeap.startKey).toBe('2024-02-01');
    expect(febLeap.endKey).toBe('2024-02-29');
    expect(febLeap.dayKeys).toHaveLength(29);

    // Non-leap Feb 2026 -> 28 days
    const feb2026 = getCalendarMonthRange(new Date('2026-02-10T12:00:00Z'), 'UTC');
    expect(feb2026.endKey).toBe('2026-02-28');
    expect(feb2026.dayKeys).toHaveLength(28);

    // Jan 2027 previous month -> Dec 2026 (31 days)
    const prevOfJan = getPreviousTelemetryPeriodRange('month', new Date('2027-01-10T12:00:00Z'), 'UTC');
    expect(prevOfJan.startKey).toBe('2026-12-01');
    expect(prevOfJan.endKey).toBe('2026-12-31');
    expect(prevOfJan.dayKeys).toHaveLength(31);
  });
});

describe('deriveRangeTelemetry — Today, Week, Month accuracy & consistency', () => {
  // Reference: Tuesday 2026-12-15 16:00-03:00 (Week = Mon Dec 14 .. Sun Dec 20, Month = Dec 1 .. Dec 31)
  const refDate = new Date('2026-12-15T16:00:00-03:00');

  const sessions: Session[] = [
    // Previous month (Nov 2026): 100m
    { id: 1, date: '2026-11-20', minutes: 100, subject: 'math', timestamp: '2026-11-20T15:00:00-03:00' },
    // Earlier this month & previous week (Wed Dec 9): 80m
    { id: 2, date: '2026-12-09', minutes: 80, subject: 'algo', timestamp: '2026-12-09T14:00:00-03:00' },
    // Yesterday / Monday of current week (Dec 14, 23:45 local = Dec 15 02:45Z UTC!): 60m
    { id: 3, date: '2026-12-15', minutes: 60, subject: 'math', timestamp: '2026-12-15T02:45:00.000Z' },
    // Today (Tue Dec 15, 09:30 local): 45m math
    { id: 4, date: '2026-12-15', minutes: 45, subject: 'math', timestamp: '2026-12-15T09:30:00-03:00' },
    // Today (Tue Dec 15, 14:15 local): 75m algo
    { id: 5, date: '2026-12-15', minutes: 75, subject: 'algo', timestamp: '2026-12-15T14:15:00-03:00' },
  ];

  it('matches deriveDailyOverview 1-to-1 for Today and computes hourly blocks & vs-yesterday delta', () => {
    const todayRange = deriveRangeTelemetry(sessions, SUBJECTS, {
      range: 'today',
      referenceDate: refDate,
      dailyGoalMinutes: 120,
      cyclesPerPomodoro: 2,
      timeZone: AR_TZ,
    });

    const dailyOverview = deriveDailyOverview(sessions, SUBJECTS, {
      referenceDate: refDate,
      dailyGoalMinutes: 120,
      cyclesPerPomodoro: 2,
      timeZone: AR_TZ,
    });

    // Exact consistency with Today's Overview (session 3 at 23:45 local Dec 14 MUST be excluded!)
    expect(todayRange.totalMinutes).toBe(dailyOverview.totalMinutes);
    expect(todayRange.totalMinutes).toBe(120);
    expect(todayRange.completedSessions).toBe(dailyOverview.completedSessions);
    expect(todayRange.completedSessions).toBe(2);
    expect(todayRange.completedCycles).toBe(dailyOverview.completedCycles);
    expect(todayRange.completedCycles).toBe(1);
    expect(todayRange.avgSessionMinutes).toBe(dailyOverview.avgSessionMinutes);
    expect(todayRange.goalCompletionPercent).toBe(dailyOverview.goalProgressPercent);
    expect(todayRange.goalReached).toBe(true);
    expect(todayRange.subjectDistribution).toEqual(dailyOverview.subjectDistribution);

    // Comparison vs yesterday (Dec 14 had 60m -> +60m, +100%)
    expect(todayRange.comparison.previousMinutes).toBe(60);
    expect(todayRange.comparison.minutesDelta).toBe(60);
    expect(todayRange.comparison.percentChange).toBe(100);
    expect(todayRange.comparison.direction).toBe('up');

    // Hourly 3h blocks: 09-12 (index 3) = 45m, 12-15 (index 4) = 75m
    expect(todayRange.activitySeries).toHaveLength(8);
    expect(todayRange.activitySeries[3].minutes).toBe(45);
    expect(todayRange.activitySeries[4].minutes).toBe(75);
    expect(todayRange.peakBucket?.label).toBe('12h');
  });

  it('aggregates Week (Mon Dec 14 – Sun Dec 20) and compares accurately against previous week', () => {
    const week = deriveRangeTelemetry(sessions, SUBJECTS, {
      range: 'week',
      referenceDate: refDate,
      dailyGoalMinutes: 120,
      cyclesPerPomodoro: 4,
      timeZone: AR_TZ,
    });

    expect(week.startKey).toBe('2026-12-14');
    expect(week.endKey).toBe('2026-12-20');
    expect(week.totalMinutes).toBe(180); // Mon 60m + Tue 120m
    expect(week.completedSessions).toBe(3);
    expect(week.activeDays).toBe(2);
    expect(week.elapsedDays).toBe(2); // Mon & Tue elapsed
    expect(week.goalDaysReached).toBe(1); // Tue hit 120m
    expect(week.avgDailyMinutes).toBe(90); // 180 / 2
    expect(week.avgSessionMinutes).toBe(60); // 180 / 3

    // Previous week (Mon Dec 7 – Sun Dec 13) had 80m -> +100m (+125%)
    expect(week.comparison.previousMinutes).toBe(80);
    expect(week.comparison.minutesDelta).toBe(100);
    expect(week.comparison.percentChange).toBe(125);
    expect(week.comparison.direction).toBe('up');
    expect(week.activitySeries).toHaveLength(7);
    expect(week.activitySeries[0].minutes).toBe(60);
    expect(week.activitySeries[1].minutes).toBe(120);
  });

  it('aggregates Month (Dec 2026) and compares accurately against Nov 2026', () => {
    const month = deriveRangeTelemetry(sessions, SUBJECTS, {
      range: 'month',
      referenceDate: refDate,
      dailyGoalMinutes: 120,
      cyclesPerPomodoro: 4,
      timeZone: AR_TZ,
    });

    expect(month.startKey).toBe('2026-12-01');
    expect(month.endKey).toBe('2026-12-31');
    expect(month.totalMinutes).toBe(260); // Dec 9 (80) + Dec 14 (60) + Dec 15 (120)
    expect(month.completedSessions).toBe(4);
    expect(month.completedCycles).toBe(1);
    expect(month.activeDays).toBe(3);
    expect(month.elapsedDays).toBe(15);
    expect(month.activitySeries).toHaveLength(31);

    // Previous month (Nov 2026) had 100m -> +160m (+160%)
    expect(month.comparison.previousMinutes).toBe(100);
    expect(month.comparison.minutesDelta).toBe(160);
    expect(month.comparison.percentChange).toBe(160);
    expect(month.comparison.direction).toBe('up');
  });

  it('handles empty periods cleanly without fabricating averages or Infinity percentages', () => {
    const empty = deriveRangeTelemetry([], SUBJECTS, {
      range: 'week',
      referenceDate: refDate,
      dailyGoalMinutes: 120,
      timeZone: AR_TZ,
    });

    expect(empty.totalMinutes).toBe(0);
    expect(empty.completedSessions).toBe(0);
    expect(empty.avgSessionMinutes).toBeNull();
    expect(empty.avgActiveDayMinutes).toBeNull();
    expect(empty.peakBucket).toBeNull();
    expect(empty.subjectDistribution).toEqual([]);
    expect(empty.comparison.percentChange).toBeNull();
    expect(empty.comparison.direction).toBe('flat');
  });
});
