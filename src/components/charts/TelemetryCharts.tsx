'use client';

import React, { useEffect, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js';
import { resolveTheme, WEEKDAY_SHORT, type ThemeTokens } from '@/domain/constants';
import { formatDuration } from '@/domain/dates';
import type { ActivityBucket, DailyPoint, SubjectDistributionSlice } from '@/domain/stats';

Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Tooltip,
);

const DEFAULT_TOKENS = resolveTheme('mercedes').tokens;

function buildTooltipTheme(tokens: ThemeTokens) {
  return {
    backgroundColor: tokens.tooltipBg,
    borderColor: tokens.tooltipBorder,
    borderWidth: 1,
    titleColor: tokens.tooltipTitle,
    bodyColor: tokens.tooltipBody,
    titleFont: { family: "'Barlow Condensed', sans-serif", size: 14, weight: 700 as const },
    bodyFont: { family: "'IBM Plex Mono', monospace", size: 11 },
    padding: 10,
    cornerRadius: 8,
    displayColors: true,
  };
}

/**
 * Subject Distribution Chart (Today's Overview Doughnut + Telemetry Pie).
 *
 * Optimizations & features:
 * - React.memo prevents re-renders from unrelated parent updates
 * - Reuses existing Chart.js instance via `chart.update()` instead of destroying/recreating
 * - Adapts tooltips and legend seamlessly to both dark and light themes
 * - Strictly derived from `sessions[]`; never fabricates fake slices on 0 minutes
 */
