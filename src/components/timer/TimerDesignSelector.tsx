'use client';

import React, { useState } from 'react';
import { Check, Eye } from 'lucide-react';
import { Panel, Tag } from '@/components/ui/Primitives';
import { DEFAULT_TIMER_DESIGN, TIMER_DESIGNS } from '@/domain/constants';
import type { TimerDesignId } from '@/domain/types';
import { useOverclockData } from '@/state/OverclockContext';

/** Clean theme-aware SVG miniature preview depicting each of the 6 distinct layouts. */
function TimerDesignThumbnail({ id }: { id: TimerDesignId }) {
  switch (id) {
    case 'racing-gauge':
      return (
        <svg viewBox="0 0 180 96" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Left mini cards */}
          <rect x="8" y="14" width="28" height="28" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="8" y="46" width="28" height="28" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          {/* Right mini cards */}
          <rect x="144" y="14" width="28" height="28" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="144" y="46" width="28" height="28" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          {/* Center open-bottom gauge */}
          <path d="M 67 66 A 30 30 0 1 1 113 66" stroke="var(--surface2)" strokeWidth="5" strokeLinecap="round" />
          <path d="M 67 66 A 30 30 0 0 1 108 24" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" />
          <path d="M 108 24 A 30 30 0 0 1 119 52" stroke="var(--red)" strokeWidth="5" strokeLinecap="round" />
          <text x="90" y="48" textAnchor="middle" fill="var(--text)" fontSize="12" fontWeight="700" fontFamily="'Barlow Condensed', sans-serif">
            25:00
          </text>
          {/* Control bar */}
          <rect x="44" y="79" width="92" height="10" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="78" y="81" width="24" height="6" rx="3" fill="var(--accent)" />
        </svg>
      );
    case 'telemetry-ring':
      return (
        <svg viewBox="0 0 180 96" fill="none" className="w-full h-full" aria-hidden="true">
          <circle cx="90" cy="40" r="27" stroke="var(--surface2)" strokeWidth="6.5" />
          <circle
            cx="90"
            cy="40"
            r="27"
            stroke="var(--accent)"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray="124 170"
            transform="rotate(-90 90 40)"
          />
          <text x="90" y="44" textAnchor="middle" fill="var(--text)" fontSize="13" fontWeight="700" fontFamily="'Barlow Condensed', sans-serif">
            25:00
          </text>
          <circle cx="72" cy="78" r="5" fill="var(--bg3)" stroke="var(--border2)" />
          <circle cx="90" cy="78" r="7" fill="var(--accent)" />
          <circle cx="108" cy="78" r="5" fill="var(--bg3)" stroke="var(--border2)" />
        </svg>
      );
    case 'pit-wall':
      return (
        <svg viewBox="0 0 180 96" fill="none" className="w-full h-full" aria-hidden="true">
          <rect x="8" y="8" width="96" height="44" rx="5" fill="var(--bg3)" stroke="var(--border)" />
          <path d="M 38 38 A 18 18 0 1 1 74 38" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
          <text x="56" y="34" textAnchor="middle" fill="var(--text)" fontSize="10" fontWeight="700" fontFamily="'Barlow Condensed', sans-serif">
            25:00
          </text>
          <rect x="110" y="8" width="62" height="13" rx="3" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="110" y="24" width="62" height="13" rx="3" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="110" y="40" width="62" height="12" rx="3" fill="var(--bg3)" stroke="var(--border)" />
          {/* Segmented progress */}
          <rect x="8" y="57" width="164" height="13" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="13" y="61" width="98" height="5" rx="2" fill="var(--accent)" />
          {/* Bottom 4 cards */}
          <rect x="8" y="75" width="38" height="13" rx="3" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="50" y="75" width="38" height="13" rx="3" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="92" y="75" width="38" height="13" rx="3" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="134" y="75" width="38" height="13" rx="3" fill="var(--bg3)" stroke="var(--border)" />
        </svg>
      );
    case 'digital-racing':
      return (
        <svg viewBox="0 0 180 96" fill="none" className="w-full h-full" aria-hidden="true">
          {/* Left accent LED column */}
          {[14, 22, 30, 38, 46, 54].map((y, i) => (
            <rect
              key={`l-${y}`}
              x="14"
              y={y}
              width="14"
              height="4.5"
              rx="1.5"
              fill={i >= 2 ? 'var(--accent)' : 'var(--bg4)'}
            />
          ))}
          {/* Right red/amber LED column */}
          {[14, 22, 30, 38, 46, 54].map((y, i) => (
            <rect
              key={`r-${y}`}
              x="152"
              y={y}
              width="14"
              height="4.5"
              rx="1.5"
              fill={i >= 1 ? (i <= 2 ? 'var(--red)' : 'var(--amber)') : 'var(--bg4)'}
            />
          ))}
          {/* Big digital numerals */}
          <text x="90" y="46" textAnchor="middle" fill="var(--accent)" fontSize="24" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" letterSpacing="2">
            25:00
          </text>
          {/* Bottom 3 tiles */}
          <rect x="14" y="70" width="46" height="18" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="67" y="70" width="46" height="18" rx="4" fill="var(--accent)" />
          <rect x="120" y="70" width="46" height="18" rx="4" fill="var(--bg3)" stroke="var(--border)" />
        </svg>
      );
    case 'performance-arc':
      return (
        <svg viewBox="0 0 180 96" fill="none" className="w-full h-full" aria-hidden="true">
          <path d="M 32 58 A 58 58 0 0 1 148 58" stroke="var(--surface2)" strokeWidth="6" strokeLinecap="round" />
          <path d="M 32 58 A 58 58 0 0 1 128 18" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" />
          <path d="M 128 18 A 58 58 0 0 1 148 58" stroke="var(--red)" strokeWidth="6" strokeLinecap="round" />
          <text x="90" y="52" textAnchor="middle" fill="var(--text)" fontSize="15" fontWeight="700" fontFamily="'Barlow Condensed', sans-serif">
            25:00
          </text>
          <rect x="14" y="68" width="46" height="20" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="67" y="68" width="46" height="20" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="120" y="68" width="46" height="20" rx="4" fill="var(--bg3)" stroke="var(--border)" />
        </svg>
      );
    case 'hybrid-cockpit':
      return (
        <svg viewBox="0 0 180 96" fill="none" className="w-full h-full" aria-hidden="true">
          <rect x="8" y="10" width="32" height="26" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="8" y="40" width="32" height="26" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="140" y="10" width="32" height="26" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="140" y="40" width="32" height="26" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <circle cx="90" cy="38" r="25" stroke="var(--surface2)" strokeWidth="5" />
          <circle
            cx="90"
            cy="38"
            r="25"
            stroke="var(--accent)"
            strokeWidth="5"
            strokeDasharray="106 160"
            transform="rotate(135 90 38)"
          />
          <text x="90" y="42" textAnchor="middle" fill="var(--text)" fontSize="11" fontWeight="700" fontFamily="'Barlow Condensed', sans-serif">
            25:00
          </text>
          <rect x="8" y="73" width="44" height="15" rx="4" fill="var(--bg3)" stroke="var(--border)" />
          <rect x="58" y="73" width="64" height="15" rx="7" fill="var(--accent)" />
          <rect x="128" y="73" width="44" height="15" rx="4" fill="var(--bg3)" stroke="var(--border)" />
        </svg>
      );
  }
}

