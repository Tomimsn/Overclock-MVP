'use client';

import React, { useMemo, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { Panel } from '@/components/ui/Primitives';
import { THEMES, type ThemeCategory, type ThemeDef } from '@/domain/constants';
import { useOverclockData } from '@/state/OverclockContext';

type FilterTab = 'all' | ThemeCategory;

const CATEGORY_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'TODOS' },
  { id: 'f1', label: 'FÓRMULA 1' },
  { id: 'motorsport', label: 'MOTORSPORT' },
  { id: 'studio', label: 'ESTUDIO' },
];

function ThemePreviewCard({
  theme,
  active,
  onSelect,
}: {
  theme: ThemeDef;
  active: boolean;
  onSelect: (key: string) => void;
}) {
  const t = theme.tokens;

  return (
    <button
      type="button"
      onClick={() => onSelect(theme.key)}
      aria-pressed={active}
      data-testid={`theme-card-${theme.key}`}
      className={`group relative flex flex-col text-left rounded-[4px] border overflow-hidden cursor-pointer transition-all hover:-translate-y-0.5 ${
        active
          ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
          : 'border-[var(--border)] hover:border-[var(--border2)]'
      }`}
      style={{ backgroundColor: t.bg }}
    >
      {/* Livery accent bar */}
      <div className="h-[3px] w-full shrink-0" style={{ background: theme.livery }} />

      {/* Authentic mini-interface preview using the theme's exact surface & accent tokens */}
      <div className="p-2.5 flex flex-col gap-2 flex-1">
        <div
          className="rounded-[3px] p-2 border flex flex-col gap-1.5"
          style={{
            backgroundColor: t.bg2,
            borderColor: t.border2,
          }}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span
              className="h-1.5 w-12 rounded-[1px]"
              style={{ backgroundColor: t.text, opacity: 0.85 }}
            />
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: t.accent }}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className="h-1 flex-1 rounded-[1px]"
              style={{ backgroundColor: t.text2, opacity: 0.45 }}
            />
            <span
              className="h-1 w-6 rounded-[1px]"
              style={{ backgroundColor: t.accent2, opacity: 0.85 }}
            />
          </div>

          {/* Mini progress + button preview */}
          <div className="flex items-center gap-1.5 pt-0.5">
            <div
              className="h-1.5 flex-1 rounded-[1px] overflow-hidden"
              style={{ backgroundColor: t.bg4 }}
            >
              <div className="h-full w-2/3" style={{ backgroundColor: t.accent }} />
            </div>
            <span
              className="px-1.5 py-0.5 rounded-[2px] font-mono-oc text-[7px] font-bold leading-none"
              style={{
                backgroundColor: t.accent,
                color: t.accentContrast,
              }}
            >
              GO
            </span>
          </div>
        </div>

        {/* Theme metadata */}
        <div className="flex items-start justify-between gap-1.5">
          <div className="min-w-0">
            <div
              className="font-hud text-[12px] font-extrabold tracking-wider uppercase truncate leading-tight"
              style={{ color: t.text }}
            >
              {theme.name}
            </div>
            <div
              className="font-mono-oc text-[9px] uppercase tracking-wider truncate mt-0.5"
              style={{ color: t.text2 }}
            >
              {theme.team}
            </div>
          </div>

          {active ? (
            <span
              className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: t.accent, color: t.accentContrast }}
              aria-label="Tema activo"
            >
              <Check size={11} strokeWidth={3} />
            </span>
          ) : (
            <div className="flex items-center gap-1 pt-0.5 shrink-0">
              <span
                className="w-2.5 h-2.5 rounded-full border"
                style={{ backgroundColor: t.accent, borderColor: t.border2 }}
              />
              <span
                className="w-2.5 h-2.5 rounded-full border"
                style={{ backgroundColor: t.accent2, borderColor: t.border2 }}
              />
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

/**
 * Overhauled Theme Selector with category filters and authentic mini-UI token previews.
 */
export function ThemeSelector() {
  const { data, applyTheme } = useOverclockData();
  const [filter, setFilter] = useState<FilterTab>('all');

  const activeTheme = useMemo(
    () => THEMES.find((t) => t.key === data.settings.theme) ?? THEMES[0],
    [data.settings.theme],
  );

  const visibleThemes = useMemo(
    () => (filter === 'all' ? THEMES : THEMES.filter((t) => t.category === filter)),
    [filter],
  );

  return (
    <Panel
      title="TEMAS Y PALETAS DE INTERFAZ"
      action={
        <span className="inline-flex items-center gap-1.5 font-mono-oc text-[10px] text-[var(--accent)]">
          <Palette size={12} />
          {activeTheme.name.toUpperCase()}
        </span>
      }
    >
      {/* Category filter pills */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        {CATEGORY_TABS.map((tab) => {
          const isSelected = filter === tab.id;
          const count =
            tab.id === 'all'
              ? THEMES.length
              : THEMES.filter((t) => t.category === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1.5 rounded-[3px] border font-hud text-[10px] font-bold tracking-[1.5px] uppercase cursor-pointer transition-colors ${
                isSelected
                  ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)] hover:text-[var(--text)]'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Responsive authentic theme preview grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
        {visibleThemes.map((t) => (
          <ThemePreviewCard
            key={t.key}
            theme={t}
            active={activeTheme.key === t.key}
            onSelect={applyTheme}
          />
        ))}
      </div>
    </Panel>
  );
}
