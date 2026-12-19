'use client';

import React, { useEffect } from 'react';

export function Panel({
  title,
  action,
  className = '',
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`oc-panel ${className}`}>
      {title && (
        <div className="oc-panel-title justify-between">
          <span className="flex items-center gap-2">{title}</span>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({
  value,
  label,
  sub,
  visual,
  className = '',
}: {
  value: React.ReactNode;
  label: string;
  sub?: string;
  visual?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`oc-stat-card ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="oc-stat-label">{label}</div>
          <div className="oc-stat-val">{value}</div>
        </div>
        {visual && <div className="shrink-0 self-center">{visual}</div>}
      </div>
      {sub && <div className="oc-stat-sub">{sub}</div>}
    </div>
  );
}

export function HudHeader({
  title,
  accent,
  subtitle,
  right,
}: {
  title: string;
  accent: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="font-hud text-[24px] sm:text-[28px] font-extrabold tracking-[1.5px] sm:tracking-[2px] text-[var(--text)] uppercase leading-none">
          {title} <span className="text-[var(--accent)]">{accent}</span>
        </h1>
        {subtitle && (
          <p className="font-mono-oc text-[10px] sm:text-[11px] text-[var(--text3)] mt-1.5 tracking-[0.8px] break-words">
            {subtitle}
          </p>
        )}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2.5">{right}</div>}
    </header>
  );
}

export function Toggle({
  checked,
  onChange,
  ariaLabel,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  id?: string;
}) {
  return (
    <label className="oc-toggle">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="oc-toggle-slider" />
    </label>
  );
}

export function Tag({
  variant = 'default',
  children,
  className = '',
}: {
  variant?: 'default' | 'cyan' | 'red' | 'amber' | 'purple' | 'green';
  children: React.ReactNode;
  className?: string;
}) {
  const styles: Record<string, string> = {
    default: 'bg-[var(--bg3)] text-[var(--text2)] border-[var(--border2)]',
    cyan: 'bg-[var(--cyan-glow)] text-[var(--cyan)] border-[rgba(34,211,238,0.28)]',
    red: 'bg-[var(--red-glow)] text-[var(--red)] border-[rgba(239,68,68,0.28)]',
    amber: 'bg-[var(--amber-glow)] text-[var(--amber)] border-[rgba(245,158,11,0.28)]',
    purple: 'bg-[var(--purple-glow)] text-[var(--purple)] border-[rgba(168,85,247,0.28)]',
    green: 'bg-[var(--green-glow)] text-[var(--green)] border-[rgba(16,185,129,0.28)]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-hud text-[10px] font-bold tracking-[1px] uppercase ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  percent,
  color,
  className = '',
}: {
  percent: number;
  color?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div
      className={`bg-[var(--bg4)] rounded-full h-[6px] overflow-hidden ${className}`}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{
          width: `${clamped}%`,
          background: color || 'linear-gradient(90deg, var(--accent), var(--accent2))',
          boxShadow: color ? `0 0 8px ${color}` : '0 0 10px var(--accent-glow)',
        }}
      />
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  maxWidth = 440,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  maxWidth?: number;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center bg-black/75 backdrop-blur-[6px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-h-[90vh] overflow-y-auto rounded-[12px] border border-[var(--border2)] p-6 shadow-2xl"
        style={{
          maxWidth,
          background: 'var(--bg2)',
        }}
      >
        <div className="font-hud text-[15px] font-extrabold tracking-[2px] uppercase text-[var(--text)] border-b border-[var(--border)] pb-2.5 mb-5 flex items-center gap-2">
          <span className="inline-block w-1 h-4 rounded-full bg-[var(--accent)]" />
          {title}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-[126px] md:bottom-[104px] right-4 md:right-5 z-[1000] rounded-[10px] border border-[var(--border2)] border-l-4 border-l-[var(--accent)] bg-[var(--bg2)]/95 px-4 py-2.5 font-mono-oc text-[11px] text-[var(--text)] shadow-2xl transition-opacity duration-200 pointer-events-none max-w-[calc(100vw-32px)] ${
        message ? 'opacity-100 translate-y-0 backdrop-blur-md' : 'opacity-0 translate-y-2'
      }`}
    >
      {message}
    </div>
  );
}
