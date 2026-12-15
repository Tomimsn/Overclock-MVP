/**
 * Pure date and timezone utilities.
 *
 * Eliminates the legacy UTC/local date mismatches (`toISOString().split('T')[0]`,
 * `new Date('YYYY-MM-DD')` UTC midnight parsing, and broken `examDateInTZ`
 * string round-tripping).
 */
import type { Session } from './types';

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{1,2}):(\d{2})$/;

// Module-level Intl.DateTimeFormat & timezone caches eliminate repeated ICU constructor overhead
// in hot loops (e.g. 1s ExamCountdown ticks, exam sorting, and multi-hundred session scans).
const resolvedTzCache = new Map<string, string>();
const dateKeyFormatterCache = new Map<string, Intl.DateTimeFormat>();
const hourFormatterCache = new Map<string, Intl.DateTimeFormat>();
const wallClockFormatterCache = new Map<string, Intl.DateTimeFormat>();
const wallClockEpochCache = new Map<string, number>();
const MAX_EPOCH_CACHE_ENTRIES = 512;

function getSystemTimezone(): string {
  const cached = resolvedTzCache.get('__system__');
  if (cached) return cached;
  let tz = 'UTC';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    tz = 'UTC';
  }
  resolvedTzCache.set('__system__', tz);
  return tz;
}

function getDateKeyFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = dateKeyFormatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    dateKeyFormatterCache.set(timeZone, fmt);
  }
  return fmt;
}

function getHourFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = hourFormatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      hourCycle: 'h23',
    });
    hourFormatterCache.set(timeZone, fmt);
  }
  return fmt;
}

function getWallClockFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = wallClockFormatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    wallClockFormatterCache.set(timeZone, fmt);
  }
  return fmt;
}

export interface DateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

