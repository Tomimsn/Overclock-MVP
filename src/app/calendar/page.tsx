'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HudHeader, Panel, StatCard } from '@/components/ui/Primitives';
import { MONTH_NAMES } from '@/domain/constants';
import { formatDuration, pad2, sessionDayKey, toDateKey } from '@/domain/dates';
import type { Session } from '@/domain/types';
import { useOverclockData } from '@/state/OverclockContext';

const CAL_DAYS = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'] as const;

export default function CalendarPage() {
  const { data, telemetry, todayKey } = useOverclockData();
  const [cursor, setCursor] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const subjectById = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects],
  );

  // Single-pass day index (with pre-summed minutes) avoids 3 full-history scans + per-cell reduce
  const sessionsByDay = useMemo(() => {
    const map = new Map<string, { sessions: Session[]; totalMinutes: number }>();
    for (let i = 0; i < data.sessions.length; i++) {
      const s = data.sessions[i];
      const key = sessionDayKey(s);
      const entry = map.get(key);
      if (entry) {
        entry.sessions.push(s);
        entry.totalMinutes += s.minutes;
      } else {
        map.set(key, { sessions: [s], totalMinutes: s.minutes });
      }
    }
    return map;
  }, [data.sessions]);

  const monthStats = useMemo(() => {
    const prefix = `${cursor.year}-${pad2(cursor.month + 1)}-`;
    let sessionCount = 0;
    let totalMinutes = 0;
    let activeDays = 0;
    for (const [dayKey, entry] of sessionsByDay.entries()) {
      if (dayKey.startsWith(prefix)) {
        sessionCount += entry.sessions.length;
        totalMinutes += entry.totalMinutes;
        if (entry.sessions.length > 0) activeDays += 1;
      }
    }
    return { sessionCount, totalMinutes, activeDays };
  }, [sessionsByDay, cursor.year, cursor.month]);

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const last = new Date(cursor.year, cursor.month + 1, 0);
    const startDow = (first.getDay() + 6) % 7; // Monday = 0
    const result: { key: string; day: number; inMonth: boolean }[] = [];

    for (let i = 0; i < startDow; i++) {
      const d = new Date(cursor.year, cursor.month, -(startDow - 1 - i));
      result.push({
        key: toDateKey(d),
        day: d.getDate(),
        inMonth: false,
      });
    }

    for (let d = 1; d <= last.getDate(); d++) {
      const key = `${cursor.year}-${pad2(cursor.month + 1)}-${pad2(d)}`;
      result.push({ key, day: d, inMonth: true });
    }

    const remaining = (7 - ((startDow + last.getDate()) % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(cursor.year, cursor.month + 1, i);
      result.push({
        key: toDateKey(d),
        day: i,
        inMonth: false,
      });
    }

    return result;
  }, [cursor.year, cursor.month]);

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const selectedDaySessions = selectedDay ? (sessionsByDay.get(selectedDay)?.sessions ?? []) : [];

  return (
    <div className="max-w-[1160px] mx-auto">
      <HudHeader
        title="CALENDARIO DE"
        accent="ESTUDIO"
        subtitle="HISTORIAL Y PLANIFICACIÓN DE SESIONES"
        right={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Mes anterior"
              className="oc-btn oc-btn-ghost px-3 py-2"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="font-hud text-[14px] sm:text-[15px] font-bold tracking-[2px] uppercase min-w-[125px] sm:min-w-[160px] text-center text-[var(--text)]">
              {MONTH_NAMES[cursor.month].toUpperCase()} {cursor.year}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Mes siguiente"
              className="oc-btn oc-btn-ghost px-3 py-2"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-5">
        <StatCard value={monthStats.sessionCount} label="SESIONES ESTE MES" />
        <StatCard value={formatDuration(monthStats.totalMinutes, true)} label="TIEMPO ESTE MES" />
        <StatCard value={monthStats.activeDays} label="DÍAS ACTIVOS" />
        <StatCard value={telemetry.streaks.currentStreak} label="RACHA ACTUAL" />
      </div>

      <Panel>
        <div className="grid grid-cols-7 gap-1 mb-2">
          {CAL_DAYS.map((d) => (
            <div
              key={d}
              className="text-center font-mono-oc text-[10px] tracking-[2px] text-[var(--text3)] py-1.5"
            >
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            const entry = sessionsByDay.get(cell.key);
            const hasSession = Boolean(entry && entry.sessions.length > 0);
            const isToday = cell.key === todayKey;
            const isSelected = cell.key === selectedDay;
            const dayMins = entry?.totalMinutes ?? 0;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDay(cell.key)}
                title={hasSession ? `${cell.key}: ${formatDuration(dayMins)}` : cell.key}
                className={`relative aspect-square rounded-[1px] border flex flex-col items-center justify-center font-mono-oc text-[12px] cursor-pointer transition-all ${
                  !cell.inMonth ? 'opacity-30' : ''
                } ${
                  isSelected
                    ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)] font-bold'
                    : isToday
                      ? 'border-[var(--accent)] bg-[var(--bg3)] text-[var(--accent)] font-bold'
                      : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text)] hover:border-[var(--border2)] hover:bg-[var(--surface2)]'
                }`}
              >
                <span>{cell.day}</span>
                {hasSession && (
                  <span className="absolute bottom-1 right-1 w-1.5 h-1.5 bg-[var(--accent)]" />
                )}
              </button>
            );
          })}
        </div>
      </Panel>

      {selectedDay && (
        <Panel title={`SESIONES DEL ${selectedDay}`} className="mt-4">
          {selectedDaySessions.length === 0 ? (
            <p className="font-mono-oc text-[12px] text-[var(--text3)]">
              Sin sesiones registradas en este día.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {selectedDaySessions.map((s) => {
                const subj = s.subject ? subjectById.get(s.subject) : undefined;
                const color = subj ? subj.color : s.subject ? '#475569' : 'var(--accent)';
                const name = subj
                  ? subj.name
                  : s.subject
                    ? 'Materia eliminada'
                    : 'Sin Materia';
                const timeStr = s.timestamp
                  ? new Date(s.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '';

                return (
                  <div key={`${s.id}-${s.timestamp}`} className="flex items-center gap-3 py-2.5">
                    <span className="w-[3px] h-3.5 shrink-0" style={{ backgroundColor: color }} />
                    <div className="flex-1">
                      <div className="font-hud text-[14px] font-bold text-[var(--text)]">
                        {name}
                      </div>
                      {timeStr && (
                        <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                          {timeStr}
                        </div>
                      )}
                    </div>
                    <div className="font-hud text-[14px] font-bold text-[var(--text2)]">
                      {formatDuration(s.minutes, true)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