export const SubjectDistributionChart = React.memo(function SubjectDistributionChart({
  slices,
  variant = 'doughnut',
  height = 200,
  animations = true,
  themeTokens = DEFAULT_TOKENS,
  emptyTitle = 'Sin sesiones registradas aún.',
  emptySub = 'Completa una sesión para ver la distribución real por materia.',
}: {
  slices: SubjectDistributionSlice[];
  variant?: 'doughnut' | 'pie';
  height?: number;
  animations?: boolean;
  themeTokens?: ThemeTokens;
  emptyTitle?: string;
  emptySub?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'doughnut' | 'pie'> | null>(null);
  const variantRef = useRef(variant);
  const slicesRef = useRef(slices);

  useEffect(() => {
    slicesRef.current = slices;
  }, [slices]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || slices.length === 0) {
      chartRef.current?.destroy();
      chartRef.current = null;
      return;
    }
    const ctx2d = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx2d) return;

    const tooltipOpts = {
      ...buildTooltipTheme(themeTokens),
      callbacks: {
        title: (items: { dataIndex?: number }[]) => {
          const idx = items[0]?.dataIndex;
          const slice = idx !== undefined ? slicesRef.current[idx] : undefined;
          if (!slice) return '';
          return `${slice.icon} ${slice.name}`;
        },
        label: (ctx: { dataIndex: number }) => {
          const slice = slicesRef.current[ctx.dataIndex];
          if (!slice) return '';
          return ` Tiempo: ${formatDuration(slice.minutes)} (${slice.minutes} min)`;
        },
        afterLabel: (ctx: { dataIndex: number }) => {
          const slice = slicesRef.current[ctx.dataIndex];
          if (!slice) return [];
          const sessionWord = slice.sessions === 1 ? 'sesión' : 'sesiones';
          return [
            ` Participación: ${slice.percentage.toFixed(1)}%`,
            ` Sesiones: ${slice.sessions} ${sessionWord}`,
          ];
        },
      },
    };

    const nextData = {
      labels: slices.map((s) => s.name),
      datasets: [
        {
          data: slices.map((s) => s.minutes),
          backgroundColor: slices.map((s) => `${s.color}bb`),
          hoverBackgroundColor: slices.map((s) => s.color),
          borderColor: slices.map((s) => s.color),
          borderWidth: 2,
        },
      ],
    };

    if (chartRef.current && chartRef.current.canvas === canvas && variantRef.current === variant) {
      chartRef.current.data = nextData;
      chartRef.current.options.animation = animations
        ? { duration: 450, easing: 'easeOutQuart' }
        : false;
      if (chartRef.current.options.plugins) {
        chartRef.current.options.plugins.tooltip = tooltipOpts;
      }
      chartRef.current.update(animations ? undefined : 'none');
      return;
    }

    chartRef.current?.destroy();
    variantRef.current = variant;

    const config: ChartConfiguration<'doughnut' | 'pie'> = {
      type: variant,
      data: nextData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: variant === 'doughnut' ? '68%' : '0%',
        animation: animations ? { duration: 550, easing: 'easeOutQuart' } : false,
        plugins: {
          legend: { display: false },
          tooltip: tooltipOpts,
        },
      },
    };

    chartRef.current = new Chart(canvas, config);
  }, [slices, variant, animations, themeTokens]);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);

  if (slices.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center text-center font-mono-oc text-[11px] text-[var(--text3)] px-4"
        style={{ minHeight: height }}
      >
        <p className="text-[var(--text2)]">{emptyTitle}</p>
        <p className="mt-1 opacity-75 max-w-[300px]">{emptySub}</p>
      </div>
    );
  }

  const totalMinutes = slices.reduce((sum, s) => sum + s.minutes, 0);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative w-full max-w-[220px] sm:w-[46%] shrink-0" style={{ height }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Gráfico de distribución de estudio por materia"
        />
        {variant === 'doughnut' && totalMinutes > 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-hud text-[22px] font-extrabold text-[var(--text)] leading-none tabular-nums">
              {formatDuration(totalMinutes, true)}
            </span>
            <span className="font-mono-oc text-[9px] tracking-[1.5px] uppercase text-[var(--text3)] mt-1">
              TOTAL
            </span>
          </div>
        )}
      </div>
      <ul className="w-full sm:flex-1 space-y-2 max-h-[210px] overflow-y-auto pr-1">
        {slices.map((s) => (
          <li
            key={s.id}
            className="flex items-center justify-between gap-2 text-[11px] font-mono-oc border-b border-[var(--border)] pb-1.5 last:border-b-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              <span className="truncate text-[var(--text)] font-hud text-[13px] font-bold tracking-wide">
                {s.name}
              </span>
            </div>
            <div className="text-right shrink-0 text-[var(--text2)] tabular-nums">
              <span className="text-[var(--text)] font-semibold">{s.percentage.toFixed(0)}%</span>
              <span className="text-[var(--text3)] ml-2">{formatDuration(s.minutes, true)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
});

/** Weekly Focus Bar Chart (Monday → Sunday of the active calendar week). */
export const WeeklyFocusBarChart = React.memo(function WeeklyFocusBarChart({
  days,
  dayKeys,
  accent,
  animations = true,
  themeTokens = DEFAULT_TOKENS,
}: {
  days: number[];
  dayKeys: string[];
  accent: string;
  animations?: boolean;
  themeTokens?: ThemeTokens;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'bar'> | null>(null);
  const dayKeysRef = useRef(dayKeys);

  useEffect(() => {
    dayKeysRef.current = dayKeys;
  }, [dayKeys]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx2d) return;

    const emptyFill = themeTokens.chartGrid;
    const emptyBorder = themeTokens.border2;

    const nextData = {
      labels: [...WEEKDAY_SHORT],
      datasets: [
        {
          label: 'Minutos',
          data: days,
          backgroundColor: days.map((v) => (v > 0 ? `${accent}aa` : emptyFill)),
          borderColor: days.map((v) => (v > 0 ? accent : emptyBorder)),
          borderWidth: 1,
          borderRadius: 6,
        },
      ],
    };

    const nextOptions: ChartConfiguration<'bar'>['options'] = {
      responsive: true,
      maintainAspectRatio: false,
      animation: animations ? { duration: 550, easing: 'easeOutQuart' } : false,
      plugins: {
        legend: { display: false },
        tooltip: {
          ...buildTooltipTheme(themeTokens),
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              return `${WEEKDAY_SHORT[idx]} · ${dayKeysRef.current[idx] ?? ''}`;
            },
            label: (ctx) => ` Enfoque: ${formatDuration(Number(ctx.raw || 0))}`,
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: themeTokens.chartTick,
            font: { family: "'IBM Plex Mono', monospace", size: 11 },
          },
          grid: { color: themeTokens.chartGrid },
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: themeTokens.chartTick,
            font: { family: "'IBM Plex Mono', monospace", size: 11 },
            callback: (v) => `${v}m`,
          },
          grid: { color: themeTokens.chartGrid },
        },
      },
    };

    if (chartRef.current && chartRef.current.canvas === canvas) {
      chartRef.current.data = nextData;
      chartRef.current.options = nextOptions;
      chartRef.current.update(animations ? undefined : 'none');
      return;
    }

    chartRef.current?.destroy();
    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: nextData,
      options: nextOptions,
    });
  }, [days, dayKeys, accent, animations, themeTokens]);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-[200px] w-full">
      <canvas ref={canvasRef} role="img" aria-label="Horas de enfoque semanales" />
    </div>
  );
});