export function formatDateParts(parts: DateParts): string {
  return `${String(parts.year).padStart(4, '0')}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

/** Parses `YYYY-MM-DD` strictly as calendar date parts without TZ shifting. */
export function parseDateKey(dateKey: string): DateParts | null {
  const match = DATE_KEY_RE.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Validate calendar rollover (e.g. 2026-02-30)
  const check = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/** Validates an IANA timezone string and resolves `'auto'` safely (cached). */
export function resolveTimezone(settingTz?: string): string {
  if (!settingTz || settingTz === 'auto') return getSystemTimezone();

  const cached = resolvedTzCache.get(settingTz);
  if (cached) return cached;

  try {
    getDateKeyFormatter(settingTz);
    resolvedTzCache.set(settingTz, settingTz);
    return settingTz;
  } catch {
    const fallback = getSystemTimezone();
    resolvedTzCache.set(settingTz, fallback);
    return fallback;
  }
}

/** Extracts `YYYY-MM-DD` calendar date of `date` in `timeZone` (or browser local). */
export function toDateKey(date: Date, timeZone?: string): string {
  if (!timeZone) {
    return formatDateParts({
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
    });
  }
  const parts = getDateKeyFormatter(timeZone).formatToParts(date);

  let year = date.getUTCFullYear();
  let month = date.getUTCMonth() + 1;
  let day = date.getUTCDate();
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.type === 'year') year = Number(p.value);
    else if (p.type === 'month') month = Number(p.value);
    else if (p.type === 'day') day = Number(p.value);
  }
  return formatDateParts({ year, month, day });
}

/**
 * Resolves the true calendar day key (`YYYY-MM-DD`) of a study session.
 *
 * Why: legacy `overclock_exams.html` stored UTC date in `session.date`
 * (`new Date().toISOString().split('T')[0]`), which shifted evening study
 * sessions for negative-offset users (e.g. UTC-3 21:53 -> next day UTC).
 * When a valid ISO `timestamp` is present, we derive the calendar day from
 * `timestamp` in the target/local timezone. Otherwise we fall back to `session.date`.
 */
export function sessionDayKey(session: Pick<Session, 'date' | 'timestamp'>, timeZone?: string): string {
  if (session.timestamp) {
    const parsed = new Date(session.timestamp);
    if (!Number.isNaN(parsed.getTime())) {
      return toDateKey(parsed, timeZone);
    }
  }
  if (parseDateKey(session.date)) {
    return session.date;
  }
  return toDateKey(new Date(), timeZone);
}

/** Adds `deltaDays` to a `YYYY-MM-DD` key using DST-safe UTC noon math. */
export function addDaysToKey(dateKey: string, deltaDays: number): string {
  const parts = parseDateKey(dateKey);
  if (!parts) return dateKey;
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatDateParts({
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  });
}

/** Returns integer days `(keyB - keyA)`. Positive if `keyB` is after `keyA`. */
export function dayDiff(keyA: string, keyB: string): number {
  const a = parseDateKey(keyA);
  const b = parseDateKey(keyB);
  if (!a || !b) return 0;
  const msA = Date.UTC(a.year, a.month - 1, a.day, 12, 0, 0);
  const msB = Date.UTC(b.year, b.month - 1, b.day, 12, 0, 0);
  return Math.round((msB - msA) / 86_400_000);
}

/**
 * Returns Monday-based weekday index (`0 = Mon .. 6 = Sun`) for a `YYYY-MM-DD` key.
 */
export function weekdayIndexMondayFirst(dateKey: string): number {
  const parts = parseDateKey(dateKey);
  if (!parts) return 0;
  const dow = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0)).getUTCDay();
  return dow === 0 ? 6 : dow - 1;
}

export interface WeekRange {
  /** Monday `YYYY-MM-DD` */
  startKey: string;
  /** Sunday `YYYY-MM-DD` */
  endKey: string;
  /** Ordered 7 keys `[Mon, Tue, Wed, Thu, Fri, Sat, Sun]` */
  dayKeys: string[];
}

export type TelemetryRangeId = 'today' | 'week' | 'month';

export interface CalendarDateRange {
  startKey: string;
  endKey: string;
  dayKeys: string[];
}

/**
 * Computes the ISO/calendar week (Monday 00:00 → Sunday 23:59) containing `referenceDate`.
 */
export function getCalendarWeekRange(referenceDate: Date, timeZone?: string): WeekRange {
  const refKey = toDateKey(referenceDate, timeZone);
  const offsetFromMonday = weekdayIndexMondayFirst(refKey);
  const startKey = addDaysToKey(refKey, -offsetFromMonday);
  const dayKeys: string[] = [];
  for (let i = 0; i < 7; i++) {
    dayKeys.push(addDaysToKey(startKey, i));
  }
  return {
    startKey,
    endKey: dayKeys[6],
    dayKeys,
  };
}

/**
 * Computes the full calendar month (`YYYY-MM-01` → last day of month) containing `referenceDate`.
 * Handles 28/29/30/31-day months and leap years safely via UTC calendar math.
 */
export function getCalendarMonthRange(referenceDate: Date, timeZone?: string): CalendarDateRange {
  const refKey = toDateKey(referenceDate, timeZone);
  const parts = parseDateKey(refKey) ?? {
    year: referenceDate.getFullYear(),
    month: referenceDate.getMonth() + 1,
    day: referenceDate.getDate(),
  };
  const daysInMonth = new Date(Date.UTC(parts.year, parts.month, 0, 12, 0, 0)).getUTCDate();
  const dayKeys: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    dayKeys.push(formatDateParts({ year: parts.year, month: parts.month, day: d }));
  }
  return {
    startKey: dayKeys[0],
    endKey: dayKeys[dayKeys.length - 1],
    dayKeys,
  };
}

/** Computes the active calendar date range for `'today' | 'week' | 'month'`. */
export function getTelemetryPeriodRange(
  range: TelemetryRangeId,
  referenceDate: Date,
  timeZone?: string,
): CalendarDateRange {
  if (range === 'today') {
    const key = toDateKey(referenceDate, timeZone);
    return { startKey: key, endKey: key, dayKeys: [key] };
  }
  if (range === 'week') {
    return getCalendarWeekRange(referenceDate, timeZone);
  }
  return getCalendarMonthRange(referenceDate, timeZone);
}

/** Computes the immediately preceding calendar range for period-over-period comparisons. */
export function getPreviousTelemetryPeriodRange(
  range: TelemetryRangeId,
  referenceDate: Date,
  timeZone?: string,
): CalendarDateRange {
  const refKey = toDateKey(referenceDate, timeZone);
  if (range === 'today') {
    const prevKey = addDaysToKey(refKey, -1);
    return { startKey: prevKey, endKey: prevKey, dayKeys: [prevKey] };
  }
  if (range === 'week') {
    const current = getCalendarWeekRange(referenceDate, timeZone);
    const prevStart = addDaysToKey(current.startKey, -7);
    const dayKeys: string[] = [];
    for (let i = 0; i < 7; i++) {
      dayKeys.push(addDaysToKey(prevStart, i));
    }
    return { startKey: dayKeys[0], endKey: dayKeys[6], dayKeys };
  }
  const parts = parseDateKey(refKey) ?? {
    year: referenceDate.getFullYear(),
    month: referenceDate.getMonth() + 1,
    day: referenceDate.getDate(),
  };
  const prevYear = parts.month === 1 ? parts.year - 1 : parts.year;
  const prevMonth = parts.month === 1 ? 12 : parts.month - 1;
  const daysInPrevMonth = new Date(Date.UTC(prevYear, prevMonth, 0, 12, 0, 0)).getUTCDate();
  const dayKeys: string[] = [];
  for (let d = 1; d <= daysInPrevMonth; d++) {
    dayKeys.push(formatDateParts({ year: prevYear, month: prevMonth, day: d }));
  }
  return {
    startKey: dayKeys[0],
    endKey: dayKeys[dayKeys.length - 1],
    dayKeys,
  };
}

/** Extracts local/target-timezone hour (`0..23`) from a session's ISO timestamp, or `null` if unavailable. */
export function getSessionHour(
  session: Pick<Session, 'timestamp'>,
  timeZone?: string,
): number | null {
  if (!session.timestamp) return null;
  const parsed = new Date(session.timestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  if (!timeZone) {
    return parsed.getHours();
  }
  const parts = getHourFormatter(timeZone).formatToParts(parsed);
  let raw = Number.NaN;
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].type === 'hour') {
      raw = Number(parts[i].value);
      break;
    }
  }
  return Number.isFinite(raw) ? raw % 24 : null;
}

/**
 * Converts a wall-clock date (`YYYY-MM-DD`) and time (`HH:MM`, default `'23:59'`)
 * in a specific IANA `timeZone` into an exact UTC epoch timestamp (ms).
 *
 * Uses two-pass `Intl.DateTimeFormat` offset convergence (with cached formatter & memoized result)
 * so it handles DST transitions and arbitrary non-local timezones accurately without external deps.
 */
export function wallClockToEpochMs(dateKey: string, timeStr: string, timeZone: string): number {
  const parts = parseDateKey(dateKey);
  if (!parts) return Number.NaN;

  const tm = TIME_RE.exec((timeStr || '23:59').trim());
  const hour = tm ? Math.min(23, Math.max(0, Number(tm[1]))) : 23;
  const minute = tm ? Math.min(59, Math.max(0, Number(tm[2]))) : 59;

  const tz = resolveTimezone(timeZone);
  const cacheKey = `${tz}|${parts.year}-${parts.month}-${parts.day}|${hour}:${minute}`;
  const cached = wallClockEpochCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const targetAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, hour, minute, 0, 0);
  const dtf = getWallClockFormatter(tz);

  const zonedAsUtc = (epochMs: number): number => {
    const p = dtf.formatToParts(new Date(epochMs));
    let y = 0;
    let mo = 1;
    let d = 1;
    let h = 0;
    let mi = 0;
    let sc = 0;
    for (let i = 0; i < p.length; i++) {
      const part = p[i];
      if (part.type === 'year') y = Number(part.value);
      else if (part.type === 'month') mo = Number(part.value);
      else if (part.type === 'day') d = Number(part.value);
      else if (part.type === 'hour') h = Number(part.value) % 24;
      else if (part.type === 'minute') mi = Number(part.value);
      else if (part.type === 'second') sc = Number(part.value);
    }
    return Date.UTC(y, mo - 1, d, h, mi, sc, 0);
  };

  // First approximation
  let guess = targetAsUtc;
  let offset = zonedAsUtc(guess) - guess;
  guess = targetAsUtc - offset;
  // Second pass refines across DST boundary
  offset = zonedAsUtc(guess) - guess;
  const result = targetAsUtc - offset;

  if (wallClockEpochCache.size >= MAX_EPOCH_CACHE_ENTRIES) {
    const oldestKey = wallClockEpochCache.keys().next().value;
    if (oldestKey !== undefined) wallClockEpochCache.delete(oldestKey);
  }
  wallClockEpochCache.set(cacheKey, result);
  return result;
}

/** Formats minutes as `Xh Ym` (or `Ym` when under 1h if compact). */
export function formatDuration(totalMinutes: number, compact = false): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (compact) {
    if (hrs === 0) return `${mins}m`;
    if (mins === 0) return `${hrs}h`;
    return `${hrs}h ${mins}m`;
  }
  return `${hrs}h ${mins}m`;
}
