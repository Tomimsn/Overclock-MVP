'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, Palette, Pencil, Plus, Trash2 } from 'lucide-react';
import { CustomThemeCreator } from '@/components/settings/CustomThemeCreator';
import { Modal, Panel } from '@/components/ui/Primitives';
import {
  customThemeToThemeDef,
  resolveTheme,
  THEMES,
  type ThemeCategory,
  type ThemeDef,
} from '@/domain/constants';
import type { CustomThemeConfig } from '@/domain/types';
import { useOverclockData } from '@/state/OverclockContext';

type FilterTab = 'all' | ThemeCategory;

const CATEGORY_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'TODOS' },
  { id: 'f1', label: 'FÓRMULA 1' },
  { id: 'motorsport', label: 'MOTORSPORT' },
  { id: 'studio', label: 'ESTUDIO' },
  { id: 'custom', label: 'PERSONALIZADOS' },
];

const ThemePreviewCard = React.memo(function ThemePreviewCard({
  theme,
  active,
  isCustom,
  onSelect,
  onDuplicate,
  onEdit,
  onDelete,
}: {
  theme: ThemeDef;
  active: boolean;
  isCustom: boolean;
  onSelect: (key: string) => void;
  onDuplicate: (key: string) => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const t = theme.tokens;

  return (
    <div
      className={`group relative flex flex-col text-left rounded-[8px] border overflow-hidden transition-all hover:-translate-y-0.5 ${
        active
          ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
          : 'border-[var(--border)] hover:border-[var(--border2)]'
      }`}
      style={{ backgroundColor: t.bg }}
    >
      {/* Livery accent bar */}
      <div className="h-[3px] w-full shrink-0" style={{ background: theme.livery }} />

      {/* Main clickable card surface */}
      <button
        type="button"
        onClick={() => onSelect(theme.key)}
        aria-pressed={active}
        data-testid={`theme-card-${theme.key}`}
        className="p-2.5 flex flex-col gap-2 flex-1 text-left cursor-pointer w-full"
      >
        <div
          className="rounded-[6px] p-2 border flex flex-col gap-1.5"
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
              className="h-1.5 flex-1 rounded-full overflow-hidden"
              style={{ backgroundColor: t.bg4 }}
            >
              <div className="h-full w-2/3" style={{ backgroundColor: t.accent }} />
            </div>
            <span
              className="px-1.5 py-0.5 rounded-[3px] font-mono-oc text-[7px] font-bold leading-none"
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
      </button>

      {/* Action Footer (Built-in: Duplicate only; Custom: Edit / Duplicate / Delete) */}
      <div
        className="flex items-center justify-end gap-1 px-2 py-1 border-t"
        style={{ borderColor: t.border, backgroundColor: t.bg2 }}
      >
        {isCustom && onEdit && (
          <button
            type="button"
            onClick={onEdit}
            title={`Editar tema ${theme.name}`}
            aria-label={`Editar tema ${theme.name}`}
            className="p-1 rounded-[4px] hover:bg-white/10 cursor-pointer transition-colors"
            style={{ color: t.text2 }}
          >
            <Pencil size={11} />
          </button>
        )}
        <button
          type="button"
          onClick={() => onDuplicate(theme.key)}
          title={`Duplicar ${theme.name} como tema personalizado`}
          aria-label={`Duplicar tema ${theme.name}`}
          className="p-1 rounded-[4px] hover:bg-white/10 cursor-pointer transition-colors"
          style={{ color: t.text2 }}
        >
          <Copy size={11} />
        </button>
        {isCustom && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            title={`Eliminar tema ${theme.name}`}
            aria-label={`Eliminar tema ${theme.name}`}
            className="p-1 rounded-[4px] hover:bg-red-500/20 cursor-pointer transition-colors"
            style={{ color: t.red }}
          >
            <Trash2 size={11} />
          </button>
        )}
      </div>
    </div>
  );
});

/**
 * Expanded Theme Selector & Custom Theme Manager:
 * - Built-in F1, Motorsport (including Porsche, Carbon Racing, Night Circuit, Pit Wall), and Studio themes
 * - Full Custom Theme Creator (create, live preview, edit, duplicate, delete with confirmation)
 * - Strictly keeps built-in themes immutable and separate from custom themes
 */
