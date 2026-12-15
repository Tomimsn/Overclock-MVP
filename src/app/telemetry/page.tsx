'use client';

import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Flame, Minus, Sparkles } from 'lucide-react';
import {
  PeriodActivityBarChart,
  ProductivityTrendChart,
  SessionsBySubjectChart,
  SubjectDistributionChart,
} from '@/components/charts/TelemetryCharts';
import { HudHeader, Panel, StatCard, Tag } from '@/components/ui/Primitives';
import {
  DEFAULT_DAILY_GOAL_MINUTES,
  DEFAULT_MAX_CYCLES,
  resolveTheme,
} from '@/domain/constants';
import { formatDuration, parseDateKey, type TelemetryRangeId } from '@/domain/dates';
import { deriveRangeTelemetry, deriveRecentDays, type DailyPoint } from '@/domain/stats';
import { useOverclockData } from '@/state/OverclockContext';

const TelemetryHeatmap = React.memo(function TelemetryHeatmap({
  cells,
  maxVal,
  rgb,
  isLight,
  activeDaysTotal,
}: {
  cells: DailyPoint[];
  maxVal: number;
  rgb: readonly [number, number, number];
  isLight: boolean;
  activeDaysTotal: number;
}) {
  const [r, g, b] = rgb;
  const emptyBg = isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.03)';

  return (
    <Panel
      title="MAPA DE CALOR — ÚLTIMAS 52 SEMANAS"
      action={
        <span className="font-mono-oc text-[10px] text-[var(--text3)]">
          {activeDaysTotal} días activos históricos
        </span>
      }
    >
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[700px]">
          <div
            className="grid gap-[3px]"
            style={{ gridTemplateColumns: 'repeat(52, minmax(0, 1fr))' }}
          >
            {cells.map((cell) => {
              const intensity = cell.minutes > 0 ? Math.max(0.2, cell.minutes / maxVal) : 0;
              return (
                <div
                  key={cell.dateKey}
                  className="w-full aspect-square rounded-[3px] border border-[var(--border)] hover:border-[var(--accent)] transition-transform hover:scale-125 cursor-default"
                  style={{
                    backgroundColor:
                      cell.minutes > 0
                        ? `rgba(${r}, ${g}, ${b}, ${intensity.toFixed(2)})`
                        : emptyBg,
                  }}
                  title={`${cell.dateKey}: ${formatDuration(cell.minutes)}`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </Panel>
  );
});

const RANGE_OPTIONS: { id: TelemetryRangeId; label: string }[] = [
  { id: 'today', label: 'HOY' },
  { id: 'week', label: 'SEMANA' },
  { id: 'month', label: 'MES' },
];

function dateFromKey(dateKey: string): Date {
  const parts = parseDateKey(dateKey);
  if (!parts) return new Date();
  return new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0);
}

export default function TelemetryPage() {
  const { data, telemetry, todayKey } = useOverclockData();
  const [selectedRange, setSelectedRange] = useState<TelemetryRangeId>('week');

  const theme = useMemo(
    () => resolveTheme(data.settings.theme, data.settings.customThemes),
    [data.settings.theme, data.settings.customThemes],
  );

  const dailyGoalMinutes = data.settings.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES;
  const cyclesPerPomodoro = data.settings.maxCycles ?? DEFAULT_MAX_CYCLES;

  // Centralized range analytics memoized strictly on sessions, subjects, range, day & goals
  const rangeStats = useMemo(
    () =>
      deriveRangeTelemetry(data.sessions, data.subjects, {
        range: selectedRange,
        referenceDate: dateFromKey(todayKey),
        dailyGoalMinutes,
        cyclesPerPomodoro,
      }),
    [data.sessions, data.subjects, selectedRange, todayKey, dailyGoalMinutes, cyclesPerPomodoro],
  );

  // 52-week historical heatmap stays memoized independently of `selectedRange`
  const heatmapCells = useMemo(
    () => deriveRecentDays(telemetry.heatmap, 364, dateFromKey(todayKey)),
    [telemetry.heatmap, todayKey],
  );

  const maxHeatVal = useMemo(
    () => Math.max(...heatmapCells.map((c) => c.minutes), 1),
    [heatmapCells],
  );

  const cmp = rangeStats.comparison;

  const comparisonText = useMemo(() => {
    if (cmp.direction === 'new') {
      return `Nueva actividad (${cmp.previousLabel}: 0m)`;
    }
    if (cmp.direction === 'flat') {
      return cmp.previousMinutes === 0
        ? `Sin actividad (${cmp.previousLabel})`
        : `Sin variación ${cmp.previousLabel}`;
    }
    const sign = cmp.minutesDelta > 0 ? '+' : '-';
    const absDelta = formatDuration(Math.abs(cmp.minutesDelta), true);
    const pctPart =
      cmp.percentChange !== null
        ? ` (${cmp.percentChange > 0 ? '+' : ''}${cmp.percentChange}%)`
        : '';
    return `${sign}${absDelta}${pctPart} ${cmp.previousLabel}`;
  }, [cmp]);

  const activityTitle =
    selectedRange === 'today'
      ? 'ACTIVIDAD POR FRANJA HORARIA — HOY'
      : selectedRange === 'week'
        ? 'ACTIVIDAD DIARIA — ESTA SEMANA'
        : 'ACTIVIDAD DIARIA — ESTE MES';

  const trendTitle =
    selectedRange === 'today'
      ? 'PROGRESO ACUMULADO VS META DIARIA'
      : selectedRange === 'week'
        ? 'TENDENCIA SEMANAL VS META DIARIA'
        : 'TENDENCIA MENSUAL VS META DIARIA';

  return (
    <div className="max-w-[1360px] mx-auto space-y-5">
      <HudHeader
        title="PANEL DE"
        accent="TELEMETRÍA"
        subtitle="ANÁLISIS DE RENDIMIENTO POR PERÍODO Y TENDENCIAS DE ESTUDIO"
        right={
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Time Range Selector: Today / Week / Month */}
            <div
              role="tablist"
              aria-label="Seleccionar período de telemetría"
              className="inline-flex items-center p-1 rounded-full border border-[var(--border2)] bg-[var(--bg2)]"
            >
              {RANGE_OPTIONS.map((opt) => {
                const active = selectedRange === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`telemetry-range-${opt.id}`}
                    onClick={() => setSelectedRange(opt.id)}
                    className={`px-3.5 py-1.5 rounded-full font-hud text-[11px] font-bold tracking-[1.5px] uppercase cursor-pointer transition-all ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm'
                        : 'text-[var(--text2)] hover:text-[var(--text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--bg2)]">
              <span className="oc-dot-live" />
              <span className="font-mono-oc text-[10px] font-semibold text-[var(--green)]">
                SISTEMAS EN LÍNEA
              </span>
            </div>
          </div>
        }
      />

      {/* Period Window, Comparison Delta & Career Context Strip */}
      <div
        data-testid="telemetry-period-banner"
        className="rounded-[12px] border border-[var(--border)] bg-[var(--bg2)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Tag variant="cyan">{rangeStats.periodLabel}</Tag>

          <span
            data-testid="telemetry-comparison-badge"
            className={`inline-flex items-center gap-1 font-mono-oc text-[11px] font-semibold ${
              cmp.direction === 'up' || cmp.direction === 'new'
                ? 'text-[var(--green)]'
                : cmp.direction === 'down'
                  ? 'text-[var(--amber)]'
                  : 'text-[var(--text3)]'
            }`}
          >
            {cmp.direction === 'up' && <ArrowUpRight size={14} />}
            {cmp.direction === 'down' && <ArrowDownRight size={14} />}
            {cmp.direction === 'new' && <Sparkles size={13} />}
            {cmp.direction === 'flat' && <Minus size={13} />}
            {comparisonText}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono-oc text-[10px] text-[var(--text3)] tabular-nums">
          <span>
            Histórico total:{' '}
            <strong className="text-[var(--text2)]">
              {formatDuration(telemetry.totalMinutes)}
            </strong>{' '}
            ({telemetry.totalSessions} sesiones)
          </span>
          <span>·</span>
          <span>
            XP período: <strong className="text-[var(--accent)]">+{rangeStats.xpEarned} XP</strong>
          </span>
        </div>
      </div>

      {/* 6 Dynamic Period KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div data-testid="telemetry-period-minutes">
          <StatCard
            value={formatDuration(rangeStats.totalMinutes)}
            label="TIEMPO DE ESTUDIO"
            sub={comparisonText}
            visual={
              <svg
                width="52"
                height="28"
                viewBox="0 0 52 28"
                fill="none"
                aria-hidden="true"
                className="opacity-85"
              >
                <path
                  d="M2 24L13 17L23 20L34 10L50 4"
                  stroke="var(--accent)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="50" cy="4" r="2.5" fill="var(--accent)" />
              </svg>
            }
          />
        </div>

        <div data-testid="telemetry-period-sessions">
          <StatCard
            value={rangeStats.completedSessions}
            label="SESIONES COMPLETADAS"
            sub={`${rangeStats.completedCycles} ${rangeStats.completedCycles === 1 ? 'ciclo' : 'ciclos'} Pomodoro (${rangeStats.cyclesPerPomodoro} bloques/ciclo)`}
            visual={
              <div className="flex items-end gap-1 h-7" aria-hidden="true">
                {[42, 74, 52, 92, 68].map((h, i) => (
                  <span
                    key={i}
                    className="w-1.5 rounded-t-[2px]"
                    style={{
                      height: `${h}%`,
                      backgroundColor: i === 3 ? 'var(--accent)' : 'var(--accent2)',
                      opacity: i === 3 ? 0.95 : 0.6,
                    }}
                  />
                ))}
              </div>
            }
          />
        </div>

        <div data-testid="telemetry-period-goal">
          <StatCard
            value={`${rangeStats.goalCompletionPercent}%`}
            label="CUMPLIMIENTO DE META"
            sub={
              selectedRange === 'today'
                ? rangeStats.goalReached
                  ? '¡Meta diaria cumplida!'
                  : `Faltan ${formatDuration(rangeStats.goalRemainingMinutes, true)} de ${formatDuration(rangeStats.dailyGoalMinutes, true)}`
                : `${rangeStats.goalDaysReached}/${rangeStats.elapsedDays} días con meta (${formatDuration(rangeStats.dailyGoalMinutes, true)}/día)`
            }
            visual={
              <div className="relative w-11 h-11 shrink-0" aria-hidden="true">
                <svg viewBox="0 0 44 44" className="w-full h-full -rotate-90">
                  <circle cx="22" cy="22" r="17" fill="none" stroke="var(--bg4)" strokeWidth="4" />
                  <circle
                    cx="22"
                    cy="22"
                    r="17"
                    fill="none"
                    stroke={rangeStats.goalReached ? 'var(--green)' : 'var(--accent)'}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={106.81}
                    strokeDashoffset={
                      106.81 - (rangeStats.goalCompletionPercent / 100) * 106.81
                    }
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-mono-oc text-[9px] font-bold text-[var(--text2)] tabular-nums">
                  {rangeStats.goalCompletionPercent}%
                </span>
              </div>
            }
          />
        </div>

        <div data-testid="telemetry-period-avg">
          <StatCard
            value={
              selectedRange === 'today'
                ? rangeStats.avgSessionMinutes !== null
                  ? `${rangeStats.avgSessionMinutes}m`
                  : '—'
                : formatDuration(rangeStats.avgDailyMinutes, true)
            }
            label={selectedRange === 'today' ? 'DURACIÓN MEDIA' : 'PROMEDIO DIARIO'}
            sub={
              selectedRange === 'today'
                ? rangeStats.avgSessionMinutes !== null
                  ? 'Por sesión completada hoy'
                  : 'Sin sesiones registradas hoy'
                : rangeStats.avgSessionMinutes !== null
                  ? `${rangeStats.avgSessionMinutes}m/sesión · ${formatDuration(rangeStats.avgActiveDayMinutes ?? 0, true)}/día activo`
                  : 'Sin sesiones en este período'
            }
          />
        </div>

        <div data-testid="telemetry-period-activity">
          <StatCard
            value={
              selectedRange === 'today'
                ? rangeStats.peakBucket
                  ? rangeStats.peakBucket.label
                  : '—'
                : `${rangeStats.activeDays}/${rangeStats.elapsedDays}`
            }
            label={selectedRange === 'today' ? 'FRANJA PICO' : 'DÍAS ACTIVOS'}
            sub={
              selectedRange === 'today'
                ? rangeStats.peakBucket
                  ? `Pico: ${formatDuration(rangeStats.peakBucket.minutes, true)} (${rangeStats.peakBucket.tooltipTitle.slice(0, 13)})`
                  : 'Sin actividad horaria hoy'
                : rangeStats.peakBucket
                  ? `Mejor día: ${rangeStats.peakBucket.label} (${formatDuration(rangeStats.peakBucket.minutes, true)})`
                  : 'Ningún día activo en el período'
            }
          />
        </div>

        <StatCard
          value={`${telemetry.streaks.currentStreak}d`}
          label="RACHA ACTUAL"
          sub={`Récord histórico: ${telemetry.streaks.longestStreak} días`}
          visual={
            <span
              className="w-9 h-9 rounded-full border border-[var(--border2)] bg-[var(--amber-glow)] flex items-center justify-center text-[var(--amber)]"
              aria-hidden="true"
            >
              <Flame size={17} />
            </span>
          }
        />
      </div>

      {/* Charts Row 1: Period Activity + Period Subject Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Panel
          title={activityTitle}
          action={
            <span className="font-mono-oc text-[10px] text-[var(--text3)]">
              Meta: {formatDuration(rangeStats.dailyGoalMinutes, true)}/día
            </span>
          }
        >
          <PeriodActivityBarChart
            buckets={rangeStats.activitySeries}
            accent={theme.accent}
            animations={data.settings.animations}
            themeTokens={theme.tokens}
            ariaLabel={activityTitle}
            emptyTitle={`Sin sesiones registradas en ${selectedRange === 'today' ? 'el día de hoy' : selectedRange === 'week' ? 'esta semana' : 'este mes'}.`}
            emptySub="Completa una sesión de enfoque para ver la actividad del período."
          />
        </Panel>

        <Panel
          title="DISTRIBUCIÓN POR MATERIA"
          action={
            <span className="font-mono-oc text-[10px] text-[var(--text3)]">
              {rangeStats.subjectDistribution.length}{' '}
              {rangeStats.subjectDistribution.length === 1 ? 'materia' : 'materias'}
            </span>
          }
        >
          <SubjectDistributionChart
            slices={rangeStats.subjectDistribution}
            variant="doughnut"
            height={210}
            animations={data.settings.animations}
            themeTokens={theme.tokens}
            emptyTitle="Sin estudio por materia en este período."
            emptySub="Cambia el rango temporal o completa una sesión para ver el desglose real."
          />
        </Panel>
      </div>

      {/* Charts Row 2: Productivity Trend vs Goal + Sessions by Subject */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Panel
          title={trendTitle}
          action={
            <div className="flex items-center gap-3 font-mono-oc text-[9px] text-[var(--text3)] uppercase">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 inline-block" style={{ backgroundColor: theme.accent }} />
                Enfoque
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 inline-block bg-[var(--amber)]" />
                Meta
              </span>
            </div>
          }
        >
          <ProductivityTrendChart
            points={rangeStats.trendSeries}
            accent={theme.accent}
            animations={data.settings.animations}
            themeTokens={theme.tokens}
            ariaLabel={trendTitle}
            seriesLabel={selectedRange === 'today' ? 'Acumulado' : 'Enfoque diario'}
            emptyTitle="Sin sesiones para graficar tendencia en este período."
          />
        </Panel>

        <Panel title="SESIONES POR MATERIA">
          <SessionsBySubjectChart
            slices={rangeStats.subjectDistribution}
            animations={data.settings.animations}
            themeTokens={theme.tokens}
          />
        </Panel>
      </div>

      {/* 52-Week Historical Heatmap (memoized independently of selected period) */}
      <TelemetryHeatmap
        cells={heatmapCells}
        maxVal={maxHeatVal}
        rgb={theme.rgb}
        isLight={theme.scheme === 'light'}
        activeDaysTotal={telemetry.activeDaysTotal}
      />
    </div>
  );
}
