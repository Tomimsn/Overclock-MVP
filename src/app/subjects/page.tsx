'use client';

import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { HudHeader, Modal, ProgressBar } from '@/components/ui/Primitives';
import { SUBJECT_COLORS, SUBJECT_ICONS } from '@/domain/constants';
import { formatDuration } from '@/domain/dates';
import type { Subject } from '@/domain/types';
import { useOverclockData } from '@/state/OverclockContext';

export default function SubjectsPage() {
  const { data, telemetry, addSubject, updateSubject, deleteSubject, showToast } =
    useOverclockData();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(SUBJECT_COLORS[0]);
  const [icon, setIcon] = useState<string>(SUBJECT_ICONS[0]);
  const [pendingDelete, setPendingDelete] = useState<Subject | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setColor(SUBJECT_COLORS[0]);
    setIcon(SUBJECT_ICONS[0]);
    setModalOpen(true);
  };

  const openEdit = (subj: Subject) => {
    setEditingId(subj.id);
    setName(subj.name);
    setColor(subj.color);
    setIcon(subj.icon);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('¡Ingresa un nombre para la materia!');
      return;
    }
    if (editingId) {
      updateSubject(editingId, { name, color, icon });
    } else {
      addSubject({ name, color, icon });
    }
    setModalOpen(false);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    deleteSubject(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <div className="max-w-[1360px] mx-auto">
      <HudHeader
        title="MATERIAS DE"
        accent="ESTUDIO"
        subtitle="GESTIONA TUS DOMINIOS DE CONOCIMIENTO"
        right={
          <button type="button" onClick={openCreate} className="oc-btn oc-btn-outline">
            <Plus size={14} />
            AGREGAR MATERIA
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {data.subjects.map((subj) => {
          const st = telemetry.subjectStats[subj.id];
          const totalMinutes = st?.totalMinutes ?? 0;
          const sessionCount = st?.sessions ?? 0;
          const avgMins = st?.avgMinutes ?? 0;
          const pct = Math.min(100, Math.round((totalMinutes / 300) * 100));

          return (
            <div
              key={subj.id}
              className="oc-panel !p-4 hover:-translate-y-1 transition-transform"
              style={{ borderLeft: `2px solid ${subj.color}` }}
            >
              <div className="flex items-center gap-2.5 mb-3">
                <div
                  className="w-9 h-9 rounded-[2px] flex items-center justify-center text-[17px] bg-[var(--bg4)] border border-[var(--border)] shrink-0"
                  style={{ color: subj.color }}
                >
                  {subj.icon || '📚'}
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className="font-hud text-[15px] font-bold tracking-wider truncate"
                    style={{ color: subj.color }}
                  >
                    {subj.name}
                  </div>
                  <div className="oc-label mt-0.5">
                    {sessionCount} {sessionCount === 1 ? 'sesión' : 'sesiones'}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(subj)}
                    title="Editar materia"
                    aria-label={`Editar ${subj.name}`}
                    className="p-2 text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--surface2)] rounded-[2px] cursor-pointer"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(subj)}
                    title="Eliminar materia"
                    aria-label={`Eliminar ${subj.name}`}
                    className="p-2 text-[var(--text3)] hover:text-[var(--red)] hover:bg-[var(--red-glow)] rounded-[2px] cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <ProgressBar percent={pct} color={subj.color} className="mb-3" />

              <div className="grid grid-cols-3 gap-1.5">
                <div className="text-center bg-[var(--bg4)] py-1.5 rounded-[2px] border border-[var(--border)]">
                  <div className="font-hud text-[14px] font-bold" style={{ color: subj.color }}>
                    {formatDuration(totalMinutes, true)}
                  </div>
                  <div className="font-mono-oc text-[8px] text-[var(--text3)] tracking-wider">
                    ESTUDIADO
                  </div>
                </div>
                <div className="text-center bg-[var(--bg4)] py-1.5 rounded-[2px] border border-[var(--border)]">
                  <div className="font-hud text-[14px] font-bold" style={{ color: subj.color }}>
                    {sessionCount}
                  </div>
                  <div className="font-mono-oc text-[8px] text-[var(--text3)] tracking-wider">
                    SESIONES
                  </div>
                </div>
                <div className="text-center bg-[var(--bg4)] py-1.5 rounded-[2px] border border-[var(--border)]">
                  <div className="font-hud text-[14px] font-bold" style={{ color: subj.color }}>
                    {sessionCount > 0 ? `${avgMins}m` : '—'}
                  </div>
                  <div className="font-mono-oc text-[8px] text-[var(--text3)] tracking-wider">
                    PROM/SESIÓN
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={openCreate}
          className="border border-dashed border-[var(--border2)] bg-[var(--surface)] hover:border-[var(--accent)] hover:text-[var(--accent)] hover:bg-[var(--surface2)] rounded-[4px] p-6 cursor-pointer text-[var(--text3)] font-hud text-[13px] font-bold tracking-[2px] uppercase flex items-center justify-center gap-2 transition-all min-h-[140px]"
        >
          <Plus size={18} />
          AGREGAR NUEVA MATERIA
        </button>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editingId ? 'EDITAR MATERIA' : 'AGREGAR MATERIA'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="subj-name" className="oc-label block mb-1.5">
              NOMBRE DE LA MATERIA
            </label>
            <input
              id="subj-name"
              type="text"
              className="oc-input"
              placeholder="ej. Cálculo III"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <div className="oc-label mb-1.5">COLOR</div>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-[2px] cursor-pointer border-2 transition-transform ${
                    color === c ? 'border-white scale-110' : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="oc-label mb-1.5">ÍCONO</div>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={`w-9 h-9 rounded-[2px] border flex items-center justify-center text-[16px] cursor-pointer transition-all ${
                    icon === ic
                      ? 'border-[var(--accent)] bg-[var(--accent-glow)] -translate-y-0.5'
                      : 'border-[var(--border)] bg-[var(--bg4)] hover:border-[var(--border2)]'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button type="submit" className="oc-btn oc-btn-primary flex-1">
              {editingId ? 'GUARDAR CAMBIOS' : 'DESPLEGAR MATERIA'}
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="oc-btn oc-btn-ghost"
            >
              CANCELAR
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(pendingDelete)}
        title="ELIMINAR MATERIA"
        onClose={() => setPendingDelete(null)}
        maxWidth={400}
      >
        <p className="font-mono-oc text-[12px] text-[var(--text2)] leading-relaxed mb-4">
          ¿Eliminar <strong className="text-[var(--text)]">{pendingDelete?.name}</strong>?
          <br />
          <span className="text-[var(--text3)] text-[11px]">
            Las sesiones y exámenes históricos asociados se conservarán intactos bajo &quot;Materia
            eliminada&quot;.
          </span>
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={confirmDelete}
            className="oc-btn oc-btn-danger flex-1"
          >
            ELIMINAR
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
    </div>
  );
}
