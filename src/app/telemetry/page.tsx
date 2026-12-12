'use client';

import React, { useMemo } from 'react';
import { Flame } from 'lucide-react';
import {
  DailyTrendLineChart,
  SessionsBySubjectChart,
  SubjectDistributionChart,
  WeeklyFocusBarChart,
} from '@/components/charts/TelemetryCharts';
import { HudHeader, Panel, StatCard } from '@/components/ui/Primitives';
import { resolveTheme } from '@/domain/constants';
import { formatDuration } from '@/domain/dates';
import { deriveRecentDays } from '@/domain/stats';
import { useOverclockData } from '@/state/OverclockContext';

export default function TelemetryPage() {
  const { data, telemetry } = useOverclockData();
  const theme = useMemo(
    () => resolveTheme(data.settings.theme, data.settings.customThemes),
    [data.settings.theme, data.settings.customThemes],
  );

  const last14Days = useMemo(
    () => deriveRecentDays(telemetry.heatmap, 14),
    [telemetry.heatmap],
  );

  const heatmapCells = useMemo(
    () => deriveRecentDays(telemetry.heatmap, 364),
    [telemetry.heatmap],
  );

  const maxHeatVal = useMemo(
    () => Math.max(...heatmapCells.map((c) => c.minutes), 1),
    [heatmapCells],
  );

  const [r, g, b] = theme.rgb;

  return (
    <div className="max-w-[1360px] mx-auto">
      <HudHeader
        title="PANEL DE"
        accent="TELEMETRÍA"
        subtitle="MONITOREO DE RENDIMIENTO EN TIEMPO REAL"
        right={
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--bg2)]">
            <span className="oc-dot-live" />
            <span className="font-mono-oc text-[10px] font-semibold text-[var(--green)]">
              SISTEMAS EN LÍNEA
            </span>
          </div>
        }
      />

      {/* 6 Core Telemetry Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
        <StatCard
          value={formatDuration(telemetry.totalMinutes)}
          label="TIEMPO TOTAL"
          sub="Minutos acumulados de estudio"
          visual={
            <svg width="52" height="28" viewBox="0 0 52 28" fill="none" aria-hidden="true" className="opacity-85">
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
        <StatCard
          value={telemetry.totalSessions}
          label="SESIONES COMPLETADAS"
          sub={`${telemetry.completedCycles} ciclos pomodoro completos`}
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
        <StatCard
          value={`${telemetry.avgSessionMinutes}m`}
          label="DURACIÓN MEDIA"
          sub="Por sesión de enfoque"
        />
        <StatCard
          value={`${telemetry.streaks.currentStreak}d`}
          label="RACHA ACTUAL"
          sub={`Récord: ${telemetry.streaks.longestStreak} días`}
          visual={
            <span
              className="w-9 h-9 rounded-full border border-[var(--border2)] bg-[var(--amber-glow)] flex items-center justify-center text-[var(--amber)]"
              aria-hidden="true"
            >
              <Flame size={17} />
            </span>
          }
        />
        <StatCard
          value={formatDuration(telemetry.weekly.totalMinutes)}
          label="ESTA SEMANA"
          sub={`Lun ${telemetry.weekly.startKey.slice(5)} → Dom ${telemetry.weekly.endKey.slice(5)} (${telemetry.weekly.sessionCount} ${telemetry.weekly.sessionCount === 1 ? 'sesión' : 'sesiones'})`}
        />
        <StatCard
          value={telemetry.activeDaysTotal}
          label="DÍAS ACTIVOS"
          sub="Con al menos 1 sesión registrada"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-5">
        <Panel title="HORAS DE ENFOQUE SEMANALES">
          <WeeklyFocusBarChart
            days={telemetry.weekly.days}
            dayKeys={telemetry.weekly.dayKeys}
            accent={theme.accent}
            animations={data.settings.animations}
            themeTokens={theme.tokens}
          />
        </Panel>

        <Panel title="DISTRIBUCIÓN POR MATERIA">
          <SubjectDistributionChart
            slices={telemetry.subjectDistribution}
            variant="doughnut"
            height={200}
            animations={data.settings.animations}
            themeTokens={theme.tokens}
          />
        </Panel>
      </div>

      {/* 52-Week Heatmap */}
      <Panel title="MAPA DE CALOR — ÚLTIMAS 52 SEMANAS" className="mb-5">
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[700px]">
            <div
              className="grid gap-[3px]"
              style={{ gridTemplateColumns: 'repeat(52, minmax(0, 1fr))' }}
            >
              {heatmapCells.map((cell) => {
                const intensity =
                  cell.minutes > 0 ? Math.max(0.2, cell.minutes / maxHeatVal) : 0;
                return (
                  <div
                    key={cell.dateKey}
                    className="w-full aspect-square rounded-[3px] border border-[var(--border)] hover:border-[var(--accent)] transition-transform hover:scale-125 cursor-default"
                    style={{
                      backgroundColor:
                        cell.minutes > 0
                          ? `rgba(${r}, ${g}, ${b}, ${intensity.toFixed(2)})`
                          : theme.scheme === 'light'
                            ? 'rgba(15, 23, 42, 0.06)'
                            : 'rgba(255, 255, 255, 0.03)',
                    }}
                    title={`${cell.dateKey}: ${formatDuration(cell.minutes)}`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </Panel>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        <Panel title="MINUTOS DIARIOS — ÚLTIMAS 2 SEMANAS">
          <DailyTrendLineChart
            points={last14Days}
            accent={theme.accent}
            animations={data.settings.animations}
            themeTokens={theme.tokens}
          />
        </Panel>

        <Panel title="SESIONES POR MATERIA">
          <SessionsBySubjectChart
            slices={telemetry.subjectDistribution}
            animations={data.settings.animations}
            themeTokens={theme.tokens}
          />
        </Panel>
      </div>
    </div>
  );
}
