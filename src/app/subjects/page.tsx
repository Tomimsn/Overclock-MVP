'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calendar, ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { SubjectExamsSection } from '@/components/subjects/SubjectExamsSection';
import { HudHeader, Modal, ProgressBar, Tag } from '@/components/ui/Primitives';
import { SUBJECT_COLORS, SUBJECT_ICONS } from '@/domain/constants';
import { formatDuration } from '@/domain/dates';
import {
  getExamsForSubject,
  getExamTypeCategory,
  getOrphanedExams,
  getUpcomingExams,
} from '@/domain/exams';
import type { Exam, Subject } from '@/domain/types';
import { useOverclockClock, useOverclockData } from '@/state/OverclockContext';

export default function SubjectsPage() {
  const {
    data,
    telemetry,
    resolvedTimezone,
    addSubject,
    updateSubject,
    deleteSubject,
    reassignExamSubject,
    deleteExam,
    showToast,
  } = useOverclockData();
  const nowMs = useOverclockClock();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(SUBJECT_COLORS[0]);
  const [icon, setIcon] = useState<string>(SUBJECT_ICONS[0]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Subject | null>(null);
  const [deleteExamAction, setDeleteExamAction] = useState<'delete' | 'reassign'>('delete');
  const [reassignTargetId, setReassignTargetId] = useState<string>('');

  // Auto-select subject if navigated via `/subjects?subject=<id>` (e.g. from Home Upcoming Exams)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const subjParam = params.get('subject');
    if (subjParam) {
      queueMicrotask(() => setSelectedSubjectId(subjParam));
    }
  }, []);

  const selectedSubject = useMemo(
    () => data.subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [data.subjects, selectedSubjectId],
  );

  const orphanedExams = useMemo(
    () => getOrphanedExams(data.exams, data.subjects),
    [data.exams, data.subjects],
  );

  // Pre-index exams and upcoming exams per subject once instead of filtering & sorting inside `.map()` on every modal keystroke
  const examsBySubject = useMemo(() => {
    const map = new Map<string, Exam[]>();
    for (const ex of data.exams) {
      if (!ex.subjectId) continue;
      const list = map.get(ex.subjectId);
      if (list) list.push(ex);
      else map.set(ex.subjectId, [ex]);
    }
    return map;
  }, [data.exams]);

  const upcomingBySubject = useMemo(() => {
    const map = new Map<string, Exam[]>();
    for (const [subjId, list] of examsBySubject.entries()) {
      map.set(subjId, getUpcomingExams(list, nowMs, resolvedTimezone));
    }
    return map;
  }, [examsBySubject, nowMs, resolvedTimezone]);

  const pendingDeleteExams = useMemo(
    () => (pendingDelete ? getExamsForSubject(data.exams, pendingDelete.id) : []),
    [data.exams, pendingDelete],
  );

  const otherSubjectsForReassign = useMemo(
    () => (pendingDelete ? data.subjects.filter((s) => s.id !== pendingDelete.id) : []),
    [data.subjects, pendingDelete],
  );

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

  const openDeleteModal = (subj: Subject) => {
    const others = data.subjects.filter((s) => s.id !== subj.id);
    setPendingDelete(subj);
    setDeleteExamAction('delete');
    setReassignTargetId(others[0]?.id ?? '');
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
    const deletedId = pendingDelete.id;
    deleteSubject(deletedId, {
      examAction:
        pendingDeleteExams.length > 0 && deleteExamAction === 'reassign' && reassignTargetId
          ? 'reassign'
          : 'delete',
      reassignToSubjectId: reassignTargetId || undefined,
    });
    if (selectedSubjectId === deletedId) {
      setSelectedSubjectId(null);
    }
    setPendingDelete(null);
  };

  return (
    <div className="max-w-[1360px] mx-auto">
      <HudHeader
        title="MATERIAS Y"
        accent="EVALUACIONES"
        subtitle="GESTIONA TUS MATERIAS Y LOS EXÁMENES ASOCIADOS A CADA UNA"
        right={
          <button type="button" onClick={openCreate} className="oc-btn oc-btn-outline">
            <Plus size={14} />
            AGREGAR MATERIA
          </button>
        }
      />

      {/* Legacy Orphaned Exams Compatibility Banner (zero data loss for older backups) */}
      {orphanedExams.length > 0 && (
        <div
          data-testid="orphaned-exams-banner"
          className="mb-5 rounded-[12px] border border-[rgba(255,128,0,0.4)] bg-[var(--amber-glow)] p-4 space-y-2.5"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={17} className="text-[var(--amber)] shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="font-hud text-[14px] font-extrabold tracking-wider text-[var(--text)] uppercase">
                Exámenes heredados sin materia asignada ({orphanedExams.length})
              </div>
              <p className="font-mono-oc text-[11px] text-[var(--text2)] mt-0.5">
                Conservamos tus evaluaciones anteriores para evitar pérdida de datos. Asígnalas a
                una materia para gestionarlas dentro de ella.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {orphanedExams.map((exam) => (
              <div
                key={exam.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg2)] px-3 py-2"
              >
                <div className="min-w-0">
                  <span className="font-hud text-[13px] font-bold text-[var(--text)]">
                    {exam.title}
                  </span>
                  <span className="font-mono-oc text-[10px] text-[var(--text3)] ml-2">
                    {exam.type} · {exam.date}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {data.subjects.length > 0 ? (
                    <select
                      aria-label={`Asignar materia para ${exam.title}`}
                      className="oc-select !w-[190px] !py-1 !text-[11px]"
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          reassignExamSubject(exam.id, e.target.value);
                        }
                      }}
                    >
                      <option value="">— Asignar materia —</option>
                      {data.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="font-mono-oc text-[10px] text-[var(--text3)]">
                      Crea una materia primero
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteExam(exam.id)}
                    aria-label={`Descartar examen heredado ${exam.title}`}
                    className="oc-btn oc-btn-danger !py-1 !px-2 !min-h-[28px] !text-[10px]"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subjects Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {data.subjects.map((subj) => {
          const st = telemetry.subjectStats[subj.id];
          const totalMinutes = st?.totalMinutes ?? 0;
          const sessionCount = st?.sessions ?? 0;
          const avgMins = st?.avgMinutes ?? 0;
          const pct = Math.min(100, Math.round((totalMinutes / 300) * 100));

          const subjExams = examsBySubject.get(subj.id) ?? [];
          const subjUpcoming = upcomingBySubject.get(subj.id) ?? [];
          const nextExam = subjUpcoming[0];
          const isExpanded = selectedSubjectId === subj.id;

          return (
            <div
              key={subj.id}
              data-testid={`subject-card-${subj.id}`}
              className={`oc-panel !p-4 transition-all ${
                isExpanded
                  ? 'ring-1 ring-[var(--accent)] border-[var(--accent)]'
                  : 'hover:-translate-y-0.5'
              }`}
              style={{ borderLeft: `3px solid ${subj.color}` }}
            >
              <div className="flex items-center gap-2.5 mb-3">
                <div
                  className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[17px] bg-[var(--bg4)] border border-[var(--border)] shrink-0"
                  style={{ color: subj.color }}
                >
                  {subj.icon || '📚'}
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className="font-hud text-[16px] font-bold tracking-wider truncate"
                    style={{ color: subj.color }}
                  >
                    {subj.name}
                  </div>
                  <div className="oc-label mt-0.5">
                    {sessionCount} {sessionCount === 1 ? 'sesión' : 'sesiones'} ·{' '}
                    {subjExams.length} {subjExams.length === 1 ? 'examen' : 'exámenes'}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(subj)}
                    title="Editar materia"
                    aria-label={`Editar ${subj.name}`}
                    className="p-2 text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--surface2)] rounded-[6px] cursor-pointer"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openDeleteModal(subj)}
                    title="Eliminar materia"
                    aria-label={`Eliminar ${subj.name}`}
                    className="p-2 text-[var(--text3)] hover:text-[var(--red)] hover:bg-[var(--red-glow)] rounded-[6px] cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <ProgressBar percent={pct} color={subj.color} className="mb-3" />

              <div className="grid grid-cols-3 gap-1.5 mb-3">
                <div className="text-center bg-[var(--bg4)] py-1.5 rounded-[6px] border border-[var(--border)]">
                  <div className="font-hud text-[14px] font-bold" style={{ color: subj.color }}>
                    {formatDuration(totalMinutes, true)}
                  </div>
                  <div className="font-mono-oc text-[8px] text-[var(--text3)] tracking-wider">
                    ESTUDIADO
                  </div>
                </div>
                <div className="text-center bg-[var(--bg4)] py-1.5 rounded-[6px] border border-[var(--border)]">
                  <div className="font-hud text-[14px] font-bold" style={{ color: subj.color }}>
                    {sessionCount}
                  </div>
                  <div className="font-mono-oc text-[8px] text-[var(--text3)] tracking-wider">
                    SESIONES
                  </div>
                </div>
                <div className="text-center bg-[var(--bg4)] py-1.5 rounded-[6px] border border-[var(--border)]">
                  <div className="font-hud text-[14px] font-bold" style={{ color: subj.color }}>
                    {sessionCount > 0 ? `${avgMins}m` : '—'}
                  </div>
                  <div className="font-mono-oc text-[8px] text-[var(--text3)] tracking-wider">
                    PROM/SESIÓN
                  </div>
                </div>
              </div>

              {/* Subject Assessment Preview & Toggle */}
              <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {nextExam ? (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Tag
                        variant={
                          getExamTypeCategory(nextExam.type) === 'final'
                            ? 'red'
                            : getExamTypeCategory(nextExam.type) === 'midterm'
                              ? 'amber'
                              : getExamTypeCategory(nextExam.type) === 'retake'
                                ? 'purple'
                                : 'cyan'
                        }
                      >
                        {nextExam.type}
                      </Tag>
                      <span className="font-mono-oc text-[10px] text-[var(--text2)] truncate">
                        {nextExam.title} · {nextExam.date}
                      </span>
                    </div>
                  ) : subjExams.length > 0 ? (
                    <span className="font-mono-oc text-[10px] text-[var(--text3)]">
                      {subjExams.length} evaluaciones en historial
                    </span>
                  ) : (
                    <span className="font-mono-oc text-[10px] text-[var(--text3)]">
                      Sin evaluaciones próximas
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedSubjectId(isExpanded ? null : subj.id)}
                  aria-expanded={isExpanded}
                  aria-label={`Gestionar exámenes de ${subj.name}`}
                  className={`oc-btn !py-1 !px-2.5 !min-h-[28px] !text-[10px] shrink-0 ${
                    isExpanded ? 'oc-btn-primary' : 'oc-btn-outline'
                  }`}
                >
                  <Calendar size={11} />
                  EXÁMENES ({subjExams.length})
                  {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={openCreate}
          className="border border-dashed border-[var(--border2)] bg-[var(--surface)] hover:border-[var(--accent)] hover:text-[var(--accent)] hover:bg-[var(--surface2)] rounded-[12px] p-6 cursor-pointer text-[var(--text3)] font-hud text-[13px] font-bold tracking-[2px] uppercase flex items-center justify-center gap-2 transition-all min-h-[168px]"
        >
          <Plus size={18} />
          AGREGAR NUEVA MATERIA
        </button>
      </div>

      {/* Selected Subject's Dedicated Assessments Section */}
      {selectedSubject && (
        <SubjectExamsSection
          subject={selectedSubject}
          onClose={() => setSelectedSubjectId(null)}
        />
      )}

      {/* Create / Edit Subject Modal */}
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
                  className={`w-7 h-7 rounded-[6px] cursor-pointer border-2 transition-transform ${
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
                  className={`w-9 h-9 rounded-[6px] border flex items-center justify-center text-[16px] cursor-pointer transition-all ${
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

      {/* Delete Subject Confirmation Modal (with relational exam integrity options) */}
      <Modal
        open={Boolean(pendingDelete)}
        title="ELIMINAR MATERIA"
        onClose={() => setPendingDelete(null)}
        maxWidth={430}
      >
        <p className="font-mono-oc text-[12px] text-[var(--text2)] leading-relaxed mb-3">
          ¿Eliminar <strong className="text-[var(--text)]">{pendingDelete?.name}</strong>?
          <br />
          <span className="text-[var(--text3)] text-[11px]">
            Las sesiones históricas de estudio se conservarán intactas bajo &quot;Materia
            eliminada&quot;.
          </span>
        </p>

        {pendingDeleteExams.length > 0 && (
          <div className="mb-4 rounded-[8px] border border-[rgba(255,128,0,0.35)] bg-[var(--amber-glow)] p-3 space-y-2.5">
            <div className="font-mono-oc text-[11px] text-[var(--amber)] font-semibold">
              Esta materia tiene {pendingDeleteExams.length}{' '}
              {pendingDeleteExams.length === 1 ? 'examen asociado' : 'exámenes asociados'}:
            </div>

            <div className="space-y-1.5 font-mono-oc text-[11px] text-[var(--text2)]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="delete-exam-policy"
                  checked={deleteExamAction === 'delete'}
                  onChange={() => setDeleteExamAction('delete')}
                />
                Eliminar también sus {pendingDeleteExams.length} exámenes
              </label>

              {otherSubjectsForReassign.length > 0 && (
                <div className="space-y-1.5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="delete-exam-policy"
                      checked={deleteExamAction === 'reassign'}
                      onChange={() => setDeleteExamAction('reassign')}
                    />
                    Reasignar los exámenes a otra materia:
                  </label>
                  {deleteExamAction === 'reassign' && (
                    <select
                      aria-label="Materia destino para reasignar exámenes"
                      className="oc-select !py-1.5 !text-[11px]"
                      value={reassignTargetId}
                      onChange={(e) => setReassignTargetId(e.target.value)}
                    >
                      {otherSubjectsForReassign.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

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
