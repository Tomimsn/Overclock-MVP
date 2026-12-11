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
import { WEEKDAY_SHORT } from '@/domain/constants';
import { formatDuration } from '@/domain/dates';
import type { DailyPoint, SubjectDistributionSlice } from '@/domain/stats';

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

const TOOLTIP_THEME = {
  backgroundColor: 'rgba(7, 9, 14, 0.96)',
  borderColor: 'rgba(255, 255, 255, 0.14)',
  borderWidth: 1,
  titleColor: '#e2e8f0',
  bodyColor: '#94a3b8',
  titleFont: { family: "'Barlow Condensed', sans-serif", size: 14, weight: 700 as const },
  bodyFont: { family: "'IBM Plex Mono', monospace", size: 11 },
  padding: 10,
  cornerRadius: 2,
  displayColors: true,
};

/**
 * Subject Distribution Chart (Home Doughnut + Telemetry Pie).
 *
 * Strictly derived from `sessions[]`. Never fabricates fake slices on 0 minutes.
 * Provides an informative hover tooltip showing:
 * - Subject name
 * - Formatted study duration (Xh Ym & minutes)
 * - Exact percentage
 * - Session count
 */
export function SubjectDistributionChart({
  slices,
  variant = 'doughnut',
  height = 200,
  animations = true,
}: {
  slices: SubjectDistributionSlice[];
  variant?: 'doughnut' | 'pie';
  height?: number;
  animations?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || slices.length === 0) {
      chartRef.current?.destroy();
      chartRef.current = null;
      return;
    }

    chartRef.current?.destroy();

    const config: ChartConfiguration<'doughnut' | 'pie'> = {
      type: variant,
      data: {
        labels: slices.map((s) => s.name),
        datasets: [
          {
            data: slices.map((s) => s.minutes),
            backgroundColor: slices.map((s) => `${s.color}99`),
            hoverBackgroundColor: slices.map((s) => `${s.color}dd`),
            borderColor: slices.map((s) => s.color),
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: variant === 'doughnut' ? '64%' : '0%',
        animation: animations ? { duration: 600, easing: 'easeOutQuart' } : false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...TOOLTIP_THEME,
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex;
                const slice = idx !== undefined ? slices[idx] : undefined;
                if (!slice) return '';
                return `${slice.icon} ${slice.name}`;
              },
              label: (ctx) => {
                const slice = slices[ctx.dataIndex];
                if (!slice) return '';
                return ` Tiempo: ${formatDuration(slice.minutes)} (${slice.minutes} min)`;
              },
              afterLabel: (ctx) => {
                const slice = slices[ctx.dataIndex];
                if (!slice) return [];
                const sessionWord = slice.sessions === 1 ? 'sesión' : 'sesiones';
                return [
                  ` Participación: ${slice.percentage.toFixed(1)}%`,
                  ` Sesiones: ${slice.sessions} ${sessionWord}`,
                ];
              },
            },
          },
        },
      },
    };

    chartRef.current = new Chart(canvas, config);

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [slices, variant, animations]);

  if (slices.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center text-center font-mono-oc text-[11px] text-[var(--text3)] px-4"
        style={{ height }}
      >
        <p>Sin sesiones registradas aún.</p>
        <p className="mt-1 opacity-70">Completa una sesión para ver la distribución real por materia.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative w-full sm:w-1/2 shrink-0" style={{ height }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Gráfico de distribución de estudio por materia"
        />
      </div>
      <ul className="w-full sm:w-1/2 space-y-2 max-h-[200px] overflow-y-auto pr-1">
        {slices.map((s) => (
          <li
            key={s.id}
            className="flex items-center justify-between gap-2 text-[11px] font-mono-oc border-b border-[var(--border)] pb-1.5 last:border-b-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 shrink-0 rounded-[1px]"
                style={{ backgroundColor: s.color }}
              />
              <span className="truncate text-[var(--text)] font-hud text-[13px] font-bold tracking-wide">
                {s.name}
              </span>
            </div>
            <div className="text-right shrink-0 text-[var(--text2)]">
              <span className="text-[var(--text)]">{s.percentage.toFixed(0)}%</span>
              <span className="text-[var(--text3)] ml-2">{formatDuration(s.minutes, true)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Weekly Focus Bar Chart (Monday → Sunday of the active calendar week). */
export function WeeklyFocusBarChart({
  days,
  dayKeys,
  accent,
  animations = true,
}: {
  days: number[];
  dayKeys: string[];
  accent: string;
  animations?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chartRef.current?.destroy();

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: [...WEEKDAY_SHORT],
        datasets: [
          {
            label: 'Minutos',
            data: days,
            backgroundColor: days.map((v) => (v > 0 ? `${accent}88` : 'rgba(255,255,255,0.05)')),
            borderColor: days.map((v) => (v > 0 ? accent : 'rgba(255,255,255,0.12)')),
            borderWidth: 1,
            borderRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animations ? { duration: 700, easing: 'easeOutQuart' } : false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...TOOLTIP_THEME,
            callbacks: {
              title: (items) => {
                const idx = items[0]?.dataIndex ?? 0;
                return `${WEEKDAY_SHORT[idx]} · ${dayKeys[idx] ?? ''}`;
              },
              label: (ctx) => ` Enfoque: ${formatDuration(Number(ctx.raw || 0))}`,
            },
          },
        },
        scales: {
          x: {
            ticks: { color: '#64748b', font: { family: "'IBM Plex Mono', monospace", size: 11 } },
            grid: { color: 'rgba(255,255,255,0.025)' },
          },
          y: {
            beginAtZero: true,
            ticks: {
              color: '#64748b',
              font: { family: "'IBM Plex Mono', monospace", size: 11 },
              callback: (v) => `${v}m`,
            },
            grid: { color: 'rgba(255,255,255,0.045)' },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [days, dayKeys, accent, animations]);

  return (
    <div className="relative h-[200px]">
      <canvas ref={canvasRef} role="img" aria-label="Horas de enfoque semanales" />
    </div>
  );
}

/** 14-day Daily Minutes Trend Line Chart. */
export function DailyTrendLineChart({
  points,
  accent,
  animations = true,
}: {
  points: DailyPoint[];
  accent: string;
  animations?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chartRef.current?.destroy();

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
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
            backgroundColor: `${accent}18`,
            tension: 0.35,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: animations ? { duration: 700, easing: 'easeOutQuart' } : false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...TOOLTIP_THEME,
            callbacks: {
              title: (items) => points[items[0]?.dataIndex ?? 0]?.dateKey ?? '',
              label: (ctx) => ` Enfoque: ${formatDuration(Number(ctx.raw || 0))}`,
            },
          },
        },
        scales: {
          x: {
            ticks: { color: '#64748b', font: { family: "'IBM Plex Mono', monospace", size: 10 } },
            grid: { color: 'rgba(255,255,255,0.02)' },
          },
          y: {
            min: 0,
            ticks: {
              color: '#64748b',
              font: { family: "'IBM Plex Mono', monospace", size: 10 },
              callback: (v) => `${v}m`,
            },
            grid: { color: 'rgba(255,255,255,0.04)' },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [points, accent, animations]);

  return (
    <div className="relative h-[190px]">
      <canvas ref={canvasRef} role="img" aria-label="Tendencia de minutos diarios" />
    </div>
  );
}

/** Sessions by Subject Horizontal Bar Chart (consistent with sessions[]). */
export function SessionsBySubjectChart({
  slices,
  animations = true,
}: {
  slices: SubjectDistributionSlice[];
  animations?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || slices.length === 0) {
      chartRef.current?.destroy();
      chartRef.current = null;
      return;
    }
    chartRef.current?.destroy();

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: slices.map((s) => (s.name.length > 14 ? `${s.name.slice(0, 14)}…` : s.name)),
        datasets: [
          {
            label: 'Sesiones',
            data: slices.map((s) => s.sessions),
            backgroundColor: slices.map((s) => `${s.color}88`),
            borderColor: slices.map((s) => s.color),
            borderWidth: 2,
            borderRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        animation: animations ? { duration: 700, easing: 'easeOutQuart' } : false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...TOOLTIP_THEME,
            callbacks: {
              title: (items) => slices[items[0]?.dataIndex ?? 0]?.name ?? '',
              label: (ctx) => {
                const slice = slices[ctx.dataIndex];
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
              color: '#64748b',
              font: { family: "'IBM Plex Mono', monospace", size: 10 },
            },
            grid: { color: 'rgba(255,255,255,0.04)' },
          },
          y: {
            ticks: { color: '#94a3b8', font: { family: "'IBM Plex Mono', monospace", size: 10 } },
            grid: { color: 'rgba(255,255,255,0.02)' },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [slices, animations]);

  if (slices.length === 0) {
    return (
      <div className="flex items-center justify-center h-[190px] font-mono-oc text-[11px] text-[var(--text3)]">
        Sin sesiones por materia registradas.
      </div>
    );
  }

  return (
    <div className="relative h-[190px]">
      <canvas ref={canvasRef} role="img" aria-label="Sesiones completadas por materia" />
    </div>
  );
}