export function ThemeSelector() {
  const {
    data,
    customThemes,
    applyTheme,
    saveCustomTheme,
    duplicateThemeAsCustom,
    deleteCustomTheme,
  } = useOverclockData();

  const [filter, setFilter] = useState<FilterTab>('all');
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingCustom, setEditingCustom] = useState<CustomThemeConfig | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CustomThemeConfig | null>(null);

  const customThemeDefs = useMemo(
    () => customThemes.map(customThemeToThemeDef),
    [customThemes],
  );

  const allThemes = useMemo(
    () => [...THEMES, ...customThemeDefs],
    [customThemeDefs],
  );

  const activeTheme = useMemo(
    () => resolveTheme(data.settings.theme, customThemes),
    [data.settings.theme, customThemes],
  );

  const visibleThemes = useMemo(
    () => (filter === 'all' ? allThemes : allThemes.filter((t) => t.category === filter)),
    [allThemes, filter],
  );

  const countsByCategory = useMemo(() => {
    const map: Record<FilterTab, number> = {
      all: allThemes.length,
      f1: 0,
      motorsport: 0,
      studio: 0,
      custom: 0,
    };
    for (const t of allThemes) {
      map[t.category] = (map[t.category] || 0) + 1;
    }
    return map;
  }, [allThemes]);

  const openCreateModal = () => {
    setEditingCustom(null);
    setCreatorOpen(true);
  };

  const openEditModal = (custom: CustomThemeConfig) => {
    setEditingCustom(custom);
    setCreatorOpen(true);
  };

  return (
    <Panel
      title="TEMAS Y PALETAS DE INTERFAZ"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono-oc text-[10px] text-[var(--accent)]">
            <Palette size={12} />
            {activeTheme.name.toUpperCase()}
          </span>
          <button
            type="button"
            onClick={openCreateModal}
            data-testid="create-custom-theme-btn"
            className="oc-btn oc-btn-outline !py-1 !px-2.5 !min-h-[28px] !text-[10px]"
          >
            <Plus size={11} />
            CREAR TEMA
          </button>
        </div>
      }
    >
      {/* Category filter pills */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        {CATEGORY_TABS.map((tab) => {
          const isSelected = filter === tab.id;
          const count = countsByCategory[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`theme-tab-${tab.id}`}
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 rounded-full border font-hud text-[10px] font-bold tracking-[1.3px] uppercase cursor-pointer transition-colors ${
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

      {/* Empty state for Personalizados tab */}
      {filter === 'custom' && visibleThemes.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-8 px-4 text-center space-y-2">
          <p className="font-mono-oc text-[12px] text-[var(--text2)]">
            Aún no creaste temas personalizados.
          </p>
          <p className="font-mono-oc text-[10px] text-[var(--text3)]">
            Crea uno desde cero o duplica cualquier tema de F1 / Motorsport con el ícono de copia.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="oc-btn oc-btn-primary !text-[11px] mt-2"
          >
            <Plus size={12} />
            CREAR PRIMER TEMA
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {visibleThemes.map((t) => {
            const customObj =
              t.category === 'custom'
                ? customThemes.find((c) => c.id === t.key)
                : undefined;
            return (
              <ThemePreviewCard
                key={t.key}
                theme={t}
                active={activeTheme.key === t.key}
                isCustom={Boolean(customObj)}
                onSelect={applyTheme}
                onDuplicate={(key) => {
                  duplicateThemeAsCustom(key);
                }}
                onEdit={customObj ? () => openEditModal(customObj) : undefined}
                onDelete={customObj ? () => setPendingDelete(customObj) : undefined}
              />
            );
          })}
        </div>
      )}

      {/* Custom Theme Creator / Editor Modal */}
      {creatorOpen && (
        <CustomThemeCreator
          key={editingCustom?.id ?? 'new'}
          open={creatorOpen}
          initial={editingCustom}
          onClose={() => {
            setCreatorOpen(false);
            setEditingCustom(null);
          }}
          onSave={(draft, applyImmediately) => {
            saveCustomTheme(draft, applyImmediately);
          }}
        />
      )}

      {/* Explicit Delete Confirmation Modal for Custom Themes */}
      <Modal
        open={Boolean(pendingDelete)}
        title="ELIMINAR TEMA PERSONALIZADO"
        onClose={() => setPendingDelete(null)}
        maxWidth={400}
      >
        <p className="font-mono-oc text-[12px] text-[var(--text2)] leading-relaxed mb-4">
          ¿Confirmas que deseas eliminar el tema{' '}
          <strong className="text-[var(--text)]">{pendingDelete?.name}</strong>?
          <br />
          <span className="text-[var(--text3)] text-[11px]">
            Los temas integrados de OVERCLOCK no se verán afectados.
          </span>
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            data-testid="confirm-delete-theme-btn"
            onClick={() => {
              if (pendingDelete) deleteCustomTheme(pendingDelete.id);
              setPendingDelete(null);
            }}
            className="oc-btn oc-btn-danger flex-1"
          >
            CONFIRMAR ELIMINACIÓN
          </button>
          <button
            type="button"
            onClick={() => setPendingDelete(null)}
            className="oc-btn oc-btn-ghost"
          >
            CANCELAR
          </button>
        </div>
      </Modal>
    </Panel>
  );
}
