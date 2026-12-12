'use client';

import React, { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { Modal } from '@/components/ui/Primitives';
import { customThemeToThemeDef } from '@/domain/constants';
import type { CustomThemeConfig } from '@/domain/types';

export interface CustomThemeDraft {
  id?: string;
  name: string;
  bg: string;
  bg2: string;
  bg3: string;
  accent: string;
  accent2: string;
  text: string;
  text2: string;
  border: string;
  glowIntensity: number;
  panelOpacity: number;
  gradient: string;
}

export const DEFAULT_CUSTOM_THEME_DRAFT: CustomThemeDraft = {
  name: '',
  bg: '#080b12',
  bg2: '#101522',
  bg3: '#161e30',
  accent: '#00e5ff',
  accent2: '#f59e0b',
  text: '#edf2f7',
  text2: '#94a3b8',
  border: '#334155',
  glowIntensity: 48,
  panelOpacity: 94,
  gradient: '',
};

const COLOR_FIELDS: {
  key: keyof Pick<
    CustomThemeDraft,
    'bg' | 'bg2' | 'bg3' | 'accent' | 'accent2' | 'text' | 'text2' | 'border'
  >;
  label: string;
}[] = [
  { key: 'bg', label: 'Fondo Principal' },
  { key: 'bg2', label: 'Paneles / Superficie' },
  { key: 'bg3', label: 'Tarjetas / Inputs' },
  { key: 'accent', label: 'Acento Primario' },
  { key: 'accent2', label: 'Acento Secundario' },
  { key: 'text', label: 'Texto Principal' },
  { key: 'text2', label: 'Texto Secundario' },
  { key: 'border', label: 'Color de Bordes' },
];

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function CustomThemeCreator({
  open,
  initial,
  onClose,
  onSave,
}: {
  open: boolean;
  initial: CustomThemeConfig | null;
  onClose: () => void;
  onSave: (
    draft: Omit<CustomThemeConfig, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
    applyImmediately: boolean,
  ) => void;
}) {
  const [draft, setDraft] = useState<CustomThemeDraft>(() =>
    initial
      ? {
          id: initial.id,
          name: initial.name,
          bg: initial.bg,
          bg2: initial.bg2,
          bg3: initial.bg3,
          accent: initial.accent,
          accent2: initial.accent2,
          text: initial.text,
          text2: initial.text2,
          border: initial.border,
          glowIntensity: initial.glowIntensity,
          panelOpacity: initial.panelOpacity,
          gradient: initial.gradient ?? '',
        }
      : { ...DEFAULT_CUSTOM_THEME_DRAFT },
  );
  const [error, setError] = useState<string | null>(null);

  const previewTheme = useMemo(() => {
    const safeHex = (v: string, fb: string) => (HEX_RE.test(v) ? v : fb);
    return customThemeToThemeDef({
      id: draft.id ?? 'custom_theme_preview',
      name: draft.name.trim() || 'Vista Previa',
      bg: safeHex(draft.bg, DEFAULT_CUSTOM_THEME_DRAFT.bg),
      bg2: safeHex(draft.bg2, DEFAULT_CUSTOM_THEME_DRAFT.bg2),
      bg3: safeHex(draft.bg3, DEFAULT_CUSTOM_THEME_DRAFT.bg3),
      accent: safeHex(draft.accent, DEFAULT_CUSTOM_THEME_DRAFT.accent),
      accent2: safeHex(draft.accent2, DEFAULT_CUSTOM_THEME_DRAFT.accent2),
      text: safeHex(draft.text, DEFAULT_CUSTOM_THEME_DRAFT.text),
      text2: safeHex(draft.text2, DEFAULT_CUSTOM_THEME_DRAFT.text2),
      border: safeHex(draft.border, DEFAULT_CUSTOM_THEME_DRAFT.border),
      glowIntensity: draft.glowIntensity,
      panelOpacity: draft.panelOpacity,
      gradient: draft.gradient.trim() || undefined,
      createdAt: '',
      updatedAt: '',
    });
  }, [draft]);

  const handleSubmit = (applyImmediately: boolean) => {
    if (!draft.name.trim()) {
      setError('Ingresa un nombre para tu tema personalizado.');
      return;
    }
    for (const f of COLOR_FIELDS) {
      if (!HEX_RE.test(draft[f.key])) {
        setError(`Color inválido en "${f.label}". Usa formato hexadecimal #rrggbb.`);
        return;
      }
    }
    setError(null);
    onSave(
      {
        id: draft.id,
        name: draft.name.trim(),
        bg: draft.bg,
        bg2: draft.bg2,
        bg3: draft.bg3,
        accent: draft.accent,
        accent2: draft.accent2,
        text: draft.text,
        text2: draft.text2,
        border: draft.border,
        glowIntensity: draft.glowIntensity,
        panelOpacity: draft.panelOpacity,
        gradient: draft.gradient.trim() || undefined,
      },
      applyImmediately,
    );
    onClose();
  };

  const t = previewTheme.tokens;

  return (
    <Modal
      open={open}
      title={initial ? 'EDITAR TEMA PERSONALIZADO' : 'CREADOR DE TEMAS'}
      onClose={onClose}
      maxWidth={680}
    >
      <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1">
        {/* Live Interactive Component Preview */}
        <div
          data-testid="custom-theme-live-preview"
          className="rounded-[12px] border overflow-hidden transition-colors"
          style={{ backgroundColor: t.bg, borderColor: t.border2 }}
        >
          <div className="h-[3px] w-full" style={{ background: previewTheme.livery }} />
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div
                  className="font-hud text-[17px] font-black tracking-wide uppercase leading-none"
                  style={{ color: t.text }}
                >
                  {draft.name.trim() || 'MI CABINA OVERCLOCK'}
                </div>
                <div className="font-mono-oc text-[10px] mt-0.5" style={{ color: t.text2 }}>
                  VISTA PREVIA EN TIEMPO REAL · ESQUEMA {previewTheme.scheme.toUpperCase()}
                </div>
              </div>
              <span
                className="px-2.5 py-1 rounded-full font-mono-oc text-[9px] font-bold uppercase border"
                style={{
                  backgroundColor: t.accentGlow,
                  borderColor: t.accent,
                  color: t.accent,
                }}
              >
                EN LÍNEA
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Mini KPI Card */}
              <div
                className="rounded-[10px] border p-3"
                style={{ backgroundColor: t.bg2, borderColor: t.border }}
              >
                <div className="font-mono-oc text-[9px] uppercase tracking-wider" style={{ color: t.text2 }}>
                  ENFOQUE HOY
                </div>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="font-hud text-[26px] font-extrabold leading-none" style={{ color: t.text }}>
                    2h 45m
                  </span>
                  <span className="font-mono-oc text-[10px] font-semibold" style={{ color: t.accent2 }}>
                    +330 XP
                  </span>
                </div>
                <div
                  className="h-1.5 w-full rounded-full mt-2.5 overflow-hidden"
                  style={{ backgroundColor: t.bg4 }}
                >
                  <div
                    className="h-full w-3/4 rounded-full"
                    style={{ background: `linear-gradient(90deg, ${t.accent}, ${t.accent2})` }}
                  />
                </div>
              </div>

              {/* Mini Timer + Buttons Card */}
              <div
                className="rounded-[10px] border p-3 flex items-center justify-between gap-3"
                style={{ backgroundColor: t.bg2, borderColor: t.border }}
              >
                <div className="flex items-center gap-2.5">
                  <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90 shrink-0" aria-hidden="true">
                    <circle cx="22" cy="22" r="17" fill="none" stroke={t.bg4} strokeWidth="5" />
                    <circle
                      cx="22"
                      cy="22"
                      r="17"
                      fill="none"
                      stroke={t.accent}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray="78 107"
                    />
                  </svg>
                  <div>
                    <div className="font-hud text-[20px] font-extrabold leading-none" style={{ color: t.text }}>
                      25:00
                    </div>
                    <div className="font-mono-oc text-[9px] mt-0.5" style={{ color: t.accent }}>
                      ENFOQUE
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span
                    className="px-2.5 py-1 rounded-[6px] font-hud text-[10px] font-bold tracking-wider uppercase text-center"
                    style={{ backgroundColor: t.accent, color: t.accentContrast }}
                  >
                    INICIAR
                  </span>
                  <span
                    className="px-2.5 py-1 rounded-[6px] border font-hud text-[10px] font-bold tracking-wider uppercase text-center"
                    style={{ backgroundColor: t.bg3, borderColor: t.border2, color: t.text2 }}
                  >
                    RESET
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Name Input */}
        <div>
          <label htmlFor="custom-theme-name" className="oc-label block mb-1">
            NOMBRE DEL TEMA
          </label>
          <input
            id="custom-theme-name"
            type="text"
            className="oc-input"
            placeholder="Ej: Monza Nocturno, Carbon Gold..."
            maxLength={48}
            value={draft.name}
            onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
          />
        </div>

        {/* 8 Core Color Pickers */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {COLOR_FIELDS.map(({ key, label }) => (
            <div key={key} className="rounded-[8px] border border-[var(--border)] bg-[var(--bg3)] p-2">
              <label htmlFor={`theme-color-${key}`} className="oc-label block mb-1.5 truncate">
                {label}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id={`theme-color-${key}`}
                  type="color"
                  aria-label={label}
                  value={HEX_RE.test(draft[key]) ? draft[key] : '#000000'}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="w-7 h-7 rounded-[4px] border border-[var(--border2)] bg-transparent cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  aria-label={`Hex ${label}`}
                  value={draft[key]}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="oc-input !py-1 !px-1.5 !text-[10px] !min-h-[28px] font-mono-oc"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Glow Intensity & Panel Opacity Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg3)] p-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="theme-glow-range" className="oc-label">
                INTENSIDAD DE BRILLO
              </label>
              <span className="font-mono-oc text-[10px] text-[var(--accent)] tabular-nums">
                {draft.glowIntensity}%
              </span>
            </div>
            <input
              id="theme-glow-range"
              type="range"
              min={0}
              max={100}
              value={draft.glowIntensity}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, glowIntensity: Number(e.target.value) }))
              }
              className="oc-range"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="theme-opacity-range" className="oc-label">
                OPACIDAD DE PANELES
              </label>
              <span className="font-mono-oc text-[10px] text-[var(--accent)] tabular-nums">
                {draft.panelOpacity}%
              </span>
            </div>
            <input
              id="theme-opacity-range"
              type="range"
              min={65}
              max={100}
              value={draft.panelOpacity}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, panelOpacity: Number(e.target.value) }))
              }
              className="oc-range"
            />
          </div>
        </div>

        {/* Optional Custom Livery Gradient */}
        <div>
          <label htmlFor="custom-theme-gradient" className="oc-label block mb-1">
            GRADIENTE PERSONALIZADO (OPCIONAL)
          </label>
          <input
            id="custom-theme-gradient"
            type="text"
            className="oc-input !text-[11px]"
            placeholder="Automático desde Acento Primario → Acento Secundario"
            value={draft.gradient}
            onChange={(e) => setDraft((prev) => ({ ...prev, gradient: e.target.value }))}
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[8px] border border-[rgba(239,68,68,0.35)] bg-[var(--red-glow)] px-3 py-2 font-mono-oc text-[11px] text-[var(--red)]"
          >
            ⚠ {error}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            data-testid="save-and-apply-theme-btn"
            className="oc-btn oc-btn-primary flex-1"
          >
            <Check size={14} />
            GUARDAR Y APLICAR
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            data-testid="save-only-theme-btn"
            className="oc-btn oc-btn-outline"
          >
            <Sparkles size={13} />
            SOLO GUARDAR
          </button>
          <button type="button" onClick={onClose} className="oc-btn oc-btn-ghost">
            CANCELAR
          </button>
        </div>
      </div>
    </Modal>
  );
}
