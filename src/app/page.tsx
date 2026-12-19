'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  CheckCircle2,
  Clock,
  Play,
  SlidersHorizontal,
  Target,
  Zap,
} from 'lucide-react';
import { OverclockLogo } from '@/components/brand/OverclockLogo';
import { SubjectDistributionChart } from '@/components/charts/TelemetryCharts';
import { ExamCountdown } from '@/components/exams/ExamCountdown';
import { HudHeader, Panel, ProgressBar, StatCard, Tag } from '@/components/ui/Primitives';
import {
  DAILY_GOAL_LIMITS,
  DAILY_GOAL_PRESETS,
  DAY_NAMES,
  MONTH_NAMES,
  resolveTheme,
} from '@/domain/constants';
import { formatDuration, parseDateKey } from '@/domain/dates';
import { getUpcomingExams, resolveExamStatus } from '@/domain/exams';
import { useOverclockClock, useOverclockData, useTimerStatus } from '@/state/OverclockContext';
import type { Exam, Subject } from '@/domain/types';

/** Isolated exam strip consuming minute-level `useOverclockClock()` so 60s ticks never re-render Home KPIs or charts. */
const UpcomingExamsSection = React.memo(function UpcomingExamsSection({
  hydrated,
  exams,
  subjectById,
  resolvedTimezone,
}: {
  hydrated: boolean;
  exams: Exam[];
  subjectById: Map<string, Subject>;
  resolvedTimezone: string;
}) {
  const nowMs = useOverclockClock();
  const upcomingExams = useMemo(
    () => (hydrated ? getUpcomingExams(exams, nowMs, resolvedTimezone).slice(0, 3) : []),
    [hydrated, exams, nowMs, resolvedTimezone],
  );

  return (
    <section aria-label="Próximos exámenes">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2 font-hud text-[11px] font-extrabold tracking-[2.5px] text-[var(--text2)] uppercase">
          <span className="oc-pulse-red" />
          PRÓXIMOS EXÁMENES
        </div>
        <Link href="/subjects" prefetch={false} className="oc-btn oc-btn-ghost !text-[10px] !py-1 !px-2.5 !min-h-[28px]">
          VER EN MATERIAS →
        </Link>
      </div>

      {upcomingExams.length === 0 ? (
        <div className="oc-panel text-center py-5 font-mono-oc text-[11px] text-[var(--text3)]">
          Sin exámenes próximos —{' '}
          <Link
            href="/subjects"
            prefetch={false}
            className="text-[var(--accent)] hover:underline font-hud tracking-widest uppercase ml-1"
          >
            AGENDAR DESDE MATERIAS →
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {upcomingExams.map((exam) => {
            const subj = exam.subjectId ? subjectById.get(exam.subjectId) : undefined;
            const color = subj?.color || 'var(--accent)';
            const status = resolveExamStatus(exam, nowMs, resolvedTimezone);
            const targetHref = exam.subjectId
              ? `/subjects?subject=${encodeURIComponent(exam.subjectId)}`
              : '/subjects';
            return (
              <Link
                key={exam.id}
                href={targetHref}
                prefetch={false}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[10px] oc-glass-pill px-4 py-3 hover:border-[var(--border2)] transition-colors ${
                  status === 'today-state' ? '!bg-[var(--amber-glow)]' : ''
                }`}
                style={{ borderLeft: `3px solid ${color}` }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded-full border font-hud text-[9px] font-extrabold tracking-[1.5px] uppercase"
                      style={{ color, borderColor: `${color}55` }}
                    >
                      {exam.type}
                    </span>
                    <span className="font-hud text-[15px] font-extrabold text-[var(--text)] truncate">
                      {exam.title}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 font-mono-oc text-[10px] text-[var(--text3)]">
                    <span>
                      {exam.date}
                      {exam.time ? ` · ${exam.time}` : ''}
                    </span>
                    <span style={{ color }}>{subj?.name || '—'}</span>
                  </div>
                </div>
                <ExamCountdown exam={exam} timezone={resolvedTimezone} />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
});

/**
 * Today's Overview ("Resumen de Hoy") — Primary Homepage for OVERCLOCK.
 *
 * - Single source of truth: derives all daily metrics from `dailyOverview`
 *   (computed from `sessions[]` using the user's local calendar day).
 * - Updates reactively whenever a session completes (zero manual refresh).
 * - Isolated from per-second timer ticks via `useOverclockData()` + `useTimerStatus()`.
 */
export default function HomePage() {
  const {
    hydrated,
    todayKey,
    data,
    telemetry,
    dailyOverview,
    resolvedTimezone,
    updateSettings,
    showToast,
  } = useOverclockData();
  const timerStatus = useTimerStatus();

  const [editingGoal, setEditingGoal] = useState(false);
  const [customGoalInput, setCustomGoalInput] = useState('');

  const theme = useMemo(
    () => resolveTheme(data.settings.theme, data.settings.customThemes),
    [data.settings.theme, data.settings.customThemes],
  );

  const dateSubtitle = useMemo(() => {
    if (!hydrated) return 'CARGANDO TELEMETRÍA DIARIA...';
    const parts = parseDateKey(todayKey);
    if (!parts) return 'RESUMEN DEL DÍA';
    const dt = new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0);
    return `${DAY_NAMES[dt.getDay()].toUpperCase()}, ${parts.day} ${MONTH_NAMES[parts.month - 1].toUpperCase()} — TODAY'S OVERVIEW`;
  }, [hydrated, todayKey]);

  const subjectById = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects],
  );

  const handleApplyGoal = (minutes: number) => {
    const clamped = Math.max(
      DAILY_GOAL_LIMITS.min,
      Math.min(DAILY_GOAL_LIMITS.max, Math.round(minutes)),
    );
    updateSettings({ dailyGoalMinutes: clamped });
    showToast(`Meta diaria actualizada: ${formatDuration(clamped, true)}`);
    setEditingGoal(false);
    setCustomGoalInput('');
  };

  const handleCustomGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(customGoalInput, 10);
    if (!Number.isFinite(parsed) || parsed < DAILY_GOAL_LIMITS.min || parsed > DAILY_GOAL_LIMITS.max) {
      showToast(
        `Ingresa entre ${DAILY_GOAL_LIMITS.min} y ${DAILY_GOAL_LIMITS.max} minutos.`,
      );
      return;
    }
    handleApplyGoal(parsed);
  };

  const ctaLabel =
    timerStatus === 'running'
      ? 'SESIÓN EN CURSO'
      : timerStatus === 'paused'
        ? 'REANUDAR SESIÓN'
        : 'INICIAR SESIÓN';

  const hasActivityToday = dailyOverview.completedSessions > 0;

  return (
    <div className="max-w-[1320px] mx-auto space-y-5">
      {/* Compact Brand Cockpit Identity Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[var(--border)]">
        <OverclockLogo variant="full" size={22} />
        <span className="font-mono-oc text-[10px] uppercase tracking-[1.6px] text-[var(--text3)]">
          TELEMETRY COCKPIT · {theme.name}
        </span>
      </div>

      <HudHeader
        title="RESUMEN"
        accent="DE HOY"
        subtitle={dateSubtitle}
        right={
          <>
            <div
              className="flex items-center gap-2 rounded-full oc-glass-pill px-3.5 py-1.5 shadow-sm"
              title={`Récord histórico: ${telemetry.streaks.longestStreak} días`}
            >
              <Zap size={14} className="text-[var(--amber)] shrink-0" />
              <span className="font-hud text-[16px] font-bold text-[var(--amber)] tabular-nums">
                {telemetry.streaks.currentStreak}
              </span>
              <span className="font-mono-oc text-[10px] text-[var(--text2)] whitespace-nowrap">
                DÍAS DE RACHA
              </span>
            </div>
            <Link href="/session" className="oc-btn oc-btn-primary !rounded-full !px-4">
              <Play size={13} fill="currentColor" />
              {ctaLabel}
            </Link>
          </>
        }
      />

      {/* Row 1: Primary Daily KPIs */}
      <section aria-label="Estadísticas del día" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          value={formatDuration(dailyOverview.totalMinutes)}
          label="ENFOQUE HOY"
          sub={`+${dailyOverview.xpToday} XP ganados hoy`}
          visual={
            <svg width="46" height="26" viewBox="0 0 46 26" fill="none" aria-hidden="true" className="opacity-85">
              <path
                d="M2 22L12 16L20 19L30 9L44 4"
                stroke="var(--accent)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="44" cy="4" r="2.5" fill="var(--accent)" />
            </svg>
          }
        />
        <StatCard
          value={dailyOverview.completedSessions}
          label="SESIONES HOY"
          sub={
            dailyOverview.avgSessionMinutes !== null
              ? `Promedio: ${dailyOverview.avgSessionMinutes}m por sesión`
              : 'Sin sesiones completadas hoy'
          }
          visual={
            <div className="flex items-center gap-1 pt-1" aria-hidden="true">
              {Array.from({ length: dailyOverview.cyclesPerPomodoro }).map((_, i) => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 rounded-[3px] border transition-colors"
                  style={{
                    backgroundColor:
                      i < dailyOverview.sessionsInCurrentCycle ? 'var(--accent)' : 'transparent',
                    borderColor:
                      i < dailyOverview.sessionsInCurrentCycle ? 'var(--accent)' : 'var(--border2)',
                  }}
                />
              ))}
            </div>
          }
        />
        <StatCard
          value={dailyOverview.completedCycles}
          label="CICLOS POMODORO"
          sub={`${dailyOverview.sessionsInCurrentCycle}/${dailyOverview.cyclesPerPomodoro} bloques del ciclo actual`}
        />
        <StatCard
          value={`${dailyOverview.goalProgressPercent}%`}
          label="META DIARIA"
          sub={
            dailyOverview.goalReached
              ? dailyOverview.goalSurplusMinutes > 0
                ? `Cumplida (+${formatDuration(dailyOverview.goalSurplusMinutes, true)} extra)`
                : '¡Meta diaria cumplida!'
              : `Faltan ${formatDuration(dailyOverview.goalRemainingMinutes, true)}`
          }
          visual={
            <div className="relative w-11 h-11 shrink-0" aria-hidden="true">
              <svg viewBox="0 0 44 44" className="w-full h-full -rotate-90">
                <circle
                  cx="22"
                  cy="22"
                  r="17"
                  fill="none"
                  stroke="var(--bg4)"
                  strokeWidth="4"
                />
                <circle
                  cx="22"
                  cy="22"
                  r="17"
                  fill="none"
                  stroke={dailyOverview.goalReached ? 'var(--green)' : 'var(--accent)'}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={106.81}
                  strokeDashoffset={
                    106.81 - (Math.min(100, Math.max(0, dailyOverview.goalProgressPercent)) / 100) * 106.81
                  }
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center font-mono-oc text-[9px] font-bold text-[var(--text2)] tabular-nums">
                {dailyOverview.goalProgressPercent}%
              </span>
            </div>
          }
        />
      </section>

      {/* Row 2: Daily Goal Progress & Pomodoro Cycle Strip */}
      <Panel
        title="PROGRESO DE META DIARIA"
        action={
          <div className="flex items-center gap-2">
            {dailyOverview.goalReached ? (
              <Tag variant="green">
                <CheckCircle2 size={11} />
                OBJETIVO CUMPLIDO
              </Tag>
            ) : (
              <Tag variant="default">
                <Target size={11} />
                META: {formatDuration(dailyOverview.dailyGoalMinutes, true)}
              </Tag>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingGoal((prev) => !prev);
                setCustomGoalInput(String(dailyOverview.dailyGoalMinutes));
              }}
              aria-expanded={editingGoal}
              aria-label="Configurar meta diaria"
              className="oc-btn oc-btn-ghost !py-1 !px-2 !min-h-[28px] !text-[10px]"
            >
              <SlidersHorizontal size={12} />
              AJUSTAR
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-2">
              <span
                className="font-hud text-[26px] sm:text-[30px] font-black text-[var(--text)] leading-none tabular-nums"
                data-testid="daily-studied-time"
              >
                {formatDuration(dailyOverview.totalMinutes)}
              </span>
              <span className="font-mono-oc text-[11px] text-[var(--text3)]">
                de {formatDuration(dailyOverview.dailyGoalMinutes)} objetivo diario
              </span>
            </div>

            <div className="font-mono-oc text-[11px] text-[var(--text2)] tabular-nums">
              {dailyOverview.goalReached ? (
                <span className="text-[var(--green)] font-semibold">
                  {dailyOverview.goalRawPercent}% completado
                  {dailyOverview.goalSurplusMinutes > 0
                    ? ` · +${formatDuration(dailyOverview.goalSurplusMinutes, true)} extra`
                    : ''}
                </span>
              ) : (
                <span>
                  Restan{' '}
                  <strong className="text-[var(--text)]">
                    {formatDuration(dailyOverview.goalRemainingMinutes)}
                  </strong>{' '}
                  ({dailyOverview.goalProgressPercent}%)
                </span>
              )}
            </div>
          </div>

          <ProgressBar
            percent={dailyOverview.goalProgressPercent}
            color={dailyOverview.goalReached ? 'var(--green)' : undefined}
            className="!h-[8px] !rounded-full"
          />

          {/* Current Pomodoro Cycle Block Indicator */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="oc-label">CICLO ACTUAL</span>
              <div
                className="flex items-center gap-1"
                aria-label={`${dailyOverview.sessionsInCurrentCycle} de ${dailyOverview.cyclesPerPomodoro} bloques en el ciclo actual`}
              >
                {Array.from({ length: dailyOverview.cyclesPerPomodoro }).map((_, idx) => {
                  const filled = idx < dailyOverview.sessionsInCurrentCycle;
                  return (
                    <span
                      key={idx}
                      className="w-5 h-1.5 rounded-full border transition-colors"
                      style={{
                        backgroundColor: filled ? 'var(--accent)' : 'var(--bg4)',
                        borderColor: filled ? 'var(--accent)' : 'var(--border2)',
                      }}
                    />
                  );
                })}
              </div>
              <span className="font-mono-oc text-[10px] text-[var(--text3)] tabular-nums">
                {dailyOverview.sessionsInCurrentCycle}/{dailyOverview.cyclesPerPomodoro} sesiones
                {dailyOverview.completedCycles > 0
                  ? ` · ${dailyOverview.completedCycles} ${dailyOverview.completedCycles === 1 ? 'ciclo completo' : 'ciclos completos'}`
                  : ''}
              </span>
            </div>

            <Link
              href="/telemetry"
              prefetch={false}
              className="inline-flex items-center gap-1.5 font-hud text-[11px] font-bold tracking-[1.5px] uppercase text-[var(--text2)] hover:text-[var(--accent)] transition-colors"
            >
              <Activity size={13} />
              TELEMETRÍA HISTÓRICA →
            </Link>
          </div>

          {/* Inline Daily Goal Quick Editor */}
          {editingGoal && (
            <div className="mt-2 pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="oc-label mr-1">PREAJUSTES:</span>
                {DAILY_GOAL_PRESETS.map((mins) => {
                  const active = dailyOverview.dailyGoalMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleApplyGoal(mins)}
                      className={`px-2.5 py-1 rounded-[6px] border font-mono-oc text-[11px] cursor-pointer transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)] font-semibold'
                          : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
                      }`}
                    >
                      {formatDuration(mins, true)}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCustomGoalSubmit} className="flex items-center gap-1.5">
                <label htmlFor="daily-goal-minutes-input" className="oc-label sr-only">
                  Meta diaria en minutos
                </label>
                <input
                  id="daily-goal-minutes-input"
                  type="number"
                  min={DAILY_GOAL_LIMITS.min}
                  max={DAILY_GOAL_LIMITS.max}
                  step={5}
                  value={customGoalInput}
                  onChange={(e) => setCustomGoalInput(e.target.value)}
                  className="oc-input !w-[92px] !py-1 !min-h-[30px]"
                  placeholder="min"
                />
                <span className="font-mono-oc text-[10px] text-[var(--text3)]">min</span>
                <button
                  type="submit"
                  className="oc-btn oc-btn-primary !py-1 !px-2.5 !min-h-[30px] !text-[10px]"
                >
                  GUARDAR
                </button>
              </form>
            </div>
          )}
        </div>
      </Panel>

      {/* Row 3: Today's Study Time by Subject + Today's Session History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Panel
          title="ESTUDIO POR MATERIA HOY"
          action={
            hasActivityToday ? (
              <span className="font-mono-oc text-[10px] text-[var(--text3)]">
                {dailyOverview.subjectDistribution.length}{' '}
                {dailyOverview.subjectDistribution.length === 1 ? 'materia' : 'materias'}
              </span>
            ) : undefined
          }
        >
          <SubjectDistributionChart
            slices={dailyOverview.subjectDistribution}
            variant="doughnut"
            height={195}
            animations={data.settings.animations}
            themeTokens={theme.tokens}
            emptyTitle="Aún no registraste estudio hoy."
            emptySub="Completa tu primera sesión de enfoque para ver el desglose real por materia."
          />
        </Panel>

        <Panel
          title="SESIONES DE HOY"
          action={
            <span className="font-mono-oc text-[10px] text-[var(--text3)]">
              {dailyOverview.completedSessions}{' '}
              {dailyOverview.completedSessions === 1 ? 'sesión' : 'sesiones'} ·{' '}
              {dailyOverview.completedCycles}{' '}
              {dailyOverview.completedCycles === 1 ? 'ciclo' : 'ciclos'}
            </span>
          }
        >
          {!hasActivityToday ? (
            <div className="flex flex-col items-center justify-center text-center py-9 px-4">
              <Clock size={22} className="text-[var(--text3)] mb-2 opacity-70" />
              <p className="font-mono-oc text-[12px] text-[var(--text2)]">
                Todavía no completaste sesiones hoy.
              </p>
              <p className="font-mono-oc text-[11px] text-[var(--text3)] mt-1 max-w-[300px]">
                Lanza un bloque Pomodoro y tu progreso diario aparecerá aquí al instante.
              </p>
              <Link href="/session" className="oc-btn oc-btn-outline mt-4 !text-[11px]">
                <Play size={12} fill="currentColor" />
                EMPEZAR AHORA
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] max-h-[240px] overflow-y-auto pr-1">
              {dailyOverview.todaySessions.map((s) => {
                const subj = s.subject ? subjectById.get(s.subject) : undefined;
                const color = subj ? subj.color : s.subject ? '#64748b' : 'var(--accent)';
                const name = subj
                  ? subj.name
                  : s.subject
                    ? 'Materia eliminada'
                    : 'Sin materia';
                const timeStr = s.timestamp
                  ? new Date(s.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    })
                  : '';

                return (
                  <div
                    key={`${s.id}-${s.timestamp}`}
                    className="flex items-center gap-3 py-2.5 hover:bg-[var(--surface)] transition-colors px-2 rounded-[8px]"
                  >
                    <span
                      className="w-[3px] h-5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)] truncate">
                        {name}
                      </div>
                      <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                        Bloque de enfoque{timeStr ? ` · ${timeStr}` : ''}
                      </div>
                    </div>
                    <div className="font-hud text-[15px] font-bold text-[var(--text)] shrink-0 tabular-nums">
                      {formatDuration(s.minutes, true)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      {/* Row 4: Upcoming Exams Strip (isolated from Home KPIs/chart on 60s clock ticks) */}
      <UpcomingExamsSection
        hydrated={hydrated}
        exams={data.exams}
        subjectById={subjectById}
        resolvedTimezone={resolvedTimezone}
      />
    </div>
  );
}