/** 14-day Daily Minutes Trend Line Chart. */
export const DailyTrendLineChart = React.memo(function DailyTrendLineChart({
  points,
  accent,
  animations = true,
  themeTokens = DEFAULT_TOKENS,
}: {
  points: DailyPoint[];
  accent: string;
  animations?: boolean;
  themeTokens?: ThemeTokens;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'line'> | null>(null);
  const pointsRef = useRef(points);

  useEffect(() => {
    pointsRef.current = points;
  }, [points]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx2d) return;

    const nextData = {
      labels: points.map((p) => String(p.dayNumber)),
      datasets: [
        {
          label: 'Minutos',
          data: points.map((p) => p.minutes),
          borderColor: accent,
          borderWidth: 2,
          pointRadius: 3,
          pointBackgroundColor: accent,
          fill: true,
          backgroundColor: `${accent}1f`,
          tension: 0.35,
        },
      ],
    };

    const nextOptions: ChartConfiguration<'line'>['options'] = {
      responsive: true,
      maintainAspectRatio: false,
      animation: animations ? { duration: 550, easing: 'easeOutQuart' } : false,
      plugins: {
        legend: { display: false },
        tooltip: {
          ...buildTooltipTheme(themeTokens),
          callbacks: {
            title: (items) => pointsRef.current[items[0]?.dataIndex ?? 0]?.dateKey ?? '',
            label: (ctx) => ` Enfoque: ${formatDuration(Number(ctx.raw || 0))}`,
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: themeTokens.chartTick,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
          },
          grid: { color: themeTokens.chartGrid },
        },
        y: {
          min: 0,
          ticks: {
            color: themeTokens.chartTick,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
            callback: (v) => `${v}m`,
          },
          grid: { color: themeTokens.chartGrid },
        },
      },
    };

    if (chartRef.current && chartRef.current.canvas === canvas) {
      chartRef.current.data = nextData;
      chartRef.current.options = nextOptions;
      chartRef.current.update(animations ? undefined : 'none');
      return;
    }

    chartRef.current?.destroy();
    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: nextData,
      options: nextOptions,
    });
  }, [points, accent, animations, themeTokens]);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-[190px] w-full">
      <canvas ref={canvasRef} role="img" aria-label="Tendencia de minutos diarios" />
    </div>
  );
});

/** Sessions by Subject Horizontal Bar Chart (consistent with sessions[]). */
export const SessionsBySubjectChart = React.memo(function SessionsBySubjectChart({
  slices,
  animations = true,
  themeTokens = DEFAULT_TOKENS,
}: {
  slices: SubjectDistributionSlice[];
  animations?: boolean;
  themeTokens?: ThemeTokens;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'bar'> | null>(null);
  const slicesRef = useRef(slices);

  useEffect(() => {
    slicesRef.current = slices;
  }, [slices]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || slices.length === 0) {
      chartRef.current?.destroy();
      chartRef.current = null;
      return;
    }
    const ctx2d = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx2d) return;

    const nextData = {
      labels: slices.map((s) => (s.name.length > 14 ? `${s.name.slice(0, 14)}…` : s.name)),
      datasets: [
        {
          label: 'Sesiones',
          data: slices.map((s) => s.sessions),
          backgroundColor: slices.map((s) => `${s.color}aa`),
          borderColor: slices.map((s) => s.color),
          borderWidth: 1.5,
          borderRadius: 6,
        },
      ],
    };

    const nextOptions: ChartConfiguration<'bar'>['options'] = {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      animation: animations ? { duration: 550, easing: 'easeOutQuart' } : false,
      plugins: {
        legend: { display: false },
        tooltip: {
          ...buildTooltipTheme(themeTokens),
          callbacks: {
            title: (items) => slicesRef.current[items[0]?.dataIndex ?? 0]?.name ?? '',
            label: (ctx) => {
              const slice = slicesRef.current[ctx.dataIndex];
              if (!slice) return '';
              const word = slice.sessions === 1 ? 'sesión' : 'sesiones';
              return ` ${slice.sessions} ${word} · ${formatDuration(slice.minutes)}`;
            },
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            stepSize: 1,
            color: themeTokens.chartTick,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
          },
          grid: { color: themeTokens.chartGrid },
        },
        y: {
          ticks: {
            color: themeTokens.text2,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
          },
          grid: { color: themeTokens.chartGrid },
        },
      },
    };

    if (chartRef.current && chartRef.current.canvas === canvas) {
      chartRef.current.data = nextData;
      chartRef.current.options = nextOptions;
      chartRef.current.update(animations ? undefined : 'none');
      return;
    }

    chartRef.current?.destroy();
    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: nextData,
      options: nextOptions,
    });
  }, [slices, animations, themeTokens]);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);

  if (slices.length === 0) {
    return (
      <div className="flex items-center justify-center h-[190px] font-mono-oc text-[11px] text-[var(--text3)]">
        Sin sesiones por materia registradas.
      </div>
    );
  }

  return (
    <div className="relative h-[190px] w-full">
      <canvas ref={canvasRef} role="img" aria-label="Sesiones completadas por materia" />
    </div>
  );
});

