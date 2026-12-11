import { describe, expect, it } from 'vitest';
import backupFixture from '../fixtures/overclock_backup_2026-12-11.json';
import { evaluateAchievements } from '@/domain/achievements';
import { getCalendarWeekRange, sessionDayKey } from '@/domain/dates';
import {
  deriveAllStats,
  deriveStreaks,
  deriveSubjectDistribution,
  deriveWeeklyBreakdown,
  filterSessionsByMonth,
} from '@/domain/stats';
import type { Session, Subject } from '@/domain/types';

const AR_TZ = 'America/Argentina/Buenos_Aires';

describe('Real backup regression: overclock_backup_2026-12-11.json', () => {
  const realSessions = backupFixture.data.sessions as Session[];
  const realSubjects = backupFixture.data.subjects as Subject[];
  const exportInstant = new Date(backupFixture.exportedAt); // 2026-12-11T03:35:34.543Z = 2026-12-11 00:35-03:00

  it('resolves session 1 timestamp to local Monday 2026-11-23 instead of UTC Tuesday 2026-11-24', () => {
    expect(sessionDayKey(realSessions[0], AR_TZ)).toBe('2026-11-23');
    expect(sessionDayKey(realSessions[1], AR_TZ)).toBe('2026-11-29');
    expect(sessionDayKey(realSessions[2], AR_TZ)).toBe('2026-11-29');
    expect(sessionDayKey(realSessions[3], AR_TZ)).toBe('2026-12-08');
  });

  it('fixes BUG-01: "Esta semana" on 2026-12-11 is 45m (Tue Dec 8 only), NOT 180m all-time', () => {
    const range = getCalendarWeekRange(exportInstant, AR_TZ);
    expect(range.startKey).toBe('2026-12-07'); // Monday
    expect(range.endKey).toBe('2026-12-13'); // Sunday

    const weekly = deriveWeeklyBreakdown(realSessions, exportInstant, AR_TZ);
    expect(weekly.days).toEqual([0, 45, 0, 0, 0, 0, 0]);
    expect(weekly.totalMinutes).toBe(45);
    expect(weekly.sessionCount).toBe(1);
  });

  it('derives accurate overall telemetry and progression for real backup', () => {
    const derived = deriveAllStats(realSessions, realSubjects, exportInstant, AR_TZ);
    expect(derived.totalMinutes).toBe(180);
    expect(derived.totalSessions).toBe(4);
    expect(derived.avgSessionMinutes).toBe(45);
    expect(derived.completedCycles).toBe(1);
    expect(derived.activeDaysTotal).toBe(3); // Nov 23, Nov 29, Dec 8
    expect(derived.progression.xp).toBe(360);
    expect(derived.progression.level).toBe(1);
    expect(derived.progression.focusScore).toBe(38);
    expect(derived.progression.rank.name).toBe('NOVATO');
    // Dec 8 to Dec 11 is 3 days gap -> current streak is 0, longest streak is 1
    expect(derived.streaks.currentStreak).toBe(0);
    expect(derived.streaks.longestStreak).toBe(1);
  });

  it('derives exact subject distribution for ASI', () => {
    const dist = deriveSubjectDistribution(realSessions, realSubjects);
    expect(dist).toHaveLength(1);
    expect(dist[0]).toMatchObject({
      id: '1795477169373',
      name: 'ASI',
      color: '#e67300',
      minutes: 180,
      sessions: 4,
      percentage: 100,
      isOrphaned: false,
      isUnassigned: false,
    });
  });
});

describe('Weekly boundaries (Monday–Sunday) edge cases', () => {
  it('handles Sunday boundary correctly (Sunday belongs to current Mon–Sun week, not next)', () => {
    const sunday = new Date('2026-12-13T18:00:00Z');
    const range = getCalendarWeekRange(sunday, 'UTC');
    expect(range.startKey).toBe('2026-12-07');
    expect(range.endKey).toBe('2026-12-13');

    const sessions: Session[] = [
      { id: 1, date: '2026-12-06', minutes: 60, subject: '', timestamp: '2026-12-06T23:59:00Z' }, // prev Sun -> excluded
      { id: 2, date: '2026-12-07', minutes: 30, subject: '', timestamp: '2026-12-07T00:01:00Z' }, // Mon -> included
      { id: 3, date: '2026-12-13', minutes: 40, subject: '', timestamp: '2026-12-13T23:30:00Z' }, // Sun -> included
      { id: 4, date: '2026-12-14', minutes: 50, subject: '', timestamp: '2026-12-14T00:01:00Z' }, // next Mon -> excluded
    ];
    const weekly = deriveWeeklyBreakdown(sessions, sunday, 'UTC');
    expect(weekly.days).toEqual([30, 0, 0, 0, 0, 0, 40]);
    expect(weekly.totalMinutes).toBe(70);
    expect(weekly.sessionCount).toBe(2);
  });

  it('handles year rollover week (Mon Dec 28, 2026 – Sun Jan 3, 2027)', () => {
    const jan2 = new Date('2027-01-02T12:00:00Z');
    const range = getCalendarWeekRange(jan2, 'UTC');
    expect(range.startKey).toBe('2026-12-28');
    expect(range.endKey).toBe('2027-01-03');
  });
});

