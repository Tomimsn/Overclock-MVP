'use client';

import React, { useState } from 'react';
import { Clock, ShieldCheck, Sparkles } from 'lucide-react';
import {
  DUMP_CUSTOM_RETENTION_LIMITS,
  DUMP_RETENTION_OPTIONS,
  DUMP_TRASH_RECOVERY_DAYS,
  formatRetentionLabel,
} from '@/domain/brain-dump';
import { Panel, Tag } from '@/components/ui/Primitives';

interface DumpCleanupPanelProps {
  retentionDays: number | null;
  onChangeRetention: (days: number | null) => void;
  onRunCleanupNow: () => void;
}

export const DumpCleanupPanel = React.memo(function DumpCleanupPanel({
  retentionDays,
  onChangeRetention,
  onRunCleanupNow,
}: DumpCleanupPanelProps) {
  const isPreset = DUMP_RETENTION_OPTIONS.some((opt) => opt.value === retentionDays);
  const [customInput, setCustomInput] = useState<string>(
    retentionDays !== null && !isPreset ? String(retentionDays) : '',
  );
  const [customError, setCustomError] = useState<string | null>(null);

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(customInput.trim(), 10);
    if (
      !Number.isFinite(parsed) ||
      parsed < DUMP_CUSTOM_RETENTION_LIMITS.min ||
      parsed > DUMP_CUSTOM_RETENTION_LIMITS.max
    ) {
      setCustomError(
        `Ingresa un número entre ${DUMP_CUSTOM_RETENTION_LIMITS.min} y ${DUMP_CUSTOM_RETENTION_LIMITS.max} días.`,
      );
      return;
    }
    setCustomError(null);
    onChangeRetention(parsed);
  };

  return (
    <Panel
      className="mb-4 !p-4"
      title="LIMPIEZA AUTOMÁTICA DE IDEAS"
      action={
        <Tag variant={retentionDays === null ? 'purple' : 'cyan'}>
          <Clock size={10} />
          {formatRetentionLabel(retentionDays)}
        </Tag>
      }
    >
      <div className="space-y-3" data-testid="dump-cleanup-panel">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Período de retención de Brain Dump">
          {DUMP_RETENTION_OPTIONS.map((opt) => {
            const active = retentionDays === opt.value;
            const testId =
              opt.value === null ? 'retention-opt-never' : `retention-opt-${opt.value}`;
            return (
              <button
                key={opt.shortLabel}
                type="button"
                data-testid={testId}
                aria-pressed={active}
                onClick={() => {
                  setCustomError(null);
                  onChangeRetention(opt.value);
                }}
                className={`oc-btn text-[11px] py-1.5 px-3 ${
                  active ? 'oc-btn-primary' : 'oc-btn-ghost'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[var(--border)]">
          <form onSubmit={handleApplyCustom} className="flex items-center gap-2">
            <label
              htmlFor="dump-custom-retention"
              className="font-mono-oc text-[10px] text-[var(--text3)] uppercase tracking-wider whitespace-nowrap"
            >
              Personalizado (días):
            </label>
            <input
              id="dump-custom-retention"
              type="number"
              min={DUMP_CUSTOM_RETENTION_LIMITS.min}
              max={DUMP_CUSTOM_RETENTION_LIMITS.max}
              placeholder="Ej. 10"
              value={customInput}
              onChange={(e) => {
                setCustomInput(e.target.value);
                if (customError) setCustomError(null);
              }}
              className="oc-input !w-[86px] !py-1 !px-2.5 !text-[12px]"
            />
            <button type="submit" className="oc-btn oc-btn-outline !py-1 !px-2.5 text-[10px]">
              APLICAR
            </button>
          </form>

          <button
            type="button"
            data-testid="run-dump-cleanup-now-btn"
            onClick={onRunCleanupNow}
            className="oc-btn oc-btn-ghost !py-1.5 !px-3 text-[11px] self-start sm:self-auto"
          >
            <Sparkles size={12} />
            EJECUTAR LIMPIEZA AHORA
          </button>
        </div>

        {customError && (
          <p role="alert" className="font-mono-oc text-[11px] text-[var(--red)]">
            {customError}
          </p>
        )}

        <div className="rounded-[6px] border border-[var(--border)] bg-[var(--bg3)]/70 p-3 font-mono-oc text-[11px] text-[var(--text2)] space-y-1">
          <div className="flex items-center gap-1.5 text-[var(--amber)] font-semibold">
            <ShieldCheck size={13} />
            <span>Reglas de protección y limpieza</span>
          </div>
          <p className="text-[var(--text3)] leading-relaxed">
            • Las ideas <strong className="text-[var(--text)]">fijadas</strong> siempre se conservan y nunca se eliminan automáticamente.
          </p>
          <p className="text-[var(--text3)] leading-relaxed">
            • Las ideas <strong className="text-[var(--text)]">no fijadas</strong> vencidas según su fecha de creación original se mueven a la <strong className="text-[var(--text)]">Papelera</strong> (recuperables durante {DUMP_TRASH_RECOVERY_DAYS} días antes de purgarse definitivamente).
          </p>
          <p className="text-[var(--text3)] leading-relaxed">
            • Seleccionar <strong className="text-[var(--text)]">Nunca</strong> desactiva la expiración automática. La limpieza solo se ejecuta al iniciar la app o abrir Brain Dump (sin consumo en segundo plano).
          </p>
        </div>
      </div>
    </Panel>
  );
});