/**
 * Flexible Period Activity Bar Chart (Today 3h blocks / Week Mon–Sun / Month Day 1..31).
 * Updates in-place via `chart.update()` without recreating the Chart.js instance.
 */
export const PeriodActivityBarChart = React.memo(function PeriodActivityBarChart({
  buckets,
  accent,
  animations = true,
  themeTokens = DEFAULT_TOKENS,
  ariaLabel = 'Actividad de estudio por período',
  emptyTitle = 'Sin actividad registrada en este período.',
  emptySub = 'Completa una sesión de enfoque para visualizar tu rendimiento.',
}: {
  buckets: ActivityBucket[];
  accent: string;
  animations?: boolean;
  themeTokens?: ThemeTokens;
  ariaLabel?: string;
  emptyTitle?: string;
  emptySub?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'bar'> | null>(null);
  const bucketsRef = useRef(buckets);

  useEffect(() => {
    bucketsRef.current = buckets;
  }, [buckets]);

  const hasActivity = buckets.some((b) => b.minutes > 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasActivity) {
      chartRef.current?.destroy();
      chartRef.current = null;
      return;
    }
    const ctx2d = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx2d) return;

    const emptyFill = themeTokens.chartGrid;
    const emptyBorder = themeTokens.border2;
    const goalColor = themeTokens.green;

    const nextData = {
      labels: buckets.map((b) => b.label),
      datasets: [
        {
          label: 'Minutos',
          data: buckets.map((b) => b.minutes),
          backgroundColor: buckets.map((b) =>
            b.minutes <= 0 ? emptyFill : b.goalMet ? `${goalColor}cc` : `${accent}aa`,
          ),
          borderColor: buckets.map((b) =>
            b.minutes <= 0 ? emptyBorder : b.goalMet ? goalColor : accent,
          ),
          borderWidth: 1,
          borderRadius: 6,
        },
      ],
    };

    const nextOptions: ChartConfiguration<'bar'>['options'] = {
      responsive: true,
      maintainAspectRatio: false,
      animation: animations ? { duration: 450, easing: 'easeOutQuart' } : false,
      plugins: {
        legend: { display: false },
        tooltip: {
          ...buildTooltipTheme(themeTokens),
          callbacks: {
            title: (items) => bucketsRef.current[items[0]?.dataIndex ?? 0]?.tooltipTitle ?? '',
            label: (ctx) => {
              const b = bucketsRef.current[ctx.dataIndex];
              if (!b) return '';
              return ` Enfoque: ${formatDuration(b.minutes)} (${b.minutes}m)`;
            },
            afterLabel: (ctx) => {
              const b = bucketsRef.current[ctx.dataIndex];
              if (!b) return [];
              const lines = [
                ` Sesiones: ${b.sessions} ${b.sessions === 1 ? 'sesión' : 'sesiones'}`,
              ];
              if (b.goalMet) lines.push(' ✓ Meta diaria cumplida');
              return lines;
            },
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: themeTokens.chartTick,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 12,
          },
          grid: { color: themeTokens.chartGrid },
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: themeTokens.chartTick,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
            callback: (v) => `${v}m`,
          },
          grid: { color: themeTokens.chartGrid },
        },
      },
    };

    if (chartRef.current && chartRef.current.canvas === canvas) {
      chartRef.current.data = nextData;
      chartRef.current.options = nextOptions;
      chartRef.current.update(animations ? undefined : 'none');
      return;
    }

    chartRef.current?.destroy();
    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: nextData,
      options: nextOptions,
    });
  }, [buckets, hasActivity, accent, animations, themeTokens]);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);

  if (!hasActivity) {
    return (
      <div className="flex flex-col items-center justify-center text-center h-[210px] font-mono-oc text-[11px] text-[var(--text3)] px-4">
        <p className="text-[var(--text2)]">{emptyTitle}</p>
        <p className="mt-1 opacity-75 max-w-[300px]">{emptySub}</p>
      </div>
    );
  }

  return (
    <div className="relative h-[210px] w-full">
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
    </div>
  );
});