export function TimerDesignSelector() {
  const { data, updateSettings, showToast } = useOverclockData();
  const activeDesign: TimerDesignId = data.settings.timerDesign ?? DEFAULT_TIMER_DESIGN;
  const [previewDesign, setPreviewDesign] = useState<TimerDesignId | null>(null);

  const inspectedId = previewDesign ?? activeDesign;
  const inspectedDef = TIMER_DESIGNS.find((d) => d.id === inspectedId) ?? TIMER_DESIGNS[1];

  const handleApply = (id: TimerDesignId) => {
    const def = TIMER_DESIGNS.find((d) => d.id === id);
    updateSettings({ timerDesign: id });
    setPreviewDesign(null);
    if (def) showToast(`Diseño de timer aplicado: ${def.name}`);
  };

  return (
    <Panel
      title="DISEÑO DEL TEMPORIZADOR (6 INTERFACES)"
      action={
        <Tag variant="cyan">
          ACTIVO: #{TIMER_DESIGNS.find((d) => d.id === activeDesign)?.number ?? 2}
        </Tag>
      }
    >
      {/* Live Selected / Previewed Banner */}
      <div className="mb-4 rounded-[10px] border border-[var(--border2)] bg-[var(--bg3)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-[108px] h-[60px] rounded-[6px] border border-[var(--border)] bg-[var(--bg2)] p-1 shrink-0">
            <TimerDesignThumbnail id={inspectedDef.id} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono-oc text-[10px] font-bold px-1.5 py-0.5 rounded-[4px] bg-[var(--accent-glow)] text-[var(--accent)]">
                #{inspectedDef.number}
              </span>
              <span className="font-hud text-[15px] font-extrabold tracking-wide text-[var(--text)] truncate">
                {inspectedDef.name}
              </span>
              {inspectedDef.id === DEFAULT_TIMER_DESIGN && (
                <Tag variant="default">PREDETERMINADO</Tag>
              )}
            </div>
            <p className="font-mono-oc text-[10px] text-[var(--text2)] mt-0.5">
              {inspectedDef.description}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {inspectedDef.id === activeDesign ? (
            <Tag variant="green">
              <Check size={11} />
              SELECCIONADO
            </Tag>
          ) : (
            <button
              type="button"
              onClick={() => handleApply(inspectedDef.id)}
              data-testid="apply-timer-design-btn"
              className="oc-btn oc-btn-primary !py-1.5 !px-3.5 !text-[11px]"
            >
              APLICAR DISEÑO
            </button>
          )}
        </div>
      </div>

      {/* 6 Visual Design Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {TIMER_DESIGNS.map((def) => {
          const isActive = activeDesign === def.id;
          const isPreviewed = previewDesign === def.id;

          return (
            <div
              key={def.id}
              data-testid={`timer-design-card-${def.id}`}
              className={`rounded-[10px] border p-2.5 transition-all flex flex-col gap-2 ${
                isActive
                  ? 'border-[var(--accent)] bg-[var(--accent-glow)]'
                  : isPreviewed
                    ? 'border-[var(--border2)] bg-[var(--surface2)]'
                    : 'border-[var(--border)] bg-[var(--bg3)] hover:border-[var(--border2)]'
              }`}
            >
              <button
                type="button"
                onClick={() => setPreviewDesign(def.id)}
                aria-label={`Previsualizar diseño ${def.name}`}
                className="w-full h-[84px] rounded-[6px] border border-[var(--border)] bg-[var(--bg2)] p-1.5 cursor-pointer block"
              >
                <TimerDesignThumbnail id={def.id} />
              </button>

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-hud text-[13px] font-extrabold tracking-wide text-[var(--text)] truncate">
                    {def.number}. {def.name}
                  </div>
                  <div className="font-mono-oc text-[9px] text-[var(--text3)] truncate">
                    {def.subtitle}
                  </div>
                </div>
                {isActive && (
                  <span className="w-5 h-5 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0">
                    <Check size={12} strokeWidth={2.5} />
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 mt-auto pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewDesign(def.id)}
                  className="oc-btn oc-btn-ghost !py-1 !px-2 !min-h-[28px] !text-[10px] flex-1"
                >
                  <Eye size={11} />
                  VISTA PREVIA
                </button>
                <button
                  type="button"
                  onClick={() => handleApply(def.id)}
                  aria-pressed={isActive}
                  data-testid={`select-timer-design-${def.id}`}
                  className={`oc-btn !py-1 !px-2.5 !min-h-[28px] !text-[10px] flex-1 ${
                    isActive ? 'oc-btn-outline' : 'oc-btn-primary'
                  }`}
                >
                  {isActive ? 'ACTIVO' : 'ELEGIR'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
