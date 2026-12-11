'use client';

import React from 'react';
import Link from 'next/link';
import { Play, Zap } from 'lucide-react';
import { SubjectDistributionChart } from '@/components/charts/TelemetryCharts';
import { ExamCountdown } from '@/components/exams/ExamCountdown';
import { HudHeader, Panel, ProgressBar, StatCard } from '@/components/ui/Primitives';
import { DAY_NAMES, MONTH_NAMES, WEEKDAY_LETTER } from '@/domain/constants';
import { formatDuration, sessionDayKey } from '@/domain/dates';
import { getUpcomingExams, resolveExamStatus } from '@/domain/exams';
import { useOverclock } from '@/state/OverclockContext';

export default function HomePage() {
  const { hydrated, nowMs, data, telemetry, resolvedTimezone } = useOverclock();

  const now = new Date(nowMs);
  const dateSubtitle = hydrated
    ? `${DAY_NAMES[now.getDay()].toUpperCase()}, ${now.getDate()} ${MONTH_NAMES[now.getMonth()].toUpperCase()} — SISTEMA LISTO`
    : 'CARGANDO TELEMETRÍA...';

  const maxWeekDay = Math.max(...telemetry.weekly.days, 1);
  const recentSessions = [...data.sessions].reverse().slice(0, 5);
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const upcomingExams = hydrated
    ? getUpcomingExams(data.exams, nowMs, resolvedTimezone).slice(0, 3)
    : [];

  return (
    <div className="max-w-[1360px] mx-auto">
      <HudHeader
        title="CENTRO DE"
        accent="MANDO"
        subtitle={dateSubtitle}
        right={
          <>
            <div className="flex items-center gap-2 rounded-[2px] border border-[var(--border)] border-l-2 border-l-[var(--amber)] px-3 py-1.5 bg-gradient-to-r from-[var(--bg3)] to-transparent">
              <Zap size={16} className="text-[var(--amber)]" />
              <span className="font-hud text-[17px] font-bold text-[var(--amber)]">
                {telemetry.streaks.currentStreak}
              </span>
              <span className="font-mono-oc text-[10px] text-[var(--text3)]">DÍAS DE RACHA</span>
            </div>
            <Link href="/session" className="oc-btn oc-btn-primary">
              <Play size={13} fill="currentColor" />
              INICIAR SESIÓN
            </Link>
          </>
        }
      />

      {/* Primary Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-5">
        <StatCard value={formatDuration(telemetry.totalMinutes)} label="ENFOQUE TOTAL" />
        <StatCard value={telemetry.totalSessions} label="SESIONES" />
        <StatCard value={telemetry.progression.focusScore} label="PUNTUACIÓN" />
        <StatCard value={telemetry.progression.level} label="NIVEL" />
      </div>

      {/* Momentum + Rank */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 mb-5">
        <Panel
          title="IMPULSO DE ENFOQUE"
          action={
            <span className="font-mono-oc text-[9px] text-[var(--text3)] tracking-wider">
              SEMANA {telemetry.weekly.startKey.slice(5)} → {telemetry.weekly.endKey.slice(5)}
            </span>
          }
        >
          <div className="oc-label mb-2">IMPULSO {telemetry.progression.momentum}/10</div>
          <div className="flex items-center gap-1">
            {Array.from({ length: 10 }).map((_, idx) => {
              const filled = idx < telemetry.progression.momentum;
              return (
                <div
                  key={idx}
                  className="h-1.5 flex-1 border transition-colors duration-300"
                  style={{
                    backgroundColor: filled ? 'var(--accent)' : 'var(--bg4)',
                    borderColor: filled ? 'var(--accent)' : 'var(--border)',
                    boxShadow: filled ? '0 0 6px var(--accent-glow)' : undefined,
                  }}
                />
              );
            })}
          </div>

          <div className="flex items-end gap-1 h-[52px] mt-4">
            {telemetry.weekly.days.map((mins, idx) => {
              const barH = Math.max(4, Math.round((mins / maxWeekDay) * 48));
              return (
                <div
                  key={WEEKDAY_LETTER[idx]}
                  className="flex-1 border-t transition-all duration-500"
                  style={{
                    height: `${barH}px`,
                    backgroundColor: mins > 0 ? 'var(--accent)' : 'var(--bg4)',
                    borderColor: mins > 0 ? 'var(--accent)' : 'var(--border)',
                    opacity: mins > 0 ? 0.85 : 1,
                  }}
                  title={`${telemetry.weekly.dayKeys[idx]}: ${formatDuration(mins)}`}
                />
              );
            })}
          </div>
          <div className="flex justify-between mt-1.5 px-1">
            {WEEKDAY_LETTER.map((l) => (
              <span key={l} className="font-mono-oc text-[9px] text-[var(--text3)]">
                {l}
              </span>
            ))}
          </div>
        </Panel>

        <Panel title="RANGO Y PROGRESIÓN">
          <div className="flex items-center gap-3 rounded-[2px] border border-[var(--border)] border-l-2 border-l-[var(--accent)] bg-gradient-to-r from-[var(--surface2)] to-transparent px-4 py-3 mb-3">
            <div className="font-hud text-[24px] font-black text-[var(--accent)] leading-none">
              {telemetry.progression.rank.initial}
            </div>
            <div>
              <div className="font-hud text-[13px] font-extrabold tracking-[2px] text-[var(--text)]">
                {telemetry.progression.rank.name}
              </div>
              <div className="font-mono-oc text-[10px] text-[var(--text3)] mt-0.5">
                {telemetry.progression.xp} XP TOTAL
              </div>
            </div>
          </div>

          <div className="oc-label mb-1.5">PROGRESO DE XP</div>
          <ProgressBar percent={telemetry.progression.progressPercent} />
          <div className="flex justify-between mt-2 font-mono-oc text-[11px] text-[var(--text3)]">
            <span>{telemetry.progression.xp} XP</span>
            <span>{telemetry.progression.nextThreshold} XP</span>
          </div>
        </Panel>
      </div>

      {/* Recent Sessions + Subject Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 mb-5">
        <Panel title="SESIONES RECIENTES">
          {recentSessions.length === 0 ? (
            <p className="font-mono-oc text-[12px] text-[var(--text3)] text-center py-8">
              Sin sesiones aún. ¡Lanza tu primera sesión!
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {recentSessions.map((s) => {
                const subj = s.subject ? subjectById.get(s.subject) : undefined;
                const color = subj ? subj.color : s.subject ? '#475569' : 'var(--accent)';
                const name = subj
                  ? subj.name
                  : s.subject
                    ? 'Materia eliminada'
                    : 'Sin Materia';
                const day = sessionDayKey(s);
                const timeStr = s.timestamp
                  ? new Date(s.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '';

                return (
                  <div
                    key={`${s.id}-${s.timestamp}`}
                    className="flex items-center gap-3 py-2.5 hover:bg-[var(--surface)] transition-colors px-1"
                  >
                    <span
                      className="w-[3px] h-3.5 shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)] truncate">
                        {name}
                      </div>
                      <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                        {day}
                        {timeStr ? ` · ${timeStr}` : ''}
                      </div>
                    </div>
                    <div className="font-hud text-[14px] font-bold text-[var(--text2)] shrink-0">
                      {formatDuration(s.minutes, true)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel title="DISTRIBUCIÓN POR MATERIA">
          <SubjectDistributionChart
            slices={telemetry.subjectDistribution}
            variant="doughnut"
            height={185}
            animations={data.settings.animations}
          />
        </Panel>
      </div>

      {/* Upcoming Exams Widget */}
      <section className="mt-4">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2 font-hud text-[10px] font-extrabold tracking-[3px] text-[var(--text2)] uppercase">
            <span className="oc-pulse-red" />
            PRÓXIMOS EXÁMENES
          </div>
          <Link href="/exams" className="oc-btn oc-btn-ghost text-[10px] py-1 px-2.5">
            VER TODOS →
          </Link>
        </div>

        {upcomingExams.length === 0 ? (
          <div className="oc-panel text-center py-6 font-mono-oc text-[11px] text-[var(--text3)]">
            Sin exámenes próximos —{' '}
            <Link
              href="/exams"
              className="text-[var(--accent)] hover:underline font-hud tracking-widest uppercase ml-1"
            >
              CREAR EXAMEN →
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {upcomingExams.map((exam) => {
              const subj = exam.subjectId ? subjectById.get(exam.subjectId) : undefined;
              const color = subj?.color || 'var(--accent)';
              const status = resolveExamStatus(exam, nowMs, resolvedTimezone);
              return (
                <Link
                  key={exam.id}
                  href="/exams"
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-[var(--border)] bg-[var(--bg2)] px-3.5 py-3 hover:border-[var(--border2)] transition-colors ${
                    status === 'today-state' ? 'bg-[rgba(255,128,0,0.04)]' : ''
                  }`}
                  style={{ borderLeft: `2px solid ${color}` }}
                >
                  <div className="min-w-0 flex-1">
                    <span
                      className="inline-flex items-center px-1.5 py-0.5 rounded-[2px] border font-hud text-[9px] font-extrabold tracking-[1.5px] uppercase mb-1"
                      style={{ color, borderColor: `${color}55` }}
                    >
                      {exam.type}
                    </span>
                    <div className="font-hud text-[15px] font-extrabold text-[var(--text)] truncate">
                      {exam.title}
                    </div>
                    <div className="flex items-center gap-3 mt-1 font-mono-oc text-[10px] text-[var(--text3)]">
                      <span>
                        {exam.date}
                        {exam.time ? ` · ${exam.time}` : ''}
                      </span>
                      <span style={{ color }}>{subj?.name || '—'}</span>
                    </div>
                    {exam.desc && (
                      <div className="font-mono-oc text-[11px] text-[var(--text3)] mt-1 truncate max-w-[380px]">
                        {exam.desc}
                      </div>
                    )}
                  </div>
                  <ExamCountdown exam={exam} timezone={resolvedTimezone} />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