describe('Subject distribution & orphaned references', () => {
  const subjects: Subject[] = [
    { id: 'math', name: 'Cálculo', color: '#00e5ff', icon: '📐' },
    { id: 'phys', name: 'Física', color: '#ef1a2d', icon: '🔬' },
  ];

  it('returns empty array when no sessions exist (never fabricates fake slices)', () => {
    expect(deriveSubjectDistribution([], subjects)).toEqual([]);
  });

  it('aggregates live, unassigned, and deleted subjects accurately with percentages summing to 100', () => {
    const sessions: Session[] = [
      { id: 1, date: '2026-12-01', minutes: 60, subject: 'math', timestamp: '2026-12-01T12:00:00Z' },
      { id: 2, date: '2026-12-01', minutes: 40, subject: 'math', timestamp: '2026-12-01T14:00:00Z' },
      { id: 3, date: '2026-12-02', minutes: 50, subject: '', timestamp: '2026-12-02T12:00:00Z' },
      { id: 4, date: '2026-12-03', minutes: 50, subject: 'deleted-id', timestamp: '2026-12-03T12:00:00Z' },
    ];

    const dist = deriveSubjectDistribution(sessions, subjects);
    expect(dist).toHaveLength(3);
    expect(dist[0]).toMatchObject({ name: 'Cálculo', minutes: 100, sessions: 2, percentage: 50 });
    expect(dist.find((s) => s.isUnassigned)).toMatchObject({ name: 'Sin materia', minutes: 50, sessions: 1, percentage: 25 });
    expect(dist.find((s) => s.isOrphaned)).toMatchObject({ name: 'Materia eliminada', minutes: 50, sessions: 1, percentage: 25 });
    const pctSum = dist.reduce((a, b) => a + b.percentage, 0);
    expect(pctSum).toBeCloseTo(100, 6);
  });
});

describe('Streaks, calendar month filtering & achievements', () => {
  it('computes active streak when last session is today or yesterday, and resets if older', () => {
    const sessions: Session[] = [
      { id: 1, date: '2026-12-08', minutes: 25, subject: '', timestamp: '2026-12-08T15:00:00Z' },
      { id: 2, date: '2026-12-09', minutes: 25, subject: '', timestamp: '2026-12-09T15:00:00Z' },
      { id: 3, date: '2026-12-10', minutes: 25, subject: '', timestamp: '2026-12-10T15:00:00Z' },
    ];
    // On Dec 11 (yesterday was Dec 10) -> streak still active = 3
    expect(deriveStreaks(sessions, new Date('2026-12-11T15:00:00Z'), 'UTC')).toEqual({
      currentStreak: 3,
      longestStreak: 3,
      lastStudyDate: '2026-12-10',
    });
    // On Dec 12 (2 days gap) -> currentStreak = 0, longestStreak = 3
    expect(deriveStreaks(sessions, new Date('2026-12-12T15:00:00Z'), 'UTC')).toEqual({
      currentStreak: 0,
      longestStreak: 3,
      lastStudyDate: '2026-12-10',
    });
  });

  it('fixes BUG-03: filters 1st-of-month session into the right month in negative UTC offset', () => {
    const sessions: Session[] = [
      { id: 1, date: '2026-12-01', minutes: 30, subject: '', timestamp: '' },
    ];
    expect(filterSessionsByMonth(sessions, 2026, 11, AR_TZ)).toHaveLength(1); // Dec (index 11)
    expect(filterSessionsByMonth(sessions, 2026, 10, AR_TZ)).toHaveLength(0); // Nov (index 10)
  });

  it('evaluates all 8 achievements including subjects_3 and dump_10', () => {
    const res = evaluateAchievements(
      {
        totalSessions: 50,
        totalMinutes: 600,
        streak: 7,
        longestStreak: 7,
        subjectsCount: 3,
        notesCount: 10,
      },
      [],
    );
    expect(res.unlockedIds).toHaveLength(8);
    expect(res.newlyUnlocked).toHaveLength(8);
  });
});
