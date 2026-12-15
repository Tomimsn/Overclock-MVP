'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { pad2 } from '@/domain/dates';
import { getExamEpochMs, type ResolvedExamStatus } from '@/domain/exams';
import type { Exam } from '@/domain/types';

const MS_PER_DAY = 86_400_000;

export const ExamCountdown = React.memo(function ExamCountdown({
  exam,
  timezone,
}: {
  exam: Exam;
  timezone: string;
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Compute target UTC epoch ONCE per exam/timezone instead of constructing
  // Intl.DateTimeFormat instances on every 1-second tick.
  const examEpochMs = useMemo(
    () => getExamEpochMs({ date: exam.date, time: exam.time }, timezone),
    [exam.date, exam.time, timezone],
  );

  const status: ResolvedExamStatus = useMemo(() => {
    if (exam.status === 'approved' || exam.status === 'failed' || exam.status === 'completed') {
      return exam.status;
    }
    if (Number.isNaN(examEpochMs)) return exam.status === 'prepared' ? 'prepared' : 'pending';
    const diff = examEpochMs - nowMs;
    if (diff <= 0 && diff > -MS_PER_DAY) return 'today-state';
    if (diff <= -MS_PER_DAY) return 'past-pending';
    return exam.status === 'prepared' ? 'prepared' : 'pending';
  }, [exam.status, examEpochMs, nowMs]);

  const needsTick = status === 'pending' || status === 'prepared';

  useEffect(() => {
    if (!needsTick) return;
    const id = setInterval(() => {
      if (!document.hidden) {
        setNowMs(Date.now());
      }
    }, 1000);
    return () => clearInterval(id);
  }, [needsTick]);

  if (status === 'today-state') {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-[3px] font-hud text-[10px] font-extrabold tracking-[1.5px] uppercase text-[var(--amber)] bg-[var(--amber-glow)] border border-[rgba(245,158,11,0.35)] self-center">
        HOY
      </span>
    );
  }

  const diff = Number.isNaN(examEpochMs) ? 0 : Math.max(0, examEpochMs - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const isUrgent = days === 0 && totalSec > 0;
  const isReached = totalSec === 0;

  const boxTone = isReached
    ? 'text-[var(--amber)] border-[rgba(245,158,11,0.4)]'
    : isUrgent
      ? 'text-[var(--red)] border-[rgba(239,68,68,0.4)]'
      : 'text-[var(--accent)] border-[var(--border2)]';

  const units = [
    { val: days, label: 'DÍAS' },
    { val: hours, label: 'HORAS' },
    { val: mins, label: 'MIN' },
    { val: secs, label: 'SEG' },
  ];

  return (
    <div className="flex items-end gap-1 shrink-0" aria-label="Cuenta regresiva del examen">
      {units.map((u, idx) => (
        <React.Fragment key={u.label}>
          {idx > 0 && (
            <span className="font-hud text-[15px] font-extrabold text-[var(--border2)] mb-2.5 leading-none">
              :
            </span>
          )}
          <div className="flex flex-col items-center gap-0.5">
            <div
              className={`bg-[var(--bg4)] border rounded-[3px] px-1.5 py-1 font-hud text-[15px] sm:text-[17px] font-extrabold tracking-[1px] leading-none min-w-[30px] sm:min-w-[34px] text-center tabular-nums ${boxTone}`}
            >
              {pad2(u.val)}
            </div>
            <span className="font-mono-oc text-[7px] tracking-[1.2px] text-[var(--text3)] uppercase">
              {u.label}
            </span>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
});
