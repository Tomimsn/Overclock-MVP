'use client';

import React, { useEffect, useState } from 'react';
import { pad2 } from '@/domain/dates';
import { getExamCountdown, resolveExamStatus } from '@/domain/exams';
import type { Exam } from '@/domain/types';

export const ExamCountdown = React.memo(function ExamCountdown({
  exam,
  timezone,
}: {
  exam: Exam;
  timezone: string;
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const status = resolveExamStatus(exam, nowMs, timezone);
  const needsTick = status === 'pending';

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

  const cd = getExamCountdown(exam, nowMs, timezone);
  const boxTone = cd.isReached
    ? 'text-[var(--amber)] border-[rgba(245,158,11,0.4)]'
    : cd.isUrgent
      ? 'text-[var(--red)] border-[rgba(239,68,68,0.4)]'
      : 'text-[var(--accent)] border-[var(--border2)]';

  const units = [
    { val: cd.days, label: 'DÍAS' },
    { val: cd.hours, label: 'HORAS' },
    { val: cd.mins, label: 'MIN' },
    { val: cd.secs, label: 'SEG' },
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
