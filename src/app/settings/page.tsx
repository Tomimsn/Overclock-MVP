'use client';

import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { AudioSettingsPanel } from '@/components/settings/AudioSettingsPanel';
import { BackgroundManager } from '@/components/settings/BackgroundManager';
import { ThemeSelector } from '@/components/settings/ThemeSelector';
import { TimerDesignSelector } from '@/components/timer/TimerDesignSelector';
import { HudHeader, Modal, Panel, Tag, Toggle } from '@/components/ui/Primitives';
import { ACHIEVEMENTS } from '@/domain/achievements';
import {
  COMMON_TIMEZONES,
  DAILY_GOAL_LIMITS,
  DAILY_GOAL_PRESETS,
  DEFAULT_DAILY_GOAL_MINUTES,
} from '@/domain/constants';
import { formatDuration, resolveTimezone, toDateKey } from '@/domain/dates';
import { parseBackupJson, type ParsedBackup } from '@/domain/schemas';
import { deriveAllStats } from '@/domain/stats';
import { useOverclockData } from '@/state/OverclockContext';

export default function SettingsPage() {
  const {
    data,
    telemetry,
    updateSettings,
    addCustomQuote,
    deleteCustomQuote,
    buildExportPayload,
    applyImport,
    resetStats,
    showToast,
  } = useOverclockData();

  const [quoteInput, setQuoteInput] = useState('');
  const [pendingBackup, setPendingBackup] = useState<{
    backup: ParsedBackup;
    filename: string;
  } | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const autoTz = resolveTimezone('auto');

  const handleExport = () => {
    const payload = buildExportPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `overclock_backup_${toDateKey(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('✓ DATOS EXPORTADOS');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.json') && file.type !== 'application/json') {
      showToast('⚠ SOLO SE ADMITEN ARCHIVOS .JSON');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const raw = String(ev.target?.result ?? '');
      const res = parseBackupJson(raw);
      if (!res.ok) {
        showToast(`⚠ ${res.error}`);
        return;
      }
      setImportMode('replace');
      setPendingBackup({ backup: res.backup, filename: file.name });
    };
    reader.onerror = () => showToast('⚠ ERROR AL LEER EL ARCHIVO');
    reader.readAsText(file, 'utf-8');
  };

  const confirmImport = () => {
    if (!pendingBackup) return;
    applyImport(pendingBackup.backup, importMode);
    setPendingBackup(null);
  };

  const handleAddQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteInput.trim()) {
      showToast('Escribe una cita primero.');
      return;
    }
    addCustomQuote(quoteInput);
    setQuoteInput('');
  };

  const achCtx = {
    totalSessions: telemetry.totalSessions,
    totalMinutes: telemetry.totalMinutes,
    streak: telemetry.streaks.currentStreak,
    longestStreak: telemetry.streaks.longestStreak,
    subjectsCount: data.subjects.length,
    notesCount: data.notes.length,
  };

  const previewDerived = pendingBackup
    ? deriveAllStats(pendingBackup.backup.data.sessions, pendingBackup.backup.data.subjects)
    : null;

  return (
    <div className="max-w-[1320px] mx-auto">
      <HudHeader
        title="CONFIGURACIÓN"
        accent="DEL SISTEMA"
        subtitle="CONFIGURA TU CABINA DE MANDO"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* LEFT COLUMN */}
        <div className="space-y-4">
          {/* Overhauled Token-Based Theme Selector */}
          <ThemeSelector />

          {/* Six Selectable Timer Designs */}
          <TimerDesignSelector />

          {/* Interface & Daily Goal */}
          <Panel title="INTERFAZ Y META DIARIA">
            <div className="divide-y divide-[var(--border)]">
              <div className="py-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                      Meta Diaria de Estudio
                    </div>
                    <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                      Objetivo diario reflejado en Resumen de Hoy
                    </div>
                  </div>
                  <span className="font-hud text-[16px] font-extrabold text-[var(--accent)] tabular-nums">
                    {formatDuration(data.settings.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES, true)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DAILY_GOAL_PRESETS.map((mins) => {
                    const currentGoal = data.settings.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES;
                    const active = currentGoal === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => updateSettings({ dailyGoalMinutes: mins })}
                        className={`px-2.5 py-1 rounded-[3px] border font-mono-oc text-[11px] cursor-pointer transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)] font-semibold'
                            : 'border-[var(--border)] bg-[var(--bg3)] text-[var(--text2)] hover:border-[var(--border2)]'
                        }`}
                      >
                        {formatDuration(mins, true)}
                      </button>
                    );
                  })}
                  <input
                    type="number"
                    aria-label="Meta diaria personalizada en minutos"
                    min={DAILY_GOAL_LIMITS.min}
                    max={DAILY_GOAL_LIMITS.max}
                    step={15}
                    value={data.settings.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES}
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value, 10);
                      if (
                        Number.isFinite(val) &&
                        val >= DAILY_GOAL_LIMITS.min &&
                        val <= DAILY_GOAL_LIMITS.max
                      ) {
                        updateSettings({ dailyGoalMinutes: val });
                      }
                    }}
                    className="oc-input !w-[88px] !py-1 !min-h-[30px]"
                  />
                  <span className="font-mono-oc text-[10px] text-[var(--text3)]">min</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                    Animaciones
                  </div>
                  <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                    Habilitar efectos de movimiento y partículas
                  </div>
                </div>
                <Toggle
                  checked={data.settings.animations}
                  onChange={(checked) => updateSettings({ animations: checked })}
                  ariaLabel="Habilitar animaciones"
                />
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                    Efectos de Brillo
                  </div>
                  <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                    Intensidad de resaltados y sombras de acento
                  </div>
                </div>
                <Toggle
                  checked={data.settings.glow}
                  onChange={(checked) => updateSettings({ glow: checked })}
                  ariaLabel="Habilitar efectos de brillo"
                />
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                    Inicio Automático
                  </div>
                  <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                    Comenzar siguiente pomodoro automáticamente
                  </div>
                </div>
                <Toggle
                  checked={data.settings.autostart}
                  onChange={(checked) => updateSettings({ autostart: checked })}
                  ariaLabel="Inicio automático"
                />
              </div>
            </div>
          </Panel>

          {/* Procedural Audio System */}
          <AudioSettingsPanel />

          {/* Custom & Built-in Background System */}
          <BackgroundManager />
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-4">
          {/* Motivational Quotes */}
          <Panel title="CITAS MOTIVACIONALES">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div>
                <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                  Mostrar Citas
                </div>
                <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                  Frases durante la sesión de enfoque
                </div>
              </div>
              <Toggle
                checked={data.settings.showQuotes}
                onChange={(checked) => updateSettings({ showQuotes: checked })}
                ariaLabel="Mostrar citas motivacionales"
              />
            </div>

            <form onSubmit={handleAddQuote} className="mt-3">
              <label htmlFor="custom-quote" className="oc-label block mb-1.5">
                AGREGAR CITA PERSONALIZADA
              </label>
              <div className="flex gap-2">
                <input
                  id="custom-quote"
                  type="text"
                  className="oc-input"
                  placeholder="Tu frase motivacional..."
                  value={quoteInput}
                  onChange={(e) => setQuoteInput(e.target.value)}
                />
                <button type="submit" className="oc-btn oc-btn-outline whitespace-nowrap">
                  AGREGAR
                </button>
              </div>
            </form>

            <div className="mt-3 space-y-1">
              {data.settings.customQuotes.length === 0 ? (
                <p className="font-mono-oc text-[11px] text-[var(--text3)]">
                  Sin citas personalizadas aún.
                </p>
              ) : (
                data.settings.customQuotes.map((q, idx) => (
                  <div
                    key={`${idx}-${q.slice(0, 12)}`}
                    className="flex items-start gap-2 py-2 border-b border-[var(--border)] last:border-b-0"
                  >
                    <p className="flex-1 font-mono-oc text-[11px] italic text-[var(--text2)]">
                      &ldquo;{q}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => deleteCustomQuote(idx)}
                      aria-label="Eliminar cita"
                      className="p-1 text-[var(--text3)] hover:text-[var(--red)] cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </Panel>

          {/* Achievements */}
          <Panel title="LOGROS">
            <div className="divide-y divide-[var(--border)]">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = ach.check(achCtx) || data.achievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`flex items-center gap-3 py-2.5 ${
                      unlocked ? 'opacity-100' : 'opacity-45'
                    }`}
                  >
                    <span className="text-[20px]">{ach.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div
                        className="font-hud text-[12px] font-bold tracking-[1px]"
                        style={{ color: unlocked ? 'var(--accent)' : 'var(--text3)' }}
                      >
                        {ach.name}
                      </div>
                      <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                        {ach.desc}
                      </div>
                    </div>
                    {unlocked ? (
                      <Tag variant="green">DESBLOQUEADO</Tag>
                    ) : (
                      <Tag variant="default">BLOQUEADO</Tag>
                    )}
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* Timezone */}
          <Panel title="ZONA HORARIA">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                  Zona horaria
                </div>
                <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                  Usada para el countdown de exámenes
                </div>
              </div>
              <select
                aria-label="Zona horaria para exámenes"
                className="oc-select w-full sm:!w-[240px]"
                value={data.settings.examTimezone || 'auto'}
                onChange={(e) => updateSettings({ examTimezone: e.target.value })}
              >
                <option value="auto">Detección automática ({autoTz})</option>
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </Panel>

          {/* Data Management */}
          <Panel title="DATOS Y RESPALDO">
            <div className="divide-y divide-[var(--border)]">
              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                    Exportar Datos
                  </div>
                  <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                    Descargar backup completo en formato JSON compatible
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleExport}
                  className="oc-btn oc-btn-ghost text-[11px]"
                >
                  <Download size={13} />
                  EXPORTAR
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--text)]">
                    Importar Datos
                  </div>
                  <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                    Restaurar o combinar desde un archivo .json exportado
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (fileInputRef.current) {
                      fileInputRef.current.value = '';
                      fileInputRef.current.click();
                    }
                  }}
                  className="oc-btn oc-btn-ghost text-[11px]"
                >
                  <Upload size={13} />
                  IMPORTAR
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-hud text-[14px] font-bold tracking-wide text-[var(--red)]">
                    Reiniciar Estadísticas
                  </div>
                  <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                    Borrar historial de sesiones y reiniciar contadores
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setResetModalOpen(true)}
                  className="oc-btn oc-btn-danger text-[11px]"
                >
                  <RotateCcw size={13} />
                  REINICIAR
                </button>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      {/* Import Confirmation Modal */}
      <Modal
        open={Boolean(pendingBackup)}
        title="IMPORTAR DATOS"
        onClose={() => setPendingBackup(null)}
        maxWidth={480}
      >
        {pendingBackup && previewDerived && (
          <>
            <div className="bg-[var(--bg3)] border border-[var(--border)] rounded-[2px] p-3.5 mb-4 font-mono-oc text-[11px] leading-relaxed">
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                <span className="text-[var(--text3)]">ARCHIVO</span>
                <span className="text-[var(--text)] truncate">{pendingBackup.filename}</span>
                <span className="text-[var(--text3)]">VERSIÓN</span>
                <span className="text-[var(--accent)]">{pendingBackup.backup.version}</span>
                <span className="text-[var(--text3)]">EXPORTADO</span>
                <span className="text-[var(--text)]">
                  {pendingBackup.backup.exportedAt !== '(desconocido)'
                    ? new Date(pendingBackup.backup.exportedAt).toLocaleString('es-AR', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : '(desconocido)'}
                </span>
                <span className="text-[var(--text3)]">SESIONES</span>
                <span className="text-[var(--text)]">
                  {pendingBackup.backup.data.sessions.length}
                </span>
                <span className="text-[var(--text3)]">MATERIAS</span>
                <span className="text-[var(--text)]">
                  {pendingBackup.backup.data.subjects.length}
                </span>
                <span className="text-[var(--text3)]">EXÁMENES</span>
                <span className="text-[var(--text)]">
                  {pendingBackup.backup.data.exams.length}
                </span>
                <span className="text-[var(--text3)]">NOTAS MENTALES</span>
                <span className="text-[var(--text)]">
                  {pendingBackup.backup.data.notes.length}
                </span>
                <span className="text-[var(--text3)]">TIEMPO TOTAL</span>
                <span className="text-[var(--text)]">
                  {formatDuration(previewDerived.totalMinutes)}
                </span>
                <span className="text-[var(--text3)]">LOGROS</span>
                <span className="text-[var(--text)]">
                  {pendingBackup.backup.data.achievements.length}
                </span>
              </div>
            </div>

            {pendingBackup.backup.versionMismatch && pendingBackup.backup.versionNote && (
              <div className="bg-[var(--amber-glow)] border border-[rgba(255,128,0,0.3)] rounded-[2px] p-3 mb-4 font-mono-oc text-[10px] text-[var(--amber)]">
                ⚠ {pendingBackup.backup.versionNote}
              </div>
            )}

            {pendingBackup.backup.droppedItems > 0 && (
              <div className="bg-[var(--amber-glow)] border border-[rgba(255,128,0,0.3)] rounded-[2px] p-3 mb-4 font-mono-oc text-[10px] text-[var(--amber)]">
                ⚠ Se descartaron {pendingBackup.backup.droppedItems} registros inválidos durante la
                validación.
              </div>
            )}

            {/* Mode selector: Replace vs Merge */}
            <div className="mb-4">
              <div className="oc-label mb-2">MODO DE IMPORTACIÓN</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`p-2.5 rounded-[2px] border text-left cursor-pointer transition-all ${
                    importMode === 'replace'
                      ? 'border-[var(--accent)] bg-[var(--accent-glow)]'
                      : 'border-[var(--border)] bg-[var(--bg3)]'
                  }`}
                >
                  <div className="font-hud text-[12px] font-bold tracking-wider text-[var(--text)]">
                    REEMPLAZAR TODO
                  </div>
                  <div className="font-mono-oc text-[9px] text-[var(--text3)] mt-0.5">
                    Sobrescribe el estado actual con el backup
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`p-2.5 rounded-[2px] border text-left cursor-pointer transition-all ${
                    importMode === 'merge'
                      ? 'border-[var(--accent)] bg-[var(--accent-glow)]'
                      : 'border-[var(--border)] bg-[var(--bg3)]'
                  }`}
                >
                  <div className="font-hud text-[12px] font-bold tracking-wider text-[var(--text)]">
                    COMBINAR (MERGE)
                  </div>
                  <div className="font-mono-oc text-[9px] text-[var(--text3)] mt-0.5">
                    Conserva tus datos y suma registros nuevos
                  </div>
                </button>
              </div>
            </div>

            {importMode === 'replace' && (
              <div className="flex items-start gap-2.5 bg-[var(--red-glow)] border border-[rgba(239,26,45,0.28)] rounded-[2px] p-3 mb-5">
                <span className="text-[var(--red)] text-[15px] leading-none">⚠</span>
                <div className="font-mono-oc text-[10px] text-[var(--text3)] leading-relaxed">
                  <strong className="text-[var(--red)] block font-hud text-[11px] tracking-wider">
                    ADVERTENCIA
                  </strong>
                  Reemplazar sobrescribirá todos los datos actuales. Esta acción no se puede
                  deshacer.
                </div>
              </div>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={confirmImport}
                className="oc-btn oc-btn-primary flex-1"
              >
                {importMode === 'merge' ? '↓ COMBINAR DATOS' : '↓ IMPORTAR Y REEMPLAZAR'}
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="oc-btn oc-btn-ghost"
              >
                CANCELAR
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* Reset Stats Confirmation Modal */}
      <Modal
        open={resetModalOpen}
        title="REINICIAR ESTADÍSTICAS"
        onClose={() => setResetModalOpen(false)}
        maxWidth={400}
      >
        <p className="font-mono-oc text-[12px] text-[var(--text2)] leading-relaxed mb-5">
          ¿Confirmas que deseas borrar todo el historial de sesiones y estadísticas de enfoque?
          <br />
          <span className="text-[var(--text3)] text-[11px]">
            Tus materias, exámenes y notas mentales se conservarán intactas. Esta acción no se
            puede deshacer.
          </span>
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              resetStats();
              setResetModalOpen(false);
            }}
            className="oc-btn oc-btn-danger flex-1"
          >
            REINICIAR HISTORIAL
          </button>
          <button
            type="button"
            onClick={() => setResetModalOpen(false)}
            className="oc-btn oc-btn-ghost"
          >
            CANCELAR
          </button>
        </div>
      </Modal>
    </div>
  );
}