/**
 * Productivity Trend Line Chart with Daily Goal Reference Line.
 * Renders cumulative focus for Today or daily focus pace for Week / Month.
 */
export const ProductivityTrendChart = React.memo(function ProductivityTrendChart({
  points,
  accent,
  animations = true,
  themeTokens = DEFAULT_TOKENS,
  ariaLabel = 'Tendencia de productividad frente a la meta',
  seriesLabel = 'Enfoque',
  emptyTitle = 'Sin tendencia disponible en este período.',
}: {
  points: { label: string; tooltipTitle: string; value: number; goalLine: number }[];
  accent: string;
  animations?: boolean;
  themeTokens?: ThemeTokens;
  ariaLabel?: string;
  seriesLabel?: string;
  emptyTitle?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'line'> | null>(null);
  const pointsRef = useRef(points);

  useEffect(() => {
    pointsRef.current = points;
  }, [points]);

  const hasActivity = points.some((p) => p.value > 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasActivity) {
      chartRef.current?.destroy();
      chartRef.current = null;
      return;
    }
    const ctx2d = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx2d) return;

    const nextData = {
      labels: points.map((p) => p.label),
      datasets: [
        {
          label: seriesLabel,
          data: points.map((p) => p.value),
          borderColor: accent,
          borderWidth: 2,
          pointRadius: points.length > 16 ? 2 : 3.5,
          pointBackgroundColor: accent,
          fill: true,
          backgroundColor: `${accent}22`,
          tension: 0.32,
        },
        {
          label: 'Meta diaria',
          data: points.map((p) => p.goalLine),
          borderColor: themeTokens.amber,
          borderWidth: 1.5,
          borderDash: [5, 4],
          pointRadius: 0,
          fill: false,
          tension: 0,
        },
      ],
    };

    const nextOptions: ChartConfiguration<'line'>['options'] = {
      responsive: true,
      maintainAspectRatio: false,
      animation: animations ? { duration: 450, easing: 'easeOutQuart' } : false,
      plugins: {
        legend: { display: false },
        tooltip: {
          ...buildTooltipTheme(themeTokens),
          callbacks: {
            title: (items) => pointsRef.current[items[0]?.dataIndex ?? 0]?.tooltipTitle ?? '',
            label: (ctx) =>
              ` ${ctx.dataset.label}: ${formatDuration(Number(ctx.raw || 0))}`,
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: themeTokens.chartTick,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 12,
          },
          grid: { color: themeTokens.chartGrid },
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: themeTokens.chartTick,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
            callback: (v) => `${v}m`,
          },
          grid: { color: themeTokens.chartGrid },
        },
      },
    };

    if (chartRef.current && chartRef.current.canvas === canvas) {
      chartRef.current.data = nextData;
      chartRef.current.options = nextOptions;
      chartRef.current.update(animations ? undefined : 'none');
      return;
    }

    chartRef.current?.destroy();
    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: nextData,
      options: nextOptions,
    });
  }, [points, hasActivity, accent, animations, themeTokens, seriesLabel]);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);

  if (!hasActivity) {
    return (
      <div className="flex items-center justify-center h-[200px] font-mono-oc text-[11px] text-[var(--text3)] text-center px-4">
        {emptyTitle}
      </div>
    );
  }

  return (
    <div className="relative h-[200px] w-full">
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
    </div>
  );
});
